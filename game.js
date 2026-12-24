// ゲーム:左右のゲートから( )に入る単語を選んで通る。正解で仲間×2、不正解で÷2。最後にボスと勝負。
// 絵・音はすべてこのファイルの中で描いたオリジナル(外部の画像・音・フォントは使わない)。問題文も独自に作成。
'use strict';
// [英文(空所は ( ) ), 正解, 不正解, 和訳, 正解の元の形, 不正解の元の形]  意味は単語データ(words.js)から出す
window.GAME_Q = {
  1: [
    ["I can't ( ) which T-shirt to buy. They both look nice.", 'decide', 'reduce', 'どちらのTシャツを買うか決められない。どちらもよさそうだ。', 'decide', 'reduce'],
    ['This hotel ( ) free Wi-Fi for all guests.', 'provides', 'remains', 'このホテルは宿泊客全員に無料Wi-Fiを提供している。', 'provide', 'remain'],
    ['Eating less salt can ( ) the risk of heart disease.', 'reduce', 'appear', '塩分を控えると、心臓病の危険を減らせる。', 'reduce', 'appear'],
    ['The teacher ( ) the meaning of the word with a simple example.', 'explained', 'preferred', '先生は簡単な例でその単語の意味を説明した。', 'explain', 'prefer'],
    ['Which do you ( ), summer or winter?', 'prefer', 'include', '夏と冬、どちらのほうが好きですか。', 'prefer', 'include'],
    ["The price of the tour ( ) lunch, so you don't need to bring money.", 'includes', 'realizes', 'ツアー料金に昼食が含まれているので、お金を持ってくる必要はない。', 'include', 'realize'],
    ['Students are not ( ) to use their phones during the test.', 'allowed', 'described', '生徒はテスト中に携帯電話を使うことを許されていない。', 'allow', 'describe'],
    ['Practicing every day will ( ) your speaking skills.', 'improve', 'compare', '毎日練習すれば、話す力が上がる。', 'improve', 'compare'],
    ['When I got home, I ( ) that I had left my umbrella on the train.', 'realized', 'continued', '家に着いて、電車に傘を忘れてきたことに気づいた。', 'realize', 'continue'],
    ['Please ( ) quiet while the baby is sleeping.', 'remain', 'suggest', '赤ちゃんが寝ている間は、静かにしていてください。', 'remain', 'suggest']
  ]
};

window.GateGame = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => 1 - (1 - t) ** 3;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const START = 10;
  const meaning = b => { const r = (window.WORDS || []).find(r => r[0] === b); return r ? r[2].split('；')[0] : ''; };
  const GATE_D = 1.5;          // ゲートが現れる奥行き
  const SHOW_OK = 3000, SHOW_NG = 4200;   // 通過後に意味を見せる時間(ミリ秒)
  // 難しさごとの倍率 [正解のとき×, まちがえたとき÷]。難しいほど高配当・低リスク。b は宝箱(サービス問題)
  const RATE = {1: [1.5, 2], 2: [2, 2], 3: [3, 1.5], 4: [4, 2], b: [3, 1]};
  const STARS = {1: '★', 2: '★★', 3: '★★★', 4: '★★★★'};
  // ゲートが来るまでの秒数:文の長さ(読む量)と難しさで決める。AIが秒数を考えたときはそれを使う(極端な値はならす)
  // 単語だけの問題(「〇〇 = ( )」の形・宝箱)はテンポよく速めに
  const isQuick = it => it.bonus || / = \( \)$/.test(it.s);
  const readSec = it => {
    if (isQuick(it)) return Math.max(2.4, Math.min(3.6, 2.2 + (it.a + it.w).length * .05));
    const words = it.s.replace('( )', ' ').split(/\s+/).filter(Boolean).length, jp = (it.s.match(/[\u3000-\u9fff]/g) || []).length;
    const ch = (it.a + it.w).length;
    let t = 3 + words * .32 + jp * .12 + ch * .04 + ({1: 0, 2: .8, 3: 2, 4: 3, b: 0}[it.lv] || .8);
    return Math.max(4, Math.min(14, t));
  };
  const secOf = (it, ai) => { const h = readSec(it), a = Number(ai); return a >= 3 && a <= 15 ? Math.max(h * .7, Math.min(h * 1.4, a)) : h; };
  const pace = s => s <= 3.6 ? 'とてもはやい' : s <= 5 ? 'はやい' : s <= 8 ? 'ふつう' : 'ゆっくり';
  const fmt = v => String(v).replace(/\.0+$/, '');
  let WIDX = null;
  const lvOf = w => { WIDX = WIDX || new Map((window.WORDS || []).map((r, k) => [r[0], k])); const k = WIDX.get(String(w).toLowerCase()); return k == null ? 2 : k < 400 ? 1 : k < 800 ? 2 : 3; };
  // ボスの体力:全問正解した数から「ふつうの問題2問ぶん」の失敗を引いた数(8割ほど正解すれば勝てる)
  const bossHP = items => {
    const base = items.filter(it => !it.bonus);
    let lg = Math.log(START);
    for (const it of items) lg += Math.log(it.ok);
    const avg = base.reduce((t, it) => t + Math.log(it.ok) + Math.log(it.ng), 0) / Math.max(1, base.length);
    const v = Math.exp(lg - 2 * avg), p = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1);
    return Math.max(START + 1, Math.round(v / p) * p);   // きりのいい数に
  };
  // 宝箱(サービス問題):基本の単語で、まちがえても減らない
  const bonusItem = () => {
    const W = window.WORDS || [];
    if (W.length < 20) return null;
    const i = Math.random() * Math.min(200, W.length) | 0; let k;
    do { k = Math.random() * Math.min(200, W.length) | 0; } while (k === i || W[k][1] !== W[i][1]);
    const m = W[i][2].split('；')[0];
    return {s: `「${m}」= ( )`, a: W[i][0], w: W[k][0], j: '', ab: W[i][0], wb: W[k][0], nt: '', bonus: true, lv: 'b', ok: RATE.b[0], ng: RATE.b[1], left: Math.random() < .5};
  };
  const FONT = '"Avenir Next","Helvetica Neue","Segoe UI",system-ui,sans-serif';
  const SERIF = '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';
  const C = {sky1: '#0b2a33', sky2: '#1f6f6a', hill: '#134e4a', hill2: '#0e3b3a', grass: '#14785c', grass2: '#10664e',
    road: '#26343d', road2: '#1d2930', edge: '#e9f3f0', lane: '#ffd23f', gate: '#3f6fe0', gate2: '#7a4fe0',
    ok: '#2fd39b', ng: '#ff5a4e', yel: '#ffd23f', ink: '#0d1b1e', boss: '#6a3fb5', boss2: '#3b2179'};
  let R = null;
  const N_Q = 10;

  // ---------- 問題の用意 ----------
  // ① APIキーがあれば、Claude にユニットの単語で毎回新しい問題を作ってもらう
  // ② なければ(または失敗したら)、アプリに入っている受験問題(exam.js)とUNIT 1の問題から毎回ランダムに選ぶ
  const store = {get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }};
  const getKey = () => store.get('ckey');            // 英会話・和英と同じキー(この端末にだけ保存)
  const model = () => store.get('cmodel') || 'claude-haiku-5-5';   // 「翻訳の設定」で選んだClaudeのモデル
  let WSET = null;
  const lemma = f => {
    WSET = WSET || new Set((window.WORDS || []).map(r => r[0]));
    f = String(f).toLowerCase();
    const c = [f, f.replace(/s$/, ''), f.replace(/es$/, ''), f.replace(/ies$/, 'y'), f.replace(/ied$/, 'y'), f.replace(/ed$/, ''), f.replace(/d$/, ''),
      f.replace(/ing$/, ''), f.replace(/ing$/, 'e'), f.replace(/([^aeiou])\1(ed|ing)$/, '$1'), f.replace(/ier$/, 'y'), f.replace(/er$/, ''), f.replace(/ly$/, '')];
    return c.find(x => WSET.has(x)) || '';
  };
  function pool(o) {
    if (o.pool) return o.pool();   // ゲームタブ:出題元ごとに用意した問題
    const out = (window.GAME_Q[o.unit] || []).slice();
    for (const w of o.words) {
      const e = (window.EXAM || [])[w.i];
      if (!e || (e[0].match(/\( \)/g) || []).length !== 1) continue;
      const d = e[2][Math.random() * e[2].length | 0];
      out.push([e[0], e[1], d, e[3], w.w, lemma(d) || d]);
    }
    return out;
  }
  // 答えの単語がなるべく重ならないように10問選ぶ
  function pickSet(list, n, used = new Set()) {
    const out = [], rest = [];
    for (const q of shuffle(list)) { if (!used.has(q[4])) { used.add(q[4]); out.push(q); } else rest.push(q); }
    return out.concat(rest).slice(0, n);
  }
  const seenKey = u => 'ggSeen' + u;
  const seenGet = u => { try { return JSON.parse(store.get(seenKey(u)) || '[]'); } catch { return []; } };
  // まちがえた問題を覚えておき、次の「新しい問題」で苦手をねらって出す
  const missKey = u => 'ggMiss' + u;
  const missGet = u => { try { return JSON.parse(store.get(missKey(u)) || '[]'); } catch { return []; } };
  const missAdd = (u, xs) => store.set(missKey(u), JSON.stringify(missGet(u).concat(xs).slice(-12)));
  const missText = u => missGet(u).map(m => `- ${m.s.replace('( )', '[' + m.a + ']')}  (correct: ${m.a} / student chose: ${m.w}${m.nt ? ' / point: ' + m.nt : ''})`).join('\n');
  const MISS_NOTE = '\n\nThe student recently got these questions WRONG:\n';
  const MISS_ASK = '\nLook at the tendency of these mistakes (which grammar points, which kinds of words or confusions). Make about half of the new questions target the same weak points with DIFFERENT new sentences, and the rest on other topics.';
  const seenAdd = (u, ss) => store.set(seenKey(u), JSON.stringify(seenGet(u).concat(ss).slice(-40)));

  const QSCHEMA = {
    type: 'object', additionalProperties: false, required: ['questions'],
    properties: {questions: {type: 'array', items: {
      type: 'object', additionalProperties: false, required: ['sentence', 'answer', 'answer_base', 'wrong', 'wrong_base', 'ja', 'seconds'],
      properties: {
        sentence: {type: 'string', description: 'One English sentence with exactly one blank written as ( ).'},
        answer: {type: 'string', description: 'The word that fills the blank, in the form the sentence needs.'},
        answer_base: {type: 'string', description: 'Dictionary form of answer, exactly as in the target word list.'},
        wrong: {type: 'string', description: 'The wrong choice: another target word in the same grammatical form as answer.'},
        wrong_base: {type: 'string', description: 'Dictionary form of wrong, exactly as in the target word list.'},
        ja: {type: 'string', description: 'Natural Japanese translation of the completed sentence.'},
        seconds: {type: 'integer', description: 'Whole number from 3 to 15. Seconds a Japanese high school student needs to read the sentence and choose: short and easy about 4, long or hard up to 12-15.'}
      }}}}
  };
  const QSYS = [
    'You write vocabulary quiz questions for Japanese high school students preparing for university entrance exams.',
    'Each question is one short, natural English sentence (8-16 words) with exactly one blank written as "( )". The blank is filled by one target word (answer), in whatever form the sentence needs (for example decided or provides).',
    'The wrong choice is a different target word written in the same grammatical form as the answer (same tense, person, -ing or -ed form) that clearly does not fit the meaning of the sentence. Only the answer may make the sentence correct and natural.',
    'Give enough context that a student who knows the meaning of the answer word can choose it.',
    'Use everyday topics such as school, family, travel, health, work and technology. Write original sentences: do not quote textbooks, songs, books, films or famous sayings. Do not use real people\'s names or sensitive topics.',
    'ja is a natural Japanese translation of the completed sentence. answer_base and wrong_base are the dictionary forms exactly as they appear in the target word list.',
    'seconds is how long a student needs to read the sentence and choose: about 4-5 for short easy sentences, 10-14 for long or tricky ones. Vary it to match each sentence.'
  ].join('\n');

  async function aiSet(o) {
    if (o.gen) return aiFree(o);
    const key = getKey();
    if (!key) throw new Error('APIキーが入っていません。');
    const m = model(), seen = seenGet(o.unit).slice(-30);
    const body = {
      model: m, max_tokens: 4000,
      output_config: {effort: 'low', format: {type: 'json_schema', schema: QSCHEMA}},
      system: QSYS,
      messages: [{role: 'user', content: `Target words (use only these):\n${o.words.map(w => `${w.w}: ${w.m}`).join('\n')}\n\nWrite ${N_Q} questions. Each question must use a different target word as its answer.` +
        (missGet(o.unit).length ? MISS_NOTE + missText(o.unit) + MISS_ASK + ' Prefer the missed target words as answers when they are in the list.' : '') +
        (seen.length ? `\n\nThese sentences were used before. Write new ones that are clearly different:\n${seen.join('\n')}` : '')}]
    };
    const headers = {'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true'};
    if (m === 'claude-opus-5-5') { headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; body.fallbacks = 'default'; }   // 断られたときに別モデルで作り直す
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 60000);
    let res, j;
    try {
      res = await fetch('https://api.anthropic.com/v1/messages', {method: 'POST', headers, body: JSON.stringify(body), signal: ctl.signal});
      j = await res.json().catch(() => ({}));
    } catch (e) { throw new Error(e.name === 'AbortError' ? '時間がかかりすぎたので中止しました。' : '通信できませんでした。ネットの接続を確かめてください。'); }
    finally { clearTimeout(timer); }
    if (!res.ok) {
      const msg = (j.error && j.error.message) || ('HTTP ' + res.status);
      if (res.status === 401) throw new Error('APIキーが正しくないか、期限切れです。');
      if (/credit balance/i.test(msg)) throw new Error('クレジット残高が足りません。');
      if (res.status === 429 || res.status === 529) throw new Error('混み合っています。少し待ってからもう一度試してください。');
      throw new Error(msg);
    }
    if (j.stop_reason === 'refusal') throw new Error('問題を作れませんでした(AIが応答を断りました)。');
    if (j.stop_reason === 'max_tokens') throw new Error('問題を最後まで作れませんでした。もう一度試してください。');
    let data;
    try { data = JSON.parse((j.content || []).filter(b => b.type === 'text').map(b => b.text).join('')); } catch { throw new Error('作った問題を読み取れませんでした。'); }
    // AIの答えをそのまま信じず、形を確かめてから使う
    const bases = new Set(o.words.map(w => w.w)), used = new Set(), ok = [];
    for (const x of (data && Array.isArray(data.questions) ? data.questions : [])) {
      const s = String(x.sentence || '').replace(/\(\s*\)|_{2,}/g, '( )').trim(), a = String(x.answer || '').trim(), w = String(x.wrong || '').trim();
      const ab = String(x.answer_base || '').trim().toLowerCase(), wb = String(x.wrong_base || '').trim().toLowerCase();
      if ((s.match(/\( \)/g) || []).length !== 1 || !bases.has(ab) || !bases.has(wb) || ab === wb || used.has(ab)) continue;
      if (!/^[a-z][a-z' -]*$/i.test(a) || !/^[a-z][a-z' -]*$/i.test(w) || a.toLowerCase() === w.toLowerCase()) continue;
      if (!a.toLowerCase().startsWith(ab.slice(0, 3)) || !w.toLowerCase().startsWith(wb.slice(0, 3))) continue;
      used.add(ab); ok.push([s, a, w, String(x.ja || ''), ab, wb, '', 0, x.seconds]);
      if (ok.length === N_Q) break;
    }
    if (ok.length < 5) throw new Error('AIの問題がうまく作れませんでした。');
    seenAdd(o.unit, ok.map(q => q[0]));
    return ok.length < N_Q ? ok.concat(pickSet(pool(o), N_Q - ok.length, used)) : ok;   // 足りない分はアプリの問題で補う
  }

  // ゲームタブの「文法」「難問」:AIが問題文・正解・まちがいの選択肢・一言解説を作る
  const FSCHEMA = {type: 'object', additionalProperties: false, required: ['questions'], properties: {questions: {type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['sentence', 'answer', 'wrong', 'ja', 'note', 'level', 'seconds'], properties: {
      sentence: {type: 'string', description: 'One English sentence with exactly one blank written as ( ).'},
      answer: {type: 'string', description: 'What fills the blank correctly: 1 to 3 words.'},
      wrong: {type: 'string', description: 'A tempting wrong choice of the same kind: 1 to 3 words. It must make the sentence wrong.'},
      ja: {type: 'string', description: 'Natural Japanese translation of the completed sentence.'},
      note: {type: 'string', description: 'Why the answer is right, in simple Japanese, about 30 characters.'},
      seconds: {type: 'integer', description: 'Whole number from 3 to 15. Seconds a Japanese high school student needs to read the sentence and choose: short and easy about 4, long or hard up to 12-15.'},
      level: {type: 'integer', enum: [1, 2, 3, 4], description: 'Difficulty for a Japanese high school student: 1 easy (junior high), 2 standard, 3 hard (university entrance), 4 very hard (top universities).'}}}}}};
  async function aiFree(o) {
    const key = getKey();
    if (!key) throw new Error('APIキーが入っていません。');
    const m = model(), seen = seenGet(o.unit).slice(-30);
    const body = {model: m, max_tokens: 4000, output_config: {effort: 'low', format: {type: 'json_schema', schema: FSCHEMA}}, system: o.gen.sys,
      messages: [{role: 'user', content: o.gen.user + `\n\nWrite ${N_Q} questions, each testing something different. Exactly one blank "( )" per sentence. Only the answer may be correct.` +
        (missGet(o.unit).length ? MISS_NOTE + missText(o.unit) + MISS_ASK : '') +
        (seen.length ? `\n\nThese sentences were used before. Write new ones that are clearly different:\n${seen.join('\n')}` : '')}]};
    const headers = {'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true'};
    if (m === 'claude-opus-5-5') { headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; body.fallbacks = 'default'; }
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 60000);
    let res, j;
    try {
      res = await fetch('https://api.anthropic.com/v1/messages', {method: 'POST', headers, body: JSON.stringify(body), signal: ctl.signal});
      j = await res.json().catch(() => ({}));
    } catch (e) { throw new Error(e.name === 'AbortError' ? '時間がかかりすぎたので中止しました。' : '通信できませんでした。ネットの接続を確かめてください。'); }
    finally { clearTimeout(timer); }
    if (!res.ok) {
      const msg = (j.error && j.error.message) || ('HTTP ' + res.status);
      if (res.status === 401) throw new Error('APIキーが正しくないか、期限切れです。');
      if (/credit balance/i.test(msg)) throw new Error('クレジット残高が足りません。');
      if (res.status === 429 || res.status === 529) throw new Error('混み合っています。少し待ってからもう一度試してください。');
      throw new Error(msg);
    }
    if (j.stop_reason === 'refusal') throw new Error('問題を作れませんでした(AIが応答を断りました)。');
    if (j.stop_reason === 'max_tokens') throw new Error('問題を最後まで作れませんでした。もう一度試してください。');
    let data;
    try { data = JSON.parse((j.content || []).filter(b => b.type === 'text').map(b => b.text).join('')); } catch { throw new Error('作った問題を読み取れませんでした。'); }
    const ok = [], seenS = new Set();
    for (const x of (data && Array.isArray(data.questions) ? data.questions : [])) {
      const s = String(x.sentence || '').replace(/\(\s*\)|_{2,}/g, '( )').trim(), a = String(x.answer || '').trim(), w = String(x.wrong || '').trim();
      if ((s.match(/\( \)/g) || []).length !== 1 || seenS.has(s)) continue;
      const fine = t => t && t.length <= 28 && t.split(/\s+/).length <= 3 && /^[a-z0-9][a-z0-9' .,-]*$/i.test(t);
      if (!fine(a) || !fine(w) || a.toLowerCase() === w.toLowerCase()) continue;
      seenS.add(s); ok.push([s, a, w, String(x.ja || ''), a, w, String(x.note || '').slice(0, 90), [1, 2, 3, 4].includes(x.level) ? x.level : 2, x.seconds]);
      if (ok.length === N_Q) break;
    }
    if (ok.length < 5) throw new Error('AIの問題がうまく作れませんでした。');
    seenAdd(o.unit, ok.map(q => q[0]));
    return ok.length < N_Q ? ok.concat(pickSet(pool(o), N_Q - ok.length, new Set(ok.map(q => q[4])))) : ok;
  }

  // ai: true ならAIで作る。失敗したら理由を出して、アプリの問題で遊べるようにする
  async function prepare(o, ai) {
    stop();
    o.ai = ai;
    if (!ai) {
      // AIなし:まちがえた単語・文法の問題を先に(最大4問)、残りは新しい問題
      const miss = new Set(missGet(o.unit).map(m => String(m.a).toLowerCase())), all = shuffle(pool(o));
      const weak = all.filter(q => miss.has(String(q[1]).toLowerCase()) || miss.has(String(q[4]).toLowerCase())).slice(0, 4);
      play(o, weak.concat(pickSet(all.filter(q => !weak.includes(q)), N_Q - weak.length, new Set(weak.map(q => q[4])))));
      return;
    }
    const tok = o.tok = {};
    o.el.innerHTML = `<div class="gg-intro gg-load" role="status"><div class="gg-spin" aria-hidden="true"></div>
      <p class="gg-big">AIが${esc(o.title)}の新しい問題を作っています…</p><p class="gg-best">10〜20秒ほどかかります</p>
      <div class="rbtn"><button id="ggCancel">やめる</button></div></div>`;
    o.el.querySelector('#ggCancel').onclick = () => { o.tok = null; intro(o); };
    try {
      const qs = await aiSet(o);
      if (o.tok !== tok || !o.el.isConnected) return;
      play(o, qs);
    } catch (e) {
      if (o.tok !== tok || !o.el.isConnected) return;
      o.el.innerHTML = `<div class="gg-intro"><p class="gg-big">問題を作れませんでした</p><p>${esc(e.message)}</p>
        <div class="rbtn"><button class="pri" id="ggRetry">もう一度AIで作る</button><button id="ggLocal">アプリの問題で遊ぶ</button><button id="ggBack">戻る</button></div></div>`;
      o.el.querySelector('#ggRetry').onclick = () => prepare(o, true);
      o.el.querySelector('#ggLocal').onclick = () => prepare(o, false);
      o.el.querySelector('#ggBack').onclick = () => intro(o);
    }
  }

  function stop() {
    if (!R) return;
    R.dead = true;
    cancelAnimationFrame(R.raf);
    removeEventListener('keydown', R.onKey);
    document.removeEventListener('visibilitychange', R.onVis);
    R = null;
  }

  function intro(o) {
    stop();
    const key = o.noAI ? '' : getKey();
    o.el.innerHTML = `<div class="gg-intro">
      <div class="gg-hero" aria-hidden="true"><span class="gg-gate a">?</span><span class="gg-gate b">?</span></div>
      <p class="gg-kicker">${esc(o.title)}・ゲーム</p>
      <h3 class="gg-title">ワード・ゲートラン</h3>
      <ul class="gg-rule">
        <li><b>正しい答え</b>のゲートを通ると仲間が増え、間違えると減る</li>
        <li>難しい問題ほど高配当:<b>★</b> <b class="gg-plus">×1.5</b>/<b class="gg-minus">÷2</b>・<b>★★</b> <b class="gg-plus">×2</b>/<b class="gg-minus">÷2</b>・<b>★★★</b> <b class="gg-plus">×3</b>/<b class="gg-minus">÷1.5</b>・<b>★★★★</b> <b class="gg-plus">×4</b>/<b class="gg-minus">÷2</b></li>
        <li>途中で<b>🎁 宝箱</b>が出たらチャンス!正解で<b class="gg-plus">×3</b>、まちがえても減らない</li>
        <li>${N_Q}問のあとに<b>ボス</b>が登場。体力は問題の難しさで決まり、仲間が体力以上なら勝ち</li>
        <li>動かし方:画面を左右になぞる/◀ ▶ ボタン/キーボードの ← →</li>
      </ul>
      ${o.noAI ? '' : `<div class="gg-key">`}${o.noAI ? '' : key
        ? `<p><b>AIモード</b>:スタートのたびに、Claude が${o.aiNote || 'このユニットの単語'}で<b>新しい問題</b>を作ります。</p><p class="gg-small">使うモデル:${esc(model())}(「翻訳の設定」で変更)・1回ごとに少し料金がかかります</p>`
        : `<label for="ggKey"><b>Claude の APIキー</b>(入れると、毎回AIが新しい問題を作ります)</label>
           <input id="ggKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…">
           <p class="gg-small">キーはこの端末にだけ保存し、Anthropic以外には送りません(英会話・和英と共通)。入れなくても、アプリに入っている問題で遊べます。</p>`}${o.noAI ? '' : '</div>'}
      <p class="gg-best">スタート時の仲間 <b class="num">${START}</b>人・最高記録 <b class="num">${o.best || 0}</b>人</p>
      <div class="rbtn"><button class="pri gg-go" id="ggGo">${key ? 'AIの新しい問題でスタート' : 'スタート'}</button>${key ? '<button id="ggLocal">AIを使わずに遊ぶ</button>' : ''}<button id="ggBack">${esc(o.backLabel || 'トレーニングへ')}</button></div></div>`;
    const k = o.el.querySelector('#ggKey');
    if (k) k.oninput = () => { setKeyUI(k.value.trim()); };
    const setKeyUI = v => { o.el.querySelector('#ggGo').textContent = v ? 'AIの新しい問題でスタート' : 'スタート'; };
    o.el.querySelector('#ggGo').onclick = () => {
      if (k && k.value.trim()) store.set('ckey', k.value.trim());
      prepare(o, !o.noAI && !!getKey());
    };
    if (o.el.querySelector('#ggLocal')) o.el.querySelector('#ggLocal').onclick = () => prepare(o, false);
    o.el.querySelector('#ggBack').onclick = () => o.onBack();
  }

  function play(o, qs) {
    stop();
    o.el.innerHTML = `<div class="gg">
      <div class="gg-hud"><span class="gg-qn num" id="ggN"></span><span class="gg-dots" id="ggD" aria-hidden="true"></span><button class="gg-pause" id="ggP" aria-label="一時停止">Ⅱ</button></div>
      <div class="gg-qcard"><p class="gg-q" id="ggQ" lang="en" aria-live="polite"></p><p class="gg-ja" id="ggJ" aria-live="polite"></p></div>
      <div class="gg-stage"><canvas id="ggCv" role="img" aria-label="ゲーム画面。左右に動かして、正しい単語のゲートを通ります"></canvas><div class="gg-mean" id="ggM" hidden aria-live="polite"></div><div class="gg-paused" id="ggPz" hidden>一時停止中<br><small>Ⅱ をもう一度押すと再開</small></div></div>
      <div class="gg-ctl"><button id="ggL"></button><button id="ggR"></button></div></div>`;
    const q = s => o.el.querySelector(s), cv = q('#ggCv'), cx = cv.getContext('2d');
    o.last = qs;
    const items = shuffle(qs).map(([s, a, w, j, ab, wb, nt, lv, sec]) => {
      lv = RATE[lv] ? lv : lvOf(ab || a);
      const it = {s, a, w, j, ab: ab || a, wb: wb || w, nt, lv, ok: RATE[lv][0], ng: RATE[lv][1], left: Math.random() < .5};
      it.sec = secOf(it, sec);
      return it;
    });
    if (o.bonus !== false) { const b = bonusItem(); if (b) b.sec = secOf(b); if (b) items.splice(3 + (Math.random() * Math.max(1, items.length - 5) | 0), 0, b); }   // 途中に宝箱を1つ
    const hp0 = bossHP(items);
    const S = R = {o, items, i: 0, n: START, X: 0, tX: 0, phase: 'run', t: 0, scroll: 0, travel: 0, spawn: 0, v: 0, fx: [], parts: [], shake: 0,
      res: [], log: [], raf: 0, last: 0, paused: false, hp: hp0, bossMax: hp0, geo: null};

    const dots = () => { q('#ggD').innerHTML = S.items.map((_, k) => `<i class="${k < S.res.length ? (S.res[k] ? 'o' : 'x') : k === S.i && S.phase !== 'boss' ? 'now' : ''}"></i>`).join('') + `<i class="boss${S.phase === 'boss' || S.phase === 'fight' ? ' now' : ''}"></i>`; };
    const setQ = () => {
      const it = S.items[S.i];
      q('#ggN').textContent = `Q${S.i + 1}/${S.items.length}`;
      q('#ggQ').innerHTML = esc(it.s).replace('( )', '<span class="gg-blank">?</span>');
      q('#ggQ').lang = 'en';
      q('#ggJ').innerHTML = it.bonus ? '<span class="gg-tag gg-bonus">🎁 宝箱チャンス!正解で×3・まちがえても減らない</span>'
        : `<span class="gg-tag lv${it.lv}">${STARS[it.lv]} 正解×${fmt(it.ok)}・まちがい÷${fmt(it.ng)}</span>`;
      q('#ggM').hidden = true;
      // ゲートが奥から手前まで来る時間。道も同じ速さ(奥行き/ミリ秒)で流れる
      S.dur = it.sec * 1000 * Math.max(.8, 1 - S.i * .02);   // 問題ごとの速さ。後半ほど少しずつ速くなる
      S.v = GATE_D / S.dur; S.spawn = S.travel; S.phase = 'run'; S.hit = null;
      q('#ggJ').insertAdjacentHTML('beforeend', ` <span class="gg-tag gg-spd">⏱ ${pace(S.dur / 1000)}</span>`);
      const [l, r] = it.left ? [it.a, it.w] : [it.w, it.a];
      q('#ggL').innerHTML = `<span aria-hidden="true">◀</span> <span lang="en">${esc(l)}</span>`;
      q('#ggR').innerHTML = `<span lang="en">${esc(r)}</span> <span aria-hidden="true">▶</span>`;
      q('#ggL').setAttribute('aria-label', '左のゲート ' + l); q('#ggR').setAttribute('aria-label', '右のゲート ' + r);
      dots();
    };
    const gateD = () => GATE_D - (S.travel - S.spawn);
    const move = dir => { S.tX = dir < 0 ? -.5 : .5; };
    q('#ggL').onclick = () => move(-1);
    q('#ggR').onclick = () => move(1);
    const pause = v => { S.paused = v; q('#ggP').textContent = v ? '▶' : 'Ⅱ'; q('#ggP').setAttribute('aria-label', v ? '再開' : '一時停止'); q('#ggPz').hidden = !v; };
    q('#ggP').onclick = () => pause(!S.paused);
    S.onKey = e => {
      if (e.key === 'ArrowLeft') { move(-1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { move(1); e.preventDefault(); }
    };
    addEventListener('keydown', S.onKey);
    S.onVis = () => { if (document.hidden) pause(true); };
    document.addEventListener('visibilitychange', S.onVis);
    const point = e => {
      if (!S.geo) return;
      const r = cv.getBoundingClientRect();
      S.tX = clamp((e.clientX - r.left - S.geo.cx) / S.geo.half, -.8, .8);
    };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); point(e); };
    cv.onpointermove = e => { if (e.buttons || e.pointerType === 'touch') point(e); };

    const burst = (x, y, cols, k = 26) => {
      if (calm()) return;
      for (let m = 0; m < k; m++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 5; S.parts.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, life: 900 + Math.random() * 500, t: 0, c: cols[m % cols.length], r: 2 + Math.random() * 3}); }
    };
    const resolve = () => {
      const it = S.items[S.i], left = S.X < 0, right = left === it.left, prev = S.n;
      S.n = right ? Math.round(S.n * it.ok) : Math.max(1, Math.floor(S.n / it.ng));
      S.res.push(right);
      S.log.push({it, right});
      S.hit = {right, left};
      const g = S.geo;
      S.fx.push({text: right ? '×' + fmt(it.ok) : it.ng === 1 ? 'セーフ' : '÷' + fmt(it.ng), sub: `${prev} → ${S.n}`, c: right ? C.ok : C.ng, t: 0});
      if (right) { burst(g.px, g.gy - 30, [C.yel, C.ok, '#fff']); o.se('ok'); }
      else { if (!calm()) S.shake = 380; o.se('ng'); }
      q('#ggQ').innerHTML = esc(it.s).replace('( )', `<b class="gg-ans">${esc(it.a)}</b>`);
      q('#ggJ').textContent = it.j;
      // 単語の意味を大きく見せる(正解3秒・不正解4秒ほど)
      const m = q('#ggM');
      m.className = 'gg-mean ' + (right ? 'gg-good' : 'gg-bad');
      m.innerHTML = `<p class="h">${right ? `${it.bonus ? '🎁 ' : ''}正解! 仲間×${fmt(it.ok)}` : it.ng === 1 ? '不正解…でも宝箱なので減らない' : `不正解… 仲間÷${fmt(it.ng)}`}</p>
        ${it.nt || !meaning(it.ab) ? `<p class="w"><b lang="en">${esc(it.a)}</b><span>${esc(it.nt || it.j)}</span></p>${right ? '' : `<p class="w sub"><span class="tag">選んだ語</span><b lang="en">${esc(it.w)}</b></p>`}`
        : `<p class="w"><b lang="en">${esc(it.ab)}</b><span>${esc(meaning(it.ab))}</span></p>
        ${right ? '' : `<p class="w sub"><span class="tag">選んだ語</span><b lang="en">${esc(it.wb)}</b><span>${esc(meaning(it.wb))}</span></p>`}`}`;
      m.hidden = false;
      S.phase = 'show'; S.t = it.nt ? 8000 : isQuick(it) ? (right ? 1400 : 2600) : right ? SHOW_OK : SHOW_NG;   // 解説つき(文法・難問)は8秒、単語だけの問題は短く
      m.insertAdjacentHTML('beforeend', `<button class="gg-skip" type="button">次へ ▶</button>`);
      m.querySelector('.gg-skip').onclick = () => { if (S.phase === 'show') S.t = 0; };
      dots();
    };
    const toBoss = () => {
      S.phase = 'boss'; S.t = 0; S.bossD = 2.2; S.spawn = S.travel; S.v = 2.05 / 3200;
      q('#ggM').hidden = true;
      q('#ggL').innerHTML = '◀'; q('#ggR').innerHTML = '▶';
      q('#ggN').textContent = 'BOSS';
      q('#ggQ').lang = 'ja';
      q('#ggQ').innerHTML = `<span class="gg-bossline">ボスが現れた!</span>`;
      q('#ggJ').innerHTML = `ボスの体力 <b class="num">${S.hp}</b>・あなたの仲間 <b class="num">${S.n}</b>人 — ${S.n >= S.hp ? '<b class="gg-plus">勝てる数!</b>' : '<b class="gg-minus">足りない…</b>'}`;
      dots();
    };

    // 奥行きのある道に置く:d=0が手前(仲間の位置)、大きいほど奥
    const proj = (d, X) => { const g = S.geo, s = 1 / (1 + 2.2 * d); return {x: g.cx + X * g.half * s, y: g.hy + (g.gy - g.hy) * s, s}; };
    const txt = (t, x, y, size, fill, weight = 900, font = FONT) => {
      cx.font = `${weight} ${size}px ${font}`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.lineJoin = 'round'; cx.lineWidth = Math.max(3, size / 6); cx.strokeStyle = 'rgba(8,20,22,.85)'; cx.strokeText(t, x, y);
      cx.fillStyle = fill; cx.fillText(t, x, y);
    };
    const rr = (x, y, w, h, r) => { cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, w, h, r); else cx.rect(x, y, w, h); };

    const drawScene = () => {
      const {W, H, hy} = S.geo;
      const sky = cx.createLinearGradient(0, 0, 0, hy); sky.addColorStop(0, C.sky1); sky.addColorStop(1, C.sky2);
      cx.fillStyle = sky; cx.fillRect(0, 0, W, hy + 1);
      // 遠くの丘(2層)
      cx.fillStyle = C.hill2; cx.beginPath(); cx.moveTo(0, hy);
      for (let x = 0; x <= W; x += 20) cx.lineTo(x, hy - 18 - 14 * Math.sin(x / 70) - 8 * Math.sin(x / 23 + 1));
      cx.lineTo(W, hy); cx.fill();
      cx.fillStyle = C.hill; cx.beginPath(); cx.moveTo(0, hy);
      for (let x = 0; x <= W; x += 20) cx.lineTo(x, hy - 8 - 9 * Math.sin(x / 45 + 2));
      cx.lineTo(W, hy); cx.fill();
      // 草地(流れる縞)
      cx.fillStyle = C.grass; cx.fillRect(0, hy, W, H - hy);
      const step = .25, off = S.travel % (step * 2);   // ゲートと同じ進み具合で流す
      cx.fillStyle = C.grass2;
      for (let d = -off - .25; d < 6; d += step * 2) {
        const a = proj(Math.max(d, -.25), 0), b = proj(Math.max(d + step, -.25), 0);
        if (b.y < a.y) cx.fillRect(0, b.y, W, a.y - b.y);
      }
      // 道
      const n1 = proj(-.25, -1), n2 = proj(-.25, 1), f1 = proj(8, -1), f2 = proj(8, 1);
      const rg = cx.createLinearGradient(0, S.geo.hy, 0, H); rg.addColorStop(0, C.road2); rg.addColorStop(1, C.road);
      cx.fillStyle = rg; cx.beginPath(); cx.moveTo(n1.x, n1.y); cx.lineTo(f1.x, f1.y); cx.lineTo(f2.x, f2.y); cx.lineTo(n2.x, n2.y); cx.fill();
      cx.strokeStyle = C.edge; cx.lineWidth = 3;
      for (const X of [-1, 1]) { const a = proj(-.25, X), b = proj(8, X); cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke(); }
      // 中央の点線
      cx.fillStyle = C.lane;
      for (let d = -off - .25; d < 6; d += step * 2) {
        const a = proj(Math.max(d, -.25), 0), b = proj(Math.max(d + step * .6, -.25), 0), w1 = 4 * a.s, w2 = 4 * b.s;
        cx.beginPath(); cx.moveTo(a.x - w1, a.y); cx.lineTo(b.x - w2, b.y); cx.lineTo(b.x + w2, b.y); cx.lineTo(a.x + w1, a.y); cx.fill();
      }
      // 道ばたの灯り
      for (let d = -off - .25; d < 5; d += step * 2) {
        if (d < -.2) continue;
        for (const X of [-1.18, 1.18]) {
          const b = proj(d, X), h = 70 * b.s;
          cx.strokeStyle = '#0d2a2c'; cx.lineWidth = Math.max(1, 4 * b.s); cx.beginPath(); cx.moveTo(b.x, b.y); cx.lineTo(b.x, b.y - h); cx.stroke();
          cx.fillStyle = 'rgba(255,210,63,.25)'; cx.beginPath(); cx.arc(b.x, b.y - h, 12 * b.s, 0, 7); cx.fill();
          cx.fillStyle = C.yel; cx.beginPath(); cx.arc(b.x, b.y - h, 4.5 * b.s, 0, 7); cx.fill();
        }
      }
    };

    const drawGate = (it, d) => {
      if (d < -.24) return;
      const words = it.left ? [it.a, it.w] : [it.w, it.a];
      [[-.97, -.05], [.05, .97]].forEach(([xa, xb], k) => {
        const A = proj(d, xa), B = proj(d, xb), s = A.s, h = 132 * s, bh = 48 * s, y0 = A.y - h;
        let c1 = it.bonus ? '#f5b81c' : C.gate, c2 = it.bonus ? '#e8791a' : C.gate2, glow = it.bonus ? 'rgba(255,200,60,.22)' : 'rgba(120,160,255,.18)';
        if (S.hit) {
          const isAns = (k === 0) === it.left, chosen = (k === 0) === S.hit.left;
          if (isAns) { c1 = c2 = C.ok; glow = 'rgba(47,211,155,.3)'; }
          else if (chosen) { c1 = c2 = C.ng; glow = 'rgba(255,90,78,.3)'; }
          else { c1 = c2 = '#5c6b80'; glow = 'rgba(160,170,190,.12)'; }
        }
        cx.fillStyle = glow; cx.fillRect(A.x, y0 + bh, B.x - A.x, h - bh);           // ガラスの膜
        cx.fillStyle = '#e8eef7';                                                     // 柱
        const pw = Math.max(2, 7 * s);
        cx.fillRect(A.x, y0, pw, h); cx.fillRect(B.x - pw, y0, pw, h);
        const g = cx.createLinearGradient(A.x, 0, B.x, 0); g.addColorStop(0, c1); g.addColorStop(1, c2);
        cx.fillStyle = g; rr(A.x - 3 * s, y0 - 4 * s, B.x - A.x + 6 * s, bh, 10 * s); cx.fill();   // 看板
        cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = Math.max(1, 2 * s); cx.stroke();
        // 遠くでも読めるよう、文字は最小15pxの太いゴシックにし、看板より長いときは文字の後ろに帯を敷く
        // 左右の文字が重ならないよう、道の半分の幅(+はみ出し少し)に収まる大きさにする
        const mid = (A.x + B.x) / 2;
        let fs = clamp(30 * s, 15, 30); cx.font = `800 ${fs}px ${FONT}`;
        while (fs > 11 && cx.measureText(words[k]).width > B.x - A.x - 10) { fs -= 1; cx.font = `800 ${fs}px ${FONT}`; }
        const tw = cx.measureText(words[k]).width, ty = y0 - 4 * s + bh / 2 + 1;
        if (tw > B.x - A.x + 4) return;   // まだ遠くて収まらないうちは文字を出さない(重なり防止。単語は下のボタンに出ている)
        if (tw > B.x - A.x - 6 * s) { rr(mid - tw / 2 - 4, ty - fs * .7, tw + 8, fs * 1.4, 6); cx.fillStyle = c1; cx.fill(); }
        txt(words[k], mid, ty, fs, '#fff', 800);
        if (it.bonus && !S.hit) txt('🎁', mid, y0 - 4 * s - 22 * s, clamp(34 * s, 14, 34), '#fff', 400);   // 宝箱の目印
      });
    };

    const drawCrowd = () => {
      const {gy} = S.geo, px = S.geo.px, m = Math.min(S.n, 60), sp = 7;
      const reach = sp * Math.sqrt(m) + 8, x0 = clamp(px, proj(0, -1).x + reach, proj(0, 1).x - reach);
      S.geo.px = x0;
      const ps = [];
      for (let k = 0; k < m; k++) { const a = k * 2.39996, r = sp * Math.sqrt(k); ps.push([x0 + Math.cos(a) * r, gy - 8 + Math.sin(a) * r * .5, k]); }
      ps.sort((a, b) => a[1] - b[1]);
      for (const [x, y, k] of ps) {
        const bob = calm() ? 0 : Math.abs(Math.sin(S.scroll / 120 + k * 1.7)) * 2.5;
        cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(x, y + 7, 6, 2.4, 0, 0, 7); cx.fill();
        cx.fillStyle = k % 7 === 0 ? '#ff8a3d' : C.yel; rr(x - 5, y - 6 - bob, 10, 12, 5); cx.fill();
        cx.strokeStyle = C.ink; cx.lineWidth = 1.2; cx.stroke();
        cx.fillStyle = '#fff3d6'; cx.beginPath(); cx.arc(x, y - 10 - bob, 4.3, 0, 7); cx.fill(); cx.stroke();
      }
      const top = gy - 8 - sp * Math.sqrt(m) * .5 - 30;
      rr(x0 - 34, top - 15, 68, 30, 15); cx.fillStyle = 'rgba(8,20,22,.75)'; cx.fill();
      txt(String(S.n), x0, top, 20, '#fff', 900);
    };

    const drawBoss = d => {
      const b = proj(d, 0), s = b.s, sz = 230 * s, x = b.x, y = b.y, wob = calm() ? 0 : Math.sin(S.scroll / 160) * 3 * s;
      cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(x, y, sz * .5, sz * .1, 0, 0, 7); cx.fill();
      // 角
      cx.fillStyle = C.yel;
      for (const k of [-1, 1]) { cx.beginPath(); cx.moveTo(x + k * sz * .18, y - sz * .9 + wob); cx.lineTo(x + k * sz * .42, y - sz * 1.18 + wob); cx.lineTo(x + k * sz * .34, y - sz * .8 + wob); cx.fill(); }
      // 腕
      cx.fillStyle = C.boss2;
      for (const k of [-1, 1]) { cx.beginPath(); cx.ellipse(x + k * sz * .5, y - sz * .38 - wob * k, sz * .13, sz * .24, k * .5, 0, 7); cx.fill(); }
      // 体
      const g = cx.createRadialGradient(x - sz * .15, y - sz * .7, sz * .1, x, y - sz * .45, sz * .6);
      g.addColorStop(0, '#9b6be6'); g.addColorStop(1, C.boss2);
      cx.fillStyle = g; cx.beginPath(); cx.ellipse(x, y - sz * .45 + wob, sz * .45, sz * .47, 0, 0, 7); cx.fill();
      // お腹のエンブレム
      cx.fillStyle = 'rgba(255,255,255,.12)'; cx.beginPath(); cx.ellipse(x, y - sz * .28 + wob, sz * .24, sz * .18, 0, 0, 7); cx.fill();
      // 目と口
      for (const k of [-1, 1]) {
        cx.fillStyle = '#fff'; cx.beginPath(); cx.ellipse(x + k * sz * .15, y - sz * .62 + wob, sz * .1, sz * .12, 0, 0, 7); cx.fill();
        cx.fillStyle = C.ng; cx.beginPath(); cx.arc(x + k * sz * .14, y - sz * .6 + wob, sz * .05, 0, 7); cx.fill();
        cx.strokeStyle = C.ink; cx.lineWidth = Math.max(1.5, 6 * s); cx.beginPath(); cx.moveTo(x + k * sz * .05, y - sz * .74 + wob); cx.lineTo(x + k * sz * .25, y - sz * .8 + wob); cx.stroke();
      }
      cx.fillStyle = C.ink; cx.beginPath(); cx.ellipse(x, y - sz * .4 + wob, sz * .16, sz * .06, 0, 0, Math.PI); cx.fill();
      cx.fillStyle = '#fff'; for (const k of [-1, 1]) { cx.beginPath(); cx.moveTo(x + k * sz * .08, y - sz * .4 + wob); cx.lineTo(x + k * sz * .05, y - sz * .35 + wob); cx.lineTo(x + k * sz * .11, y - sz * .4 + wob); cx.fill(); }
      // 体力
      const bw = Math.max(80, sz * .9), by = y - sz * 1.28;
      rr(x - bw / 2, by, bw, 16 * Math.max(s, .6), 8); cx.fillStyle = 'rgba(8,20,22,.8)'; cx.fill();
      rr(x - bw / 2 + 2, by + 2, (bw - 4) * clamp(S.hp / S.bossMax, 0, 1), 16 * Math.max(s, .6) - 4, 6); cx.fillStyle = C.ng; cx.fill();
      txt('BOSS ' + S.hp, x, by - 14 * Math.max(s, .6), 22 * Math.max(s, .6), '#fff');
    };

    const draw = () => {
      // 下のメニューと ◀ ▶ ボタンが画面に収まる高さにする(スマホでも全体が見えるように)
      if (!S.fitH || S.fitW !== innerHeight) {
        const top = cv.getBoundingClientRect().top + scrollY, nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tabh')) || 64;
        S.fitH = Math.round(clamp(innerHeight - top - nav - 112, 180, 480)); S.fitW = innerHeight;   // 112 = ボタン+余白+iPhoneの下端
      }
      const W = cv.clientWidth, H = S.fitH, dpr = Math.min(3, devicePixelRatio || 1);
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; }
      const half = Math.min(W * .47, 300);
      S.geo = Object.assign(S.geo || {}, {W, H, cx: W / 2, half, hy: H * .3, gy: H * .84});
      S.geo.px = S.geo.cx + S.X * half;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (S.shake > 0) cx.translate((Math.random() - .5) * 12, (Math.random() - .5) * 8);
      drawScene();
      const it = S.items[S.i], gd = gateD();
      if (it && (S.phase === 'run' || S.phase === 'show') && gd >= 0) drawGate(it, gd);
      if (S.phase === 'boss' || S.phase === 'fight' || S.phase === 'over') drawBoss(S.bossD);
      drawCrowd();
      if (it && S.phase === 'show' && gd < 0) drawGate(it, gd);
      for (const p of S.parts) { cx.globalAlpha = clamp(1 - p.t / p.life, 0, 1); cx.fillStyle = p.c; cx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
      cx.globalAlpha = 1;
      for (const f of S.fx) {
        const k = clamp(f.t / 1400, 0, 1), sc = f.big ? 1 : 1 + .4 * (1 - ease(Math.min(1, f.t / 220)));
        cx.globalAlpha = f.big ? 1 : 1 - k * k;
        txt(f.text, S.geo.cx, S.geo.H * (f.big ? .42 : .6) - (f.big ? 0 : k * 30), (f.big ? 54 : 52) * sc, f.c);
        if (f.sub) txt(f.sub, S.geo.cx, S.geo.H * .6 + 38 - k * 30, 20, '#fff', 800);
        cx.globalAlpha = 1;
      }
    };

    const frame = ts => {
      if (S.dead) return;
      if (!cv.isConnected) { stop(); return; }
      const dt = S.last ? Math.min(50, ts - S.last) : 16; S.last = ts;
      if (!S.paused) {
        S.X += (S.tX - S.X) * Math.min(1, dt / 90);
        S.scroll += dt;
        S.shake = Math.max(0, S.shake - dt);
        for (const f of S.fx) f.t += dt;
        S.fx = S.fx.filter(f => f.big || f.t < 1400);
        for (const p of S.parts) { p.t += dt; p.vy += .25; p.x += p.vx; p.y += p.vy; }
        S.parts = S.parts.filter(p => p.t < p.life);
        // 道もゲートもボスも、同じ S.travel(進んだ奥行き)で動かす
        if (S.phase === 'run' || S.phase === 'show' || (S.phase === 'boss' && S.bossD > .15)) S.travel += S.v * dt;
        if (S.phase === 'run') { if (gateD() <= 0) resolve(); }
        else if (S.phase === 'show') {
          S.t -= dt;
          if (S.t <= 0) { S.i++; if (S.i >= S.items.length) toBoss(); else setQ(); }
        } else if (S.phase === 'boss') {
          S.bossD = Math.max(.15, 2.2 - (S.travel - S.spawn));
          if (S.bossD <= .15) S.t += dt;
          if (S.t >= 500) { S.phase = 'fight'; S.t = 0; S.n0 = S.n; S.hp0 = S.hp; S.k = Math.min(S.n, S.hp); }
        } else if (S.phase === 'fight') {
          S.t += dt; const f = ease(Math.min(1, S.t / 2200));
          S.n = Math.max(0, Math.round(S.n0 - S.k * f)); S.hp = Math.max(0, Math.round(S.hp0 - S.k * f));
          if (!calm() && Math.random() < .5) burst(S.geo.cx + (Math.random() - .5) * 80, S.geo.gy - 50 - Math.random() * 40, [C.yel, '#fff', C.boss], 3);
          if (S.t >= 2400) {
            S.win = S.n0 >= S.hp0; S.phase = 'over'; S.t = 0;
            S.fx.push({text: S.win ? 'WIN!' : 'LOSE…', c: S.win ? C.yel : C.ng, t: 0, big: true});
            if (S.win) { burst(S.geo.cx, S.geo.H * .4, [C.yel, C.ok, '#fff', C.ng], 60); o.se('win'); } else if (!calm()) S.shake = 500;
          }
        } else if (S.phase === 'over') {
          S.t += dt; if (S.t >= 1900) { finish(); return; }
        }
      }
      draw();
      S.raf = requestAnimationFrame(frame);
    };
    scrollTo(0, 0);
    setQ();
    S.raf = requestAnimationFrame(frame);
  }

  function finish() {
    const S = R, o = S.o;
    stop();
    const power = S.n0, newBest = power > (o.best || 0), ok = S.res.filter(Boolean).length;
    const got = new Set(S.log.filter(l => l.right).map(l => String(l.it.a).toLowerCase()));
    store.set(missKey(o.unit), JSON.stringify(missGet(o.unit).filter(m => !got.has(String(m.a).toLowerCase()))));   // 今回正解できたものは苦手リストから外す
    missAdd(o.unit, S.log.filter(l => !l.right && !l.it.bonus).map(l => ({s: l.it.s, a: l.it.a, w: l.it.w, nt: l.it.nt || ''})));
    const nMiss = missGet(o.unit).length;
    if (newBest) { o.best = power; o.onBest(power); }
    if (S.win && ok === S.items.length) o.confetti();
    o.el.innerHTML = `<div class="qbox res gg-res ${S.win ? 'win' : 'lose'}"><p class="muted">${esc(o.title)}・ワード・ゲートラン</p>
      <p class="gg-verdict">${S.win ? 'ボスをたおした!' : 'ボスに負けた…'}</p>
      <div class="sc num">${power}<small>人</small></div>
      <p>ボスの体力 <b class="num">${S.bossMax}</b>・正解 <b class="num">${ok}</b> / ${S.items.length}・最高記録 <b class="num">${o.best}</b>人</p>
      ${newBest ? '<p class="stamp">新記録</p>' : ''}
      ${S.win ? '' : `<p class="muted">あと仲間が${Math.max(1, S.bossMax - power)}人いれば勝てました。間違えた問題を見直そう</p>`}
      <ol class="gg-list">${S.log.map(l => `<li class="${l.right ? 'gg-o' : 'gg-x'}"><span class="mk">${l.right ? '○' : '×'}</span><div><p lang="en">${esc(l.it.s).replace('( )', `<b>${esc(l.it.a)}</b>`)}</p>
        <p class="muted">${l.right ? '' : `選んだのは ${esc(l.it.w)}・`}${esc(l.it.j)}${l.it.nt ? `<br>💡 ${esc(l.it.nt)}` : ''}</p></div></li>`).join('')}</ol>
      <div class="rbtn"><button class="pri" id="ggAgain">${nMiss ? (o.ai ? 'まちがえた所をふまえてAIが新しい問題を作る' : 'まちがえた所を中心に新しい問題で') : o.ai ? 'AIの新しい問題でもう一度' : '新しい問題でもう一度'}</button><button id="ggSame">同じ問題でもう一度</button><button id="ggBack">${esc(o.backLabel || 'トレーニングへ')}</button></div></div>`;
    o.el.querySelector('#ggAgain').onclick = () => prepare(o, !o.noAI && o.ai && !!getKey());
    o.el.querySelector('#ggSame').onclick = () => play(o, o.last);
    o.el.querySelector('#ggBack').onclick = () => o.onBack();
  }

  return {has: n => !!((window.GAME_Q[n] && window.GAME_Q[n].length) || (window.EXAM && window.EXAM.length)), start: intro, stop};
})();

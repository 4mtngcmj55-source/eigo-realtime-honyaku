// 和英(日本語→英語を自分で書く練習)。問題と模範解答はアプリ内のデータから出す。
// Claude(API)を使うのは「採点する」を押したときだけ。キーと記録はこの端末の localStorage にだけ保存する。
'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const MODEL = 'claude-haiku-5-5';
const HKEY = 'wae2';

// ---------- 問題 ----------
// 単語ごとに2問:例文(短め)と受験問題の英文。和訳を見て英語を書く。
const W = window.WORDS || [], EX = window.EXAM || [];
const Q = [];
W.forEach((r, i) => {
  const lv = i < 400 ? 1 : i < 800 ? 2 : 3;
  if (r[4] && r[5]) Q.push({id: 'x' + i, i, lv, ja: r[5], en: r[4].replace(/\*/g, '')});
  const e = EX[i];
  if (e) Q.push({id: 'e' + i, i, lv, ja: e[3], en: e[0].replace('( )', e[1])});
});
// 文法問題(grammar.js)。0=超基礎(中学文法) 4=文法(高校・入試)
(window.GRAM || []).forEach((g, i) => Q.push({id: 'g' + i, lv: g[0] === 0 ? 0 : 'g', pt: g[1], tip: g[2], ja: g[3], en: g[4]}));
const byId = new Map(Q.map(q => [q.id, q]));
const PTS = lv => [...new Set(Q.filter(q => String(q.lv) === lv && q.pt).map(q => q.pt))];

const blank = () => ({lv: '1', pt: {}, cur: null, seen: [], n: 0, sum: 0, list: [], back: [], fwd: []});
let H = blank();
try { const v = JSON.parse(localStorage.getItem(HKEY) || 'null'); if (v && typeof v === 'object') H = Object.assign(blank(), v); } catch {}
const save = () => { try { localStorage.setItem(HKEY, JSON.stringify(H)); } catch {} };
const getKey = () => { try { return localStorage.getItem('ckey') || ''; } catch { return ''; } };
const setKey = k => { try { localStorage.setItem('ckey', k); } catch {} };
function knownSet() {
  try { const p = (JSON.parse(localStorage.getItem('vocab1') || '{}').p) || {}; return new Set(Object.keys(p).filter(k => p[k] && p[k].s === 2)); } catch { return new Set(); }
}
function pool() {
  if (H.lv === 'k') { const k = knownSet(); return Q.filter(q => q.i != null && k.has(W[q.i][0])); }
  const pt = H.pt && H.pt[H.lv];
  return Q.filter(q => String(q.lv) === H.lv && (!pt || q.pt === pt));
}
function nextQ() {
  const p = pool();
  if (!p.length) return null;
  const seen = new Set(H.seen);
  const fresh = p.filter(q => !seen.has(q.id));
  const from = fresh.length ? fresh : p;
  const q = from[Math.random() * from.length | 0];
  H.seen = [...H.seen.filter(x => x !== q.id), q.id].slice(-300);
  return q.id;
}

// ---------- 読み上げ ----------
let voice = null;
function pickVoice() {
  const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  const en = vs.filter(v => /^en[-_]US/i.test(v.lang));
  voice = en.find(v => /Samantha|Google US English|Aria|Jenny|Ava|Allison/i.test(v.name)) || en[0] || vs.find(v => /^en/i.test(v.lang)) || null;
}
if (window.speechSynthesis) { pickVoice(); speechSynthesis.addEventListener('voiceschanged', pickVoice); }
function say(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US'; if (voice) u.voice = voice; u.rate = 0.9;
  speechSynthesis.speak(u);
}

// ---------- 採点・質問(APIを使うのはここだけ) ----------
const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['score', 'corrected', 'fixes', 'good', 'grammar', 'words', 'typos'],
  properties: {
    score: {type: 'integer', description: '0-10.'},
    corrected: {type: 'string', description: "The learner's answer with the fewest changes needed to make it correct and natural (spelling included). Same as the learner's answer if it is already correct."},
    fixes: {type: 'array', description: 'Grammar, word-choice and word-order changes made in corrected (NOT spelling or typing slips; those go in typos). Empty if none.', items: {
      type: 'object', additionalProperties: false, required: ['from', 'to', 'why'],
      properties: {from: {type: 'string', description: 'The learner\'s words (empty if something was added).'}, to: {type: 'string', description: 'The corrected words (empty if removed).'}, why: {type: 'string', description: 'Short reason in Japanese (1-2 sentences).'}}}},
    good: {type: 'string', description: 'One short sentence in Japanese: what the learner did well, or an encouraging tip if the answer was weak.'},
    grammar: {type: 'array', description: '1-3 explanations of the grammar this sentence needs (the structures in the model answer, and any grammar the learner got wrong). For high school students.', items: {
      type: 'object', additionalProperties: false, required: ['title', 'text'],
      properties: {title: {type: 'string', description: 'Grammar name in Japanese, e.g. 現在完了(継続).'}, text: {type: 'string', description: 'Clear explanation in Japanese (2-4 sentences), with the form and a short English example if useful.'}}}},
    words: {type: 'array', description: '2-4 important words or phrases from the model answer or the corrected answer.', items: {
      type: 'object', additionalProperties: false, required: ['en', 'ja', 'note'],
      properties: {en: {type: 'string'}, ja: {type: 'string', description: 'Meaning in Japanese.'}, note: {type: 'string', description: 'Usage tip in Japanese (1 sentence): collocation, preposition, confusing similar words, etc.'}}}},
    typos: {type: 'array', description: "Spelling mistakes and typing slips in the learner's answer: wrong or missing letters (誤字), missing spaces, missing words that are clearly slips (脱字). Empty if none.", items: {
      type: 'object', additionalProperties: false, required: ['from', 'to', 'kind'],
      properties: {from: {type: 'string', description: 'Exactly what the learner wrote.'}, to: {type: 'string', description: 'Correct spelling.'}, kind: {type: 'string', enum: ['誤字', '脱字', 'スペース']}}}}
  }
};
const SYSTEM = [
  'You grade Japanese-to-English translation answers written by a Japanese high school student preparing for university entrance exams.',
  'You get the Japanese sentence, a model answer, and the learner\'s English. The model answer is only one possible answer: any English that correctly conveys the meaning with correct grammar deserves full marks.',
  'Scoring (0-10): 10 = correct and natural. 8-9 = meaning fully conveyed with one small slip (article, plural, spelling of one word, preposition). 5-7 = meaning mostly conveyed but with several grammar errors or a missing detail. 1-4 = important parts of the meaning are missing or wrong. 0 = blank, unrelated, or not English.',
  'Ignore capitalization at the start and missing final punctuation. Do not lower the score for choosing different but correct words or structures.',
  'In corrected, keep the learner\'s own words and structure and change as little as possible. Do not rewrite it into the model answer.',
  'Put spelling mistakes and typing slips only in typos, and grammar or word-choice changes only in fixes.',
  'If a grammar point is given, the problem is grammar practice. Check carefully that the grammar point is used correctly (form, tense, word order), and explain that grammar point first in grammar. If the learner used a different but correct structure, do not lower the score, but mention the target structure in good.',
  'Write every explanation in simple, kind Japanese.'
].join('\n');
async function call(body) {
  const key = getKey();
  if (!key) throw new Error('APIキーが入っていません。');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21',
      'anthropic-dangerous-direct-browser-access': 'true'},
    body: JSON.stringify(Object.assign({model: MODEL, thinking: {type: 'disabled'}}, body))
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = (j.error && j.error.message) || ('HTTP ' + res.status);
    if (res.status === 401) throw new Error('APIキーが正しくないか、期限切れです。');
    if (/credit balance/i.test(m)) throw new Error('クレジット残高が足りません。');
    if (res.status === 429 || res.status === 529) throw new Error('混み合っています。少し待ってからもう一度押してください。');
    throw new Error(m);
  }
  if (j.stop_reason === 'refusal') throw new Error('この内容には答えられませんでした。');
  return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
}
const ctx = (q, ans) => `Japanese: ${q.ja}\nModel answer: ${q.en}\n${q.pt ? `Grammar point being practiced: ${q.pt}(${q.tip})\n` : ''}Learner's answer: ${ans || '(not written)'}`;
async function grade(q, ans) {
  const text = await call({max_tokens: 2000, output_config: {format: {type: 'json_schema', schema: SCHEMA}}, system: SYSTEM,
    messages: [{role: 'user', content: ctx(q, ans)}]});
  let o;
  try { o = JSON.parse(text); } catch { throw new Error('結果を読み取れませんでした。もう一度押してください。'); }
  o.score = Math.max(0, Math.min(10, Math.round(Number(o.score) || 0)));
  for (const k of ['fixes', 'grammar', 'words', 'typos']) if (!Array.isArray(o[k])) o[k] = [];
  return o;
}
// 「なんでこうなるの？」に答える(この問題についての短い会話)
const QSYS = [
  'You are a kind English teacher for a Japanese high school student. The student is asking follow-up questions about one Japanese-to-English translation problem they just practiced.',
  'Answer in simple Japanese, short and clear (about 2-6 sentences). Use short English examples when they help. Explain the reason ("why"), not only the rule.',
  'Stay on English learning. If the student asks something unrelated, gently bring them back to the problem.',
  'Plain text only: no Markdown headings, tables or bold.'
].join('\n');
async function askQ(q, st) {
  const g = st.g;
  const info = ctx(q, st.ans) + (g ? `\nScore: ${g.score}/10\nCorrected: ${g.corrected}` : '');
  const msgs = [];
  st.qa.forEach((m, i) => msgs.push({role: m.r === 'u' ? 'user' : 'assistant', content: i === 0 ? info + '\n\nStudent\'s question: ' + m.t : m.t}));
  return (await call({max_tokens: 900, system: QSYS, messages: msgs})).trim();
}

// あなたの答え → 直した答え を単語ごとに比べて、消した所と足した所に色をつける
function diff(a, b) {
  // 「me.I」のように句読点のあとの空白が抜けていても、別の単語として比べる
  const tok = t => t.replace(/([.,!?;:])(?=[A-Za-z])/g, '$1 ').split(/\s+/).filter(Boolean);
  const x = tok(a), y = tok(b);
  // 文頭の大文字・文末の記号のちがいは同じとみなす
  const nz = t => t.toLowerCase().replace(/[.,!?;:"]+$/, '');
  const eq = (i, j) => nz(x[i]) === nz(y[j]);
  const n = x.length, m = y.length, L = Array.from({length: n + 1}, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = eq(i, j) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && eq(i, j)) { out.push(esc(y[j])); i++; j++; }
    else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) { out.push('<del>' + esc(x[i]) + '</del>'); i++; }
    else { out.push('<ins>' + esc(y[j]) + '</ins>'); j++; }
  }
  return out.join(' ');
}

// ---------- 画面 ----------
const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
const LVN = {0: '超基礎', 1: '基礎', 2: '標準', 3: '発展', g: '文法', k: '覚えた語'};
let busy = false, err = '', showKey = false, hint = false, draft = '', qbusy = false, qerr = '', qdraft = '';
// st: 書いている途中 / 'model' 模範解答だけ見た / 'graded' 採点済み
let st = null;
const verdict = s => s >= 10 ? ['正解！', 'var(--mint)'] : s >= 8 ? ['ほぼ正解', 'var(--mint)'] : s >= 5 ? ['おしい', 'var(--ink)'] : ['もう一歩', 'var(--coral)'];
function keyBox() {
  return `<div class="cokey"><b>採点に使う Claude の APIキー</b>
    <input id="waKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…" value="${esc(getKey())}">
    <div class="row"><button class="pri" id="waKeySave">保存</button>${getKey() ? '<button id="waKeyClose">閉じる</button>' : ''}</div>
    <p>翻訳・英会話タブと共通のキーです。APIを使うのは「採点する」を押したときだけで、問題と模範解答はキーなしで使えます。</p></div>`;
}
function render() {
  $('waLv').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === H.lv)));
  $('waStat').textContent = H.n ? `採点 ${H.n}回・平均 ${(H.sum / H.n).toFixed(1)}点` : '10点満点で採点';
  if (!H.cur || !byId.has(H.cur)) { H.cur = nextQ(); st = null; save(); }
  const q = byId.get(H.cur);
  let h = '';
  if (!q) {
    h = `<div class="wacard"><p>${H.lv === 'k' ? 'まだ「覚えた」単語がありません。単語タブで覚えると、その単語を使う問題が出ます。' : '問題がありません。'}</p></div>`;
    $('waOut').innerHTML = h; bind(); return;
  }
  const w = q.pt ? null : W[q.i];
  const done = st && st.mode;
  const pts = H.lv === '0' || H.lv === 'g' ? PTS(H.lv) : null, cpt = (H.pt && H.pt[H.lv]) || '';
  const hintHTML = q.pt ? `<span class="hw"><b>${esc(q.pt)}</b>：${esc(q.tip)}</span>` : `<span class="hw">使う単語：<b lang="en">${esc(w[0])}</b> ${esc(w[2].split('；')[0])}</span>`;
  h += `<div class="wacard">
    ${pts ? `<select id="waPt" class="wapt" aria-label="文法の項目"><option value="">すべての文法項目(${pts.length})</option>${pts.map(p => `<option${p === cpt ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select>` : ''}
    <div class="watop"><span>${LVN[q.lv] || ''}・${q.pt ? esc(q.pt) : q.id[0] === 'e' ? '入試レベル' : '例文'}</span><span class="wanav"><button class="back" id="waPrev"${H.back.length ? '' : ' disabled'}>← 前の問題</button><button class="back" id="waSkip">${H.fwd.length ? '次の問題 →' : '別の問題'}</button></span></div>
    <div class="waq">${esc(q.ja)}</div>
    <div class="wahint">${hint || done ? hintHTML : `<button id="waHint">ヒント(${q.pt ? '文法のポイント' : '使う単語'})</button>`}</div>
    <textarea id="waIn" lang="en" autocapitalize="sentences" autocorrect="off" spellcheck="false" placeholder="英語で書いてみよう" aria-label="英語の答え"${done || busy ? ' disabled' : ''}>${esc(draft)}</textarea>
    ${done ? '' : `<div class="waact"><button id="waModel">答えを見る</button><button class="pri" id="waGo"${busy ? ' disabled' : ''}>${busy ? '採点中…' : '採点する'}</button></div>`}
  </div>`;
  if (err) h += `<div class="waerr">${esc(err)}</div>`;
  if (showKey || (err && !getKey())) h += keyBox();
  if (done) {
    const g = st.mode === 'graded' ? st.g : null;
    if (g) for (const k of ['fixes', 'grammar', 'words', 'typos']) g[k] = g[k] || [];
    // 1. 答え
    h += `<div class="wacard wares"><div class="wasec">① 答え</div>
      <div class="waen" lang="en"><span>${esc(q.en)}</span><button class="wasay" data-say="${esc(q.en)}" aria-label="読み上げ">${SPK}</button></div>
      <p class="wanote">これは一例です。意味が合っていて文法が正しければ、ほかの書き方でも正解です。</p>`;
    if (g) {
      const [vd, c] = verdict(g.score), same = g.corrected.trim() === st.ans.trim();
      // 2. 添削
      h += `<div class="wasec">② あなたの答えの添削</div>
        <div class="wasc"><span class="num">${g.score}<small> / 10</small></span><span class="vd" style="color:${c}">${vd}</span></div>
        <div class="wamine" lang="en">${esc(st.ans)}</div>
        ${same ? '<p class="wanote">直すところはありません。</p>' : `<div class="walb">直すと</div><div class="waen wadiff" lang="en"><span>${diff(st.ans, g.corrected)}</span><button class="wasay" data-say="${esc(g.corrected)}" aria-label="読み上げ">${SPK}</button></div>`}
        ${g.fixes.length ? '<ul class="wafix">' + g.fixes.map(f => `<li><b lang="en">${esc(f.from || '(なし)')} → ${esc(f.to || '(削除)')}</b><br>${esc(f.why)}</li>`).join('') + '</ul>' : ''}
        ${g.good ? `<div class="wagood">${esc(g.good)}</div>` : ''}`;
      // 3. 文法の解説
      if (g.grammar.length) h += '<div class="wasec">③ 文法の解説</div>' + g.grammar.map(x => `<div class="wagr"><b>${esc(x.title)}</b><p>${esc(x.text)}</p></div>`).join('');
      // 4. 単語の解説
      if (g.words.length) h += '<div class="wasec">④ 単語の解説</div><ul class="wawd">' + g.words.map(x => `<li><button class="wasay sm" data-say="${esc(x.en)}" aria-label="読み上げ">${SPK}</button><div><b lang="en">${esc(x.en)}</b> <span>${esc(x.ja)}</span>${x.note ? `<small>${esc(x.note)}</small>` : ''}</div></li>`).join('') + '</ul>';
      // 5. 誤字脱字
      h += '<div class="wasec">⑤ 誤字・脱字</div>' + (g.typos.length ? '<ul class="wafix">' + g.typos.map(x => `<li><span class="tk">${esc(x.kind)}</span><b lang="en"><del>${esc(x.from || '(なし)')}</del> → ${esc(x.to)}</b></li>`).join('') + '</ul>' : '<p class="wanote">誤字・脱字はありませんでした ✓</p>');
    } else {
      if (q.pt) h += `<div class="wasec">文法のポイント</div><div class="wagr"><b>${esc(q.pt)}</b><p>${esc(q.tip)}</p></div>`;
      if (st.ans) h += `<div class="wasec">あなたの答え(採点なし)</div><div class="wamine" lang="en">${esc(st.ans)}</div>`;
    }
    // 質問
    const qa = st.qa || [];
    h += `<div class="wasec">💬 質問する<small>「なんでこうなるの？」など、この問題について聞けます</small></div>
      <div class="waqa" id="waQa">${qa.map(m => `<div class="${m.r === 'u' ? 'qu' : 'qa'}">${esc(m.t).replace(/\n/g, '<br>')}</div>`).join('')}${qbusy ? '<div class="qa typing"><i></i><i></i><i></i></div>' : ''}</div>
      ${qerr ? `<div class="waerr">${esc(qerr)}</div>` : ''}
      ${qa.length >= 20 ? '<p class="wanote">この問題での質問はここまでです。</p>' : `<div class="waqin"><textarea id="waQ" rows="2" placeholder="例：なぜ to が必要なの？" aria-label="質問">${esc(qdraft)}</textarea><button class="pri" id="waAsk"${qbusy ? ' disabled' : ''}>送る</button></div>`}
      <div class="waact"><button id="waRetry">もう一度書く</button><button class="hot" id="waNext">次の問題</button></div></div>`;
  }
  if (H.list.length) h += `<div class="walb">これまでの答案<button id="waClr">消す</button></div>` + H.list.slice(0, 20).map((r, k) => `<button class="waold" data-k="${k}"><span>${esc(r.ja)}<i>${r.s}点</i></span><b>${esc(r.c)}</b></button>`).join('');
  else if (!done) h += '<p class="wanote">日本語の文を英語で書いて「採点する」を押すと、AIが10点満点で採点して、どこをどう直せばいいか教えてくれます。<br>「答えを見る」はAPIを使わずに模範解答を表示します。</p>';
  $('waOut').innerHTML = h;
  bind();
}
function bind() {
  const o = $('waOut');
  o.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(b.dataset.say));
  const inp = $('waIn');
  if (inp) inp.oninput = () => { draft = inp.value; };
  if ($('waHint')) $('waHint').onclick = () => { hint = true; render(); $('waIn').focus({preventScroll: true}); };
  if ($('waSkip')) $('waSkip').onclick = () => next();
  if ($('waPrev')) $('waPrev').onclick = prev;
  if ($('waModel')) $('waModel').onclick = () => { st = {mode: 'model', ans: draft.trim()}; if (st.ans) CAL.bump('s'); err = ''; render(); };
  if ($('waPt')) $('waPt').onchange = () => { H.pt = H.pt || {}; H.pt[H.lv] = $('waPt').value; next(true); };
  if ($('waGo')) $('waGo').onclick = go;
  if ($('waNext')) $('waNext').onclick = () => next();
  if ($('waQ')) $('waQ').oninput = () => { qdraft = $('waQ').value; };
  if ($('waAsk')) $('waAsk').onclick = ask;
  if ($('waRetry')) $('waRetry').onclick = () => { st = null; err = ''; render(); $('waIn').focus(); };
  if ($('waClr')) $('waClr').onclick = () => { if (confirm('これまでの答案を消しますか？(平均点もリセットされます)')) { H.list = []; H.n = 0; H.sum = 0; save(); render(); } };
  o.querySelectorAll('.waold').forEach(b => b.onclick = () => {
    const r = H.list[Number(b.dataset.k)];
    alert(`${r.ja}\n\nあなたの答え：${r.a}\n直した答え：${r.c}\n模範解答：${r.m}`);
  });
  if ($('waKeySave')) $('waKeySave').onclick = () => { const k = $('waKey').value.trim(); if (!k) return; setKey(k); showKey = false; err = ''; render(); };
  if ($('waKey')) $('waKey').oninput = () => { const k = $('waKey').value.trim(); if (k.startsWith('sk-ant-')) setKey(k); };
  if ($('waKeyClose')) $('waKeyClose').onclick = () => { showKey = false; render(); };
}
// 前の問題に戻れるように、解いた問題を書きかけ・採点結果ごと覚えておく(最大30問)
const snap = () => ({id: H.cur, st, draft, hint});
function show(x) { H.cur = x.id; st = x.st || null; draft = x.draft || ''; hint = !!x.hint; err = ''; qerr = ''; qdraft = ''; save(); render(); window.scrollTo({top: 0}); }
async function ask() {
  const t = qdraft.trim();
  if (!t || qbusy || !st) return;
  if (!getKey()) { qerr = '質問にはAPIキーが必要です。'; showKey = true; render(); return; }
  const q = byId.get(H.cur), me = st;
  me.qa = me.qa || [];
  me.qa.push({r: 'u', t: t.slice(0, 500)});
  qdraft = ''; qbusy = true; qerr = ''; render();
  $('waQa').scrollIntoView({block: 'end', behavior: 'smooth'});
  try { me.qa.push({r: 'a', t: await askQ(q, me)}); }
  catch (e) { me.qa.pop(); qdraft = t; qerr = e.message || String(e); }
  qbusy = false;
  if (st === me) { render(); const a = $('waQa').lastElementChild; if (a) a.scrollIntoView({block: 'start', behavior: 'smooth'}); }
}
function next(fresh) {
  if (H.cur) H.back = [...H.back, snap()].slice(-30);
  if (fresh) H.fwd = [];
  if (H.fwd.length) { show(H.fwd.pop()); return; }
  show({id: nextQ()});
}
function prev() {
  if (!H.back.length) return;
  H.fwd = [...H.fwd, snap()];
  show(H.back.pop());
}
async function go() {
  const ans = draft.trim();
  if (busy) return;
  if (!ans) { err = '英語を書いてから「採点する」を押してください。'; render(); return; }
  if (!getKey()) { err = '採点にはAPIキーが必要です。下に入れてください(「答えを見る」はキーなしで使えます)。'; showKey = true; render(); return; }
  const q = byId.get(H.cur);
  busy = true; err = ''; render();
  try {
    const g = await grade(q, ans.slice(0, 600));
    st = {mode: 'graded', ans, g};
    H.n++; H.sum += g.score;
    CAL.bump('s');
    H.list = [{ja: q.ja, a: ans, c: g.corrected, m: q.en, s: g.score}, ...H.list].slice(0, 50);
    save();
  } catch (e) { err = e.message || String(e); }
  busy = false; render();
}
$('waStat').onclick = () => CAL.open();
$('waLv').querySelectorAll('button').forEach(b => b.onclick = () => { if (H.lv === b.dataset.l) return; H.lv = b.dataset.l; next(true); });
render();
}

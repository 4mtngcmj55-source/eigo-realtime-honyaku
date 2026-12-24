// 文法を学ぶ(インプット)。gramlesson.js の教材(導入・形・使い方と例文・よくある間違い・まとめ・確認テスト)と、
// grammar.js の例文を使った並べかえで学ぶ。APIは使わない。記録は localStorage(gram1)にだけ保存する。
'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
const LES = window.GLES || {};

// 文法項目の一覧(grammar.js の順番 = 学ぶ順番)
const PT = [], byPt = new Map();
(window.GRAM || []).forEach(g => {
  let p = byPt.get(g[1]);
  if (!p) { p = {name: g[1], lv: g[0] === 0 ? 0 : 4, tip: g[2], ex: []}; byPt.set(g[1], p); PT.push(p); }
  p.ex.push({ja: g[3], en: g[4]});
});
const GROUPS = [[0, '習得', '品詞・基本文法'], [4, '文法', '高校・入試']];
const PASS = .8;   // 確認テストでこれ以上とれたら「わかった」

// d: わかった / t: 確認テストの最高点(正解数/問題数) / w: まちがえた問題(項目#番号)
let S = {d: {}, last: '', t: {}, w: []};
try { const v = JSON.parse(localStorage.getItem('gram1') || 'null'); if (v && typeof v === 'object') S = Object.assign(S, v); } catch {}
S.t = S.t || {}; S.w = (S.w || []).filter(k => { const [n, i] = k.split('#'); return LES[n] && LES[n].quiz[i]; });
const save = () => { try { localStorage.setItem('gram1', JSON.stringify(S)); } catch {} };

// ---------- 読み上げ・効果音 ----------
let voice = null;
function pickVoice() {
  const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  const en = vs.filter(v => /^en[-_]US/i.test(v.lang));
  voice = en.find(v => /Samantha|Google US English|Aria|Jenny|Ava|Allison/i.test(v.name)) || en[0] || vs.find(v => /^en/i.test(v.lang)) || null;
}
if (window.speechSynthesis) { pickVoice(); speechSynthesis.addEventListener('voiceschanged', pickVoice); }
function say(t) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; if (voice) u.voice = voice; u.rate = 0.9;
  speechSynthesis.speak(u);
}
const se = k => { try { window.SFX && SFX.se(k); } catch {} };
const bump = () => { try { CAL.bump('q'); } catch {} };
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// × の文の「(…のつもり)」などの補足は、読み上げない
const enOnly = s => s.replace(/[(（][^)）]*[)）]/g, '').trim();
const exRow = (en, ja, k) => `<div class="grex"><button class="wasay" data-say="${esc(en)}" aria-label="読み上げ">${SPK}</button><div><p lang="en">${esc(en)}</p><button class="grja${showJa ? ' on' : ''}" data-ja="${esc(ja)}">${showJa ? esc(ja) : 'タップで訳'}</button></div></div>`;

// ---------- 画面 ----------
let view = 'list', cur = null, showJa = false, Z = null, T = null;   // Z: 並べかえ T: 確認テスト
const out = () => $('grOut');
function stat() {
  const n = PT.filter(p => S.d[p.name]).length;
  $('grStat').textContent = `わかった ${n}/${PT.length}`;
}
const score = name => { const t = S.t[name]; return t ? t.split('/').map(Number) : null; };
function list() {
  view = 'list'; cur = null; Z = null; T = null; stat();
  const next = PT.find(p => !S.d[p.name]);
  let h = `<p class="grlead">1つの項目は「解説 → 確認テスト → 並べかえ → 日本語で説明 → 英文を書く(AI採点) → 和英・日訳」の順に進みます。確認テストで${PASS * 100}%以上とれたら「わかった ✓」になります。</p>
    <div class="grtopact">${next ? `<button class="pri" id="grGoNext">${S.last && byPt.has(S.last) && !S.d[S.last] ? '続きから' : '次の項目へ'}：${esc((S.last && byPt.has(S.last) && !S.d[S.last] ? S.last : next.name).replace(/\(.*$/, ''))}</button>` : '<p class="grres gok">全項目「わかった」になりました 🎉</p>'}
    ${S.w.length ? `<button class="hot" id="grRev">まちがえた問題を復習(${S.w.length}問)</button>` : ''}</div>`;
  for (const [lv, t, sub] of GROUPS) {
    const ps = PT.filter(p => p.lv === lv), n = ps.filter(p => S.d[p.name]).length;
    h += `<div class="grgh"><b>${t}</b><small>${sub}</small><span>${n}/${ps.length}</span></div><div class="grlist">`;
    h += ps.map((p, i) => { const sc = score(p.name); return `<button class="gritem${S.d[p.name] ? ' gok' : ''}${S.last === p.name ? ' last' : ''}" data-p="${esc(p.name)}"><em>${i + 1}</em><span>${esc(p.name)}</span>${sc ? `<small>${sc[0]}/${sc[1]}</small>` : ''}${S.ex && S.ex[p.name] && S.ex[p.name][0] ? `<small class="m${MARK.indexOf(S.ex[p.name][0].m)}">📝${S.ex[p.name][0].m}</small>` : ''}${S.wr && S.wr[p.name] && S.wr[p.name][0] ? `<small class="m${MARK.indexOf(S.wr[p.name][0].m)}">✍${S.wr[p.name][0].m}</small>` : ''}<i>${S.d[p.name] ? '✓' : '›'}</i></button>`; }).join('');
    h += '</div>';
  }
  out().innerHTML = h;
  out().querySelectorAll('[data-p]').forEach(b => b.onclick = () => open(b.dataset.p));
  if ($('grGoNext')) $('grGoNext').onclick = () => open(S.last && byPt.has(S.last) && !S.d[S.last] ? S.last : next.name);
  if ($('grRev')) $('grRev').onclick = review;
  const l = out().querySelector('.gritem.last'); if (l) l.scrollIntoView({block: 'center'});
}

// ---------- 項目のページ ----------
function lessonHTML(p) {
  const L = LES[p.name];
  if (!L) return `<div class="grcard"><div class="grsec">ポイント</div><p class="grtip">${esc(p.tip)}</p></div>`;
  let h = `<div class="grcard" id="grS1"><div class="grstep">① 解説</div>
    ${L.intro.map(x => `<p class="grintro">${esc(x)}</p>`).join('')}
    ${L.tables.map(t => `<div class="grsec">${esc(t.h)}</div><div class="grtbl">${t.r.map(r => `<div><b>${esc(r[0])}</b><span>${esc(r[1])}</span></div>`).join('')}</div>`).join('')}
  </div>`;
  h += L.uses.map((u, k) => `<div class="grcard"><div class="grsec grrow"><span>使い方 ${k + 1}</span>${k === 0 ? `<button id="grJa">${showJa ? '訳をかくす' : '訳を全部見る'}</button>` : ''}</div>
    <h3 class="gruse">${esc(u.h)}</h3>
    ${u.p.map(x => `<p class="grtxt">${esc(x)}</p>`).join('')}
    ${u.ex.map(e => exRow(e[0], e[1])).join('')}
    ${u.tip.map(x => `<p class="grtipbox">💡 ${esc(x)}</p>`).join('')}
  </div>`).join('');
  h += `<div class="grcard"><div class="grsec">よくある間違い</div>
    ${L.miss.map(m => `<div class="grmiss"><span class="x">× ${esc(m[0])}</span><span class="o">○ ${esc(m[1])}<button class="wasay sm" data-say="${esc(enOnly(m[1]))}" aria-label="読み上げ">${SPK}</button></span><span class="why">${esc(m[2])}</span></div>`).join('')}
  </div>
  <div class="grcard grsum"><div class="grsec">まとめ</div><p>${esc(L.sum)}</p></div>`;
  return h;
}
function open(name, keep) {
  const p = byPt.get(name); if (!p) return list();
  view = 'pt'; cur = p; S.last = name; save();
  if (!keep) { showJa = false; Z = null; T = null; E = {text: '', res: null, show: false, busy: false, err: '', key: false}; W = {text: '', ja: '', busy: false, err: '', res: null, showKey: false, topic: TOPICS[Math.random() * TOPICS.length | 0]}; }
  const lvN = p.lv === 0 ? '習得' : '文法';
  const ps = PT.filter(x => x.lv === p.lv), i = ps.indexOf(p), sc = score(name), L = LES[name];
  let h = `<div class="grtop"><button class="back" id="grBack">← 一覧</button><span>${lvN} ${i + 1}/${ps.length}</span></div>
  <div class="grhead"><h2>${esc(p.name)}</h2>
    <div class="grsteps"><a href="#grS1">① 解説</a>${L ? '<a href="#grT">② 確認テスト</a>' : ''}<a href="#grQz">③ 並べかえ</a>${L ? '<a href="#grEx">④ 日本語で説明</a>' : ''}<a href="#grWr">⑤ 英文を書く</a><a href="#grW">⑥ 和英・日訳</a></div>
    <p class="grstat2">${S.d[name] ? '<b class="gok">✓ わかった</b>' : ''}${sc ? `確認テスト最高 ${sc[0]}/${sc[1]}` : 'まだテストしていません'}</p></div>
  ${lessonHTML(p)}
  ${L ? `<div class="grcard" id="grT">${testHTML()}</div>` : ''}
  <div class="grcard" id="grQz">${quiz()}</div>
  ${L ? `<div class="grcard" id="grEx">${exHTML()}</div>` : ''}
  <div class="grcard" id="grWr">${writeHTML()}</div>
  <div class="grcard" id="grW"><div class="grstep">⑥ 和英・日訳で練習(アウトプット)</div>
    <p class="grlead">この項目の文を、和英・日訳で自分で書いてみよう。APIキーがあればAIが新しい問題を作ります。</p>
    <div class="gract"><button data-go="vWa">和英で練習</button><button data-go="vJa">日訳で練習</button></div>
    <button class="grdone${S.d[name] ? ' on' : ''}" id="grDone">${S.d[name] ? '✓ わかった' : 'わかった！にする'}</button>
  </div>
  <div class="grnav"><button class="back" id="grPrev"${i > 0 ? '' : ' disabled'}>← 前の項目</button><button class="back" id="grNext"${i < ps.length - 1 ? '' : ' disabled'}>次の項目 →</button></div>`;
  out().innerHTML = h;
  if (!keep) scrollTo(0, 0);
  bind(ps, i);
}

// ---------- 確認テスト(4択)。項目のテストと、まちがえた問題の復習で共通 ----------
function startTest(items, mode) {
  T = {items: items.map(([n, i]) => ({n, i, o: shuf([LES[n].quiz[i].a, ...LES[n].quiz[i].d])})), k: 0, ok: 0, pick: null, mode};
}
function testHTML() {
  const rev = T && T.mode === 'rev';
  if (!T) {
    const n = LES[cur.name].quiz.length;
    return `<div class="grstep">② 確認テスト</div><p class="grlead">( ) に入るものを4つから選ぼう(${n}問)。1問ごとに解説が出ます。${Math.ceil(n * PASS)}問以上正解で「わかった」になります。</p><button class="pri grstart" id="grTs">テストをはじめる</button>`;
  }
  if (T.k >= T.items.length) {
    const n = T.items.length, pass = T.ok >= Math.ceil(n * PASS);
    if (rev) return `<div class="grstep">復習 結果</div><p class="grres ${T.ok === n ? 'gok' : ''}">${n}問中 ${T.ok}問正解${T.ok === n ? ' 🎉' : ''}</p>
      <p class="grlead">${S.w.length ? `まちがえた問題はあと ${S.w.length}問です。` : 'まちがえた問題はすべて復習できました。'}</p>
      <div class="gract">${S.w.length ? '<button class="pri" id="grRevAgain">続けて復習</button>' : ''}<button id="grBack2">一覧へ</button></div>`;
    return `<div class="grstep">② 確認テスト 結果</div><p class="grres ${pass ? 'gok' : 'gng'}">${n}問中 ${T.ok}問正解${pass ? ' 🎉' : ''}</p>
      <p class="grlead">${pass ? '合格！「わかった ✓」になりました。次は並べかえで語順を確かめよう。' : 'もう少し！上の解説をもう一度読んでから、再挑戦しよう。まちがえた問題は一覧の「復習」でも出ます。'}</p>
      <button class="pri grstart" id="grTs">もう一度テストする</button>`;
  }
  const it = T.items[T.k], Q = LES[it.n].quiz[it.i], done = T.pick != null;
  const blank = done ? `<b class="grfill ${T.pick === Q.a ? 'gok' : 'gng'}">${esc(Q.a)}</b>` : '<span class="grblank">　　　</span>';
  const sent = esc(Q.q).replace('( )', blank);
  let h = `<div class="grstep grrow"><span>${rev ? '復習' : '② 確認テスト'} ${T.k + 1}/${T.items.length}</span><span class="grscore">○ ${T.ok}</span></div>
    ${rev ? `<p class="grfrom">${esc(it.n)}</p>` : ''}
    <p class="grtq" lang="en">${sent}</p>
    <div class="gropts" lang="en">${it.o.map(o => `<button data-o="${esc(o)}"${done ? ' disabled' : ''} class="${done && o === Q.a ? 'right' : done && o === T.pick ? 'wrong' : ''}">${esc(o)}</button>`).join('')}</div>`;
  if (done) {
    const ok = T.pick === Q.a, full = Q.q.includes('=') ? '' : Q.q.replace('( )', Q.a);
    h += `<div class="grexp ${ok ? 'gok' : 'gng'}"><b>${ok ? '○ 正解' : '× ざんねん'}</b>${full ? `<button class="wasay sm" data-say="${esc(full)}" aria-label="読み上げ">${SPK}</button>` : ''}<p>${esc(Q.e)}</p></div>
      <button class="hot grstart" id="grTn">${T.k + 1 < T.items.length ? '次の問題' : '結果を見る'}</button>`;
  }
  return h;
}
function answer(o) {
  const it = T.items[T.k], Q = LES[it.n].quiz[it.i], key = it.n + '#' + it.i, ok = o === Q.a;
  T.pick = o; bump(); se(ok ? 'ok' : 'ng');
  if (ok) { T.ok++; if (T.mode === 'rev') S.w = S.w.filter(k => k !== key); }
  else if (!S.w.includes(key)) S.w.push(key);
  save();
}
function endTest() {
  if (T.mode !== 'pt') return;
  const n = T.items.length, b = score(cur.name);
  if (!b || T.ok > b[0]) S.t[cur.name] = T.ok + '/' + n;
  if (T.ok >= Math.ceil(n * PASS)) {
    if (!S.d[cur.name]) S.d[cur.name] = 1;
    se('win'); try { window.SFX && SFX.confetti(); } catch {}
  }
  save(); stat();
}
function redrawT() {
  const b = $('grT'); if (!b) return;
  b.innerHTML = testHTML(); bindT();
  if (view === 'pt') { const d = $('grDone'); if (d) { d.classList.toggle('on', !!S.d[cur.name]); d.textContent = S.d[cur.name] ? '✓ わかった' : 'わかった！にする'; } }
}
function bindT() {
  const b = $('grT'); if (!b) return;
  b.querySelectorAll('[data-say]').forEach(x => x.onclick = () => say(x.dataset.say));
  if ($('grTs')) $('grTs').onclick = () => { startTest(LES[cur.name].quiz.map((q, i) => [cur.name, i]), 'pt'); redrawT(); b.scrollIntoView({block: 'start', behavior: 'smooth'}); };
  b.querySelectorAll('[data-o]').forEach(x => x.onclick = () => { if (T.pick == null) { answer(x.dataset.o); redrawT(); } });
  if ($('grTn')) $('grTn').onclick = () => { T.k++; T.pick = null; if (T.k >= T.items.length) endTest(); redrawT(); };
  if ($('grRevAgain')) $('grRevAgain').onclick = review;
  if ($('grBack2')) $('grBack2').onclick = list;
}
// まちがえた問題の復習(最大10問・ばらばらの順番)
function review() {
  if (!S.w.length) return list();
  view = 'rev'; cur = null; Z = null;
  startTest(shuf(S.w).slice(0, 10).map(k => { const [n, i] = k.split('#'); return [n, Number(i)]; }), 'rev');
  out().innerHTML = `<div class="grtop"><button class="back" id="grBack">← 一覧</button><span>まちがえた問題の復習</span></div><div class="grcard" id="grT"></div>`;
  $('grBack').onclick = list;
  scrollTo(0, 0); redrawT();
}

// ---------- 並べかえ(grammar.js の例文) ----------
const words = s => s.split(/\s+/).filter(Boolean);
function newQuiz() {
  Z = {xs: shuf(cur.ex).slice(0, 3), k: 0, ok: 0, pick: [], res: null};
  dealQ();
}
function dealQ() {
  const w = words(Z.xs[Z.k].en);
  let o = shuf(w.map((t, i) => i));
  for (let n = 0; n < 5 && o.every((v, i) => v === i) && w.length > 1; n++) o = shuf(o);
  Z.order = o; Z.pick = []; Z.res = null;
}
function quiz() {
  if (!Z) return `<div class="grstep">③ 並べかえ</div><p class="grlead">日本語に合うように英単語を並べて、語順を確かめよう(${Math.min(3, cur.ex.length)}問)。</p><button class="pri grstart" id="grQs">はじめる</button>`;
  if (Z.k >= Z.xs.length) {
    const all = Z.ok === Z.xs.length;
    return `<div class="grstep">③ 並べかえ 結果</div><p class="grres ${all ? 'gok' : ''}">${Z.xs.length}問中 ${Z.ok}問正解${all ? ' 🎉' : ''}</p>
      <p class="grlead">${all ? '語順もばっちり！最後に和英・日訳で書いてみよう。' : 'もう一度やると、ちがう文・ちがう順番で出ます。'}</p>
      <button class="pri grstart" id="grQs">もう一度</button>`;
  }
  const x = Z.xs[Z.k], w = words(x.en), used = new Set(Z.pick);
  let h = `<div class="grstep grrow"><span>③ 並べかえ ${Z.k + 1}/${Z.xs.length}</span><button id="grQr"${Z.pick.length && !Z.res ? '' : ' disabled'}>1つ戻す</button></div>
    <p class="grqja">${esc(x.ja)}</p>
    <div class="grans" lang="en">${Z.pick.map(i => `<span>${esc(w[i])}</span>`).join(' ') || '<em>下の単語をタップ</em>'}</div>`;
  if (Z.res) {
    h += `<p class="grres ${Z.res === 'ok' ? 'gok' : 'gng'}">${Z.res === 'ok' ? '正解！' : 'ざんねん'}</p>
      ${Z.res === 'ok' ? '' : `<p class="grcorr" lang="en">${esc(x.en)}</p>`}
      <button class="hot grstart" id="grQn">${Z.k + 1 < Z.xs.length ? '次へ' : '結果を見る'}</button>`;
  } else h += `<div class="grchips" lang="en">${Z.order.map(i => `<button data-w="${i}"${used.has(i) ? ' disabled' : ''}>${esc(w[i])}</button>`).join('')}</div>`;
  return h;
}
function redrawQ() { const b = $('grQz'); if (!b) return; b.innerHTML = quiz(); bindQ(); }
function bindQ() {
  const b = $('grQz'); if (!b) return;
  if ($('grQs')) $('grQs').onclick = () => { newQuiz(); redrawQ(); };
  if ($('grQr')) $('grQr').onclick = () => { Z.pick.pop(); redrawQ(); };
  if ($('grQn')) $('grQn').onclick = () => { Z.k++; if (Z.k < Z.xs.length) dealQ(); else if (Z.ok === Z.xs.length) { se('win'); try { window.SFX && SFX.confetti(); } catch {} } redrawQ(); };
  b.querySelectorAll('[data-w]').forEach(c => c.onclick = () => {
    Z.pick.push(Number(c.dataset.w));
    const w = words(Z.xs[Z.k].en);
    if (Z.pick.length === w.length) {
      // 同じ単語が2回ある文でも、並んだ文字が同じなら正解
      const ok = Z.pick.map(i => w[i]).join(' ') === w.join(' ');
      Z.res = ok ? 'ok' : 'ng'; if (ok) Z.ok++;
      se(ok ? 'ok' : 'ng'); bump();
    }
    redrawQ();
  });
}

// ---------- 自分で文を書いて、AIに採点してもらう(APIを使うのはここだけ) ----------
const MODEL = 'claude-sonnet-5-5';
const getKey = () => { try { return localStorage.getItem('ckey') || ''; } catch { return ''; } };
const setKey = k => { try { localStorage.setItem('ckey', k); } catch {} };
const MARK = ['◎', '○', '△', '×'];
const MARKN = {'◎': '文法を正しく使えている', '○': 'ほぼOK(小さなミス)', '△': '直しが必要', '×': 'この文法が使えていない'};
const WSCHEMA = {
  type: 'object', additionalProperties: false, required: ['overall', 'summary', 'sentences', 'review', 'next'],
  properties: {
    overall: {type: 'string', enum: MARK, description: 'Overall mark for how well the student used the target grammar point: ◎ correct and natural, ○ target grammar right but small slips elsewhere, △ target grammar attempted but with an error, × target grammar not used or not understood.'},
    summary: {type: 'string', description: 'In simple Japanese, 1-2 short sentences (max ~70 characters): how well the student understands this grammar point, starting with what they did well.'},
    sentences: {type: 'array', description: "One entry per sentence the student wrote, in order.", items: {
      type: 'object', additionalProperties: false, required: ['original', 'corrected', 'uses_target', 'mark', 'comment', 'better'],
      properties: {
        original: {type: 'string', description: 'The sentence exactly as the student wrote it.'},
        corrected: {type: 'string', description: "The student's sentence with the fewest changes needed to make it correct (spelling included). Same as original if already correct."},
        uses_target: {type: 'boolean', description: 'True if the sentence uses the target grammar point (correctly or not).'},
        mark: {type: 'string', enum: MARK, description: 'Mark for this sentence, same scale as overall.'},
        comment: {type: 'string', description: 'In simple Japanese, max ~60 characters: the key point about this sentence. If there is a mistake, say what was wrong and why, focusing on the target grammar point first.'},
        better: {type: 'string', description: 'A more natural or more advanced English version using the target grammar point, or empty string if the corrected sentence is already natural.'}}}},
    review: {type: 'string', description: 'In simple Japanese, max ~60 characters: the one thing to review about this grammar point, or empty string if nothing.'},
    next: {type: 'string', description: 'In Japanese: one short idea for the next sentence the student could write to practice this grammar point (a topic or a Japanese sentence to express), max ~40 characters.'}
  }
};
const WSYS = [
  'You are a kind, careful English teacher for a Japanese high school student who is studying one grammar point at a time.',
  'The student wrote their own English sentences to practice the target grammar point. Grade how well they understand and use that grammar point.',
  'Read each sentence carefully and understand what the student wants to say. If the student wrote what they wanted to say in Japanese, use it to judge the meaning.',
  'Check the target grammar point first (form, word order, tense, choice of words that the point is about), then other grammar and spelling.',
  'In corrected, keep the student\'s own words and ideas and change as little as possible. A sentence that is correct but does not use the target grammar point gets ×, and say in comment how to use the point.',
  'Ignore capitalization at the start and a missing final period. Do not penalize simple vocabulary.',
  'Be brief and encouraging. Write every explanation in simple, kind Japanese.'
].join('\n');
async function callAPI(body) {
  const key = getKey();
  if (!key) throw new Error('APIキーが入っていません。');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true'},
    body: JSON.stringify(Object.assign({model: MODEL, thinking: {type: 'between_tools'}}, body))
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
function unitInfo(p) {
  const L = LES[p.name];
  let s = `Target grammar point: ${p.name}\nKey point (Japanese): ${p.tip}\n`;
  if (L) {
    s += `Summary (Japanese): ${L.sum}\n`;
    for (const t of L.tables) s += t.h + ': ' + t.r.map(r => r[0] + ' = ' + r[1]).join(' / ') + '\n';
    s += 'Usages: ' + L.uses.map(u => u.h).join(' / ') + '\n';
  }
  return s;
}
async function gradeWrite(p, text, ja) {
  const t = await callAPI({max_tokens: 1800, output_config: {format: {type: 'json_schema', schema: WSCHEMA}}, system: WSYS,
    messages: [{role: 'user', content: unitInfo(p) + `\nWhat the student wanted to say (Japanese, optional): ${ja || '(not given)'}\n\nThe student's English:\n${text}`}]});
  let o;
  try { o = JSON.parse(t); } catch { throw new Error('結果を読み取れませんでした。もう一度押してください。'); }
  if (!MARK.includes(o.overall)) o.overall = '△';
  o.sentences = Array.isArray(o.sentences) ? o.sentences : [];
  return o;
}
// 書いた文 → 直した文 を単語ごとに比べて色をつける
function diff(a, b) {
  const tok = t => t.replace(/([.,!?;:])(?=[A-Za-z])/g, '$1 ').split(/\s+/).filter(Boolean);
  const x = tok(a), y = tok(b), nz = t => t.toLowerCase().replace(/[.,!?;:"]+$/, ''), eq = (i, j) => nz(x[i]) === nz(y[j]);
  const n = x.length, m = y.length, D = Array.from({length: n + 1}, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i][j] = eq(i, j) ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]);
  const r = []; let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && eq(i, j)) { r.push(esc(y[j])); i++; j++; }
    else if (i < n && (j >= m || D[i + 1][j] >= D[i][j + 1])) { r.push('<del>' + esc(x[i]) + '</del>'); i++; }
    else { r.push('<ins>' + esc(y[j]) + '</ins>'); j++; }
  }
  return r.join(' ');
}
const TOPICS = ['自分の学校', '家族', '週末にしたこと', '好きな食べ物', '将来の夢', '部活動', '最近うれしかったこと', '旅行', '友だち', '天気', '好きな音楽・映画', '朝の過ごし方'];
let W = {text: '', ja: '', busy: false, err: '', res: null, showKey: false, topic: ''};
function writeHTML() {
  const p = cur, past = (S.wr && S.wr[p.name]) || [];
  let h = `<div class="grstep">⑤ 英文を書く(AI採点)</div>
    <p class="grlead">「${esc(p.name)}」を使って、自分の言葉で英文を1〜3文書こう。AIが文法を正しく使えているかを ◎○△× で採点し、直し方を教えてくれます。</p>
    <p class="grtopic">お題の例:<b>${esc(W.topic || TOPICS[0])}</b><button id="grTopic">別のお題</button></p>
    <textarea id="grWt" lang="en" rows="4" autocapitalize="sentences" autocorrect="off" spellcheck="false" placeholder="英文を書こう(1行に1文)" aria-label="英文"${W.busy ? ' disabled' : ''}>${esc(W.text)}</textarea>
    <input id="grWj" placeholder="言いたかったこと(日本語・書かなくてもOK)" aria-label="言いたかったこと(日本語)" value="${esc(W.ja)}"${W.busy ? ' disabled' : ''}>
    <button class="pri grstart" id="grWgo"${W.busy ? ' disabled' : ''}>${W.busy ? 'AIが採点しています…' : 'AIに採点してもらう'}</button>`;
  if (W.err) h += `<div class="waerr">${esc(W.err)}</div>`;
  if (W.showKey || (W.err && !getKey())) h += `<div class="cokey"><b>採点に使う Claude の APIキー</b>
    <input id="grKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…" value="${esc(getKey())}">
    <div class="row"><button class="pri" id="grKeySave">保存</button></div>
    <p>翻訳・英会話・和英と共通のキーです。この画面で API を使うのは「AIに採点してもらう」を押したときだけです(1回 約1〜2円)。</p></div>`;
  const r = W.res;
  if (r) {
    h += `<div class="grwres"><div class="grwov m${MARK.indexOf(r.overall)}"><b>${esc(r.overall)}</b><span>${esc(MARKN[r.overall] || '')}</span></div>
      <p class="grwsum">${esc(r.summary)}</p>
      ${r.sentences.map(x => { const same = (x.corrected || '').trim() === (x.original || '').trim(); return `<div class="grws">
        <div class="grwsh"><b class="m${MARK.indexOf(x.mark)}">${esc(x.mark)}</b>${x.uses_target ? '' : '<small>この文法が入っていません</small>'}</div>
        ${same ? `<p class="grwen" lang="en">${esc(x.original)} <span class="gok">✓</span></p>` : `<p class="grwen wadiff" lang="en">${diff(x.original || '', x.corrected || '')}<button class="wasay sm" data-say="${esc(x.corrected)}" aria-label="読み上げ">${SPK}</button></p>`}
        <p class="grwc">${esc(x.comment)}</p>
        ${x.better ? `<p class="grwb"><span>もっと自然に</span><span lang="en">${esc(x.better)}</span><button class="wasay sm" data-say="${esc(x.better)}" aria-label="読み上げ">${SPK}</button></p>` : ''}
      </div>`; }).join('')}
      ${r.review ? `<p class="grtipbox">📌 復習ポイント:${esc(r.review)}</p>` : ''}
      ${r.next ? `<p class="grwnext">次のチャレンジ:${esc(r.next)}</p>` : ''}
      <div class="gract"><button id="grWfix">直して書き直す</button><button class="hot" id="grWnew">新しく書く</button></div></div>`;
  }
  if (past.length) h += `<div class="grsec">これまでの答案</div>` + past.map((x, k) => `<button class="grwold" data-k="${k}"><b class="m${MARK.indexOf(x.m)}">${esc(x.m)}</b><span lang="en">${esc(x.t)}</span></button>`).join('');
  return h;
}
function redrawW() { const b = $('grWr'); if (!b) return; b.innerHTML = writeHTML(); bindW(); }
function bindW() {
  const b = $('grWr'); if (!b) return;
  b.querySelectorAll('[data-say]').forEach(x => x.onclick = () => say(x.dataset.say));
  if ($('grWt')) $('grWt').oninput = () => { W.text = $('grWt').value; };
  if ($('grWj')) $('grWj').oninput = () => { W.ja = $('grWj').value; };
  if ($('grTopic')) $('grTopic').onclick = () => { const o = TOPICS.filter(t => t !== W.topic); W.topic = o[Math.random() * o.length | 0]; redrawW(); };
  if ($('grWgo')) $('grWgo').onclick = goWrite;
  if ($('grWfix')) $('grWfix').onclick = () => { W.text = W.res.sentences.map(x => x.original).join('\n'); W.res = null; redrawW(); $('grWt').focus(); };
  if ($('grWnew')) $('grWnew').onclick = () => { W.text = ''; W.ja = ''; W.res = null; redrawW(); $('grWt').focus(); };
  if ($('grKeySave')) $('grKeySave').onclick = () => { const k = $('grKey').value.trim(); if (!k) return; setKey(k); W.showKey = false; W.err = ''; redrawW(); };
  if ($('grKey')) $('grKey').oninput = () => { const k = $('grKey').value.trim(); if (k.startsWith('sk-ant-')) setKey(k); };
  b.querySelectorAll('.grwold').forEach(x => x.onclick = () => { const r = S.wr[cur.name][Number(x.dataset.k)]; if (r && r.r) { W.res = r.r; W.text = r.t; redrawW(); } });
}
async function goWrite() {
  if (W.busy) return;
  const text = W.text.trim();
  if (!text) { W.err = '英文を書いてから押してください。'; redrawW(); return; }
  if (!/[A-Za-z]/.test(text)) { W.err = '英語で書いてください。'; redrawW(); return; }
  if (!getKey()) { W.err = 'AIの採点にはAPIキーが必要です。下に入れてください。'; W.showKey = true; redrawW(); return; }
  const p = cur;
  W.busy = true; W.err = ''; redrawW();
  try {
    const r = await gradeWrite(p, text.slice(0, 800), W.ja.trim().slice(0, 300));
    try { CAL.bump('s'); } catch {}
    S.wr = S.wr || {};
    S.wr[p.name] = [{t: text.replace(/\s*\n\s*/g, ' / ').slice(0, 200), m: r.overall, r}, ...(S.wr[p.name] || [])].slice(0, 5);
    save();
    if (cur === p) { W.res = r; se(r.overall === '◎' || r.overall === '○' ? 'ok' : 'ng'); }
  } catch (e) { W.err = e.message || String(e); }
  W.busy = false;
  if (cur === p) { redrawW(); const x = $('grWr'); if (x && W.res) x.scrollIntoView({block: 'start', behavior: 'smooth'}); }
}

// ---------- 日本語で文法を説明する(この端末だけで採点・APIなし) ----------
const nrm = t => t.normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[〜~～]/g, '~').replace(/[’‘]/g, "'");
const isAsc = k => /^[\x20-\x7e]+$/.test(k);
function hasKw(raw, kw) {
  const tA = nrm(raw), tJ = tA.replace(/\s+/g, '');
  return kw.split('&').every(p => {
    p = nrm(p.trim());
    if (!p) return true;
    if (isAsc(p)) return new RegExp('(?<![a-z])' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*') + '(?![a-z])').test(tA);
    return tJ.includes(p.replace(/\s+/g, ''));
  });
}
const engParts = t => (t.replace(/[’‘]/g, "'").match(/[A-Za-z][A-Za-z0-9'’,\- ]*[A-Za-z0-9.!?]/g) || []).filter(s => s.trim().split(/\s+/).length >= 3);
function gradeExplain(name, text) {
  const R = LES[name] && LES[name].rub; if (!R) return null;
  const k = R.k.map(([label, kws]) => ({label, ok: kws.some(w => hasKw(text, w))}));
  const got = k.filter(x => x.ok).length, ratio = got / k.length;
  const jp = text.replace(/[A-Za-z0-9'’,.!?\-\s]/g, '');
  const eng = engParts(text), re = new RegExp(R.ex[0], 'i');
  const st = [
    {label: '何なのかを説明している(「〜とは」「〜のこと」「〜を表す」など)', ok: /とは|というのは|って(いう)?のは|のこと|を表|をあらわ|である|意味|使う|つかう|言い方|形/.test(text)},
    {label: '理由やつながりを書いている(「だから」「なので」「〜ため」など)', ok: /だから|なので|ので|ため|そのため|つまり|したがって|から、|から,|理由/.test(text)},
    {label: '具体例を出している(「例えば」や英語の例)', ok: /例えば|たとえば|例:|例:|例\)|例）|例として|example/i.test(text) || eng.length > 0},
    {label: '英語の例文でこの文法の形を使えている', ok: eng.some(s => re.test(s)), hint: R.ex[1]}
  ];
  const sOk = st.filter(x => x.ok).length;
  let m = ratio >= .8 && sOk >= 3 ? 0 : ratio >= .6 && sOk >= 2 ? 1 : ratio >= .3 ? 2 : 3;
  const short = jp.length < 30;
  if (short && m < 2) m = 2;
  const msg = [];
  if (short) msg.push('もう少しくわしく書いてみよう(30字以上が目安)。');
  if (!st[3].ok) msg.push(eng.length ? '英文の例はあるけど、この文法の形が見つかりませんでした。形をもう一度確認しよう。' : '英語の例文(3語以上)を入れると、説明がぐっと分かりやすくなります。');
  if (m === 0) msg.unshift('大事なポイントをしっかり自分の言葉で説明できています!');
  else if (m === 1) msg.unshift('よく書けています。書けていないポイントを足すと完ぺき。');
  else msg.unshift('「書けていないポイント」を解説で確認して、もう一度書いてみよう。');
  return {m: MARK[m], got, n: k.length, k, st, msg};
}
// AIで日本語の説明を採点(安いモデル Haiku・1回 約0.1円)
const EMODEL = 'claude-haiku-5-5';
const ESCHEMA = {
  type: 'object', additionalProperties: false, required: ['mark', 'summary', 'points', 'wrong', 'example', 'better'],
  properties: {
    mark: {type: 'string', enum: MARK, description: '◎ explains the key ideas correctly with a good example, ○ mostly right but missing something, △ partly right or some misunderstanding, × wrong or almost nothing explained.'},
    summary: {type: 'string', description: 'Simple Japanese, max ~70 characters: overall feedback, start with what is good.'},
    points: {type: 'array', description: 'One entry per checklist item, in the same order.', items: {type: 'object', additionalProperties: false, required: ['ok', 'comment'], properties: {
      ok: {type: 'boolean', description: 'True if the student explained this idea, in any wording (paraphrases count).'},
      comment: {type: 'string', description: 'Simple Japanese, max ~40 characters. If ok, empty string. If not ok, a short hint about what to add (you may state the idea).'}}}},
    wrong: {type: 'array', description: 'Statements in the student text that are factually wrong about the grammar (not style). Empty if none.', items: {type: 'object', additionalProperties: false, required: ['quote', 'fix'], properties: {
      quote: {type: 'string', description: 'The wrong part, quoted from the student text.'},
      fix: {type: 'string', description: 'Simple Japanese: what is correct and why, max ~60 characters.'}}}},
    example: {type: 'string', description: 'Simple Japanese, max ~60 characters: comment on the English example sentences the student wrote (are they correct, do they show the grammar point; give the corrected sentence if wrong). If none, suggest adding one with a short example.'},
    better: {type: 'string', description: "The student's explanation rewritten in natural, correct Japanese, keeping their wording and structure (〜とは〜。だから例えば〜) and adding the missing key ideas. Max ~200 characters."}
  }
};
async function gradeExplainAI(name, text) {
  const L = LES[name], R = L.rub;
  const info = `Grammar point: ${name}\nLesson summary (Japanese): ${L.sum}\nLesson intro (Japanese): ${L.intro.join('')}\nChecklist of key ideas (Japanese):\n` + R.k.map((x, i) => `${i + 1}. ${x[0]}`).join('\n');
  const t = await callAPI({model: EMODEL, thinking: {type: 'disabled'}, max_tokens: 1200,
    output_config: {format: {type: 'json_schema', schema: ESCHEMA}},
    system: 'You are a kind English grammar teacher for a Japanese high school student. The student explains a grammar point in their own Japanese words. Read for meaning: accept any wording that shows the idea. Check each checklist item, point out factual mistakes, and check English examples. Be brief and encouraging. Write all feedback in simple Japanese.',
    messages: [{role: 'user', content: info + '\n\nStudent explanation:\n' + text}]});
  let o; try { o = JSON.parse(t); } catch { throw new Error('結果を読み取れませんでした。もう一度押してください。'); }
  if (!MARK.includes(o.mark)) o.mark = '△';
  const pts = Array.isArray(o.points) ? o.points : [];
  return {ai: true, m: o.mark, summary: o.summary || '', k: R.k.map((x, i) => ({label: x[0], ok: !!(pts[i] && pts[i].ok), c: (pts[i] && pts[i].comment) || ''})),
    wrong: Array.isArray(o.wrong) ? o.wrong : [], example: o.example || '', better: o.better || ''};
}
let E = {text: '', res: null, show: false, busy: false, err: '', key: false};
function exHTML() {
  const p = cur, L = LES[p.name];
  if (!L || !L.rub) return '';
  const past = (S.ex && S.ex[p.name]) || [];
  let h = `<div class="grstep">④ 日本語で説明してみる</div>
    <p class="grlead">「${esc(p.name)}」を、何も見ずに自分の言葉で説明しよう。<br>型の例:<b>〜とは〜で、〜である。だから例えば〜のときは〜、〜となる。</b><br>英語の例文も入れると◎がとりやすくなります。</p>
    <textarea id="grEt" rows="6" placeholder="例)${esc(p.name.replace(/\(.*$/, ''))}とは…" aria-label="日本語の説明">${esc(E.text)}</textarea>
    <div class="grecount" id="grEc">${E.text.length}字</div>
    <button class="pri grstart" id="grEai"${E.busy ? ' disabled' : ''}>${E.busy ? 'AIが読んでいます…' : 'AIに採点してもらう(1回 約0.1円)'}</button>
    <button class="grfree" id="grEgo"${E.busy ? ' disabled' : ''}>無料で採点(キーワードで判定)</button>`;
  if (E.err) h += `<div class="waerr">${esc(E.err)}</div>`;
  if (E.key) h += `<div class="cokey"><b>採点に使う Claude の APIキー</b>
    <input id="grEKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…" value="${esc(getKey())}">
    <div class="row"><button class="pri" id="grEKeySave">保存</button></div>
    <p>翻訳・英会話・和英と共通のキーです。いちばん安いモデル(Haiku)を使います。</p></div>`;
  const r = E.res;
  if (r && r.ai) {
    const got = r.k.filter(x => x.ok).length;
    h += `<div class="grwres"><div class="grwov m${MARK.indexOf(r.m)}"><b>${esc(r.m)}</b><span>大事なポイント ${got} / ${r.k.length}<small class="graitag">AI採点</small></span></div>
      <p class="grwsum">${esc(r.summary)}</p>
      <div class="grsec">大事なポイント</div>
      <ul class="grek">${r.k.map((x, i) => x.ok ? `<li class="gok">✓ ${esc(x.label)}</li>` : `<li class="grekng"><button data-ek="${i}">${E.show ? '・ ' + esc(x.label) : '・ まだ書けていないポイント(タップで見る)'}</button>${E.show && x.c ? `<small>${esc(x.c)}</small>` : ''}</li>`).join('')}</ul>
      ${r.wrong.length ? `<div class="grsec">まちがっているところ</div><ul class="grek">${r.wrong.map(w => `<li><span class="grwq">「${esc(w.quote)}」</span><small>→ ${esc(w.fix)}</small></li>`).join('')}</ul>` : ''}
      ${r.example ? `<div class="grsec">英語の例文</div><p class="grwc">${esc(r.example)}</p>` : ''}
      ${r.better ? `<details class="grmodel" open><summary>あなたの説明をよくすると</summary><p>${esc(r.better)}</p></details>` : ''}
      <details class="grmodel"><summary>お手本の説明を見る</summary><p>${esc(L.intro.join(''))}<br>${esc(L.sum)}<br>例えば <span lang="en">${esc(L.uses[0].ex[0][0])}</span>(${esc(L.uses[0].ex[0][1])})</p></details>
      <div class="gract"><button id="grEfix">書き足す</button><button class="hot" id="grEnew">最初から書く</button></div></div>`;
  } else if (r) {
    h += `<div class="grwres"><div class="grwov m${MARK.indexOf(r.m)}"><b>${esc(r.m)}</b><span>大事なポイント ${r.got} / ${r.n}<small class="graitag">キーワード判定</small></span></div>
      <p class="grwsum">${r.msg.map(esc).join('<br>')}</p>
      <div class="grsec">大事なポイント</div>
      <ul class="grek">${r.k.map((x, i) => x.ok ? `<li class="gok">✓ ${esc(x.label)}</li>` : `<li class="grekng"><button data-ek="${i}">${E.show ? '・ ' + esc(x.label) : '・ まだ書けていないポイント(タップで見る)'}</button></li>`).join('')}</ul>
      <div class="grsec">説明の組み立て</div>
      <ul class="grek">${r.st.map(x => `<li class="${x.ok ? 'gok' : 'grekng2'}">${x.ok ? '✓' : '・'} ${esc(x.label)}${!x.ok && x.hint ? `<small>(${esc(x.hint)}を書いてみよう)</small>` : ''}</li>`).join('')}</ul>
      <details class="grmodel"><summary>お手本の説明を見る</summary><p>${esc(L.intro.join(''))}<br>${esc(L.sum)}<br>例えば <span lang="en">${esc(L.uses[0].ex[0][0])}</span>(${esc(L.uses[0].ex[0][1])})</p></details>
      <div class="gract"><button id="grEfix">書き足す</button><button class="hot" id="grEnew">最初から書く</button></div></div>`;
  }
  if (past.length) h += `<div class="grsec">これまでの説明</div>` + past.map((x, k) => `<button class="grwold" data-ek2="${k}"><b class="m${MARK.indexOf(x.m)}">${esc(x.m)}</b><span>${esc(x.t.slice(0, 60))}${x.t.length > 60 ? '…' : ''}</span></button>`).join('');
  return h;
}
async function goExplainAI() {
  if (E.busy) return;
  const t = E.text.trim(), p = cur;
  if (!t) { $('grEt').focus(); return; }
  if (!getKey()) { E.err = 'AIの採点にはAPIキーが必要です。下に入れてください。'; E.key = true; redrawE(); return; }
  E.busy = true; E.err = ''; redrawE();
  try {
    const r = await gradeExplainAI(p.name, t.slice(0, 1500));
    S.ex = S.ex || {};
    S.ex[p.name] = [{t, m: r.m, r}, ...(S.ex[p.name] || []).filter(x => x.t !== t)].slice(0, 5);
    save(); bump();
    if (cur === p) { E.res = r; E.show = false; se(r.m === '◎' || r.m === '○' ? 'ok' : 'ng'); }
  } catch (e) { E.err = e.message || String(e); }
  E.busy = false;
  if (cur === p) { redrawE(); const x = document.querySelector('#grEx .grwres'); if (x) x.scrollIntoView({block: 'start', behavior: 'smooth'}); }
}
function redrawE() { const b = $('grEx'); if (!b) return; b.innerHTML = exHTML(); bindE(); }
function bindE() {
  const b = $('grEx'); if (!b) return;
  if ($('grEt')) $('grEt').oninput = () => { E.text = $('grEt').value; $('grEc').textContent = E.text.length + '字'; };
  if ($('grEgo')) $('grEgo').onclick = () => {
    const t = E.text.trim();
    if (!t) { $('grEt').focus(); return; }
    const r = gradeExplain(cur.name, t); if (!r) return;
    E.res = r; E.show = false;
    S.ex = S.ex || {};
    if (!(S.ex[cur.name] || []).some(x => x.t === t && x.r)) S.ex[cur.name] = [{t, m: r.m}, ...(S.ex[cur.name] || []).filter(x => x.t !== t)].slice(0, 5);
    save(); bump(); se(r.m === '◎' || r.m === '○' ? 'ok' : 'ng');
    redrawE(); const x = b.querySelector('.grwres'); if (x) x.scrollIntoView({block: 'start', behavior: 'smooth'});
  };
  b.querySelectorAll('[data-ek]').forEach(x => x.onclick = () => { E.show = true; redrawE(); });
  if ($('grEfix')) $('grEfix').onclick = () => { E.res = null; redrawE(); const t = $('grEt'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); };
  if ($('grEnew')) $('grEnew').onclick = () => { E = {text: '', res: null, show: false, busy: false, err: '', key: false}; redrawE(); $('grEt').focus(); };
  b.querySelectorAll('[data-ek2]').forEach(x => x.onclick = () => { const o = S.ex[cur.name][Number(x.dataset.ek2)]; if (o) { E.text = o.t; E.res = o.r || gradeExplain(cur.name, o.t); E.show = false; redrawE(); } });
  if ($('grEai')) $('grEai').onclick = goExplainAI;
  if ($('grEKeySave')) $('grEKeySave').onclick = () => { const k = $('grEKey').value.trim(); if (!k) return; setKey(k); E.key = false; E.err = ''; redrawE(); };
}

function bind(ps, i) {
  const o = out();
  o.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(b.dataset.say));
  $('grBack').onclick = list;
  if ($('grJa')) $('grJa').onclick = () => { showJa = !showJa; o.querySelectorAll('.grja').forEach(b => { b.classList.toggle('on', showJa); b.textContent = showJa ? b.dataset.ja : 'タップで訳'; }); $('grJa').textContent = showJa ? '訳をかくす' : '訳を全部見る'; };
  o.querySelectorAll('.grja').forEach(b => b.onclick = () => { b.classList.toggle('on'); b.textContent = b.classList.contains('on') ? b.dataset.ja : 'タップで訳'; });
  o.querySelectorAll('.grsteps a').forEach(a => a.onclick = e => { e.preventDefault(); const t = $(a.getAttribute('href').slice(1)); if (t) t.scrollIntoView({block: 'start', behavior: 'smooth'}); });
  $('grPrev').onclick = () => { if (i > 0) open(ps[i - 1].name); };
  $('grNext').onclick = () => { if (i < ps.length - 1) open(ps[i + 1].name); };
  $('grDone').onclick = () => { if (S.d[cur.name]) delete S.d[cur.name]; else S.d[cur.name] = 1; save(); stat(); const d = $('grDone'); d.classList.toggle('on', !!S.d[cur.name]); d.textContent = S.d[cur.name] ? '✓ わかった' : 'わかった！にする'; };
  o.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    const w = window.WAEI && WAEI[b.dataset.go];
    if (w) w.focus(cur.lv === 0 ? '0' : 'g', cur.name);
    if (window.showTab) showTab(b.dataset.go);
  });
  bindT(); bindQ(); bindE(); bindW();
}
$('grStat').onclick = () => { if (view !== 'list') list(); };
list();
}

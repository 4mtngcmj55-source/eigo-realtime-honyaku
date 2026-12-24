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
  let h = `<p class="grlead">1つの項目は「解説 → 確認テスト → 並べかえ → 書いて練習」の順に進みます。確認テストで${PASS * 100}%以上とれたら「わかった ✓」になります。</p>
    <div class="grtopact">${next ? `<button class="pri" id="grGoNext">${S.last && byPt.has(S.last) && !S.d[S.last] ? '続きから' : '次の項目へ'}：${esc((S.last && byPt.has(S.last) && !S.d[S.last] ? S.last : next.name).replace(/\(.*$/, ''))}</button>` : '<p class="grres gok">全項目「わかった」になりました 🎉</p>'}
    ${S.w.length ? `<button class="hot" id="grRev">まちがえた問題を復習(${S.w.length}問)</button>` : ''}</div>`;
  for (const [lv, t, sub] of GROUPS) {
    const ps = PT.filter(p => p.lv === lv), n = ps.filter(p => S.d[p.name]).length;
    h += `<div class="grgh"><b>${t}</b><small>${sub}</small><span>${n}/${ps.length}</span></div><div class="grlist">`;
    h += ps.map((p, i) => { const sc = score(p.name); return `<button class="gritem${S.d[p.name] ? ' gok' : ''}${S.last === p.name ? ' last' : ''}" data-p="${esc(p.name)}"><em>${i + 1}</em><span>${esc(p.name)}</span>${sc ? `<small>${sc[0]}/${sc[1]}</small>` : ''}<i>${S.d[p.name] ? '✓' : '›'}</i></button>`; }).join('');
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
  if (!keep) { showJa = false; Z = null; T = null; }
  const lvN = p.lv === 0 ? '習得' : '文法';
  const ps = PT.filter(x => x.lv === p.lv), i = ps.indexOf(p), sc = score(name), L = LES[name];
  let h = `<div class="grtop"><button class="back" id="grBack">← 一覧</button><span>${lvN} ${i + 1}/${ps.length}</span></div>
  <div class="grhead"><h2>${esc(p.name)}</h2>
    <div class="grsteps"><a href="#grS1">① 解説</a>${L ? '<a href="#grT">② 確認テスト</a>' : ''}<a href="#grQz">③ 並べかえ</a><a href="#grW">④ 書いて練習</a></div>
    <p class="grstat2">${S.d[name] ? '<b class="gok">✓ わかった</b>' : ''}${sc ? `確認テスト最高 ${sc[0]}/${sc[1]}` : 'まだテストしていません'}</p></div>
  ${lessonHTML(p)}
  ${L ? `<div class="grcard" id="grT">${testHTML()}</div>` : ''}
  <div class="grcard" id="grQz">${quiz()}</div>
  <div class="grcard" id="grW"><div class="grstep">④ 書いて練習(アウトプット)</div>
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
  bindT(); bindQ();
}
$('grStat').onclick = () => { if (view !== 'list') list(); };
list();
}

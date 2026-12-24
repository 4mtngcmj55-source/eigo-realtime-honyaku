// 単語学習(Vocab 1000)。データは words.js、記録はこの端末の localStorage に保存する。
'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);

// ---------- 単語データ ----------
const words = (window.WORDS || []).map((r, i) => ({
  i, w: r[0], pos: r[1], m: r[2].split('；')[0].trim(), m1: r[2].split('；')[0].trim(), mAll: r[2], ipa: r[3], ex: r[4], exj: r[5], nt: r[6],
  lv: i < 400 ? 1 : i < 800 ? 2 : 3, d: Math.floor(i / 112) + 1
}));
const byW = new Map(words.map(w => [w.w, w]));
const LV = [null,
  {name: '基礎', desc: '共通テストの土台', c: 'var(--l1)'},
  {name: '標準', desc: '国公立・私大の標準', c: 'var(--l2)'},
  {name: '発展', desc: '難関大の長文で差がつく', c: 'var(--l3)'}];
const units = [];
for (const lv of [1, 2, 3]) {
  const ws = words.filter(w => w.lv === lv);
  for (let k = 0; k < ws.length; k += 20) units.push({n: units.length + 1, lv, ws: ws.slice(k, k + 20)});
}
const unitOf = w => units.find(u => u.ws.includes(w));

// ---------- 保存 ----------
const KEY = 'vocab1';
const blank = () => ({p: {}, log: {}, best: {}, ta: 0, xp: 0, last: 0, md: {}, set: {auto: false, slow: false, se: true, dir: 'ej'}});
let S = blank();
try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v === 'object') S = Object.assign(blank(), v, {set: Object.assign(blank().set, v.set)}); } catch {}
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }, 150); };
const P = w => S.p[w.w] || {s: 0, c: 0, m: 0};
const setP = (w, f) => { const p = Object.assign({s: 0, c: 0, m: 0}, S.p[w.w]); f(p); S.p[w.w] = p; save(); };
const known = w => P(w).s === 2;

// ---------- 日ごとの記録・連続日数・レベル ----------
const dkey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
const today = () => dkey(new Date());
const L = k => Object.assign({l: 0, a: 0, c: 0, x: 0, t: 0, v: 0}, S.log[k]);
const active = k => { const x = L(k); return x.v + x.a + x.l > 0 || CAL.studied(k); };
// カレンダー(cal.js)にも記録する。その日はじめての学習なら cal.js が連続記録のエフェクトを出す
const CALK = {l: 'w', a: 'q', v: 'v'};
function bump(f, n = 1) {
  const k = today(), x = L(k);
  x[f] += n; S.log[k] = x; save();
  if (CALK[f]) CAL.bump(CALK[f], n);
}
// 連続日数は単語・英作文・英会話をまとめて cal.js で数える
const streak = () => CAL.streak();
document.addEventListener('streakup', e => {
  const s = e.detail;
  se('win');
  appBadge();
  if (!$('vVo').hidden && !$('home').hidden) renderHome(); else renderBand();
  const m = MILES.find(x => x[0] === s.cur);
  if (m) setTimeout(() => toast(`${m[1]} バッジ獲得！ <b>${m[2]}</b>連続`), 3200);
});
const need = n => 30 + n * 20;
function lvInfo(xp = S.xp) { let n = 1, rest = xp; while (rest >= need(n)) { rest -= need(n); n++; } return {n, rest, need: need(n)}; }
const title = n => n < 3 ? '見習い' : n < 6 ? '駆け出し' : n < 10 ? '中級者' : n < 15 ? '上級者' : n < 20 ? '達人' : '名人';
function addXP(n) {
  if (n <= 0) return;
  const before = lvInfo().n;
  S.xp += n; bump('x', n);
  const after = lvInfo().n;
  if (after > before) { setTimeout(() => { toast(`レベルアップ！ <b>Lv.${after}</b> ${title(after)}`); confetti(); }, 400); }
  popXP(n);
}
// ホーム画面のアイコンに連続日数の数字を出す(ホーム画面に追加したアプリで、通知を許可したときだけ)
function appBadge() {
  if (!S.set.icon || !('setAppBadge' in navigator)) return;
  const n = streak().cur;
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}
// 連続日数のバッジ
const MILES = [[3, '🌱', '3日'], [7, '🔥', '1週間'], [14, '⭐', '2週間'], [30, '🏅', '1か月'], [50, '💎', '50日'], [100, '👑', '100日'], [200, '🚀', '200日'], [365, '🏆', '1年']];

// ---------- 忘れかけた頃の復習(間隔をあけて思い出すと記憶に残りやすい) ----------
const dn = () => { const d = new Date(); return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const INT = [1, 3, 7, 14, 30, 60, 120];
const dueP = p => p.s === 2 && p.k != null && dn() >= p.k + INT[Math.min(p.n || 0, INT.length - 1)];
const due = w => dueP(P(w));
// 覚えた日がまだ記録されていない単語は、今日覚えたことにする
for (const w of words) { const p = S.p[w.w]; if (p && p.s === 2 && p.k == null) { p.k = dn(); p.n = 0; } }
// 「覚えた」: 初めてなら復習を1日後に。復習の日に覚えていたら、次の復習までの間隔をのばす
function learned(p) { if (p.s === 2) { if (dueP(p)) { p.n = (p.n || 0) + 1; p.k = dn(); } } else { p.s = 2; p.n = 0; p.k = dn(); } }
function forgot(p) { p.s = 1; p.n = 0; delete p.k; }

// ---------- 音・発音・演出 ----------
let voice = null;
function pickVoice() {
  const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  const en = vs.filter(v => /^en[-_]US/i.test(v.lang));
  voice = en.find(v => /Samantha|Google US English|Aria|Jenny|Ava|Allison/i.test(v.name)) || en[0] || vs.find(v => /^en/i.test(v.lang)) || null;
}
if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(text) {
  if (!window.speechSynthesis) { toast('この端末は読み上げに対応していません'); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\*/g, ''));
  u.lang = 'en-US'; if (voice) u.voice = voice;
  u.rate = S.set.slow ? 0.6 : 0.95;
  speechSynthesis.speak(u);
}
let ac = null;
// 「まだ」や不正解では音を出さず、覚えた・正解のときだけ澄んだベルの音を鳴らす
function se(kind) {
  if (!S.set.se || kind === 'ng') return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const out = ac.createGain(); out.gain.value = .9; out.connect(ac.destination);
    const bell = (f, t, dur, vol) => {
      for (const [m, a] of [[1, 1], [2, .22], [3, .07], [4.2, .03]]) {
        const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t;
        o.type = 'sine'; o.frequency.value = f * m;
        g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(vol * a, s + .005);
        g.gain.exponentialRampToValueAtTime(.0001, s + dur / m ** .5);
        o.connect(g).connect(out); o.start(s); o.stop(s + dur + .05);
      }
    };
    if (kind === 'ok') { bell(1046.5, 0, .45, .07); bell(1568, .075, .8, .08); }
    else { [[1046.5, 0], [1318.5, .09], [1568, .18], [2093, .28]].forEach(([f, t], i) => bell(f, t, i === 3 ? 1.4 : .6, .07)); }
  } catch {}
}
let tt;
function toast(h) { const e = $('toast'); e.innerHTML = h; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2600); }
function popXP(n) { const e = document.createElement('div'); e.className = 'pop'; e.textContent = '+' + n + ' XP'; document.body.append(e); setTimeout(() => e.remove(), 1000); }
window.SFX = {se: k => se(k), confetti: () => confetti()};   // ゲームタブからも効果音・紙吹雪を使う
function confetti() {
  if (window.SAFE || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = $('fx'), x = c.getContext('2d'), W = c.width = innerWidth * devicePixelRatio, H = c.height = innerHeight * devicePixelRatio;
  const cols = ['#ff5a4e', '#ffd23f', '#16946f', '#2f6fe0', '#ffffff'];
  const ps = Array.from({length: 120}, () => ({x: W / 2, y: H * .35, vx: (Math.random() - .5) * 26, vy: -Math.random() * 22 - 6, r: Math.random() * 7 + 4, c: cols[Math.random() * 5 | 0], a: Math.random() * 6}));
  let f = 0;
  (function step() {
    x.clearRect(0, 0, W, H);
    for (const p of ps) { p.vy += .7; p.x += p.vx; p.y += p.vy; p.a += .2; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); x.restore(); }
    if (++f < 90) requestAnimationFrame(step); else x.clearRect(0, 0, W, H);
  })();
}

// ---------- 共通の部品 ----------
const hi = ex => esc(ex).replace(/\*(.+?)\*/, '<mark>$1</mark>');
const plain = ex => ex.replace(/\*/g, '');
const target = w => (w.ex.match(/\*(.+?)\*/) || [, w.w])[1];
const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
const stars = n => `<span class="stars" aria-label="星${n}">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
// 合格・星は「受験」の点数で決める
const exBest = u => (S.ex && S.ex[u.n]) || 0;
const starOf = u => { const b = exBest(u); return b >= 100 ? 3 : b >= 80 ? 2 : b >= 60 ? 1 : 0; };
const passed = u => exBest(u) >= 80;
const ready = u => u.ws.every(known);
const drange = u => { const a = u.ws[0].d, b = u.ws[u.ws.length - 1].d; return a === b ? '難度 ' + a : '難度 ' + a + '–' + b; };
// 紛らわしすぎない選択肢を、同じ品詞・近い難しさから選ぶ
function distractors(w, n, key) {
  const seen = new Set([w[key]]), out = [];
  const pools = [words.filter(x => x.pos === w.pos && Math.abs(x.i - w.i) < 250), words.filter(x => x.pos === w.pos), words];
  for (const pool of pools) {
    for (const x of shuffle(pool)) { if (out.length >= n) break; if (x !== w && !seen.has(x[key])) { seen.add(x[key]); out.push(x); } }
    if (out.length >= n) break;
  }
  return out;
}

// ---------- 画面の切り替え ----------
const SECS = ['home', 'study', 'tav', 'logv'];
function showV(id) {
  for (const s of SECS) $(s).hidden = s !== id;
  $('vband').hidden = id !== 'home';
  scrollTo(0, 0);
  if (id !== 'tav') stopTA();
  if (id !== 'study') stopListen();
}

// ---------- ホーム ----------
const WD = '日月火水木金土';
function renderBand() {
  const s = streak(), t = L(today()), li = lvInfo();
  $('stN').innerHTML = s.cur + '<span>日連続</span>';
  $('tdL').textContent = t.l; $('tdA').textContent = t.a;
  $('sOk').textContent = '覚えた単語 ' + words.filter(known).length + ' / ' + words.length;
  const d0 = new Date();
  $('week').innerHTML = Array.from({length: 7}, (_, i) => { const d = addDays(d0, i - 6), k = dkey(d); return `<div class="day${active(k) ? ' on' : ''}${i === 6 ? ' now' : ''}"><i></i>${i === 6 ? '今日' : WD[d.getDay()]}</div>`; }).join('');
  $('lvN').textContent = `Lv.${li.n} ${title(li.n)}`;
  $('xpI').style.width = Math.round(li.rest / li.need * 100) + '%';
  $('xpT').textContent = `次まで ${li.need - li.rest} XP`;
}
// ---- 毎日ひらきたくなる仕掛け: 今日の一語・今日のことば・次のバッジ ----
const QUOTES = [
  ['A journey of a thousand miles begins with a single step.', '千里の道も一歩から'],
  ['Practice makes perfect.', '練習が完璧をつくる(習うより慣れろ)'],
  ["Rome wasn't built in a day.", 'ローマは一日にして成らず'],
  ['Slow and steady wins the race.', 'ゆっくりでも着実に進む者が勝つ'],
  ["Where there's a will, there's a way.", '意志あるところに道は開ける'],
  ['Every cloud has a silver lining.', 'どんな雲にも銀色のふちがある(悪いことにも良い面がある)'],
  ['Actions speak louder than words.', '行動は言葉よりも雄弁だ'],
  ['The early bird catches the worm.', '早起きの鳥は虫をつかまえる(早起きは三文の徳)'],
  ['Little by little, one travels far.', '少しずつでも、遠くまで行ける'],
  ['Better late than never.', '遅くても、やらないよりはまし'],
  ['Knowledge is power.', '知識は力なり'],
  ['Time is money.', '時は金なり'],
  ['No pain, no gain.', '苦労なくして得るものなし'],
  ["Don't put off until tomorrow what you can do today.", '今日できることを明日に延ばすな'],
  ['Two heads are better than one.', '一人より二人で考えたほうがよい(三人寄れば文殊の知恵)'],
  ['Seeing is believing.', '見ることは信じること(百聞は一見にしかず)'],
  ['A friend in need is a friend indeed.', '困ったときの友こそ真の友'],
  ['Honesty is the best policy.', '正直は最善の策'],
  ['When in Rome, do as the Romans do.', 'ローマではローマ人のようにせよ(郷に入っては郷に従え)'],
  ['Strike while the iron is hot.', '鉄は熱いうちに打て'],
  ["It's never too late to learn.", '学ぶのに遅すぎることはない'],
  ['Every expert was once a beginner.', 'どんな達人も、最初は初心者だった'],
  ['Mistakes are proof that you are trying.', '間違いは、挑戦している証拠'],
  ["Dreams don't work unless you do.", 'あなたが動かなければ、夢は動かない'],
  ["Don't count your chickens before they hatch.", '卵がかえる前にひなを数えるな(捕らぬ狸の皮算用)'],
  ['Kill two birds with one stone.', '一つの石で二羽の鳥を落とす(一石二鳥)'],
  ['Many hands make light work.', '人手が多ければ仕事は楽になる'],
  ["All's well that ends well.", '終わりよければすべてよし'],
  ['Look before you leap.', '跳ぶ前に見よ(転ばぬ先の杖)'],
  ['Haste makes waste.', '急ぐと無駄が出る(急いては事を仕損じる)'],
  ["It's no use crying over spilt milk.", 'こぼれたミルクを嘆いてもむだ(覆水盆に返らず)'],
  ['Birds of a feather flock together.', '同じ羽の鳥は群れる(類は友を呼ぶ)'],
  ['Out of sight, out of mind.', '見えなくなれば忘れられる(去る者は日々に疎し)'],
  ['The pen is mightier than the sword.', 'ペンは剣よりも強し'],
  ['Variety is the spice of life.', '変化は人生のスパイス'],
  ['Laughter is the best medicine.', '笑いは最良の薬'],
  ['Tomorrow is another day.', '明日は明日の風が吹く'],
  ['Fortune favors the bold.', '幸運は勇気ある者に味方する'],
  ['Live and learn.', '生きていれば学ぶことがある(経験から学ぶ)'],
  ['Necessity is the mother of invention.', '必要は発明の母'],
  ['One step at a time.', '一歩ずつ、一つずつ'],
  ['Small steps every day add up to big results.', '毎日の小さな一歩が、大きな成果になる'],
  ['You learn something new every day.', '人は毎日なにか新しいことを学ぶ'],
  ['Hard work beats talent when talent does not work hard.', '才能が努力しないなら、努力は才能に勝つ'],
  ['Where words fail, music speaks.', '言葉が尽きるところで、音楽が語る'],
  ['Learning never exhausts the mind.', '学びが心を疲れさせることはない']
];
function wordOfDay() {
  if (S.wod && S.wod.d === today() && words[S.wod.i]) return words[S.wod.i];
  const lv = [1, 2, 3].find(l => words.some(w => w.lv === l && !known(w))) || 1;
  const pool = words.filter(w => w.lv === lv && !known(w));
  const list = pool.length ? pool : words;
  const w = list[(dn() * 7919) % list.length];
  S.wod = {d: today(), i: w.i}; save();
  return w;
}
// 次のバッジ(上の帯に表示)
function renderNB() {
  const s = streak(), next = MILES.find(m => m[0] > s.cur), prev = [...MILES].reverse().find(m => m[0] <= s.cur);
  if (!next) { $('nb').innerHTML = '<span class="bd">🏆</span><span class="t">すべてのバッジを獲得！</span>'; return; }
  const a = prev ? prev[0] : 0, pct = Math.round((s.cur - a) / (next[0] - a) * 100);
  $('nb').innerHTML = `<span class="bd">${next[1]}</span><span class="t">次のバッジ「${next[2]}連続」まで あと<b>${next[0] - s.cur}</b>日<span class="pb"><i style="width:${pct}%"></i></span></span>`;
}
// アプリを開いたら最初に「今日の一語」と「今日のことば」を見せる
function intro() {
  const w = wordOfDay(), q = QUOTES[dn() % QUOTES.length], s = streak();
  const h = new Date().getHours(), hello = h >= 5 && h < 10 ? 'Good morning!' : h >= 10 && h < 17 ? 'Hello!' : 'Good evening!';
  const el = document.createElement('div');
  el.className = 'intro'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '今日の一語');
  el.innerHTML = `<div class="in">
    <div class="hd"><img src="logo.svg" alt=""><span><b lang="en">${hello}</b><span>${s.todayDone ? `今日も学習済み・${s.cur}日連続` : s.cur ? `今日やれば ${s.cur + 1}日連続` : '今日から連続記録を始めよう'}${(() => { const n = s.todayDone ? s.cur : s.cur + 1, t = CAL.tierFor(n), nt = CAL.nextTier(n); return s.todayDone ? '' : `<br>今日の学習で「${t[2]} ${t[3]}」のエフェクト${nt ? `<br>あと${nt[0] - n}日で「${nt[2]} ${nt[3]}」` : ''}`; })()}</span></span></div>
    <div class="ic" id="inW"><span class="lb">今日の一語</span>
      <button class="sp" id="inWS" aria-label="発音を聞く">${SPK}</button>
      <div class="w" lang="en">${esc(w.w)}</div><p class="ipa">/${esc(w.ipa)}/</p>
      <span class="ja" id="inJa" role="button" tabindex="0"><span class="pos">${esc(w.pos)}</span>${esc(w.m1)}<span class="sheet"></span></span>
      <p class="ex" lang="en">${hi(w.ex)}</p><p class="exj">${esc(w.exj)}</p></div>
    <div class="ic"><span class="lb">今日のことば</span>
      <button class="sp" id="inQS" aria-label="読み上げる">${SPK}</button>
      <p class="q" lang="en">${esc(q[0])}</p><p class="qj">${esc(q[1])}</p></div>
    <button class="pri go" id="inGo">はじめる</button></div>`;
  document.body.append(el);
  const reveal = () => { const c = $('inW'); if (!c.classList.contains('open')) { c.classList.add('open'); bump('v'); speak(w.w); } };
  $('inJa').onclick = reveal;
  $('inJa').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal(); } };
  $('inWS').onclick = () => speak(w.w);
  $('inQS').onclick = () => speak(q[0]);
  $('inGo').onclick = () => { el.classList.add('out'); setTimeout(() => el.remove(), 300); };
  $('inGo').focus();
}
function renderHome() {
  renderBand(); renderNB(); appBadge();
  const dw = words.filter(due);
  $('bRev').hidden = !dw.length;
  $('bRev').innerHTML = `<span>今日の復習<small>忘れかけた頃の単語を思い出そう</small></span><b>${dw.length}<span>語</span></b>`;
  $('bWeak').disabled = !words.some(w => P(w).m > 0 && !known(w));
  $('levels').innerHTML = [1, 2, 3].map(lv => {
    const us = units.filter(u => u.lv === lv), V = LV[lv], cnt = us.reduce((a, u) => a + u.ws.length, 0);
    return `<h2 style="--lc:${V.c}"><span class="dot"></span>${V.name}<span class="muted">${V.desc}・${cnt}語・重要な順</span></h2><div class="units">${us.map(u => {
      const ok = u.ws.filter(known).length;
      return `<button class="unit${passed(u) ? ' done' : ''}" style="--lc:${V.c}" data-u="${u.n - 1}"><span class="n">UNIT ${u.n}</span><span class="w">${esc(u.ws[0].w)}</span>${stars(starOf(u))}<span class="r">〜 ${esc(u.ws[u.ws.length - 1].w)}</span><span class="r num">${drange(u)}・${ok} / ${u.ws.length}</span>${passed(u) ? '<span class="badge">合格</span>' : ready(u) ? '<span class="badge go">受験OK</span>' : ''}<span class="bar"><i style="width:${Math.round(ok / u.ws.length * 100)}%"></i></span></button>`;
    }).join('')}</div>`;
  }).join('');
  showV('home');
}
$('levels').onclick = e => { const b = e.target.closest('[data-u]'); if (!b) return; openUnit(units[+b.dataset.u]); };
$('bNext').onclick = () => { let u = units.find(u => !passed(u)); if (!u) u = units[S.last] || units[0]; openUnit(u); };
$('bWeak').onclick = () => {
  const ws = words.filter(w => P(w).m > 0 && !known(w)).sort((a, b) => (P(b).m - P(b).c) - (P(a).m - P(a).c)).slice(0, 20);
  openSet({title: '苦手の復習', ws, lc: 'var(--coral)'}, 'card');
};
$('bRev').onclick = () => {
  const ws = shuffle(words.filter(due)).slice(0, 20);
  if (ws.length) openSet({title: '今日の復習', ws, lc: '#c79400'}, 'card');
};
$('bLog').onclick = () => { renderLog(); showV('logv'); };
$('stN').onclick = () => CAL.open();
$('bTA').onclick = () => { showV('tav'); taIntro(); };
$('bSrch').onclick = () => {
  const on = $('q').hidden;
  $('q').hidden = !on; $('bSrch').setAttribute('aria-expanded', String(on));
  if (on) $('q').focus(); else { $('q').value = ''; $('hits').innerHTML = ''; }
};
$('q').oninput = () => {
  const q = $('q').value.trim().toLowerCase();
  if (!q) { $('hits').innerHTML = ''; return; }
  const hits = words.filter(w => w.w.startsWith(q)).concat(words.filter(w => !w.w.startsWith(q) && (w.w.includes(q) || w.mAll.includes(q)))).slice(0, 30);
  $('hits').innerHTML = hits.length ? hits.map(w => `<li><button data-w="${esc(w.w)}"><b>${esc(w.w)}</b><span>${known(w) ? '✓ ' : ''}${esc(w.m)}</span></button></li>`).join('') : '<li class="muted" style="padding:10px 2px">見つかりませんでした</li>';
};
$('hits').onclick = e => { const b = e.target.closest('[data-w]'); if (b) sheet(byW.get(b.dataset.w)); };

// ---------- 単語の詳細シート ----------
function sheet(w) {
  const sc = document.createElement('div');
  sc.className = 'scrim';
  const u = unitOf(w), st = P(w).s;
  sc.innerHTML = `<div class="bs" role="dialog" aria-modal="true" aria-label="${esc(w.w)}">
    <div class="row" style="justify-content:space-between"><span class="muted num">${LV[w.lv].name}・UNIT ${u.n}・No.${w.i + 1}</span><button class="back" data-x>閉じる</button></div>
    <div class="en" style="margin-top:6px">${esc(w.w)}</div>
    <div class="ipa">/${esc(w.ipa)}/</div>
    <div class="ja"><span class="pos">${esc(w.pos)}</span>${esc(w.m)}</div>
    ${w.mAll !== w.m ? `<details class="mmore"><summary>ほかの意味(余裕があれば)</summary><p>${esc(w.mAll.split('；').slice(1).join('；'))}</p></details>` : ''}
    <p class="ex">${hi(w.ex)}</p><p class="exj">${esc(w.exj)}</p>
    ${w.nt ? `<p class="nt">${esc(w.nt)}</p>` : ''}
    <div class="row"><button data-sw>${SPK} 単語</button><button data-se>${SPK} 例文</button></div>
    <div class="row"><button class="${st === 2 ? 'ok' : ''}" data-st="2">覚えた</button><button class="${st === 1 ? 'ng' : ''}" data-st="1">まだ</button><button data-st="0"${st === 0 ? ' disabled' : ''}>未学習に戻す</button></div>
  </div>`;
  const close = () => { sc.remove(); document.removeEventListener('keydown', onKey); if (!$('home').hidden) renderHome(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  sc.onclick = e => {
    if (e.target === sc || e.target.closest('[data-x]')) return close();
    if (e.target.closest('[data-sw]')) return speak(w.w);
    if (e.target.closest('[data-se]')) return speak(plain(w.ex));
    const b = e.target.closest('[data-st]');
    if (b) { const v = +b.dataset.st; if (v === 2 && !known(w)) { bump('l'); addXP(1); } setP(w, p => { if (v === 2) learned(p); else if (v === 1) forgot(p); else { p.s = 0; delete p.k; } }); close(); }
  };
  document.addEventListener('keydown', onKey);
  document.body.append(sc);
  sc.querySelector('[data-x]').focus();
}

// ---------- 学習(ユニット・苦手) ----------
let cur = null;
function openUnit(u) { S.last = u.n - 1; save(); openSet({title: 'UNIT ' + u.n, ws: u.ws, unit: u, lc: LV[u.lv].c}, 'card'); }
function openSet(set, mode) {
  cur = set;
  $('stTitle').textContent = set.title;
  $('study').style.setProperty('--lc', set.lc);
  $('tabs').querySelector('[data-m=exam]').hidden = !set.unit;
  $('tabs').querySelector('[data-m=game]').hidden = !(set.unit && window.GateGame && GateGame.has(set.unit.n));
  showV('study');
  setMode(mode);
}
function setMode(m) {
  cur.mode = m;
  const tab = ['quiz', 'spell', 'test', 'train'].includes(m) ? 'train' : m;
  $('tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === tab)));
  if (window.speechSynthesis) speechSynthesis.cancel();
  stopListen();
  if (window.GateGame) GateGame.stop();
  ({list: listStart, card: cardStart, quiz: () => quizStart(false), spell: spellStart, listen: listenStart, test: () => quizStart(true), train: trainMenu, exam: examGate, game: gameStart})[m]();
}
// ---- 単語一覧(このユニットの単語をまとめて見る) ----
let LF = {f: 'all', hide: ''};
function listStart() {
  const ws = cur.ws, cnt = [0, 0, 0];
  ws.forEach(w => cnt[P(w).s]++);
  const show = ws.filter(w => LF.f === 'all' || String(P(w).s) === LF.f);
  const mk = {2: '<b class="vlk">✓</b>', 1: '<b class="vlng">まだ</b>', 0: '<b class="vl0">・</b>'};
  $('sBody').innerHTML = `<div class="vlbar">
      <div class="vlf" role="group" aria-label="しぼりこみ">${[['all', '全部', ws.length], ['2', '覚えた', cnt[2]], ['1', 'まだ', cnt[1]], ['0', '未学習', cnt[0]]].map(([k, t, n]) => `<button data-f="${k}" aria-pressed="${LF.f === k}">${t} ${n}</button>`).join('')}</div>
      <div class="vlf" role="group" aria-label="かくす">${[['', 'ぜんぶ表示'], ['m', '意味をかくす'], ['w', '英語をかくす']].map(([k, t]) => `<button data-h="${k}" aria-pressed="${LF.hide === k}">${t}</button>`).join('')}</div>
    </div>
    <p class="vlnote">${LF.hide ? 'かくした所はタップで表示。' : ''}行をタップすると詳しく見られます。</p>
    <ol class="vlist">${show.map(w => `<li><button class="vlrow" data-w="${esc(w.w)}">${mk[P(w).s]}<span class="vlno num">${w.i + 1}</span>
      <span class="vlw${LF.hide === 'w' ? ' vlh' : ''}" lang="en">${esc(w.w)}</span>
      <span class="vlm${LF.hide === 'm' ? ' vlh' : ''}"><small>${esc(w.pos)}</small>${esc(w.m)}</span></button>
      <button class="vlsp" data-sp="${esc(w.w)}" aria-label="${esc(w.w)} を読み上げ">${SPK}</button></li>`).join('') || '<li class="muted" style="padding:14px 4px">この条件の単語はありません</li>'}</ol>`;
  const b = $('sBody');
  b.querySelectorAll('[data-f]').forEach(x => x.onclick = () => { LF.f = x.dataset.f; listStart(); });
  b.querySelectorAll('[data-h]').forEach(x => x.onclick = () => { LF.hide = x.dataset.h; listStart(); });
  b.querySelectorAll('[data-sp]').forEach(x => x.onclick = () => speak(x.dataset.sp));
  b.querySelectorAll('.vlrow').forEach(x => x.onclick = e => {
    const h = e.target.closest('.vlh');
    if (h) { h.classList.remove('vlh'); return; }
    const w = byW.get(x.dataset.w); if (!w) return;
    sheet(w);
    const sc = document.querySelector('.scrim:last-of-type');
    if (sc) new MutationObserver((_, o) => { if (!sc.isConnected) { o.disconnect(); if (cur && cur.mode === 'list' && !$('study').hidden) { const y = scrollY; listStart(); scrollTo(0, y); } } }).observe(document.body, {childList: true});
  });
}
// ---- ゲーム(左右のゲートで単語を選ぶ。中身は game.js) ----
function gameStart() {
  const u = cur.unit;
  S.game = S.game || {};
  GateGame.start({el: $('sBody'), title: 'UNIT ' + u.n, unit: u.n, words: u.ws.map(w => ({w: w.w, m: w.m, i: w.i})), se, confetti, best: S.game[u.n] || 0,
    onBest: n => { S.game[u.n] = n; save(); }, onBack: () => setMode('train')});
}
$('tabs').onclick = e => { const b = e.target.closest('[data-m]'); if (b) setMode(b.dataset.m); };
$('bBack').onclick = renderHome; $('bBack2').onclick = renderHome; $('bBack3').onclick = renderHome;
// ---------- 設定 ----------
async function iconToggle() {
  if (S.set.icon) { S.set.icon = false; save(); if ('clearAppBadge' in navigator) navigator.clearAppBadge().catch(() => {}); return; }
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!('setAppBadge' in navigator) || !window.Notification || !standalone) { toast('ホーム画面に追加したアプリで開いてから設定してください'); return; }
  const r = await Notification.requestPermission().catch(() => 'denied');
  if (r !== 'granted') { toast('通知が許可されませんでした'); return; }
  S.set.icon = true; save(); appBadge(); toast('アイコンに連続日数を表示します');
}
function openSettings() {
  const sc = document.createElement('div');
  sc.className = 'scrim';
  const tg = (k, t, d) => `<div class="srow"><span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span><button class="sw" data-k="${k}" role="switch"></button></div>`;
  sc.innerHTML = `<div class="bs" role="dialog" aria-modal="true" aria-label="設定">
    <div class="row" style="justify-content:space-between"><strong style="font-size:20px">設定</strong><button class="back" data-x>閉じる</button></div>
    <div class="sh">読み上げ・音</div>
    ${tg('auto', '自動で読み上げ', 'カードや問題で単語を自動で発音する')}
    ${tg('slow', 'ゆっくり発音', '英語をゆっくり読む。通し聞きでは日本語訳の前に3秒あける')}
    ${tg('se', '効果音', '覚えた・正解のときにベルの音')}
    <div class="sh">通し聞き</div>
    <div class="srow"><span><b>読む速さ</b></span></div>
    <div class="seg" id="setRate">${RATES.map(r => `<button data-r="${r[0]}">${r[1]}</button>`).join('')}</div>
    ${tg('ls.word', '単語も読む')}${tg('ls.ja', '日本語訳も読む')}${tg('ls.twice', '英文を2回読む')}${tg('ls.loop', '最後まで行ったらくり返す')}${tg('ls.showEn', '英文を表示', 'オフにすると英文をぼかして聞き取りに集中')}${tg('ls.showJa', '訳を表示')}
    <div class="sh">ホーム画面のアイコン</div>
    ${tg('icon', 'アイコンに連続日数を表示', 'ホーム画面に追加したアプリのアイコンに赤い数字で表示(iOS 16.4以降・通知の許可が必要、通知は送りません)')}
    <p class="muted" style="font-size:12px;margin:18px 0 0;text-align:center">アプリの版：${window.APPV || '?'}</p>
  </div>`;
  const get = k => k.startsWith('ls.') ? !!lsSet()[k.slice(3)] : !!S.set[k];
  const paint = () => {
    sc.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-checked', String(get(b.dataset.k))));
    sc.querySelectorAll('[data-r]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.r) === lsSet().rate)));
    if (LS && $('lsn')) lsView();
  };
  const close = () => { sc.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  sc.onclick = async e => {
    if (e.target === sc || e.target.closest('[data-x]')) return close();
    const r = e.target.closest('[data-r]');
    if (r) { S.set.ls = Object.assign(lsSet(), {rate: Number(r.dataset.r)}); save(); return paint(); }
    const b = e.target.closest('[data-k]'); if (!b) return;
    const k = b.dataset.k;
    if (k === 'icon') await iconToggle();
    else if (k.startsWith('ls.')) S.set.ls = Object.assign(lsSet(), {[k.slice(3)]: !lsSet()[k.slice(3)]});
    else S.set[k] = !S.set[k];
    save(); paint();
    if (k === 'se' && S.set.se) se('ok');
    if (k === 'slow') speak('This is how fast I will read.');
  };
  document.addEventListener('keydown', onKey);
  document.body.append(sc);
  paint();
  sc.querySelector('[data-x]').focus();
}
$('bSet').onclick = openSettings; $('bSet2').onclick = openSettings;

// ---- 例文の通し聞き ----
// 単語 → 例文(英) → 訳(日) の順に、ユニットの全例文を続けて読み上げる
let jaVoice = null;
function pickJa() { const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || []; jaVoice = vs.find(v => /^ja[-_]JP/i.test(v.lang)) || null; }
if (window.speechSynthesis) { pickJa(); speechSynthesis.addEventListener('voiceschanged', pickJa); }
const LS_DEF = {word: true, ja: true, twice: false, loop: false, showEn: true, showJa: true, rate: 0.9};
const RATES = [[0.55, 'とてもゆっくり'], [0.7, 'ゆっくり'], [0.9, 'ふつう'], [1.05, '速め']];
// 設定の「ゆっくり発音」がオンなら、通し聞きもゆっくりにする
const lsRate = () => S.set.slow ? Math.min(lsSet().rate, 0.7) : lsSet().rate;
const slowNow = () => lsRate() <= 0.7;
let LS = null;
const lsSet = () => Object.assign({}, LS_DEF, S.set.ls);
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/></svg>';
function utter(text, lang, rate) {
  return new Promise(res => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang; u.rate = rate;
    if (lang === 'en-US' && voice) u.voice = voice;
    if (lang === 'ja-JP' && jaVoice) u.voice = jaVoice;
    // 一部の端末では終わりの合図が来ないことがあるので、長さから見た上限でも次へ進む
    const t = setTimeout(res, 2500 + text.length * (lang === 'ja-JP' ? 260 : 110) / rate);
    u.onend = u.onerror = () => { clearTimeout(t); res(); };
    speechSynthesis.speak(u);
  });
}
const wait = ms => new Promise(r => setTimeout(r, ms));
function listenStart() {
  if (!window.speechSynthesis) { $('sBody').innerHTML = '<div class="qbox res"><p>この端末は読み上げに対応していません。</p></div>'; return; }
  LS = {ws: cur.ws, i: 0, playing: false, gen: 0};
  $('sBody').innerHTML = `<div class="lsn" id="lsn">
    <div class="lsnow" aria-live="polite"><div class="n num" id="lsN"></div><div class="w" id="lsW" lang="en"></div><p class="ex" id="lsE" lang="en"></p><p class="exj" id="lsJ"></p></div>
    <div class="lsctl"><button id="lsPrev" aria-label="前の例文"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h2.5v14H6zM20 5v14L9.5 12z"/></svg></button>
      <button class="pri" id="lsPlay"></button>
      <button id="lsNext" aria-label="次の例文"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15.5 5H18v14h-2.5zM4 5v14l10.5-7z"/></svg></button></div>
    <div class="lsbar"><i id="lsBar"></i></div>
    <p class="lsinfo" id="lsInfo"></p>
    <ol class="lslist" id="lsL">${LS.ws.map((w, i) => `<li><button data-i="${i}"><span class="k">${i + 1}</span><span class="e" lang="en">${hi(w.ex)}</span><span class="j">${esc(w.exj)}</span></button></li>`).join('')}</ol>
  </div>`;
  $('lsPlay').onclick = () => LS.playing ? lsPause() : lsPlay();
  $('lsPrev').onclick = () => lsJump(Math.max(0, LS.i - 1));
  $('lsNext').onclick = () => lsJump(Math.min(LS.ws.length - 1, LS.i + 1));
  $('lsL').onclick = e => { const b = e.target.closest('[data-i]'); if (b) lsJump(Number(b.dataset.i)); };
  lsShow(); lsView();
}
function lsView() {
  const o = lsSet(), el = $('lsn'); if (!el) return;
  el.classList.toggle('noen', !o.showEn); el.classList.toggle('noja', !o.showJa);
  const sp = RATES.find(r => r[0] === lsRate()) || RATES[2];
  $('lsInfo').innerHTML = `速さ:<b>${sp[1]}</b>${o.word ? ' ・ 単語' : ''} ・ 英文${o.twice ? '×2' : ''}${o.ja ? ' ・ 日本語訳' + (slowNow() ? '(3秒あけて)' : '') : ''}${o.loop ? ' ・ くり返し' : ''} <button class="lnk" id="lsSet">変える</button>`;
  $('lsSet').onclick = openSettings;
  $('lsPlay').innerHTML = LS.playing ? PAUSE + '一時停止' : PLAY + (LS.i || LS.done ? '再生' : '通しで聞く');
}
function lsShow(scroll) {
  const w = LS.ws[LS.i];
  $('lsN').textContent = (LS.i + 1) + ' / ' + LS.ws.length;
  $('lsW').textContent = w.w; $('lsE').innerHTML = hi(w.ex); $('lsJ').textContent = w.exj;
  $('lsBar').style.width = ((LS.i + 1) / LS.ws.length * 100) + '%';
  $('lsL').querySelectorAll('li').forEach((li, k) => li.classList.toggle('cur', k === LS.i));
  if (scroll) { const li = $('lsL').children[LS.i]; if (li) li.scrollIntoView({block: 'nearest', behavior: 'smooth'}); }
}
async function lsPlay() {
  const g = ++LS.gen; LS.playing = true; LS.done = false; lsView();
  speechSynthesis.cancel();
  const alive = () => LS && LS.gen === g && LS.playing;
  while (alive()) {
    const w = LS.ws[LS.i], o = lsSet();
    lsShow(true); bump('v');
    // ゆっくりのときは英語をゆっくり読み、日本語訳の前に3秒の間をあける
    const er = lsRate(), slow = slowNow();
    if (o.word) { await utter(w.w, 'en-US', er); if (!alive()) return; await wait(450); }
    for (let k = 0; k < (o.twice ? 2 : 1) && alive(); k++) { await utter(plain(w.ex), 'en-US', er); if (alive()) await wait(600); }
    if (!alive()) return;
    if (o.ja) { if (slow) { await wait(2400); if (!alive()) return; } await utter(w.exj, 'ja-JP', 1); if (!alive()) return; }
    await wait(900);
    if (!alive()) return;
    if (LS.i < LS.ws.length - 1) LS.i++;
    else if (o.loop) LS.i = 0;
    else { LS.playing = false; LS.done = true; LS.i = 0; lsShow(true); lsView(); se('win'); toast('20文を通しで聞きました'); return; }
  }
}
function lsPause() { LS.playing = false; LS.gen++; speechSynthesis.cancel(); lsView(); }
function lsJump(i) { const was = LS.playing; lsPause(); LS.i = i; lsShow(true); if (was) lsPlay(); else lsView(); }
function stopListen() { if (LS) { LS.playing = false; LS.gen++; LS = null; if (window.speechSynthesis) speechSynthesis.cancel(); } }

// ---- カード ----
let C = null;
function cardStart(list) {
  const ws = list || cur.ws;
  C = {ws, i: 0, res: new Array(ws.length).fill('')};
  $('sBody').innerHTML = `
    <div class="wc" id="wc" role="button" tabindex="0" aria-label="タップで答えを見る">
      <button class="say" id="bSay" type="button">${SPK}発音</button>
      <span class="cno num" id="cNum"></span>
      <div class="en" id="cEn" lang="en"></div>
      <div class="ipa" id="cIpa"></div>
      <div class="ans"><div class="ja"><span id="cJa"></span><span class="sheet"></span></div>
        <div class="more"><p class="ex" id="cEx" lang="en"></p><p class="exj" id="cExj"></p><p class="nt" id="cNt"></p></div></div>
      <span class="hint" id="cHint">タップで意味 ・ 右へスワイプで覚えた／左でまだ</span>
    </div>
    <div class="acts"><button class="ng" id="bNg">まだ</button><button class="ok" id="bOk">覚えた</button></div>
    <div class="prog" id="cProg"></div>
    <div class="row" style="margin-top:14px"><button id="bPrev">← 前の単語</button><button id="bShuffle">シャッフル</button><button id="bExS">${SPK} 例文を聞く</button></div>`;
  const wc = $('wc');
  let swiped = false;
  wc.onclick = e => { if (swiped) { swiped = false; return; } if (e.target.closest('#bSay')) return; wc.classList.toggle('open'); };
  wc.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); wc.classList.toggle('open'); } };
  $('bSay').onclick = () => speak(C.ws[C.i].w);
  $('bExS').onclick = () => speak(plain(C.ws[C.i].ex));
  $('bOk').onclick = () => cardMark(true);
  $('bNg').onclick = () => cardMark(false);
  $('bPrev').onclick = () => { if (C.i > 0) { C.i--; cardShow(); } };
  $('bShuffle').onclick = () => cardStart(shuffle(C.ws));
  // スワイプ
  let sx = null, dx = 0;
  wc.onpointerdown = e => { if (e.target.closest('button')) return; sx = e.clientX; dx = 0; wc.style.transition = 'none'; };
  wc.onpointermove = e => { if (sx === null) return; dx = e.clientX - sx; wc.style.transform = `translateX(${dx}px) rotate(${dx / 30}deg)`; wc.dataset.sw = dx > 60 ? 'ok' : dx < -60 ? 'ng' : ''; };
  const end = () => { if (sx === null) return; wc.style.transition = ''; wc.style.transform = ''; delete wc.dataset.sw; const d = dx; sx = null; dx = 0; if (Math.abs(d) > 80) { swiped = true; setTimeout(() => { swiped = false; }, 400); cardMark(d > 0); } };
  wc.onpointerup = end; wc.onpointercancel = end; wc.onpointerleave = end;
  cardShow();
}
function cardShow() {
  const w = C.ws[C.i];
  $('wc').classList.remove('open');
  $('cNum').textContent = (C.i + 1) + ' / ' + C.ws.length;
  $('cEn').textContent = w.w;
  $('cIpa').textContent = '/' + w.ipa + '/';
  $('cJa').innerHTML = `<span class="pos">${esc(w.pos)}</span>${esc(w.m)}`;
  $('cEx').innerHTML = hi(w.ex); $('cExj').textContent = w.exj;
  $('cNt').textContent = w.nt; $('cNt').hidden = !w.nt;
  $('cProg').innerHTML = C.res.map((r, i) => `<i class="${i === C.i ? 'cur' : r}"></i>`).join('');
  bump('v');
  if (S.set.auto) speak(w.w);
}
function cardMark(ok) {
  const w = C.ws[C.i];
  if (ok && !known(w)) { bump('l'); addXP(1); }
  setP(w, p => { if (ok) learned(p); else { forgot(p); p.m++; } });
  C.res[C.i] = ok ? 'ok' : 'ng';
  se(ok ? 'ok' : 'ng');
  if (C.i < C.ws.length - 1) { C.i++; cardShow(); } else cardDone();
}
function cardDone() {
  const ng = C.ws.filter((w, i) => C.res[i] === 'ng'), okN = C.ws.length - ng.length;
  $('sBody').innerHTML = `<div class="qbox res">
    <p class="muted">カードを最後まで見ました</p>
    <div class="sc num">${okN}<small> / ${C.ws.length}</small></div>
    <p>覚えた ${okN}語 ・ まだ ${ng.length}語</p>
    ${ng.length ? `<ul class="miss">${ng.map(w => `<li><button data-w="${esc(w.w)}"><b>${esc(w.w)}</b><span>${esc(w.m1)}</span></button></li>`).join('')}</ul>` : '<p class="stamp">全部覚えた！</p>'}
    ${cur.unit && ready(cur.unit) ? '<p style="font-weight:900;margin:14px 0 0">このユニットの20語を全部覚えました！</p>' : ''}
    <div class="rbtn">${cur.unit && ready(cur.unit) ? '<button class="hot" id="rExam">受験しますか？</button>' : ''}${ng.length ? '<button class="pri" id="rNg">「まだ」だけもう一度</button>' : ''}<button id="rQuiz">トレーニングする</button><button id="rAll">最初からもう一度</button></div></div>`;
  if (!ng.length) { se('win'); confetti(); }
  bindMiss();
  if ($('rNg')) $('rNg').onclick = () => cardStart(ng);
  $('rQuiz').onclick = () => setMode('train');
  if ($('rExam')) $('rExam').onclick = () => setMode('exam');
  $('rAll').onclick = () => cardStart();
}
// ---- トレーニング(4択・つづり・確認テスト) ----
function trainMenu() {
  $('sBody').innerHTML = `<div class="tmenu">
    <button data-t="quiz"><b>4択</b><span>単語の意味を4つから選ぶ。英→日・日→英を切り替えられる</span></button>
    <button data-t="spell"><b>つづり</b><span>意味と例文を見て、英単語を書く</span></button>
    ${cur.unit ? '<button data-t="test"><b>確認テスト</b><span>ユニットの20語の意味を確かめるミニテスト</span></button>' : ''}
  </div>`;
  $('sBody').querySelector('.tmenu').onclick = e => { const b = e.target.closest('[data-t]'); if (b) setMode(b.dataset.t); };
}

// ---- 受験(入試レベルの空所補充) ----
// 選択肢の語形(decided など)から、もとの単語を探す
function lemma(f) {
  f = f.toLowerCase();
  const c = [f, f.replace(/s$/, ''), f.replace(/es$/, ''), f.replace(/ies$/, 'y'), f.replace(/ied$/, 'y'), f.replace(/ed$/, ''), f.replace(/d$/, ''),
    f.replace(/ing$/, ''), f.replace(/ing$/, 'e'), f.replace(/([^aeiou])\1(ed|ing)$/, '$1'), f.replace(/ier$/, 'y'), f.replace(/er$/, ''), f.replace(/ly$/, '')];
  for (const x of c) if (byW.has(x)) return byW.get(x);
  return null;
}
const EX = window.EXAM || [];
const examOf = w => EX[w.i];
function examGate() {
  const u = cur.unit;
  if (!u) {
    $('sBody').innerHTML = `<div class="qbox res"><p class="muted">受験</p>
      <p style="text-align:left;line-height:1.8">ここにある${cur.ws.filter(examOf).length}語で、英文の( )に入る単語を選ぶ<b>入試レベルの問題</b>を解きます。</p>
      <div class="rbtn"><button class="hot" id="gGo">受験する</button></div></div>`;
    $('gGo').onclick = () => examStart(cur.ws);
    return;
  }
  const left = u.ws.filter(w => !known(w));
  if (left.length) {
    $('sBody').innerHTML = `<div class="qbox res"><p class="muted">受験</p>
      <div class="sc num">${20 - left.length}<small> / 20</small></div>
      <p>このユニットの20語を全部「覚えた」にすると、<b>入試レベルの問題</b>を受験できます。</p>
      <p class="muted">あと${left.length}語:${left.slice(0, 8).map(w => esc(w.w)).join(', ')}${left.length > 8 ? ' …' : ''}</p>
      <div class="rbtn"><button class="pri" id="gCard">カードで覚える</button></div></div>`;
    $('gCard').onclick = () => { setMode('card'); if (left.length < 20) cardStart(left); };
    return;
  }
  const b = exBest(u);
  $('sBody').innerHTML = `<div class="qbox res"><p class="muted">UNIT ${u.n} 受験</p>
    <p class="stamp" style="transform:rotate(-3deg)">受験しますか？</p>
    <p style="text-align:left;line-height:1.8">英文の( )に入る単語を4つから選ぶ、<b>入試レベルの問題</b>が20問出ます。<br>選択肢はどれも同じ品詞・同じ形なので、<b>文の意味を考えないと解けません</b>。80点以上で合格です。</p>
    ${b ? `<p>${stars(starOf(u))}　自己ベスト ${b}点</p>` : ''}
    <div class="rbtn"><button class="hot" id="gGo">受験する</button></div></div>`;
  $('gGo').onclick = () => examStart(u.ws);
}
let E = null;
function examStart(ws) {
  const items = shuffle(ws.filter(examOf));
  E = {items, k: 0, ok: 0, miss: []};
  if (!items.length) { $('sBody').innerHTML = '<div class="qbox res"><p>この単語にはまだ受験問題がありません。</p></div>'; return; }
  $('sBody').innerHTML = '<div class="qbox" id="qbox"></div>';
  examShow();
}
const blankify = t => esc(t).replace('( )', '<span class="gap">　　　　</span>');
function examShow() {
  const w = E.items[E.k], [sen, ans, ds] = examOf(w);
  const opts = shuffle([ans, ...ds]);
  $('qbox').innerHTML = `<div class="qtop"><span class="muted num">第${E.k + 1}問 / ${E.items.length}</span><span class="muted num">正解 ${E.ok}</span></div>
    <p class="qs" lang="en">${blankify(sen)}</p>
    <div class="ch en-opt" id="ch">${opts.map((o, k) => `<button data-o="${esc(o)}" lang="en"><span class="no">${'①②③④'[k]}</span>${esc(o)}</button>`).join('')}</div>
    <div class="fb" id="fb"></div>`;
  $('ch').onclick = e => { const b = e.target.closest('[data-o]'); if (b && !$('ch').dataset.done) examAnswer(b); };
}
function examAnswer(b) {
  const w = E.items[E.k], [sen, ans, ds, ja] = examOf(w), ok = b.dataset.o === ans;
  $('ch').dataset.done = '1';
  $('ch').querySelectorAll('button').forEach(x => { x.disabled = true; if (x.dataset.o === ans) x.classList.add('right'); });
  bump('a');
  if (ok) { E.ok++; bump('c'); se('ok'); addXP(3); setP(w, p => { p.c++; }); }
  else { E.miss.push(w); b.classList.add('wrong'); se('ng'); setP(w, p => { p.m++; }); }
  const mean = f => { const x = lemma(f); return x ? esc(x.m1) : ''; };
  $('fb').innerHTML = `<p style="margin:0;font-weight:900;color:${ok ? 'var(--mint)' : 'var(--coral)'}">${ok ? '正解！' : '正解は ' + esc(ans)}</p>
    <p class="ex" lang="en">${esc(sen).replace('( )', '<mark>' + esc(ans) + '</mark>')}</p><p class="exj">${esc(ja)}</p>
    <ul class="opts">${[ans, ...ds].map(o => `<li class="${o === ans ? 'a' : ''}"><b lang="en">${esc(o)}</b><span>${mean(o)}</span></li>`).join('')}</ul>
    <button class="nextb ${ok ? '' : 'pri'}" id="bNx">${E.k < E.items.length - 1 ? '次の問題' : '結果を見る'}</button>`;
  $('bNx').onclick = () => { if (++E.k < E.items.length) examShow(); else examDone(); };
  $('bNx').focus({preventScroll: true});
  if (S.set.auto) speak(sen.replace('( )', ans));
}
function examDone() {
  const u = cur.unit, pct = Math.round(E.ok / E.items.length * 100);
  S.ex = S.ex || {};
  const before = u ? exBest(u) : 0, wasPassed = !u || before >= 80;
  if (u) { S.ex[u.n] = Math.max(before, pct); save(); }
  const best = u ? S.ex[u.n] : pct;
  const pass = pct >= 80;
  if (pass) { se('win'); confetti(); if (!wasPassed) addXP(30); }
  $('sBody').innerHTML = `<div class="qbox res">
    <p class="muted">${u ? 'UNIT ' + u.n + ' ' : ''}受験の結果</p>
    <div class="sc num">${pct}<small>点</small></div>
    ${pass ? '<p class="stamp">合格</p>' : '<p style="font-weight:900;color:var(--coral)">不合格(80点で合格)</p>'}
    <p>${stars(pct >= 100 ? 3 : pct >= 80 ? 2 : pct >= 60 ? 1 : 0)}${u ? '　自己ベスト ' + best + '点' : ''}</p>
    ${E.miss.length ? `<p class="muted" style="margin-top:14px">間違えた単語(タップで詳しく)</p><ul class="miss">${E.miss.map(w => `<li><button data-w="${esc(w.w)}"><b>${esc(w.w)}</b><span>${esc(w.m1)}</span></button></li>`).join('')}</ul>` : '<p>全問正解！</p>'}
    <div class="rbtn">${E.miss.length ? '<button class="pri" id="rMiss">間違えた問題だけ解き直す</button>' : ''}<button id="rAgain">もう一度受験する</button><button id="rHome">一覧へ戻る</button></div></div>`;
  bindMiss();
  const miss = E.miss.slice();
  if ($('rMiss')) $('rMiss').onclick = () => examStart(miss);
  $('rAgain').onclick = () => examStart(u ? u.ws : cur.ws);
  $('rHome').onclick = renderHome;
}
function bindMiss() { $('sBody').querySelectorAll('.miss').forEach(m => m.onclick = e => { const b = e.target.closest('[data-w]'); if (b) sheet(byW.get(b.dataset.w)); }); }
document.addEventListener('keydown', e => {
  if ($('vVo').hidden || $('study').hidden || !cur || cur.mode !== 'card' || !$('wc') || document.querySelector('.scrim')) return;
  if (e.target.matches('input,textarea,select')) return;
  if (e.key === 'ArrowRight') cardMark(true); else if (e.key === 'ArrowLeft') cardMark(false); else if (e.key === 'ArrowUp') speak(C.ws[C.i].w);
});

// ---- 4択・確認テスト ----
let Q = null;
function quizStart(test, list) {
  const ws = list || cur.ws;
  const items = shuffle(ws).map((w, k) => ({w, dir: test ? (k % 3 === 2 ? 'je' : 'ej') : S.set.dir}));
  Q = {test, items, k: 0, ok: 0, combo: 0, miss: [], ws};
  $('sBody').innerHTML = `${test ? '<p class="muted" style="margin:0 0 10px">ユニット全体から出題。80点以上で合格、100点で星3つ。</p>' : `<div class="row" style="margin-bottom:12px"><button id="dir" class="back">${S.set.dir === 'ej' ? '英 → 日' : '日 → 英'}</button><span class="muted">押すと出題の向きを変えられます</span></div>`}
    <div class="qbox" id="qbox"></div>`;
  if ($('dir')) $('dir').onclick = () => { S.set.dir = S.set.dir === 'ej' ? 'je' : 'ej'; save(); quizStart(false); };
  quizShow();
}
function quizShow() {
  const it = Q.items[Q.k], w = it.w, ej = it.dir === 'ej';
  const opts = shuffle([w, ...distractors(w, 3, ej ? 'm1' : 'w')]);
  $('qbox').innerHTML = `<div class="qtop"><span class="muted num">${Q.k + 1} / ${Q.items.length}</span><span class="combo" id="combo">${Q.combo >= 2 ? Q.combo + ' COMBO' : ''}</span></div>
    ${ej ? `<div class="qq" lang="en">${esc(w.w)}</div><div class="qx">/${esc(w.ipa)}/</div>` : `<div class="qq jp"><span class="pos">${esc(w.pos)}</span>${esc(w.m)}</div>`}
    <div class="ch${ej ? '' : ' en-opt'}" id="ch">${opts.map(o => `<button data-w="${esc(o.w)}"${ej ? '' : ' lang="en"'}>${esc(ej ? o.m1 : o.w)}</button>`).join('')}</div>
    <div class="fb" id="fb"></div>`;
  if (ej && S.set.auto) speak(w.w);
  $('ch').onclick = e => { const b = e.target.closest('[data-w]'); if (b && !$('ch').dataset.done) quizAnswer(b); };
}
function quizAnswer(b) {
  const it = Q.items[Q.k], w = it.w, ok = b.dataset.w === w.w;
  $('ch').dataset.done = '1';
  $('ch').querySelectorAll('button').forEach(x => { x.disabled = true; if (x.dataset.w === w.w) x.classList.add('right'); });
  bump('a');
  if (ok) { Q.ok++; Q.combo++; bump('c'); se('ok'); addXP(2 + (Q.combo >= 5 ? 1 : 0)); setP(w, p => { p.c++; }); }
  else { Q.combo = 0; Q.miss.push(w); b.classList.add('wrong'); $('qbox').classList.add('shake'); setTimeout(() => $('qbox') && $('qbox').classList.remove('shake'), 400); se('ng'); setP(w, p => { p.m++; if (p.s === 2) forgot(p); }); }
  const cb = $('combo'); cb.textContent = Q.combo >= 2 ? Q.combo + ' COMBO' : ''; cb.classList.remove('go'); void cb.offsetWidth; if (Q.combo >= 2) cb.classList.add('go');
  $('fb').innerHTML = `<p style="margin:0;font-weight:900;color:${ok ? 'var(--mint)' : 'var(--coral)'}">${ok ? '正解！' : '正解は ' + esc(w.w) + '：' + esc(w.m1)}</p>
    <p class="ex" lang="en">${hi(w.ex)}</p><p class="exj">${esc(w.exj)}</p>
    <button class="nextb ${ok ? '' : 'pri'}" id="bNx">${Q.k < Q.items.length - 1 ? '次へ' : '結果を見る'}</button>`;
  $('bNx').onclick = quizNext;
  $('bNx').focus({preventScroll: true});
  if (S.set.auto || !ok) speak(w.w);
}
function quizNext() { if (++Q.k < Q.items.length) quizShow(); else quizDone(); }
function quizDone() {
  const pct = Math.round(Q.ok / Q.items.length * 100);
  let extra = '';
  if (Q.test && cur.unit) {
    const u = cur.unit, before = S.best[u.n] || 0, wasPassed = before >= 80;
    S.best[u.n] = Math.max(before, pct); save();
    if (pct >= 80) { extra = `<p class="stamp">合格</p>`; se('win'); confetti(); if (!wasPassed) addXP(30); }
    if (pct === 100) Q.ws.forEach(w => setP(w, p => { if (p.s !== 2) learned(p); }));
    extra += `<p>${stars(pct >= 100 ? 3 : pct >= 80 ? 2 : pct >= 60 ? 1 : 0)}　自己ベスト ${S.best[u.n]}点</p>`;
  } else if (pct === 100) { se('win'); confetti(); }
  $('sBody').innerHTML = `<div class="qbox res">
    <p class="muted">${Q.test ? '確認テストの結果' : '4択の結果'}</p>
    <div class="sc num">${Q.test ? pct + '<small>点</small>' : Q.ok + '<small> / ' + Q.items.length + '</small>'}</div>
    ${extra}
    ${Q.miss.length ? `<p class="muted" style="margin-top:14px">間違えた単語（タップで詳しく）</p><ul class="miss">${Q.miss.map(w => `<li><button data-w="${esc(w.w)}"><b>${esc(w.w)}</b><span>${esc(w.m1)}</span></button></li>`).join('')}</ul>` : '<p>全問正解！</p>'}
    <div class="rbtn">${Q.miss.length ? '<button class="pri" id="rMiss">間違えた単語をもう一度</button>' : ''}<button id="rAgain">${Q.test ? 'もう一度テスト' : 'もう一度'}</button>${!Q.test && cur.unit ? '<button id="rTest">確認テストに挑戦</button>' : ''}<button id="rHome">一覧へ戻る</button></div></div>`;
  bindMiss();
  const miss = Q.miss.slice(), test = Q.test;
  if ($('rMiss')) $('rMiss').onclick = () => { cur.mode = 'quiz'; $('tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === 'train'))); quizStart(false, miss); };
  $('rAgain').onclick = () => quizStart(test);
  if ($('rTest')) $('rTest').onclick = () => setMode('test');
  $('rHome').onclick = renderHome;
}

// ---- つづり ----
let Sp = null;
function spellStart(list) {
  Sp = {ws: shuffle(list || cur.ws), k: 0, ok: 0, miss: []};
  $('sBody').innerHTML = '<div class="qbox" id="qbox"></div>';
  spellShow();
}
function spellShow() {
  const w = Sp.ws[Sp.k], t = target(w);
  const blankS = esc(w.ex).replace(/\*(.+?)\*/, () => `<span class="blank">${esc(t[0])}${'＿'.repeat(Math.max(1, t.length - 1))}</span>`);
  Sp.hint = 1;
  $('qbox').innerHTML = `<div class="qtop"><span class="muted num">${Sp.k + 1} / ${Sp.ws.length}</span><span class="muted">${w.w.length}文字</span></div>
    <div class="qq jp" style="margin-bottom:8px"><span class="pos">${esc(w.pos)}</span>${esc(w.m)}</div>
    <p class="ex" lang="en" style="font-size:18px">${blankS}</p><p class="exj">${esc(w.exj)}</p>
    ${t.toLowerCase() !== w.w.toLowerCase() ? '<p class="muted" style="margin:6px 0 0">※文中は変化した形です。答えは見出し語（原形）で入力</p>' : ''}
    <form class="sp" id="spf" autocomplete="off"><input id="spi" lang="en" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${esc(w.w[0])}…" aria-label="英単語を入力"><button class="pri">答える</button></form>
    <div class="row" style="margin-top:10px"><button id="spH" class="back">ヒント</button><button id="spS" class="back">${SPK} 発音</button><button id="spP" class="back">わからない</button></div>
    <div class="fb" id="fb"></div>`;
  const inp = $('spi');
  setTimeout(() => inp.focus({preventScroll: true}), 50);
  $('spf').onsubmit = e => { e.preventDefault(); if (!inp.disabled && inp.value.trim()) spellCheck(inp.value); };
  $('spH').onclick = () => { Sp.hint = Math.min(w.w.length, Sp.hint + 1); inp.placeholder = w.w.slice(0, Sp.hint) + '…'; inp.focus(); };
  $('spS').onclick = () => speak(w.w);
  $('spP').onclick = () => spellCheck('');
}
function spellCheck(v) {
  const w = Sp.ws[Sp.k], ok = v.trim().toLowerCase() === w.w.toLowerCase();
  $('spi').disabled = true; $('spf').querySelector('button').disabled = true;
  bump('a');
  if (ok) { Sp.ok++; bump('c'); se('ok'); addXP(3); setP(w, p => { p.c++; }); }
  else { Sp.miss.push(w); se('ng'); setP(w, p => { p.m++; if (p.s === 2) forgot(p); }); }
  $('fb').innerHTML = `<p style="margin:0;font-weight:900;color:${ok ? 'var(--mint)' : 'var(--coral)'}">${ok ? '正解！' : '正解は'} <span style="font:600 26px var(--serif);color:var(--ink)" lang="en">${esc(w.w)}</span> <span class="muted">/${esc(w.ipa)}/</span></p>
    <p class="ex" lang="en">${hi(w.ex)}</p>${w.nt ? `<p class="nt">${esc(w.nt)}</p>` : ''}
    <button class="nextb ${ok ? '' : 'pri'}" id="bNx">${Sp.k < Sp.ws.length - 1 ? '次へ' : '結果を見る'}</button>`;
  if (S.set.auto || !ok) speak(w.w);
  $('bNx').onclick = () => { if (++Sp.k < Sp.ws.length) spellShow(); else spellDone(); };
  $('bNx').focus({preventScroll: true});
}
function spellDone() {
  $('sBody').innerHTML = `<div class="qbox res"><p class="muted">つづりの結果</p><div class="sc num">${Sp.ok}<small> / ${Sp.ws.length}</small></div>
    ${Sp.miss.length ? `<ul class="miss">${Sp.miss.map(w => `<li><button data-w="${esc(w.w)}"><b>${esc(w.w)}</b><span>${esc(w.m1)}</span></button></li>`).join('')}</ul>` : '<p class="stamp">パーフェクト！</p>'}
    <div class="rbtn">${Sp.miss.length ? '<button class="pri" id="rMiss">間違えた単語をもう一度</button>' : ''}<button id="rAgain">もう一度</button><button id="rHome">一覧へ戻る</button></div></div>`;
  if (!Sp.miss.length) { se('win'); confetti(); }
  bindMiss();
  const miss = Sp.miss.slice();
  if ($('rMiss')) $('rMiss').onclick = () => spellStart(miss);
  $('rAgain').onclick = () => spellStart();
  $('rHome').onclick = renderHome;
}

// ---------- タイムアタック ----------
let TA = null;
function taPool() {
  // 学習済みのユニットまで(最低3ユニット分)から出題
  const upto = Math.max(3, units.findIndex(u => !passed(u)) + 1 || units.length, (S.last || 0) + 1);
  return units.slice(0, upto).flatMap(u => u.ws);
}
function taIntro() {
  const n = taPool().length;
  $('taBody').innerHTML = `<div class="qbox taintro">
    <p class="muted">60秒で何問とれるか</p>
    <div class="big2 num">60<small style="font-size:22px">秒</small></div>
    <p>英単語の意味を4択で答えます。正解で <b>+10点</b>、連続正解でボーナス。<br>まちがえると <b>3秒</b> 減ります。</p>
    <p class="muted">出題範囲：UNIT 1〜${Math.ceil(n / 20)}（${n}語）・自己ベスト <b class="num">${S.ta}</b>点</p>
    <button class="hot nextb" id="taGo" style="font-size:19px">スタート</button></div>`;
  $('taGo').onclick = taStart;
}
function taStart() {
  stopTA();
  const pool = shuffle(taPool());
  TA = {pool, k: 0, score: 0, combo: 0, miss: [], ok: 0, n: 0, end: performance.now() + 60000, raf: 0, lock: false};
  $('taBody').innerHTML = `<div class="tabar"><i id="taBar"></i></div>
    <div class="row" style="justify-content:space-between;margin:12px 0"><span class="tasc num" id="taSc">0</span><span class="combo" id="taCb"></span><span id="taT" class="num">60.0</span></div>
    <div class="qbox" id="taBox"></div>`;
  taQ();
  const tick = () => {
    if (!TA) return;
    const left = Math.max(0, TA.end - performance.now());
    $('taT').textContent = (left / 1000).toFixed(1); $('taT').classList.toggle('low', left < 10000);
    $('taBar').style.width = (left / 600) + '%';
    if (left <= 0) return taDone();
    TA.raf = requestAnimationFrame(tick);
  };
  TA.raf = requestAnimationFrame(tick);
}
function taQ() {
  const w = TA.pool[TA.k % TA.pool.length];
  const opts = shuffle([w, ...distractors(w, 3, 'm1')]);
  $('taBox').innerHTML = `<div class="qq" lang="en">${esc(w.w)}</div><div class="ch" id="taCh">${opts.map(o => `<button data-w="${esc(o.w)}">${esc(o.m1)}</button>`).join('')}</div>`;
  TA.lock = false;
  $('taCh').onclick = e => {
    const b = e.target.closest('[data-w]'); if (!b || TA.lock) return;
    TA.lock = true; TA.n++;
    const ok = b.dataset.w === w.w;
    bump('a');
    if (ok) { TA.ok++; TA.combo++; TA.score += 10 + Math.min(TA.combo - 1, 10) * 2; b.classList.add('right'); se('ok'); bump('c'); setP(w, p => { p.c++; }); }
    else { TA.combo = 0; TA.end -= 3000; TA.miss.push(w); b.classList.add('wrong'); $('taCh').querySelector(`[data-w="${CSS.escape(w.w)}"]`).classList.add('right'); se('ng'); setP(w, p => { p.m++; if (p.s === 2) forgot(p); }); }
    $('taSc').textContent = TA.score;
    const cb = $('taCb'); cb.textContent = TA.combo >= 2 ? TA.combo + ' COMBO' : ''; cb.classList.remove('go'); void cb.offsetWidth; if (TA.combo >= 2) cb.classList.add('go');
    setTimeout(() => { if (TA) { TA.k++; taQ(); } }, ok ? 250 : 900);
  };
}
function stopTA() { if (TA) { cancelAnimationFrame(TA.raf); TA = null; } }
function taDone() {
  const t = TA; stopTA();
  const best = t.score > S.ta; if (best) S.ta = t.score;
  save(); bump('t');
  addXP(Math.round(t.score / 10));
  if (best && t.score > 0) { se('win'); confetti(); }
  $('taBody').innerHTML = `<div class="qbox res"><p class="muted">タイムアップ！</p><div class="sc num">${t.score}<small>点</small></div>
    ${best && t.score > 0 ? '<p class="stamp">自己ベスト！</p>' : `<p class="muted">自己ベスト ${S.ta}点</p>`}
    <p>${t.ok} / ${t.n} 問正解${t.n ? `（正答率 ${Math.round(t.ok / t.n * 100)}%）` : ''}</p>
    ${t.miss.length ? `<ul class="miss" id="taMiss">${t.miss.map(w => `<li><button data-w="${esc(w.w)}"><b>${esc(w.w)}</b><span>${esc(w.m1)}</span></button></li>`).join('')}</ul>` : ''}
    <div class="rbtn"><button class="hot" id="taRe">もう一度</button><button id="taHome">一覧へ戻る</button></div></div>`;
  if ($('taMiss')) $('taMiss').onclick = e => { const b = e.target.closest('[data-w]'); if (b) sheet(byW.get(b.dataset.w)); };
  $('taRe').onclick = taStart; $('taHome').onclick = renderHome;
}

// ---------- 記録 ----------
function renderLog() {
  const s = streak(); let A = 0, Cc = 0;
  for (const k in S.log) { A += S.log[k].a || 0; Cc += S.log[k].c || 0; }
  $('lgCur').textContent = s.cur; $('lgMax').textContent = s.max; $('lgDays').textContent = s.days; $('lgAcc').textContent = A ? Math.round(Cc / A * 100) + '%' : '–';
  $('badges').innerHTML = MILES.map(m => `<div class="bdg${s.max >= m[0] ? ' got' : ''}"><i>${m[1]}</i><b>${m[2]}</b>${s.max >= m[0] ? '獲得' : 'あと' + (m[0] - s.cur) + '日'}</div>`).join('');
  $('lvp').innerHTML = [1, 2, 3].map(lv => {
    const ws = words.filter(w => w.lv === lv), k = ws.filter(known).length, l = ws.filter(w => P(w).s === 1).length;
    return `<div class="lvr"><b style="color:${LV[lv].c}">${LV[lv].name}</b><span class="b"><i style="width:${k / ws.length * 100}%;background:${LV[lv].c}"></i><i style="width:${l / ws.length * 100}%;background:color-mix(in srgb,var(--coral) 45%,transparent)"></i></span><span class="num">${k} / ${ws.length}</span></div>`;
  }).join('') + '<p class="muted" style="margin:0">色の濃い部分が「覚えた」、薄い赤が「まだ」の単語です。</p>';
  const t = new Date();
  CAL.render($('calBox'));
  const rows = Array.from({length: 14}, (_, i) => addDays(t, -i)), mx = Math.max(1, ...rows.map(d => L(dkey(d)).l));
  $('days').innerHTML = rows.map((d, i) => { const x = L(dkey(d));
    return `<li><span>${i === 0 ? '今日' : i === 1 ? '昨日' : (d.getMonth() + 1) + '/' + d.getDate() + '（' + WD[d.getDay()] + '）'}</span><span class="b"><i style="width:${x.l / mx * 100}%"></i></span><span class="t"><b>${x.l}</b>語 ・ <b>${x.a}</b>問${x.a ? ' ' + Math.round(x.c / x.a * 100) + '%' : ''}${x.x ? ' ・ <b>' + x.x + '</b>XP' : ''}</span></li>`; }).join('');
  $('bkT').value = '';
}
$('bkC').onclick = async () => {
  const s = 'VOCAB1:' + btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  $('bkT').value = s;
  try { await navigator.clipboard.writeText(s); toast('記録をコピーしました'); } catch { $('bkT').select(); toast('文字を選んだので、コピーしてください'); }
};
$('bkL').onclick = () => {
  const v = $('bkT').value.trim();
  if (!v) { toast('上の欄に記録の文字を貼り付けてください'); return; }
  try {
    const o = JSON.parse(decodeURIComponent(escape(atob(v.replace(/^VOCAB1:/, '')))));
    if (!o || typeof o.p !== 'object') throw 0;
    if (!confirm('今の記録を、貼り付けた記録で置き換えますか？')) return;
    S = Object.assign(blank(), o, {set: Object.assign(blank().set, o.set)}); save(); CAL.merge(S.log); renderLog(); toast('記録を読み込みました');
  } catch { toast('読み込めませんでした。文字が全部貼り付けられているか確認してください'); }
};
$('bkR').onclick = () => { if (confirm('学習の記録をすべて消します。元に戻せません。よろしいですか？')) { S = blank(); save(); renderLog(); toast('記録を消しました'); } };

// ---------- 起動 ----------
document.addEventListener('tabchange', e => { if (e.detail === 'vVo' && !$('home').hidden) renderHome(); if (e.detail !== 'vVo') { stopListen(); if (cur && cur.mode === 'listen' && !$('study').hidden) listenStart(); stopTA(); if (!$('tav').hidden) taIntro(); } });
if (!words.length) { $('levels').innerHTML = '<p class="muted">単語データを読み込めませんでした。ページを再読み込みしてください。</p>'; }
renderHome();
if (words.length) intro();
}

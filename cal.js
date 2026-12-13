// 学習カレンダー・連続記録のエフェクト・消音モード対応。どのタブからも使う共通の部品。
// 記録はこの端末の localStorage('cal1')にだけ保存する。
'use strict';
{
// ---------- 消音モード ----------
// iPhoneの消音スイッチ(サイレント)がオンのときは、このページの効果音を鳴らさない(iOS 16.4以降のSafari)
// ただし ambient のままだとマイクが使えないので、マイクを使う間だけ通常(auto)に戻す
const setAS = t => { if (window.SAFE) return; try { if (navigator.audioSession && navigator.audioSession.type !== t) navigator.audioSession.type = t; } catch {} };
setAS('ambient');
window.AUDIO = {mic(on) { setAS(on ? 'auto' : 'ambient'); }};

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const dkey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
const today = () => dkey(new Date());
const WD = ['日', '月', '火', '水', '木', '金', '土'];

// ---------- 記録 ----------
// 1日ごと: o=開いた, w=覚えた単語, q=解いた問題, v=見たカード, s=書いた英作文, c=英会話で送った数, t=翻訳した数
const KEY = 'cal1';
let C = {d: {}, fx: ''};
try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && v.d) C = Object.assign(C, v); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(C)); } catch {} };
const D = k => Object.assign({o: 0, w: 0, q: 0, v: 0, s: 0, c: 0, t: 0}, C.d[k]);
const studied = k => { const x = D(k); return x.w + x.q + x.v + x.s + x.c > 0; };
// 単語タブの今までの記録を取り込む(初回・記録の読み込み時)
function merge(log) {
  for (const k in log || {}) {
    const a = log[k] || {}, x = D(k);
    x.w = Math.max(x.w, a.l || 0); x.q = Math.max(x.q, a.a || 0); x.v = Math.max(x.v, a.v || 0);
    if (x.w + x.q + x.v) x.o = 1;
    C.d[k] = x;
  }
  save();
}
try { if (!C.merged) { merge((JSON.parse(localStorage.getItem('vocab1') || '{}')).log); C.merged = 1; save(); } } catch {}
function opened() { const k = today(), x = D(k); if (!x.o) { x.o = 1; C.d[k] = x; save(); } }
opened();
document.addEventListener('visibilitychange', () => { if (!document.hidden) opened(); });

function streak() {
  const t = new Date();
  let d = studied(dkey(t)) ? t : addDays(t, -1), cur = 0;
  while (studied(dkey(d))) { cur++; d = addDays(d, -1); }
  const ks = Object.keys(C.d).filter(studied).sort();
  let mx = 0, run = 0, prev = null;
  for (const k of ks) {
    const [y, m, dd] = k.split('-').map(Number), dt = new Date(y, m - 1, dd);
    run = prev && dkey(addDays(prev, 1)) === k ? run + 1 : 1;
    mx = Math.max(mx, run); prev = dt;
  }
  return {cur, max: Math.max(mx, cur), days: ks.length, opened: Object.keys(C.d).filter(k => D(k).o).length, todayDone: studied(dkey(t))};
}
// 学習を記録する。その日はじめての学習なら、連続日数に応じたエフェクトを出す
function bump(kind, n = 1) {
  const k = today(), was = studied(k), x = D(k);
  x[kind] = (x[kind] || 0) + n; x.o = 1; C.d[k] = x; save();
  if (!was && studied(k) && C.fx !== k) {
    C.fx = k; save();
    const s = streak();
    setTimeout(() => { celebrate(s.cur); document.dispatchEvent(new CustomEvent('streakup', {detail: s})); }, 350);
  }
}

// ---------- 連続記録のエフェクト ----------
const TIERS = [
  [1, 'spark', '✨', 'キラキラ'], [3, 'confetti', '🎊', '紙吹雪'], [5, 'balloon', '🎈', '風船'],
  [7, 'firework', '🎆', '花火'], [14, 'star', '🌠', '流れ星'], [21, 'sakura', '🌸', '桜吹雪'],
  [30, 'gold', '🪙', '金色の雨'], [50, 'rainbow', '🌈', '虹と花火'], [100, 'grand', '👑', 'グランドフィナーレ']];
const tierFor = n => [...TIERS].reverse().find(t => t[0] <= Math.max(1, n));
const nextTier = n => TIERS.find(t => t[0] > n);
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let run = 0;
function play(name) {
  if (reduce() || window.SAFE) return;
  const cv = $('fx'), x = cv.getContext('2d'), dpr = devicePixelRatio || 1;
  const W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const id = ++run, P = [], R = Math.random, now = () => performance.now();
  const t0 = now(), END = name === 'grand' ? 6500 : 4200;
  const pal = ['#ff5a4e', '#ffd23f', '#16946f', '#2f6fe0', '#ff8fb1', '#ffffff', '#b07cff'];
  const add = p => P.push(Object.assign({t: 0, life: 1e9}, p));
  // 部品
  const sparks = (cx, cy, n, cols, sp = 7) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, v = R() * sp + 2; add({k: 'dot', x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .06, dr: .965, r: R() * 2 + 1.6, c: cols[R() * cols.length | 0], life: 70 + R() * 40}); } };
  const confetti = (n, fromTop) => { for (let i = 0; i < n; i++) add(fromTop ? {k: 'paper', x: R() * W, y: -20 - R() * H * .6, vx: (R() - .5) * 2, vy: R() * 2 + 2, g: .03, dr: .99, r: R() * 5 + 4, c: pal[R() * pal.length | 0], a: R() * 6, va: (R() - .5) * .3, life: 300} : {k: 'paper', x: W / 2, y: H * .4, vx: (R() - .5) * 16, vy: -R() * 14 - 4, g: .35, dr: .985, r: R() * 5 + 4, c: pal[R() * pal.length | 0], a: R() * 6, va: (R() - .5) * .4, life: 200}); };
  const rocket = (delay, cx) => add({k: 'rocket', x: cx, y: H + 10, vx: (R() - .5) * 1.5, vy: -(H * .018 + R() * 3), g: .12, dr: 1, delay, c: pal[R() * 5 | 0], life: 400});
  const sched = [];
  const at = (ms, f) => sched.push([ms, f]);
  if (name === 'spark' || name === 'grand') { at(0, () => { sparks(W / 2, H * .42, 70, ['#ffd23f', '#fff6c2', '#ffffff']); for (let i = 0; i < 26; i++) add({k: 'star4', x: R() * W, y: R() * H * .8, r: R() * 8 + 6, c: '#ffd23f', life: 60 + R() * 80, delay: R() * 40}); }); }
  if (name === 'confetti') { at(0, () => confetti(130, false)); at(250, () => confetti(90, true)); }
  if (name === 'balloon') { for (let i = 0; i < 16; i++) add({k: 'balloon', x: R() * W, y: H + 40 + R() * H * .5, vx: 0, vy: -(R() * 1.6 + 2.2), r: R() * 10 + 20, c: pal[R() * 5 | 0], ph: R() * 6, life: 600}); at(0, () => confetti(60, false)); }
  if (name === 'firework' || name === 'rainbow' || name === 'grand') { const n = name === 'firework' ? 6 : 8; for (let i = 0; i < n; i++) rocket(i * 22 + (name === 'grand' ? 60 : 0), W * (.15 + R() * .7)); }
  if (name === 'star' || name === 'grand') { add({k: 'night', life: 230}); for (let i = 0; i < 40; i++) add({k: 'twinkle', x: R() * W, y: R() * H * .7, r: R() * 1.5 + .5, ph: R() * 6, life: 230}); for (let i = 0; i < 7; i++) add({k: 'meteor', x: W * (.4 + R() * .8), y: -20 - R() * 80, vx: -(5 + R() * 3), vy: 4 + R() * 2.5, delay: i * 22 + R() * 10, life: 120}); }
  if (name === 'sakura' || name === 'grand') { for (let i = 0; i < 90; i++) add({k: 'petal', x: R() * W, y: -20 - R() * H, vx: R() * .6 + .3, vy: R() * 1.2 + 1.2, r: R() * 4 + 5, a: R() * 6, va: (R() - .5) * .08, ph: R() * 6, c: R() < .5 ? '#ffb7c9' : '#ffd1dc', life: 600}); }
  if (name === 'gold' || name === 'grand') { for (let i = 0; i < 70; i++) add({k: 'coin', x: R() * W, y: -20 - R() * H * .9, vx: (R() - .5) * .6, vy: R() * 2 + 3, g: .05, dr: 1, r: R() * 4 + 6, a: R() * 6, va: R() * .2 + .05, life: 400}); for (let i = 0; i < 60; i++) add({k: 'star4', x: R() * W, y: R() * H, r: R() * 5 + 3, c: '#ffe27a', life: 50 + R() * 120, delay: R() * 160}); }
  if (name === 'rainbow' || name === 'grand') add({k: 'rainbow', life: 280});
  const frame = () => {
    if (id !== run) return;
    const el = now() - t0, f = el / 16.7;
    while (sched.length && sched[0][0] <= el) sched.shift()[1]();
    x.clearRect(0, 0, W, H);
    for (const p of P) {
      if (p.delay > 0) { p.delay--; continue; }
      p.t++;
      if (p.t > p.life) continue;
      const fade = Math.min(1, (p.life - p.t) / 30);
      x.globalAlpha = fade;
      switch (p.k) {
        case 'night': { const a = Math.min(1, p.t / 25, (p.life - p.t) / 30) * .55; x.fillStyle = `rgba(8,16,40,${a})`; x.fillRect(0, 0, W, H); break; }
        case 'twinkle': x.fillStyle = '#fff'; x.globalAlpha = fade * (.5 + .5 * Math.sin(p.ph + p.t * .2)); x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fill(); break;
        case 'dot': p.vx *= p.dr; p.vy = p.vy * p.dr + p.g; p.x += p.vx; p.y += p.vy; x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fill(); break;
        case 'paper': p.vx *= p.dr; p.vy = Math.min(p.vy * p.dr + p.g, 4); p.x += p.vx + Math.sin(p.t * .05) * .6; p.y += p.vy; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(1, Math.cos(p.t * .12)); x.fillStyle = p.c; x.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); x.restore(); break;
        case 'star4': { const s = p.r * Math.sin(Math.min(1, p.t / p.life) * Math.PI); x.fillStyle = p.c; x.beginPath(); x.moveTo(p.x, p.y - s); x.quadraticCurveTo(p.x, p.y, p.x + s, p.y); x.quadraticCurveTo(p.x, p.y, p.x, p.y + s); x.quadraticCurveTo(p.x, p.y, p.x - s, p.y); x.quadraticCurveTo(p.x, p.y, p.x, p.y - s); x.fill(); break; }
        case 'balloon': p.y += p.vy; p.x += Math.sin(p.ph + p.t * .03) * .7; x.strokeStyle = 'rgba(120,120,120,.7)'; x.lineWidth = 1; x.beginPath(); x.moveTo(p.x, p.y + p.r * 1.15); x.quadraticCurveTo(p.x + 6, p.y + p.r * 1.8, p.x, p.y + p.r * 2.6); x.stroke(); x.fillStyle = p.c; x.beginPath(); x.ellipse(p.x, p.y, p.r * .85, p.r, 0, 0, 6.283); x.fill(); x.fillStyle = 'rgba(255,255,255,.45)'; x.beginPath(); x.ellipse(p.x - p.r * .3, p.y - p.r * .35, p.r * .18, p.r * .3, -.5, 0, 6.283); x.fill(); break;
        case 'rocket': p.vy += p.g; p.x += p.vx; p.y += p.vy; x.fillStyle = '#fff3c4'; x.beginPath(); x.arc(p.x, p.y, 2.2, 0, 6.283); x.fill(); x.fillStyle = 'rgba(255,210,63,.5)'; x.fillRect(p.x - 1, p.y, 2, 14);
          if (p.vy >= -1.2) { p.t = p.life + 1; const cs = [p.c, '#ffffff', pal[R() * 5 | 0]]; sparks(p.x, p.y, 70, cs, 5.5); } break;
        case 'meteor': p.x += p.vx; p.y += p.vy; { const g = x.createLinearGradient(p.x, p.y, p.x - p.vx * 14, p.y - p.vy * 14); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.strokeStyle = g; x.lineWidth = 2.5; x.lineCap = 'round'; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * 14, p.y - p.vy * 14); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(p.x, p.y, 2.4, 0, 6.283); x.fill(); } break;
        case 'petal': p.x += p.vx + Math.sin(p.ph + p.t * .04) * .9; p.y += p.vy; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(1, .6 + .4 * Math.sin(p.t * .07 + p.ph)); x.fillStyle = p.c; x.beginPath(); x.ellipse(0, 0, p.r, p.r * .62, 0, 0, 6.283); x.fill(); x.restore(); break;
        case 'coin': p.vy = Math.min(p.vy + p.g, 7); p.x += p.vx; p.y += p.vy; p.a += p.va; { const w = Math.abs(Math.cos(p.a)) * p.r + 1; x.fillStyle = '#f2b705'; x.beginPath(); x.ellipse(p.x, p.y, w, p.r, 0, 0, 6.283); x.fill(); x.fillStyle = '#ffe27a'; x.beginPath(); x.ellipse(p.x, p.y, w * .62, p.r * .62, 0, 0, 6.283); x.fill(); } break;
        case 'rainbow': { const pr = Math.min(1, p.t / 60), cx = W / 2, cy = H * .78, R0 = Math.min(W, H) * .42, cols = ['#ff5a4e', '#ff9f43', '#ffd23f', '#3fcf9f', '#2f9bff', '#4b5bdc', '#b07cff'];
          x.globalAlpha = fade * .75; x.lineWidth = R0 * .045;
          cols.forEach((c, i) => { x.strokeStyle = c; x.beginPath(); x.arc(cx, cy, R0 - i * x.lineWidth, Math.PI, Math.PI + Math.PI * pr); x.stroke(); }); break; }
      }
    }
    x.globalAlpha = 1;
    if (el < END) requestAnimationFrame(frame); else x.clearRect(0, 0, W, H);
  };
  requestAnimationFrame(frame);
}
// 真ん中に「◯日連続！」を大きく出す
function banner(n, t) {
  const b = document.createElement('div');
  b.className = 'stkb';
  b.innerHTML = `<i>${t[2]}</i><b><span>${n}</span>日連続！</b><small>${n === 1 ? '今日の学習スタート！' : t[0] === n ? `新エフェクト「${esc(t[3])}」が出ました` : '今日もナイス！'}</small>`;
  document.body.append(b);
  setTimeout(() => b.classList.add('out'), 2600);
  setTimeout(() => b.remove(), 3100);
}
function celebrate(n) {
  const t = tierFor(n);
  banner(n, t);
  play(t[1]);
}

// ---------- カレンダー ----------
let ym = null, sel = null;
const lvOf = x => { const s = x.w * 2 + x.q + x.s * 3 + x.c + Math.min(x.v, 20) / 4; return s === 0 ? 0 : s < 10 ? 1 : s < 30 ? 2 : s < 60 ? 3 : 4; };
function detail(k) {
  const x = D(k), [y, m, d] = k.split('-').map(Number), dt = new Date(y, m - 1, d);
  const rows = [['覚えた単語', x.w, '語'], ['解いた問題', x.q, '問'], ['見たカード', x.v, '枚'], ['英作文(和英)', x.s, '文'], ['英会話', x.c, '回'], ['翻訳', x.t, '回']].filter(r => r[1]);
  const head = `${m}月${d}日(${WD[dt.getDay()]})${k === today() ? ' 今日' : ''}`;
  if (!x.o && !rows.length) return `<div class="cald"><b>${head}</b><p>この日はアプリを開いていません。</p></div>`;
  return `<div class="cald"><b>${head}</b>${studied(k) ? '<span class="tg">学習した日</span>' : '<span class="tg o">開いた日</span>'}
    ${rows.length ? '<ul>' + rows.map(r => `<li><span>${r[0]}</span><b>${r[1]}</b>${r[2]}</li>`).join('') + '</ul>' : '<p>アプリは開きましたが、学習の記録はありません。</p>'}</div>`;
}
function calHTML() {
  const t = new Date(), s = streak();
  if (!ym) ym = [t.getFullYear(), t.getMonth()];
  if (!sel) sel = today();
  const [Y, M] = ym, first = new Date(Y, M, 1), days = new Date(Y, M + 1, 0).getDate();
  let sum = {o: 0, st: 0, w: 0, s: 0, q: 0, c: 0};
  let cells = '';
  for (let i = 0; i < first.getDay(); i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const dt = new Date(Y, M, d), k = dkey(dt), x = D(k), st = studied(k), fut = dt > t;
    if (x.o) sum.o++; if (st) sum.st++; sum.w += x.w; sum.s += x.s; sum.q += x.q; sum.c += x.c;
    const prev = studied(dkey(addDays(dt, -1))), next = studied(dkey(addDays(dt, 1)));
    cells += `<button class="cd l${st ? lvOf(x) || 1 : 0}${x.o && !st ? ' op' : ''}${k === today() ? ' now' : ''}${k === sel ? ' sel' : ''}${fut ? ' fut' : ''}${st && prev ? ' jl' : ''}${st && next ? ' jr' : ''}" data-k="${k}"${fut ? ' disabled' : ''}><span>${d}</span><i>${x.s ? '<em class="ms"></em>' : ''}${x.c ? '<em class="mc"></em>' : ''}${x.w || x.q || x.v ? '<em class="mw"></em>' : ''}</i></button>`;
  }
  const nt = nextTier(s.cur);
  return `<div class="calh"><button class="back" data-m="-1" aria-label="前の月">‹</button><b>${Y}年${M + 1}月</b><button class="back" data-m="1" aria-label="次の月"${Y === t.getFullYear() && M === t.getMonth() ? ' disabled' : ''}>›</button></div>
    <div class="cals"><div><b>${sum.o}</b>開いた日</div><div><b>${sum.st}</b>学習した日</div><div><b>${sum.w}</b>覚えた単語</div><div><b>${sum.s}</b>英作文</div></div>
    <div class="calg">${WD.map((w, i) => `<span class="wd${i === 0 ? ' su' : i === 6 ? ' sa' : ''}">${w}</span>`).join('')}${cells}</div>
    <div class="call"><span><em class="mw"></em>単語</span><span><em class="ms"></em>英作文</span><span><em class="mc"></em>英会話</span><span><i class="op"></i>開いただけ</span><span><i class="l3"></i>色が濃いほどたくさん学習</span></div>
    ${detail(sel)}
    <div class="calst"><div><b>${s.cur}</b>日連続</div><div><b>${s.max}</b>最長記録</div><div><b>${s.opened}</b>開いた日(合計)</div></div>
    <div class="rh">連続記録のエフェクト${nt ? `<small>あと${nt[0] - s.cur}日で「${nt[2]} ${nt[3]}」</small>` : ''}</div>
    <div class="fxs">${TIERS.map(tr => `<button class="fxb${s.max >= tr[0] ? ' got' : ''}" data-fx="${tr[1]}"${s.max >= tr[0] ? '' : ' disabled'}><i>${tr[2]}</i><b>${tr[3]}</b><span>${s.max >= tr[0] ? 'タップで見る' : tr[0] + '日連続で解放'}</span></button>`).join('')}</div>
    <p class="muted" style="font-size:12px;margin:10px 0 0">その日はじめて学習したときに、連続日数に応じたエフェクトが出ます。連続が長くなるほど豪華になります。</p>`;
}
function render(el) {
  el.innerHTML = calHTML();
  el.onclick = e => {
    const m = e.target.closest('[data-m]'), d = e.target.closest('[data-k]'), f = e.target.closest('[data-fx]');
    if (m) { const dt = new Date(ym[0], ym[1] + Number(m.dataset.m), 1); ym = [dt.getFullYear(), dt.getMonth()]; render(el); }
    else if (d) { sel = d.dataset.k; render(el); }
    else if (f) play(f.dataset.fx);
  };
}
function open() {
  ym = null; sel = null;
  const sc = document.createElement('div');
  sc.className = 'scrim';
  sc.innerHTML = '<div class="bs calbs" role="dialog" aria-modal="true" aria-label="学習カレンダー"><div class="row" style="justify-content:space-between;margin:0 0 8px"><strong>学習カレンダー</strong><button class="back" data-x>閉じる</button></div><div id="calIn"></div></div>';
  document.body.append(sc);
  render($('calIn'));
  sc.addEventListener('click', e => { if (e.target === sc || e.target.closest('[data-x]')) sc.remove(); });
}
window.CAL = {bump, streak, studied, merge, open, render, today, tierFor, nextTier, play, celebrate};
}

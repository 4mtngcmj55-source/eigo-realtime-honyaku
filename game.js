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
  const meaning = b => { const r = (window.WORDS || []).find(r => r[0] === b); return r ? r[2] : ''; };
  const GATE_D = 1.5;          // ゲートが現れる奥行き
  const SHOW_OK = 3000, SHOW_NG = 4200;   // 通過後に意味を見せる時間(ミリ秒)
  const bossHP = n => START * 2 ** Math.max(1, n - 4);   // 10問なら640:正解が不正解より6問以上多いと勝てる(8問正解)
  const FONT = '"Avenir Next","Helvetica Neue","Segoe UI",system-ui,sans-serif';
  const SERIF = '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';
  const C = {sky1: '#0b2a33', sky2: '#1f6f6a', hill: '#134e4a', hill2: '#0e3b3a', grass: '#14785c', grass2: '#10664e',
    road: '#26343d', road2: '#1d2930', edge: '#e9f3f0', lane: '#ffd23f', gate: '#3f6fe0', gate2: '#7a4fe0',
    ok: '#2fd39b', ng: '#ff5a4e', yel: '#ffd23f', ink: '#0d1b1e', boss: '#6a3fb5', boss2: '#3b2179'};
  let R = null;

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
    const hp = bossHP(o.qs.length);
    o.el.innerHTML = `<div class="gg-intro">
      <div class="gg-hero" aria-hidden="true"><span class="gg-gate a">?</span><span class="gg-gate b">?</span></div>
      <p class="gg-kicker">${esc(o.title)}・ゲーム</p>
      <h3 class="gg-title">ワード・ゲートラン</h3>
      <ul class="gg-rule">
        <li><b>正しい単語</b>のゲートを通ると、仲間が<b class="gg-plus">×2</b></li>
        <li>間違えると、仲間が<b class="gg-minus">÷2</b></li>
        <li>${o.qs.length}問のあとに<b>ボス</b>(体力 <b class="num">${hp}</b>)が登場。仲間が体力以上なら勝ち、足りなければ負け</li>
        <li>動かし方:画面を左右になぞる/◀ ▶ ボタン/キーボードの ← →</li>
      </ul>
      <p class="gg-best">スタート時の仲間 <b class="num">${START}</b>人・最高記録 <b class="num">${o.best || 0}</b>人</p>
      <div class="rbtn"><button class="pri gg-go" id="ggGo">スタート</button><button id="ggBack">トレーニングへ</button></div></div>`;
    o.el.querySelector('#ggGo').onclick = () => play(o);
    o.el.querySelector('#ggBack').onclick = () => o.onBack();
  }

  function play(o) {
    stop();
    o.el.innerHTML = `<div class="gg">
      <div class="gg-hud"><span class="gg-qn num" id="ggN"></span><span class="gg-dots" id="ggD" aria-hidden="true"></span><button class="gg-pause" id="ggP" aria-label="一時停止">Ⅱ</button></div>
      <div class="gg-qcard"><p class="gg-q" id="ggQ" lang="en" aria-live="polite"></p><p class="gg-ja" id="ggJ" aria-live="polite"></p></div>
      <div class="gg-stage"><canvas id="ggCv" role="img" aria-label="ゲーム画面。左右に動かして、正しい単語のゲートを通ります"></canvas><div class="gg-mean" id="ggM" hidden aria-live="polite"></div><div class="gg-paused" id="ggPz" hidden>一時停止中<br><small>Ⅱ をもう一度押すと再開</small></div></div>
      <div class="gg-ctl"><button id="ggL"></button><button id="ggR"></button></div></div>`;
    const q = s => o.el.querySelector(s), cv = q('#ggCv'), cx = cv.getContext('2d');
    const items = shuffle(o.qs).map(([s, a, w, j, ab, wb]) => ({s, a, w, j, ab: ab || a, wb: wb || w, left: Math.random() < .5}));
    const S = R = {o, items, i: 0, n: START, X: 0, tX: 0, phase: 'run', t: 0, scroll: 0, travel: 0, spawn: 0, v: 0, fx: [], parts: [], shake: 0,
      res: [], log: [], raf: 0, last: 0, paused: false, hp: bossHP(items.length), bossMax: bossHP(items.length), geo: null};

    const dots = () => { q('#ggD').innerHTML = S.items.map((_, k) => `<i class="${k < S.res.length ? (S.res[k] ? 'o' : 'x') : k === S.i && S.phase !== 'boss' ? 'now' : ''}"></i>`).join('') + `<i class="boss${S.phase === 'boss' || S.phase === 'fight' ? ' now' : ''}"></i>`; };
    const setQ = () => {
      const it = S.items[S.i];
      q('#ggN').textContent = `Q${S.i + 1}/${S.items.length}`;
      q('#ggQ').innerHTML = esc(it.s).replace('( )', '<span class="gg-blank">?</span>');
      q('#ggQ').lang = 'en';
      q('#ggJ').textContent = '';
      q('#ggM').hidden = true;
      // ゲートが奥から手前まで来る時間。道も同じ速さ(奥行き/ミリ秒)で流れる
      S.dur = Math.max(6500, 10000 - S.i * 350);
      S.v = GATE_D / S.dur; S.spawn = S.travel; S.phase = 'run'; S.hit = null;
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
      S.n = right ? S.n * 2 : Math.max(1, Math.floor(S.n / 2));
      S.res.push(right);
      S.log.push({it, right});
      S.hit = {right, left};
      const g = S.geo;
      S.fx.push({text: right ? '×2' : '÷2', sub: `${prev} → ${S.n}`, c: right ? C.ok : C.ng, t: 0});
      if (right) { burst(g.px, g.gy - 30, [C.yel, C.ok, '#fff']); o.se('ok'); }
      else { if (!calm()) S.shake = 380; o.se('ng'); }
      q('#ggQ').innerHTML = esc(it.s).replace('( )', `<b class="gg-ans">${esc(it.a)}</b>`);
      q('#ggJ').textContent = it.j;
      // 単語の意味を大きく見せる(正解3秒・不正解4秒ほど)
      const m = q('#ggM');
      m.className = 'gg-mean ' + (right ? 'gg-good' : 'gg-bad');
      m.innerHTML = `<p class="h">${right ? '正解! 仲間×2' : '不正解… 仲間÷2'}</p>
        <p class="w"><b lang="en">${esc(it.ab)}</b><span>${esc(meaning(it.ab))}</span></p>
        ${right ? '' : `<p class="w sub"><span class="tag">選んだ語</span><b lang="en">${esc(it.wb)}</b><span>${esc(meaning(it.wb))}</span></p>`}`;
      m.hidden = false;
      S.phase = 'show'; S.t = right ? SHOW_OK : SHOW_NG;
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
        let c1 = C.gate, c2 = C.gate2, glow = 'rgba(120,160,255,.18)';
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
    if (newBest) { o.best = power; o.onBest(power); }
    if (S.win && ok === S.items.length) o.confetti();
    o.el.innerHTML = `<div class="qbox res gg-res ${S.win ? 'win' : 'lose'}"><p class="muted">${esc(o.title)}・ワード・ゲートラン</p>
      <p class="gg-verdict">${S.win ? 'ボスをたおした!' : 'ボスに負けた…'}</p>
      <div class="sc num">${power}<small>人</small></div>
      <p>ボスの体力 <b class="num">${S.bossMax}</b>・正解 <b class="num">${ok}</b> / ${S.items.length}・最高記録 <b class="num">${o.best}</b>人</p>
      ${newBest ? '<p class="stamp">新記録</p>' : ''}
      ${S.win ? '' : `<p class="muted">あと${Math.max(1, Math.ceil(Math.log2(S.bossMax / Math.max(1, power))))}回 ×2 できれば勝てました。間違えた問題を見直そう</p>`}
      <ol class="gg-list">${S.log.map(l => `<li class="${l.right ? 'gg-o' : 'gg-x'}"><span class="mk">${l.right ? '○' : '×'}</span><div><p lang="en">${esc(l.it.s).replace('( )', `<b>${esc(l.it.a)}</b>`)}</p>
        <p class="muted">${l.right ? '' : `選んだのは ${esc(l.it.w)}・`}${esc(l.it.j)}</p></div></li>`).join('')}</ol>
      <div class="rbtn"><button class="pri" id="ggAgain">もう一度</button><button id="ggBack">トレーニングへ</button></div></div>`;
    o.el.querySelector('#ggAgain').onclick = () => play(o);
    o.el.querySelector('#ggBack').onclick = () => o.onBack();
  }

  return {has: n => !!(window.GAME_Q[n] && window.GAME_Q[n].length), start: intro, stop};
})();

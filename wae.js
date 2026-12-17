// 和英(日本語→英語を自分で書く練習)。問題と模範解答はアプリ内のデータから出す。
// Claude(API)を使うのは「添削する」と質問のときだけ。キーと記録はこの端末の localStorage にだけ保存する。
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
// 文法問題(grammar.js)。0=習得(品詞・基本文法) 4=文法(高校・入試)
(window.GRAM || []).forEach((g, i) => Q.push({id: 'g' + i, lv: g[0] === 0 ? 0 : 'g', pt: g[1], tip: g[2], ja: g[3], en: g[4]}));
const byId = new Map(Q.map(q => [q.id, q]));
const PTS = lv => [...new Set(Q.filter(q => String(q.lv) === lv && q.pt).map(q => q.pt))];

const blank = () => ({lv: '1', pt: {}, cur: null, seen: [], n: 0, sum: 0, list: [], back: [], fwd: [], cq: {}, que: [], gb: {}});
let H = blank();
try { const v = JSON.parse(localStorage.getItem(HKEY) || 'null'); if (v && typeof v === 'object') H = Object.assign(blank(), v); } catch {}
// AIに質問したあとに作る「質問した内容の練習問題」。端末に保存して、問題一覧にも加える
const addCQ = c => byId.set(c.id, Object.assign({lv: H.lv}, c.gen ? {} : {fu: true}, c));
for (const c of Object.values(H.cq || {})) addCQ(c);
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
    fixes: {type: 'array', description: 'The most important grammar, word-choice and word-order changes made in corrected, at most 3 (NOT spelling or typing slips; those go in typos). Empty if none.', items: {
      type: 'object', additionalProperties: false, required: ['from', 'to', 'why'],
      properties: {from: {type: 'string', description: 'The learner\'s words (empty if something was added).'}, to: {type: 'string', description: 'The corrected words (empty if removed).'}, why: {type: 'string', description: 'Reason in Japanese, very short (max ~25 characters).'}}}},
    good: {type: 'string', description: 'Very short praise in Japanese (max ~20 characters), or empty string.'},
    grammar: {type: 'array', description: 'Only the 1 most important grammar point of this sentence (2 only if the learner got two different grammar points wrong).', items: {
      type: 'object', additionalProperties: false, required: ['title', 'text'],
      properties: {title: {type: 'string', description: 'Grammar name in Japanese, e.g. 現在完了(継続).'}, text: {type: 'string', description: 'The rule in Japanese in ONE short sentence (max ~40 characters), e.g. the form like have + 過去分詞.'}}}},
    words: {type: 'array', description: 'At most 2 key words or phrases the learner should remember from this sentence (skip easy words). Empty if none.', items: {
      type: 'object', additionalProperties: false, required: ['en', 'ja', 'note'],
      properties: {en: {type: 'string'}, ja: {type: 'string', description: 'Meaning in Japanese.'}, note: {type: 'string', description: 'Usage tip in Japanese, very short (max ~25 characters), or empty string.'}}}},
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
  'Be brief: the whole feedback must fit in half a phone screen. Only the important points, no repetition between sections.',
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
  const text = await call({max_tokens: 1200, output_config: {format: {type: 'json_schema', schema: SCHEMA}}, system: SYSTEM,
    messages: [{role: 'user', content: ctx(q, ans)}]});
  let o;
  try { o = JSON.parse(text); } catch { throw new Error('結果を読み取れませんでした。もう一度押してください。'); }
  o.score = Math.max(0, Math.min(10, Math.round(Number(o.score) || 0)));
  for (const k of ['fixes', 'grammar', 'words', 'typos']) if (!Array.isArray(o[k])) o[k] = [];
  return o;
}
// 手書きの答えを文字にする(スペルミスも直さずそのまま読む)
const RSCHEMA = {type: 'object', additionalProperties: false, required: ['text'], properties: {
  text: {type: 'string', description: 'The handwritten English exactly as written, keeping every spelling mistake, missing word and punctuation. Empty string if nothing is legible.'}}};
async function readHand(png) {
  const text = await call({max_tokens: 400, output_config: {format: {type: 'json_schema', schema: RSCHEMA}},
    system: 'You transcribe a Japanese high school student\'s handwritten English answer. Copy it exactly as written. Never correct spelling, grammar, capitalization or punctuation, and never add or drop words: the transcription is graded afterwards, so mistakes must stay. Join the lines into one line of text. Ignore scribbles and crossed-out words.',
    messages: [{role: 'user', content: [{type: 'image', source: {type: 'base64', media_type: 'image/png', data: png}}, {type: 'text', text: 'Transcribe this handwritten answer.'}]}]});
  try { return String(JSON.parse(text).text || '').replace(/\s+/g, ' ').trim(); } catch { throw new Error('手書きを読み取れませんでした。もう一度押してください。'); }
}
// ---------- 手書きパッド(Apple Pencil・指) ----------
let strokes = [], cur = null, curId = null, penUntil = 0, lastDown = '';
// Apple Pencil のみ:一度ペンを使った端末では、はじめからペンだけで書く(指・手のひらは無視)
const penOnly = () => H.pen !== false && !!H.penSeen;
// ペンで書いている間とその直後は、手のひらが当たってもボタンが押されたり文字が選択されたりしないようにする
['click', 'selectstart', 'contextmenu', 'dblclick'].forEach(t => document.addEventListener(t, e => {
  if (!H.hw || !penOnly() || performance.now() > penUntil) return;
  if (lastDown !== 'touch') return; // ペンでのタップはそのまま通す
  if (e.target.closest && e.target.closest('#vWa')) { e.preventDefault(); e.stopPropagation(); }
}, true));
document.addEventListener('pointerdown', e => { lastDown = e.pointerType; if (e.pointerType === 'pen') penUntil = performance.now() + 1e9; }, true);
document.addEventListener('pointerup', e => { if (e.pointerType === 'pen') penUntil = performance.now() + 900; }, true);
const PAD = () => $('waPad');
let padCx = null;
function padDraw() {
  const c = PAD(); if (!c) { padCx = null; return; }
  const r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  if (c.width !== Math.round(r.width * d) || c.height !== Math.round(r.height * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
  const x = c.getContext('2d');
  x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, r.width, r.height);
  x.strokeStyle = x.fillStyle = getComputedStyle(c).color; x.lineCap = 'round'; x.lineJoin = 'round';
  for (const s of strokes) drawStroke(x, s);
  padCx = x;
}
// 線はなめらかに(点と点の中間を曲線でつなぐ)。太さは筆圧で少しだけ変える
const lw = p => 1.7 + 2.1 * p;
function seg(x, s, i) {
  const p1 = s[i - 1], p2 = s[i], p0 = s[i - 2] || p1;
  x.lineWidth = lw(p2[2]);
  x.beginPath(); x.moveTo((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
  x.quadraticCurveTo(p1[0], p1[1], (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2); x.stroke();
}
function tail(x, s) { // 最後の点まで線をのばす
  const n = s.length; if (n < 2) return;
  const p1 = s[n - 2], p2 = s[n - 1];
  x.lineWidth = lw(p2[2]); x.beginPath(); x.moveTo((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2); x.lineTo(p2[0], p2[1]); x.stroke();
}
function drawStroke(x, s) {
  if (s.length === 1) { x.beginPath(); x.arc(s[0][0], s[0][1], lw(s[0][2]) / 2 + .4, 0, 7); x.fill(); return; }
  for (let i = 1; i < s.length; i++) seg(x, s, i);
  tail(x, s);
}
// 読み取り用:白地に黒、文字のある所だけ切り出して縮小
function padPNG() {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const s of strokes) for (const [px, py] of s) { a = Math.min(a, px); b = Math.min(b, py); c = Math.max(c, px); d = Math.max(d, py); }
  a -= 16; b -= 16; c += 16; d += 16;
  const sc = Math.min(2, 1400 / (c - a), 900 / (d - b));
  const cv = document.createElement('canvas'); cv.width = Math.ceil((c - a) * sc); cv.height = Math.ceil((d - b) * sc);
  const x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
  x.setTransform(sc, 0, 0, sc, -a * sc, -b * sc); x.strokeStyle = x.fillStyle = '#000'; x.lineCap = 'round'; x.lineJoin = 'round';
  for (const s of strokes) drawStroke(x, s);
  return cv.toDataURL('image/png').split(',')[1];
}
const unselect = () => { try { const g = getSelection(); if (g && g.rangeCount) g.removeAllRanges(); } catch {} };
function padBind() {
  const c = PAD(); if (!c) { padCx = null; return; }
  padDraw();
  // iPad の Safari が線の途中で「スクロール・文字選択・スクリブル」と勘違いして線を切らないようにする
  const stop = e => { if (e.cancelable) e.preventDefault(); };
  c.addEventListener('touchstart', stop, {passive: false});
  c.addEventListener('touchmove', stop, {passive: false});
  c.addEventListener('touchend', stop, {passive: false});
  c.oncontextmenu = c.onselectstart = stop;
  const pt = (e, prev) => {
    const r = c.getBoundingClientRect();
    let p = e.pointerType === 'pen' ? (e.pressure || .5) : .5;
    if (prev) p = prev[2] * .7 + p * .3; // 筆圧のぶれをならす
    return [Math.round((e.clientX - r.left) * 10) / 10, Math.round((e.clientY - r.top) * 10) / 10, Math.round(p * 100) / 100];
  };
  c.onpointerdown = e => {
    if (e.pointerType === 'pen') { if (!H.penSeen) { H.penSeen = true; save(); } }
    else if (e.pointerType === 'touch' && penOnly()) { e.preventDefault(); return; } // ペンのみ:指・手のひらでは書かない
    if (cur) return; // 書いている途中のもう1本の指は無視
    e.preventDefault(); unselect();
    try { c.setPointerCapture(e.pointerId); } catch {}
    curId = e.pointerId;
    if (!padCx) padDraw();
    cur = [pt(e)]; strokes.push(cur);
    drawStroke(padCx, cur); padUI();
  };
  c.onpointermove = e => {
    if (!cur || e.pointerId !== curId) return;
    e.preventDefault();
    const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const v of (ev.length ? ev : [e])) {
      const q = pt(v, cur[cur.length - 1]), l = cur[cur.length - 1];
      if (Math.abs(q[0] - l[0]) + Math.abs(q[1] - l[1]) < .6) continue; // ほぼ同じ点は飛ばす
      cur.push(q); seg(padCx, cur, cur.length - 1);
    }
  };
  const end = e => {
    if (e.pointerId !== curId || !cur) return;
    if (cur.length > 1) tail(padCx, cur);
    cur = null; curId = null;
    if (H.penSeen && !$('waPen')) render(); // 初めてペンを使ったら「ペンのみ」ボタンを出す
  };
  c.onpointerup = c.onpointercancel = c.onlostpointercapture = end;
}
function padUI() { const u = $('waUndo'), k = $('waWipe'), t = document.querySelector('.wapadbar span'); if (t) t.textContent = ''; if (u) u.disabled = !strokes.length; if (k) k.disabled = !strokes.length; }
addEventListener('resize', () => padDraw());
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

// 質問した内容をもとに、似たポイントの和英問題を3問作る
const FSCHEMA = {type: 'object', additionalProperties: false, required: ['items'], properties: {items: {type: 'array', items: {
  type: 'object', additionalProperties: false, required: ['ja', 'en', 'point', 'tip'], properties: {
    ja: {type: 'string', description: 'A natural Japanese sentence for the student to translate.'},
    en: {type: 'string', description: 'A natural model English translation.'},
    point: {type: 'string', description: 'Short Japanese name of the grammar or word point practiced (about 10 characters).'},
    tip: {type: 'string', description: 'One-line hint in simple Japanese (about 30 characters).'}}}}}};
async function followUps(q, st) {
  const asked = st.qa.filter(m => m.r === 'u').map(m => '- ' + m.t).join('\n');
  const text = await call({max_tokens: 900, output_config: {format: {type: 'json_schema', schema: FSCHEMA}},
    system: 'You make Japanese-to-English writing exercises for a Japanese high school student. Make exactly 3 new exercises that practice the same point the student asked about, with different sentences and situations, from easy to a little harder. Keep each sentence short (one sentence, 6-14 English words). Use everyday topics; no real people\'s names.',
    messages: [{role: 'user', content: ctx(q, st.ans) + '\n\nThe student asked:\n' + asked}]});
  let o; try { o = JSON.parse(text); } catch { throw new Error('練習問題を作れませんでした。'); }
  return (o.items || []).filter(x => x && x.ja && x.en).slice(0, 3);
}
let fubusy = false;
// 古いAIの問題は60問まで残す(出番待ちのものは消さない)
function trimCQ() {
  const keep = new Set([...H.que, ...Object.values(H.gb || {}).flat(), H.cur, ...H.back.map(b => b.id), ...H.fwd.map(b => b.id)]);
  const keys = Object.keys(H.cq);
  for (const k of keys.slice(0, Math.max(0, keys.length - 60))) if (!keep.has(k)) delete H.cq[k];
}
// ---------- 選んだ文法項目の問題を、次へ進むたびにAIが新しく作る ----------
const GSCHEMA = {type: 'object', additionalProperties: false, required: ['items'], properties: {items: {type: 'array', items: {
  type: 'object', additionalProperties: false, required: ['ja', 'en'], properties: {
    ja: {type: 'string', description: 'A natural Japanese sentence for the student to translate into English.'},
    en: {type: 'string', description: 'A natural model English translation that clearly uses the target grammar point.'}}}}}};
const ptKey = () => { const pt = H.pt && H.pt[H.lv]; return (H.lv === '0' || H.lv === 'g') && pt ? H.lv + '|' + pt : ''; };
async function genPoint(pk, n) {
  const [lv, pt] = pk.split('|'), base = Q.filter(q => String(q.lv) === lv && q.pt === pt), tip = base.length ? base[0].tip : '';
  const used = base.map(q => q.ja).concat(Object.values(H.cq).filter(c => c.gen && c.pt === pt).map(c => c.ja)).slice(-40);
  const text = await call({max_tokens: 1200, output_config: {format: {type: 'json_schema', schema: GSCHEMA}},
    system: 'You make Japanese-to-English writing exercises for a Japanese high school student. Every exercise must practice the given grammar point, so that the natural English answer clearly uses it. One sentence each, ' + (lv === '0' ? 'junior high school level, 5-12 English words, basic everyday words.' : 'high school to university entrance exam level, 8-18 English words.') + ' Vary situations (school, family, hobbies, travel, food, weather, friends) and sentence types (statement, question, negative). Write original sentences; no real people\'s names, no sensitive topics. Never repeat the sentences already used.',
    messages: [{role: 'user', content: `Grammar point: ${pt}\nExplanation for students: ${tip}\n\nExamples already used (do not repeat; write clearly different ones):\n${used.map(x => '- ' + x).join('\n')}\n\nMake ${n} new exercises.`}]});
  let o; try { o = JSON.parse(text); } catch { throw new Error('問題を作れませんでした。'); }
  const ids = [];
  (o.items || []).filter(x => x && x.ja && x.en && !used.includes(x.ja)).slice(0, n).forEach((x, k) => {
    const id = 'n' + Date.now().toString(36) + k, c = {id, ja: String(x.ja), en: String(x.en), pt, tip, lv: lv === '0' ? 0 : 'g', gen: true};
    H.cq[id] = c; addCQ(c); ids.push(id);
  });
  if (!ids.length) throw new Error('問題を作れませんでした。');
  return ids;
}
let genBusy = false;
// 出番待ちが少なくなったら、裏で先に作っておく(次へを押したときに待たなくてよいように)
function refill(pk) {
  const buf = H.gb[pk] = H.gb[pk] || [];
  if (genBusy || buf.length >= 2 || !getKey()) return;
  genBusy = 'bg';
  genPoint(pk, 3).then(ids => { (H.gb[pk] = H.gb[pk] || []).push(...ids); trimCQ(); save(); }).catch(() => {}).finally(() => { genBusy = false; });
}
async function goNext() {
  const qa = st && st.qa ? st.qa.filter(m => m.r === 'u') : [];
  if (fubusy) return;
  let fail = '';
  if (qa.length && !st.fu && getKey()) {
    fubusy = true; render();
    try {
      const q = byId.get(H.cur), xs = await followUps(q, st), ids = [];
      st.fu = true;
      xs.forEach((x, k) => { const id = 'f' + Date.now().toString(36) + k; const c = {id, ja: x.ja, en: x.en, pt: x.point, tip: x.tip, fu: true}; H.cq[id] = c; addCQ(c); ids.push(id); });
      // 古い練習問題は30問まで残す
      trimCQ();
      H.que = ids.concat(H.que).slice(0, 9);
    } catch (e) { fail = '質問の練習問題を作れませんでした:' + (e.message || e); }
    fubusy = false;
  }
  next();
  if (fail) { err = fail; render(); }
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
const LVN = {0: '習得', 1: '基礎', 2: '標準', 3: '発展', g: '文法', k: '覚えた語'};
let busy = false, err = '', showKey = false, hint = false, draft = '', qbusy = false, qerr = '', qdraft = '';
// st: 書いている途中 / 'model' 模範解答だけ見た / 'graded' 採点済み
let st = null;
const verdict = s => s >= 10 ? ['正解！', 'var(--mint)'] : s >= 8 ? ['ほぼ正解', 'var(--mint)'] : s >= 5 ? ['おしい', 'var(--ink)'] : ['もう一歩', 'var(--coral)'];
function keyBox() {
  return `<div class="cokey"><b>添削・質問に使う Claude の APIキー</b>
    <input id="waKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…" value="${esc(getKey())}">
    <div class="row"><button class="pri" id="waKeySave">保存</button>${getKey() ? '<button id="waKeyClose">閉じる</button>' : ''}</div>
    <p>翻訳・英会話タブと共通のキーです。APIを使うのは「添削する」と質問のときだけで、問題と模範解答はキーなしで使えます。</p></div>`;
}
let lvOpen = false;
function render() {
  // レベルのボタンは最初だけ。選んだあとは「習得 ▾」の小さいボタンで開く
  const lvShow = !H.lvSet || lvOpen;
  $('waLv').hidden = !lvShow;
  $('waLvBtn').hidden = !H.lvSet;
  $('waLvBtn').textContent = (LVN[H.lv] || '') + (lvOpen ? ' ▴' : ' ▾');
  $('waLvBtn').setAttribute('aria-expanded', String(lvOpen));
  $('waLv').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === H.lv)));
  $('waStat').textContent = H.n ? `添削 ${H.n}回 📅` : 'AIが添削します 📅';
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
    <div class="watop"><span>${q.fu ? `<b class="wafu">💬 質問した内容の練習${H.que.length ? `(あと${H.que.length}問)` : ''}</b>` : q.gen ? '<b class="wafu">🤖 AIが作った新しい問題</b>' : ''}</span><span class="wanav"><button class="back" id="waPrev"${H.back.length ? '' : ' disabled'}>← 前の問題</button><button class="back" id="waSkip">${H.fwd.length ? '次の問題 →' : '別の問題'}</button></span></div>
    <div class="waq">${esc(q.ja)}</div>
    <div class="wahint">${hint || done || q.lv === 0 || q.fu ? hintHTML : `<button id="waHint">ヒント(${q.pt ? '文法のポイント' : '使う単語'})</button>`}</div>
    ${done ? '' : `<div class="wamode" role="group" aria-label="書き方"><button data-hw="0" aria-pressed="${!H.hw}">⌨️ キーボード</button><button data-hw="1" aria-pressed="${!!H.hw}">✍️ 手書き</button></div>`}
    ${H.hw && !done ? `<div class="wapadbar"><span></span>${H.penSeen ? `<button id="waPen" aria-pressed="${penOnly()}">${penOnly() ? '✏️ ペンのみ' : '☝️ 指でも書ける'}</button>` : ''}<button id="waUndo"${strokes.length ? '' : ' disabled'}>↶ 1つ戻す</button><button id="waWipe"${strokes.length ? '' : ' disabled'}>全部消す</button></div>
      <canvas id="waPad" class="wapad" aria-label="手書きで英語を書く欄"></canvas>
      ${draft ? `<p class="waread">読み取り：<span lang="en">${esc(draft)}</span></p>` : ''}`
    : `<textarea id="waIn" lang="en" autocapitalize="sentences" autocorrect="off" spellcheck="false" placeholder="英語で書いてみよう" aria-label="英語の答え"${done || busy ? ' disabled' : ''}>${esc(draft)}</textarea>`}
    ${done ? '' : `<div class="waact"><button id="waModel">答えを見る</button><button class="pri" id="waGo"${busy ? ' disabled' : ''}>${busy ? (busy === 'read' ? '読み取り中…' : '添削中…') : H.hw ? '読み取って添削' : '添削する'}</button></div>`}
  </div>`;
  if (err) h += `<div class="waerr">${esc(err)}</div>`;
  if (showKey || (err && !getKey())) h += keyBox();
  const main = h; h = '';
  if (done) {
    const g = st.mode === 'graded' ? st.g : null;
    if (g) for (const k of ['fixes', 'grammar', 'words', 'typos']) g[k] = g[k] || [];
    // ① 答え ② 添削(文法・単語・スペルもここにまとめる)
    h += `<div class="wacard wares"><div class="wasec">① 答え</div>
      <div class="waen" lang="en"><span>${esc(q.en)}</span><button class="wasay" data-say="${esc(q.en)}" aria-label="読み上げ">${SPK}</button></div>`;
    if (g) {
      const [vd, c] = verdict(g.score), same = g.corrected.trim() === st.ans.trim();
      const li = [
        ...g.fixes.slice(0, 3).map(f => `<li><b lang="en">${esc(f.from || '＋')} → ${esc(f.to || '(削除)')}</b>：${esc(f.why)}</li>`),
        ...g.grammar.slice(0, 1).map(x => `<li class="g"><b>${esc(x.title)}</b>：${esc(x.text)}</li>`),
        ...g.words.slice(0, 2).map(x => `<li class="w"><b lang="en">${esc(x.en)}</b> ${esc(x.ja)}${x.note ? `<span>(${esc(x.note)})</span>` : ''}</li>`),
        ...(g.typos.length ? [`<li class="t">スペル：${g.typos.map(x => `<del>${esc(x.from || '(なし)')}</del>→<b lang="en">${esc(x.to)}</b>`).join('、')}</li>`] : [])];
      h += `<div class="wasec">② 添削 <span class="vd" style="color:${c}">${vd}</span></div>
        ${same ? `<div class="wamine" lang="en">${esc(st.ans)}</div><p class="wanote">直すところはありません ✓${g.good ? ' ' + esc(g.good) : ''}</p>` : `<div class="waen wadiff sm" lang="en"><span>${diff(st.ans, g.corrected)}</span><button class="wasay sm" data-say="${esc(g.corrected)}" aria-label="読み上げ">${SPK}</button></div>`}
        ${li.length ? '<ul class="wapts">' + li.join('') + '</ul>' : ''}`;
    } else {
      h += `<div class="wasec">② 添削</div>`;
      if (q.pt) h += `<ul class="wapts"><li class="g"><b>${esc(q.pt)}</b>：${esc(q.tip)}</li></ul>`;
      h += st.ans ? `<div class="wamine" lang="en">${esc(st.ans)}</div><p class="wanote">「添削する」を押さなかったので、添削はありません。</p>` : '<p class="wanote">答えだけ表示しています。</p>';
    }
    // 質問
    const qa = st.qa || [];
    h += `<div class="wasec">💬 質問する</div>
      <div class="waqa" id="waQa">${qa.map(m => `<div class="${m.r === 'u' ? 'qu' : 'qa'}">${esc(m.t).replace(/\n/g, '<br>')}</div>`).join('')}${qbusy ? '<div class="qa typing"><i></i><i></i><i></i></div>' : ''}</div>
      ${qerr ? `<div class="waerr">${esc(qerr)}</div>` : ''}
      ${qa.length >= 20 ? '<p class="wanote">この問題での質問はここまでです。</p>' : `<div class="waqin"><textarea id="waQ" rows="2" placeholder="なんでこうなるの？など質問できます" aria-label="質問">${esc(qdraft)}</textarea><button class="pri" id="waAsk"${qbusy ? ' disabled' : ''}>送る</button></div>`}
      <div class="waact"><button id="waRetry">もう一度書く</button><button class="hot" id="waNext"${fubusy ? ' disabled' : ''}>${fubusy ? '質問の練習問題を作成中…' : (st.qa || []).some(m => m.r === 'u') && !st.fu && getKey() ? '次へ(質問した内容を3問練習)' : '次の問題'}</button></div></div>`;
  } else h += `<div class="wacard waph"><div class="wasec">① 答え ② 添削</div></div>`;
  h = `<div class="wagrid"><div class="wamain">${main}</div><div class="waside">${h}</div></div>`;
  if (H.list.length) h += `<div class="walb">これまでの答案<button id="waClr">消す</button></div>` + H.list.slice(0, 20).map((r, k) => `<button class="waold" data-k="${k}"><span>${esc(r.ja)}</span><b>${esc(r.c)}</b></button>`).join('');
  $('waOut').innerHTML = h;
  bind();
}
function bind() {
  const o = $('waOut');
  o.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(b.dataset.say));
  const inp = $('waIn');
  if (inp) inp.oninput = () => { draft = inp.value; };
  if ($('waHint')) $('waHint').onclick = () => { hint = true; render(); if ($('waIn')) $('waIn').focus({preventScroll: true}); };
  if ($('waSkip')) $('waSkip').onclick = () => next();
  if ($('waPrev')) $('waPrev').onclick = prev;
  if ($('waModel')) $('waModel').onclick = () => { H.lvSet = true; st = {mode: 'model', ans: draft.trim()}; if (st.ans || strokes.length) CAL.bump('s'); err = ''; render(); };
  if ($('waPt')) $('waPt').onchange = () => { H.pt = H.pt || {}; H.pt[H.lv] = $('waPt').value; next(true); };
  if ($('waGo')) $('waGo').onclick = go;
  o.querySelectorAll('[data-hw]').forEach(b => b.onclick = () => { const v = b.dataset.hw === '1'; if (!!H.hw === v) return; H.hw = v; save(); err = ''; render(); });
  if ($('waPen')) $('waPen').onclick = () => { H.pen = !penOnly(); save(); render(); };
  { const on = !!H.hw && !(st && st.mode); document.documentElement.classList.toggle('wahw', on); if (on) unselect(); }
  if ($('waUndo')) $('waUndo').onclick = () => { strokes.pop(); padDraw(); padUI(); };
  if ($('waWipe')) $('waWipe').onclick = () => { strokes = []; draft = ''; render(); };
  padBind();
  if ($('waNext')) $('waNext').onclick = goNext;
  if ($('waQ')) $('waQ').oninput = () => { qdraft = $('waQ').value; };
  if ($('waAsk')) $('waAsk').onclick = ask;
  if ($('waRetry')) $('waRetry').onclick = () => { st = null; err = ''; render(); if ($('waIn')) $('waIn').focus(); };
  if ($('waClr')) $('waClr').onclick = () => { if (confirm('これまでの答案を消しますか？')) { H.list = []; H.n = 0; H.sum = 0; save(); render(); } };
  o.querySelectorAll('.waold').forEach(b => b.onclick = () => {
    const r = H.list[Number(b.dataset.k)];
    alert(`${r.ja}\n\nあなたの答え：${r.a}\n直した答え：${r.c}\n模範解答：${r.m}`);
  });
  if ($('waKeySave')) $('waKeySave').onclick = () => { const k = $('waKey').value.trim(); if (!k) return; setKey(k); showKey = false; err = ''; render(); };
  if ($('waKey')) $('waKey').oninput = () => { const k = $('waKey').value.trim(); if (k.startsWith('sk-ant-')) setKey(k); };
  if ($('waKeyClose')) $('waKeyClose').onclick = () => { showKey = false; render(); };
}
// 前の問題に戻れるように、解いた問題を書きかけ・採点結果ごと覚えておく(最大30問)
const snap = () => ({id: H.cur, st, draft, hint, sk: strokes.reduce((n, k) => n + k.length, 0) < 4000 ? strokes : []});
function show(x) { H.cur = x.id; st = x.st || null; draft = x.draft || ''; hint = !!x.hint; strokes = x.sk || []; err = ''; qerr = ''; qdraft = ''; save(); render(); window.scrollTo({top: 0}); }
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
async function next(fresh) {
  if (genBusy === true) return;
  if (H.cur) H.back = [...H.back, snap()].slice(-30);
  if (fresh) { H.fwd = []; H.que = []; }
  if (H.fwd.length) { show(H.fwd.pop()); return; }
  while (H.que.length && !byId.has(H.que[0])) H.que.shift();
  if (H.que.length) { show({id: H.que.shift()}); return; }
  // 文法項目を選んでいて、APIキーがあれば、AIが作った新しい問題を出す
  const pk = ptKey();
  if (pk && getKey()) {
    H.gb = H.gb || {};
    let buf = H.gb[pk] = (H.gb[pk] || []).filter(id => byId.has(id));
    if (!buf.length) {
      while (genBusy === 'bg') await new Promise(r => setTimeout(r, 200));   // 裏で作っている途中なら、それを待つ
      buf = H.gb[pk] = (H.gb[pk] || []).filter(id => byId.has(id));
    }
    if (!buf.length) {
      genBusy = true;
      $('waOut').innerHTML = `<div class="wacard waload" role="status"><div class="wasec">🤖 新しい問題を作っています…</div><p class="wanote">「${esc(pk.split('|')[1])}」の問題をAIが作っています(数秒)</p></div>`;
      try { buf.push(...await genPoint(pk, 3)); trimCQ(); }
      catch (e) { genBusy = false; show({id: nextQ()}); err = 'AIで新しい問題を作れなかったので、アプリの問題を出しました(' + (e.message || e) + ')'; render(); return; }
      genBusy = false;
    }
    show({id: buf.shift()});
    refill(pk);
    return;
  }
  show({id: nextQ()});
}
function prev() {
  if (!H.back.length) return;
  H.fwd = [...H.fwd, snap()];
  show(H.back.pop());
}
async function go() {
  if (busy) return;
  H.lvSet = true; lvOpen = false;
  const hw = !!H.hw;
  if (hw ? !strokes.length : !draft.trim()) { err = hw ? '英語を手書きしてから押してください。' : '英語を書いてから「添削する」を押してください。'; render(); return; }
  if (!getKey()) { err = '添削にはAPIキーが必要です。下に入れてください(「答えを見る」はキーなしで使えます)。'; showKey = true; render(); return; }
  const q = byId.get(H.cur);
  busy = hw ? 'read' : true; err = ''; render();
  try {
    if (hw) {
      draft = await readHand(padPNG());
      if (!draft) throw new Error('手書きの文字を読み取れませんでした。少し大きめに、はっきり書いてみてください。');
      busy = true; render();
    }
    const ans = draft.trim();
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
$('waLv').querySelectorAll('button').forEach(b => b.onclick = () => { const same = H.lv === b.dataset.l; H.lvSet = true; lvOpen = false; if (same) { save(); render(); return; } H.lv = b.dataset.l; next(true); });
$('waLvBtn').onclick = () => { lvOpen = !lvOpen; render(); };
render();
}

// 和英(日本語→英語)。Claude で訳す。APIキーと履歴はこの端末の localStorage にだけ保存する。
'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const MODEL = 'claude-haiku-5-5';
const HKEY = 'wae1';
const STYLES = [['normal', 'ふつう', 'natural, neutral everyday English'], ['casual', 'くだけた', 'casual English you would use with friends'], ['polite', 'ていねい', 'polite English suitable for teachers, customers or emails'], ['exam', '英作文', 'clear, correct English for a university entrance exam essay, using vocabulary a high school student knows']];

let H = {style: 'normal', list: []};
try { const v = JSON.parse(localStorage.getItem(HKEY) || 'null'); if (v && typeof v === 'object') H = Object.assign(H, v); } catch {}
if (!Array.isArray(H.list)) H.list = [];
const save = () => { try { localStorage.setItem(HKEY, JSON.stringify(H)); } catch {} };
const getKey = () => { try { return localStorage.getItem('ckey') || ''; } catch { return ''; } };
const setKey = k => { try { localStorage.setItem('ckey', k); } catch {} };

// ---------- 読み上げ ----------
let voice = null;
function pickVoice() {
  const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  const en = vs.filter(v => /^en[-_]US/i.test(v.lang));
  voice = en.find(v => /Samantha|Google US English|Aria|Jenny|Ava|Allison/i.test(v.name)) || en[0] || vs.find(v => /^en/i.test(v.lang)) || null;
}
if (window.speechSynthesis) { pickVoice(); speechSynthesis.addEventListener('voiceschanged', pickVoice); }
function say(text, slow) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US'; if (voice) u.voice = voice;
  u.rate = slow ? 0.65 : 0.95;
  speechSynthesis.speak(u);
}

// ---------- Claude ----------
const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['en', 'back', 'alts', 'points'],
  properties: {
    en: {type: 'string', description: 'The best English translation of the Japanese text.'},
    back: {type: 'string', description: 'A literal Japanese back-translation of en, so the learner can check the meaning.'},
    alts: {type: 'array', description: '2 other natural ways to say it (different tone or structure).', items: {
      type: 'object', additionalProperties: false, required: ['en', 'note'],
      properties: {en: {type: 'string'}, note: {type: 'string', description: 'In Japanese, one short phrase about the nuance or when to use it.'}}}},
    points: {type: 'array', items: {type: 'string'}, description: '1-3 short learning points in Japanese: key words or grammar used in en, written as 「English」= 日本語 explanation.'}
  }
};
function system(style) {
  const s = STYLES.find(x => x[0] === style) || STYLES[0];
  return [
    'You translate Japanese into English for a Japanese high school student who is learning English.',
    'Style: ' + s[2] + '.',
    'Translate the meaning naturally, not word by word. Fill in subjects that Japanese omits.',
    'If the input is already English, treat it as English the learner wrote: put a corrected, natural version in en and explain the fixes in points.',
    'The input may come from speech recognition, so guess misrecognized words from context.',
    'Keep everything appropriate for a high school student.'
  ].join('\n');
}
async function translate(ja, style) {
  const key = getKey();
  if (!key) throw new Error('APIキーが入っていません。');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21',
      'anthropic-dangerous-direct-browser-access': 'true'},
    body: JSON.stringify({
      model: MODEL, max_tokens: 1200, thinking: {type: 'disabled'},
      output_config: {format: {type: 'json_schema', schema: SCHEMA}},
      system: system(style), messages: [{role: 'user', content: ja}]
    })
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = (j.error && j.error.message) || ('HTTP ' + res.status);
    if (res.status === 401) throw new Error('APIキーが正しくないか、期限切れです。');
    if (/credit balance/i.test(m)) throw new Error('クレジット残高が足りません。');
    if (res.status === 429 || res.status === 529) throw new Error('混み合っています。少し待ってからもう一度押してください。');
    throw new Error(m);
  }
  if (j.stop_reason === 'refusal') throw new Error('この内容は訳せませんでした。');
  const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  let o;
  try { o = JSON.parse(text); } catch { throw new Error('結果を読み取れませんでした。もう一度押してください。'); }
  if (!o.en) throw new Error('結果が空でした。');
  return o;
}

// ---------- 画面 ----------
const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
let busy = false, err = '', cur = null, showKey = false;
function card(r) {
  return `<div class="wacard"><div class="waja">${esc(r.ja)}</div>
    <div class="waen">${esc(r.en)}</div>
    <div class="bact"><button data-say="${esc(r.en)}">${SPK}聞く</button><button data-slow="${esc(r.en)}">${SPK}ゆっくり</button><button data-copy="${esc(r.en)}">コピー</button></div>
    ${r.back ? `<div class="waback">意味の確認：${esc(r.back)}</div>` : ''}
    ${(r.alts || []).length ? '<div class="walb">ほかの言い方</div>' + r.alts.map(a => `<div class="waalt"><button class="wasay" data-say="${esc(a.en)}" aria-label="読み上げ">${SPK}</button><div><b>${esc(a.en)}</b><small>${esc(a.note)}</small></div></div>`).join('') : ''}
    ${(r.points || []).length ? '<div class="walb">ポイント</div><ul class="wapt">' + r.points.map(p => `<li>${esc(p)}</li>`).join('') + '</ul>' : ''}
  </div>`;
}
function render() {
  $('waStyle').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === H.style)));
  $('waGo').disabled = busy;
  $('waGo').textContent = busy ? '翻訳中…' : '英語にする';
  let h = '';
  if (showKey || !getKey()) h += `<div class="cokey"><b>Claude の APIキー</b>
    <input id="waKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…" value="${esc(getKey())}">
    <div class="row"><button class="pri" id="waKeySave">保存</button>${getKey() ? '<button id="waKeyClose">閉じる</button>' : ''}</div>
    <p>翻訳・英会話タブと共通のキーです。キーはこのスマホの中だけに保存され、翻訳のときAnthropicにだけ送られます。</p></div>`;
  if (err) h += `<div class="waerr">${esc(err)}</div>`;
  if (cur) h += card(cur);
  const past = H.list.filter(r => r !== cur);
  if (past.length) h += '<div class="walb wahist">これまでの和英<button id="waClr">消す</button></div>' + past.map((r, i) => `<button class="waold" data-i="${H.list.indexOf(r)}"><span>${esc(r.ja)}</span><b>${esc(r.en)}</b></button>`).join('');
  else if (!cur && getKey()) h += '<p class="wanone">日本語を入力するか、マイクで話して「英語にする」を押してください。<br>英語を入れると、自然な英語に直してくれます。</p>';
  $('waOut').innerHTML = h;
  bind();
}
function bind() {
  const o = $('waOut');
  o.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(b.dataset.say, false));
  o.querySelectorAll('[data-slow]').forEach(b => b.onclick = () => say(b.dataset.slow, true));
  o.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'コピーしました'; } catch { b.textContent = 'コピーできませんでした'; }
  });
  o.querySelectorAll('.waold').forEach(b => b.onclick = () => { cur = H.list[Number(b.dataset.i)]; render(); window.scrollTo({top: 0, behavior: 'smooth'}); });
  if ($('waClr')) $('waClr').onclick = () => { if (confirm('和英の履歴を消しますか？')) { H.list = cur ? [cur] : []; save(); render(); } };
  if ($('waKeySave')) $('waKeySave').onclick = () => { const k = $('waKey').value.trim(); if (!k) return; setKey(k); showKey = false; err = ''; render(); };
  if ($('waKey')) $('waKey').oninput = () => { const k = $('waKey').value.trim(); if (k.startsWith('sk-ant-')) setKey(k); };
  if ($('waKeyClose')) $('waKeyClose').onclick = () => { showKey = false; render(); };
}
async function go() {
  const ja = $('waIn').value.trim();
  if (!ja || busy) return;
  if ($('waKey') && $('waKey').value.trim()) setKey($('waKey').value.trim());
  if (!getKey()) { err = 'まずAPIキーを入れてください。'; render(); return; }
  stopMic();
  busy = true; err = ''; render();
  try {
    const r = await translate(ja.slice(0, 1000), H.style);
    cur = {ja, en: r.en, back: r.back, alts: (r.alts || []).slice(0, 3), points: (r.points || []).slice(0, 3), s: H.style};
    H.list = [cur, ...H.list.filter(x => x.ja !== ja || x.s !== H.style)].slice(0, 40);
    save();
    say(cur.en, false);
  } catch (e) { err = e.message || String(e); }
  busy = false; render();
}
$('waGo').onclick = go;
$('waIn').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) go(); });
$('waStyle').querySelectorAll('button').forEach(b => b.onclick = () => { H.style = b.dataset.s; save(); render(); });
$('waKeyB').onclick = () => { showKey = !showKey; render(); };
$('waClear').onclick = () => { $('waIn').value = ''; $('waIn').focus(); };

// ---------- マイク(日本語) ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
function stopMic() { if (rec) { const r = rec; rec = null; try { r.stop(); } catch {} } $('waMic').classList.remove('on'); }
$('waMic').onclick = () => {
  if (rec) { stopMic(); return; }
  if (!SR) { err = 'このブラウザは音声入力に対応していません。Safariで開いてください。'; render(); return; }
  const r = new SR(); rec = r;
  r.lang = 'ja-JP'; r.interimResults = true; r.continuous = false;
  const base = $('waIn').value ? $('waIn').value.trim() + ' ' : '';
  r.onresult = e => { let t = ''; for (const x of e.results) t += x[0].transcript; $('waIn').value = base + t; };
  r.onerror = e => { if (e.error === 'not-allowed') { err = 'マイクの使用が許可されていません。設定アプリで許可してください。'; render(); } };
  r.onend = () => { if (rec === r) stopMic(); };
  $('waMic').classList.add('on');
  try { r.start(); } catch { stopMic(); }
};
document.addEventListener('tabchange', e => { if (e.detail !== 'vWa') stopMic(); });
render();
}

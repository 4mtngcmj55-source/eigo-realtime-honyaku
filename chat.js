// 英会話(Talk)。Claude と自由に英語で話す。APIキーと会話はこの端末の localStorage にだけ保存する。
'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const MODEL = 'claude-haiku-5-5';

// ---------- レベル ----------
const LEVELS = [
  {name: '超初級', tag: '中1・英検5級', rate: 0.72,
    desc: 'とても短い文(3〜6語)と基本の単語だけ。ゆっくり読み上げ、返し方の例も出ます。',
    rule: 'The learner is a true beginner (Japanese junior high school year 1, Eiken grade 5, CEFR pre-A1). Use only the most basic ~500 words. Each reply: 1-2 very short sentences of 3-6 words, present tense only (be-verbs, like, have, can). Ask one simple yes/no or either-or question (e.g. "Do you like cats?", "Tea or coffee?"). Never use idioms or phrasal verbs.'},
  {name: '初級', tag: '中学・英検4〜3級', rate: 0.82,
    desc: '中学で習う単語と文法。短い2文くらいで、答えやすい質問をします。',
    rule: 'The learner is an elementary learner (Japanese junior high school level, Eiken grade 4-3, CEFR A1). Use junior-high vocabulary (~1200 words). Each reply: 1-2 short, simple sentences (up to ~10 words each). Past tense, will, going to, can are fine. Ask one easy question (what/where/when/who or yes/no).'},
  {name: '準中級', tag: '高1・2・英検準2級', rate: 0.9,
    desc: '高校1・2年の単語。理由を聞いたり、少し話を広げたりします。',
    rule: 'The learner is a pre-intermediate learner (Japanese high school year 1-2, Eiken pre-2, CEFR A2). Use everyday high-school vocabulary and common phrases. Each reply: 2-3 natural sentences. Ask questions that invite a reason or a short story (why, how, what happened).'},
  {name: '中級', tag: '共通テスト・英検2級', rate: 1.0,
    desc: '自然なスピードと表現。意見や理由を聞いて、会話を深めます。',
    rule: 'The learner is intermediate (university entrance exam level, Eiken grade 2, CEFR B1). Speak naturally with common idioms and phrasal verbs. Each reply: 2-4 sentences. Ask for opinions, reasons and comparisons, and react to what they say with your own short opinion.'},
  {name: '上級', tag: '難関大・英検準1級以上', rate: 1.05,
    desc: 'ネイティブに近い自然な英語。意見を交わし、ときには反論もします。',
    rule: 'The learner is upper-intermediate to advanced (top university level, Eiken pre-1 or above, CEFR B2-C1). Speak like an educated native speaker at natural speed, with idioms, nuance and some academic vocabulary. Each reply: 2-5 sentences. Challenge their ideas politely, play devil\'s advocate sometimes, and ask follow-up questions that need a developed answer.'}
];
const TOPICS = [
  ['free', '自由に話す', 'anything the learner wants; start with a friendly greeting and ask how their day is going'],
  ['me', '自己紹介', 'getting to know each other (name, school, family, favorite things)'],
  ['hobby', '趣味・好きなこと', 'hobbies and favorite things (music, sports, games, anime, books)'],
  ['school', '学校生活', 'school life (classes, clubs, friends, exams, school events)'],
  ['weekend', '週末・休みの日', 'what they did or will do on weekends and holidays'],
  ['food', '食べ物', 'food, cooking and restaurants'],
  ['travel', '旅行', 'travel experiences and dream destinations'],
  ['future', '将来の夢', 'future dreams, university and careers'],
  ['japan', '日本を紹介する', 'the learner explaining Japanese culture, places and customs to you (you are a curious visitor from abroad)'],
  ['shop', 'ロールプレイ：お店で', 'a role-play: you are a shop clerk at a clothing store in the US and the learner is a customer'],
  ['cafe', 'ロールプレイ：カフェで', 'a role-play: you are a barista at a cafe in London and the learner is ordering'],
  ['way', 'ロールプレイ：道案内', 'a role-play: you are a tourist lost in Tokyo asking the learner for directions'],
  ['interview', '面接練習(英検2次風)', 'an English interview practice like the Eiken speaking test: ask one opinion question at a time on everyday social topics and react briefly'],
  ['debate', 'ディベート', 'a friendly debate on a social issue suitable for high school students (you choose one and take the opposite side)']
];

// ---------- 保存 ----------
const KEY = 'talk1';
const blank = () => ({lv: 1, topic: 'free', msgs: [], auto: true, ja: false, hint: true});
let T = blank();
try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v === 'object') T = Object.assign(blank(), v); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(T)); } catch {} };
const getKey = () => { try { return localStorage.getItem('ckey') || ''; } catch { return ''; } };
function setKey(k) {
  try { localStorage.setItem('ckey', k); } catch {}
  // 翻訳タブの入力欄にも反映する
  const prov = $('prov'), key = $('key');
  if (prov && key && prov.value === 'claude') key.value = k;
}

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
  u.rate = slow ? Math.min(0.6, LEVELS[T.lv].rate * 0.7) : LEVELS[T.lv].rate;
  speechSynthesis.speak(u);
}
// iPhoneは、ボタンを押した瞬間に一度話させておかないと、あとから自動で読み上げられない
let unlocked = false;
function unlockSpeech() {
  if (unlocked || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); unlocked = true;
}

// ---------- Claude ----------
const SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['reply', 'ja', 'better', 'note', 'hints'],
  properties: {
    reply: {type: 'string', description: 'Your next line in the conversation, in English only.'},
    ja: {type: 'string', description: 'A natural Japanese translation of reply.'},
    better: {type: 'string', description: "A corrected or more natural English version of the learner's last message, or an English version if they wrote Japanese. Empty string if their message was already natural or there is no learner message yet."},
    note: {type: 'string', description: 'If better is not empty: a short, kind explanation in Japanese (1-2 sentences) of what changed and why. Otherwise empty string.'},
    hints: {type: 'array', items: {type: 'string'}, description: '2-3 short example replies the learner could say next, in English at their level.'}
  }
};
function system() {
  const L = LEVELS[T.lv], tp = TOPICS.find(t => t[0] === T.topic) || TOPICS[0];
  return [
    'You are "Emma", a warm, encouraging English conversation partner for a Japanese high school student preparing for university entrance exams. You chat with them by voice and text.',
    'Level: ' + L.rule,
    'Topic: ' + tp[2] + '. Follow the learner if they move to another topic.',
    'Keep it a real conversation: respond to what they actually said, share a little about yourself, and end with one question so they can keep talking. Never lecture or list grammar rules inside reply.',
    'The learner\'s messages may come from speech recognition, so ignore missing punctuation and capitalization and guess misrecognized words from context. Do not correct those.',
    'If the learner writes in Japanese, they are asking how to say it: put the English in better, explain in note, and reply in English as if they had said it.',
    'Correct only real mistakes or clearly unnatural phrasing (grammar, word choice, word order). Keep better close to what they meant, at their level.',
    'Keep everything appropriate for a high school student.'
  ].join('\n');
}
function history() {
  // 最初の指示と最近のやりとりだけを送って、料金と待ち時間をおさえる
  const ms = T.msgs.map(m => ({role: m.r === 'u' ? 'user' : 'assistant', content: m.t}));
  if (ms.length <= 30) return ms;
  const out = ms.slice(-28);
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}
async function ask() {
  const key = getKey();
  if (!key) throw new Error('APIキーが入っていません。');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21',
      'anthropic-dangerous-direct-browser-access': 'true'},
    body: JSON.stringify({
      model: MODEL, max_tokens: 1200, thinking: {type: 'disabled'},
      output_config: {format: {type: 'json_schema', schema: SCHEMA}},
      system: system(), messages: history()
    })
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = (j.error && j.error.message) || ('HTTP ' + res.status);
    if (res.status === 401) throw new Error('APIキーが正しくないか、期限切れです。');
    if (/credit balance/i.test(m)) throw new Error('クレジット残高が足りません。');
    if (res.status === 429 || res.status === 529) throw new Error('混み合っています。少し待ってからもう一度送ってください。');
    throw new Error(m);
  }
  if (j.stop_reason === 'refusal') throw new Error('この内容には答えられませんでした。話題を変えてみてください。');
  const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  let o;
  try { o = JSON.parse(text); } catch { throw new Error('返事を読み取れませんでした。もう一度送ってください。'); }
  if (!o.reply) throw new Error('返事が空でした。');
  return o;
}

// ---------- 画面 ----------
const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
let busy = false, err = '', showKey = false;
const log = $('coLog');
function keyBox() {
  return `<div class="cokey"><b>Claude の APIキー</b>
    <input id="coKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="sk-ant-…" value="${esc(getKey())}">
    <div class="row"><button class="pri" id="coKeySave">保存</button>${getKey() ? '<button id="coKeyClose">閉じる</button>' : ''}</div>
    <p>翻訳タブで入れたキーと共通です。キーはこのスマホの中だけに保存され、会話のときAnthropicにだけ送られます。料金は前払いのクレジットから引かれます(Haikuで1往復 約0.05円)。</p></div>`;
}
function render() {
  $('coLv').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.l) === T.lv)));
  $('coLvChip').textContent = LEVELS[T.lv].name + ' ・ ' + LEVELS[T.lv].tag;
  $('coAuto').setAttribute('aria-pressed', String(T.auto));
  $('coJa').setAttribute('aria-pressed', String(T.ja));
  $('coHintB').setAttribute('aria-pressed', String(T.hint));
  const shown = T.msgs.filter(m => !m.hidden);
  let h = '';
  if ((showKey || !getKey()) ) h += keyBox();
  if (!shown.length && !busy) {
    const L = LEVELS[T.lv];
    h += `<div class="costart"><b>Let's talk!</b>AIのEmmaと、英語で自由に話せます。
      <div class="lvd"><strong>${esc(L.name)}(${esc(L.tag)})</strong>${esc(L.desc)}</div>
      ${(() => { const tp = TOPICS[1 + Math.floor(Date.now() / 864e5) % (TOPICS.length - 1)]; return `<button id="coToday" style="width:100%;margin-bottom:10px">今日のおすすめ話題:${esc(tp[1])}</button>`; })()}
      <select id="coTopic" aria-label="話題">${TOPICS.map(t => `<option value="${t[0]}"${t[0] === T.topic ? ' selected' : ''}>${esc(t[1])}</option>`).join('')}</select>
      <button class="pri" id="coStart">会話を始める</button>
      <p class="muted">🎤を押して英語で話すか、文字で打ってください。分からないときは日本語で書けば、英語での言い方を教えてくれます。</p></div>`;
  }
  T.msgs.forEach((m, i) => {
    if (m.hidden) return;
    if (m.r === 'a') {
      h += `<div class="msg-a"><div class="bub" lang="en">${esc(m.t)}<span class="tr" lang="ja"${T.ja || m.open ? '' : ' hidden'}>${esc(m.ja || '')}</span></div>
        <div class="bact"><button data-say="${i}">${SPK}もう一度</button><button data-slow="${i}">ゆっくり</button><button data-tr="${i}">訳</button></div></div>`;
    } else {
      h += `<div class="msg-u"><div class="bub">${esc(m.t)}</div>${m.better ? `<div class="fix"><span class="lb">より自然な言い方</span><b lang="en">${esc(m.better)}</b>${esc(m.note || '')}
        <div class="bact"><button data-sayt="${esc(m.better)}">${SPK}聞く</button></div></div>` : ''}</div>`;
    }
  });
  if (busy) h += '<div class="msg-a"><div class="bub typing" aria-label="考え中"><i></i><i></i><i></i></div></div>';
  if (err) h += `<p class="coerr">${esc(err)}</p>${T.msgs.length && T.msgs[T.msgs.length - 1].r === 'u' ? '<div class="row" style="justify-content:center;margin-bottom:12px"><button id="coRetry">もう一度送る</button></div>' : ''}`;
  log.innerHTML = h;
  const last = [...T.msgs].reverse().find(m => m.r === 'a');
  $('coHints').innerHTML = T.hint && last && last.hints && !busy ? last.hints.map(x => `<button lang="en">${esc(x)}</button>`).join('') : '';
  $('coHints').hidden = !$('coHints').innerHTML;
  $('coSend').disabled = busy;
  $('coMic').disabled = busy;
  bind();
  log.scrollTop = log.scrollHeight;
}
// キー欄に入っているのに「保存」を押し忘れていたら、ここで保存する
function needKey() {
  const box = $('coKey');
  if (box && box.value.trim() && box.value.trim() !== getKey()) setKey(box.value.trim());
  if (getKey()) return false;
  err = '先に上の欄にAPIキー(sk-ant-…)を貼り付けて「保存」を押してください。';
  showKey = true; render(); log.scrollTop = 0;
  return true;
}
function bind() {
  if ($('coKeySave')) $('coKeySave').onclick = () => {
    const k = $('coKey').value.trim();
    if (!k) return;
    setKey(k); showKey = false; err = ''; render();
  };
  if ($('coKeyClose')) $('coKeyClose').onclick = () => { showKey = false; render(); };
  if ($('coToday')) $('coToday').onclick = () => { const tp = TOPICS[1 + Math.floor(Date.now() / 864e5) % (TOPICS.length - 1)]; $('coTopic').value = tp[0]; T.topic = tp[0]; save(); $('coStart').click(); };
  if ($('coTopic')) $('coTopic').onchange = () => { T.topic = $('coTopic').value; save(); };
  if ($('coStart')) $('coStart').onclick = () => {
    if (needKey()) return;
    unlockSpeech();
    T.topic = $('coTopic').value;
    T.msgs = [{r: 'u', t: '(Start the conversation now. Greet me and ask your first question.)', hidden: true}];
    save(); turn();
  };
  if ($('coRetry')) $('coRetry').onclick = () => { unlockSpeech(); turn(); };
}
log.onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.say) say(T.msgs[b.dataset.say].t);
  else if (b.dataset.slow) say(T.msgs[b.dataset.slow].t, true);
  else if (b.dataset.sayt) say(b.dataset.sayt);
  else if (b.dataset.tr) { const m = T.msgs[b.dataset.tr]; m.open = !m.open; const s = b.closest('.msg-a').querySelector('.tr'); s.hidden = !(T.ja || m.open); }
};
$('coHints').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  $('coIn').value = b.textContent; grow(); $('coIn').focus();
  say(b.textContent);
};

async function turn() {
  busy = true; err = ''; render();
  try {
    const o = await ask();
    const u = [...T.msgs].reverse().find(m => m.r === 'u' && !m.hidden);
    if (u && T.msgs[T.msgs.length - 1] === u && o.better && o.better.trim() && o.better.trim() !== u.t.trim()) { u.better = o.better.trim(); u.note = o.note; }
    T.msgs.push({r: 'a', t: o.reply.trim(), ja: o.ja, hints: (o.hints || []).slice(0, 3)});
    save();
    busy = false; render();
    if (T.auto) say(o.reply);
  } catch (e) {
    busy = false; err = e.message; render();
  }
}
function send() {
  const t = $('coIn').value.trim();
  if (busy || needKey()) return;
  if (!t) { $('coIn').focus(); return; }
  unlockSpeech();
  if (window.speechSynthesis) speechSynthesis.cancel();
  // 直前が送れなかった自分の発言なら、つなげて送り直す
  const last = T.msgs[T.msgs.length - 1];
  if (last.r === 'u' && !last.hidden) last.t += ' ' + t; else T.msgs.push({r: 'u', t});
  if (window.CAL) CAL.bump('c');
  $('coIn').value = ''; grow();
  save(); turn();
}
function grow() { const a = $('coIn'); a.style.height = 'auto'; a.style.height = Math.min(120, a.scrollHeight) + 'px'; }
$('coIn').oninput = grow;
$('coIn').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } };
$('coSend').onclick = send;

// ---------- 上のボタン ----------
$('coLv').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; T.lv = Number(b.dataset.l); save(); render(); };
$('coNew').onclick = () => {
  if (T.msgs.length && !confirm('今の会話を消して、新しく始めますか？')) return;
  stopMic(); if (window.speechSynthesis) speechSynthesis.cancel();
  T.msgs = []; err = ''; busy = false; save(); render();
};
$('coAuto').onclick = () => { T.auto = !T.auto; save(); render(); };
$('coJa').onclick = () => { T.ja = !T.ja; save(); render(); };
$('coHintB').onclick = () => { T.hint = !T.hint; save(); render(); };
$('coKeyB').onclick = () => { showKey = !showKey; render(); if (showKey) log.scrollTop = 0; };

// ---------- 音声入力 ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
function stopMic() { if (rec) { const r = rec; rec = null; try { r.stop(); } catch {} } $('coMic').classList.remove('on'); if (window.AUDIO) AUDIO.mic(false); }
$('coMic').onclick = () => {
  if (rec) { rec.stop(); return; }
  if (busy || needKey()) return;
  if (!SR) { err = 'このブラウザは音声入力に対応していません。iPhoneはSafariで開くか、文字で入力してください。'; render(); return; }
  unlockSpeech();
  if (window.speechSynthesis) speechSynthesis.cancel();
  const r = rec = new SR();
  r.lang = 'en-US'; r.interimResults = true; r.continuous = false;
  const base = $('coIn').value.trim();
  let said = '', failed = '';
  r.onresult = e => {
    said = [...e.results].map(x => x[0].transcript).join(' ').trim();
    $('coIn').value = (base ? base + ' ' : '') + said; grow();
  };
  r.onerror = e => { failed = e.error; };
  r.onend = () => {
    const mine = rec === r; rec = null; $('coMic').classList.remove('on'); if (window.AUDIO) AUDIO.mic(false);
    if (failed === 'not-allowed' || failed === 'service-not-allowed') { err = 'マイクが使えません。iPhone: 設定 → アプリ → Safari → マイク を「許可」にしてください。'; render(); return; }
    if (mine && said) send();
  };
  if (window.AUDIO) AUDIO.mic(true);
  try { r.start(); $('coMic').classList.add('on'); } catch { rec = null; if (window.AUDIO) AUDIO.mic(false); }
};

document.addEventListener('tabchange', e => {
  if (e.detail !== 'vCo') stopMic();
  else render();
});
render();
}

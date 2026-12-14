// ゲームタブ:覚えた単語・文法・文脈・難問から選んで「ワード・ゲートラン」(game.js)で遊ぶ。
// APIキーがあれば毎回AIが新しい問題を作り、なければアプリに入っている問題で遊べる。
'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const W = window.WORDS || [], EX = window.EXAM || [];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const KEY = 'gtab1';
let S = {best: {}};
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const hasKey = () => { try { return !!localStorage.getItem('ckey'); } catch { return false; } };

// 単語タブで「覚えた」にした単語(WORDS の番号)
function learned() {
  let p = {};
  try { p = (JSON.parse(localStorage.getItem('vocab1') || '{}').p) || {}; } catch {}
  const out = [];
  W.forEach((r, i) => { if (p[r[0]] && p[r[0]].s === 2) out.push(i); });
  return out;
}
// 受験問題(exam.js)をゲームの形に:[英文, 正解, まちがい, 和訳, 正解の元の形, まちがいの元の形]
const fromExam = i => {
  const e = EX[i];
  if (!e || (e[0].match(/\( \)/g) || []).length !== 1) return null;
  return [e[0], e[1], e[2][Math.random() * e[2].length | 0], e[3], W[i] ? W[i][0] : e[1], '', '', i < 400 ? 1 : i < 800 ? 2 : 3];
};
const examPool = ids => ids.map(fromExam).filter(Boolean);
const range = (a, b) => Array.from({length: b - a}, (_, k) => a + k);
// 覚えた単語が少ないときは、くり返して10問以上にする
const pad = ids => { let a = ids.slice(); while (a.length && a.length < 10) a = a.concat(shuffle(ids)); return a; };

// 文法(アプリに入っている問題)[英文, 正解, まちがい, 和訳, 正解, まちがい, 一言解説]
const GQ = [
  ['I have lived in this town ( ) I was born.', 'since', 'for', '私は生まれたときからこの町に住んでいる。', 'since', 'for', '「〜から(始まり)」は since、「〜の間(期間)」は for'],
  ['She has studied English ( ) five years.', 'for', 'since', '彼女は5年間英語を勉強している。', 'for', 'since', 'five years は期間なので for'],
  ['If it ( ) tomorrow, we will stay home.', 'rains', 'will rain', 'もし明日雨なら、家にいます。', 'rains', 'will rain', '「もし〜なら」の if の中は、未来のことでも現在形'],
  ['This is the house ( ) my grandfather built.', 'which', 'where', 'これは祖父が建てた家だ。', 'which', 'where', 'built の目的語が抜けているので which'],
  ['This is the town ( ) I grew up.', 'where', 'which', 'ここは私が育った町だ。', 'where', 'which', 'I grew up で文が完成しているので場所の where'],
  ["I'm looking forward to ( ) you again.", 'seeing', 'see', 'またあなたに会えるのを楽しみにしている。', 'seeing', 'see', 'look forward to の to は前置詞なので -ing'],
  ['He stopped ( ) when the teacher came in.', 'talking', 'to talk', '先生が入ってきたので、彼は話すのをやめた。', 'talking', 'to talk', 'stop -ing で「〜するのをやめる」'],
  ['The window was ( ) by Tom.', 'broken', 'broke', '窓はトムに割られた。', 'broken', 'broke', '受け身は be動詞 + 過去分詞(broken)'],
  ['If I ( ) rich, I would travel around the world.', 'were', 'am', 'もしお金持ちなら、世界中を旅するのに。', 'were', 'am', '今の事実と違う仮定は過去形(be動詞は were)'],
  ['This bag is ( ) than that one.', 'heavier', 'heavy', 'このかばんはあのかばんより重い。', 'heavier', 'heavy', 'than があるので比較級'],
  ['Mt. Fuji is the ( ) mountain in Japan.', 'highest', 'higher', '富士山は日本でいちばん高い山だ。', 'highest', 'higher', 'the 〜 in Japan で「いちばん」なので最上級'],
  ['My mother made me ( ) my room.', 'clean', 'to clean', '母は私に部屋をそうじさせた。', 'clean', 'to clean', 'make + 人 + 動詞の原形で「〜させる」'],
  ['I want you ( ) me with this box.', 'to help', 'help', 'この箱を運ぶのを手伝ってほしい。', 'to help', 'help', 'want + 人 + to 〜 で「人に〜してほしい」'],
  ['She is good at ( ) the piano.', 'playing', 'play', '彼女はピアノをひくのが得意だ。', 'playing', 'play', '前置詞 at のあとは -ing'],
  ['The boy ( ) is running over there is my brother.', 'who', 'which', 'あそこを走っている少年は私の弟だ。', 'who', 'which', '人について説明するときは who'],
  ['I have ( ) finished my homework.', 'already', 'yet', '私はもう宿題を終えた。', 'already', 'yet', '肯定文の「もう〜した」は already'],
  ['Have you finished your homework ( )?', 'yet', 'already', 'もう宿題は終わった?', 'yet', 'already', '疑問文の文末で「もう」は yet'],
  ['It is important ( ) us to study every day.', 'for', 'of', '私たちが毎日勉強することは大切だ。', 'for', 'of', 'It is 形容詞 for 人 to 〜。kind など人の性質なら of'],
  ['It was kind ( ) you to help me.', 'of', 'for', '手伝ってくれて親切でしたね。', 'of', 'for', 'kind は人の性質を表すので of'],
  ['I was ( ) tired to walk any more.', 'too', 'so', '疲れすぎて、もう歩けなかった。', 'too', 'so', 'too 〜 to … で「〜すぎて…できない」'],
  ['There ( ) a lot of people in the park yesterday.', 'were', 'was', '昨日、公園にはたくさんの人がいた。', 'were', 'was', 'people は複数なので were'],
  ['I wish I ( ) speak French.', 'could', 'can', 'フランス語が話せたらいいのに。', 'could', 'can', 'I wish のあとは過去形(仮定法)'],
  ['By the time you arrive, we ( ) dinner.', 'will have finished', 'have finished', 'あなたが着くころには、私たちは夕食を終えているだろう。', 'will have finished', 'have finished', '未来のある時までに完了 → will have + 過去分詞'],
  ['The news ( ) surprising to everyone.', 'was', 'were', 'その知らせはみんなにとって驚きだった。', 'was', 'were', 'news は数えられない名詞なので単数あつかい'],
  ['Do you know the man ( ) car was stolen?', 'whose', 'who', '車を盗まれた男の人を知っていますか。', 'whose', 'who', '「その人の〜」は whose + 名詞'],
  ["I'm used to ( ) up early.", 'getting', 'get', '私は早起きに慣れている。', 'getting', 'get', 'be used to の to は前置詞なので -ing'],
  ['He is the ( ) of the three.', 'tallest', 'taller', '彼は3人の中でいちばん背が高い。', 'tallest', 'taller', '3人以上の中で「いちばん」は最上級'],
  ['I saw her ( ) the street.', 'cross', 'to cross', '彼女が通りを渡るのを見た。', 'cross', 'to cross', 'see + 人 + 原形で「人が〜するのを見る」'],
  ['When I got to the station, the train ( ) already left.', 'had', 'has', '駅に着いたとき、電車はもう出ていた。', 'had', 'has', '過去のある時より前のことは had + 過去分詞'],
  ['Would you mind ( ) the window?', 'opening', 'to open', '窓を開けていただけませんか。', 'opening', 'to open', 'mind のあとは -ing'],
  ['The book ( ) by many students is on the desk.', 'read', 'reading', '多くの生徒に読まれている本が机の上にある。', 'read', 'reading', '「〜される本」なので過去分詞 read'],
  ['Hardly ( ) I arrived when it started to rain.', 'had', 'did', '着いたとたんに雨が降り出した。', 'had', 'did', 'Hardly had S + 過去分詞 when … で「〜するとすぐ」']
];
// 文法問題の難しさ(1 やさしい〜4 とても難しい)
[1, 1, 2, 2, 2, 2, 2, 1, 3, 1, 1, 2, 2, 1, 1, 1, 1, 2, 3, 2, 1, 3, 4, 2, 3, 3, 1, 3, 3, 2, 3, 4].forEach((lv, k) => { if (GQ[k]) GQ[k][7] = lv; });
// 意味だけモード:英単語を見て、正しい意味のゲートを選ぶ
const short = m => String(m).split('；')[0];
function meaningPool(ids) {
  return ids.map(i => {
    let k, t = 0;
    do { k = Math.random() * W.length | 0; t++; } while ((k === i || short(W[k][2]) === short(W[i][2]) || (t < 30 && W[k][1] !== W[i][1])) && t < 60);
    return [`${W[i][0]} = ( )`, short(W[i][2]), short(W[k][2]), '', W[i][0], W[k][0], '', 1];
  });
}
const gramPoints = () => [...new Set((window.GRAM || []).map(r => r[1]))];

const SYS_GRAM = [
  'Set level by difficulty: 1 junior high basics, 2 standard high school, 3 entrance exam, 4 very hard. Mix levels 1 to 4.',
  'You write grammar quiz questions for Japanese high school students (junior high to university entrance exam level).',
  'Each question is one short, natural English sentence (6-15 words) with exactly one blank "( )". answer correctly fills it; wrong is a tempting choice that a learner might pick (wrong tense, wrong form, wrong relative word, wrong preposition, -ing vs to, etc.) but makes the sentence ungrammatical.',
  'Test grammar, not vocabulary. answer and wrong are each 1 to 3 words.',
  'note explains in simple Japanese (about 30 characters) why the answer is right. ja is a natural Japanese translation.',
  'seconds: think how long a student needs to read the sentence and decide (short easy ones about 4-5, long or tricky ones 10-14). Vary it.',
  'Write original sentences about everyday topics. No real people\'s names, no sensitive topics.'
].join('\n');
const SYS_HARD = [
  'You write difficult English quiz questions for Japanese high school students aiming at top universities.',
  'Mix: advanced vocabulary, phrasal verbs, idioms, collocations, and tricky grammar (inversion, subjunctive, participle clauses, etc.).',
  'Each question is one natural English sentence (10-20 words) with exactly one blank "( )". answer correctly fills it; wrong is a strong distractor of the same part of speech or form that does not fit. Each is 1 to 3 words.',
  'note explains in simple Japanese (about 30 characters) why the answer is right. ja is a natural Japanese translation.',
  'Set level to 3 or 4 (4 for the hardest ones).',
  'seconds: time needed to read and decide (8-14 for long or tricky ones, 5-7 for short ones). Vary it.',
  'Write original sentences. No real people\'s names, no sensitive topics.'
].join('\n');

const MODES = [
  {k: 'known', ic: '🧠', t: '覚えた単語', d: '単語タブで「覚えた」にした単語の問題',
    ok: () => learned().length >= 4, why: '単語タブで4語以上「覚えた」にすると遊べます',
    sub: [
      {k: 'ex', t: '例文で選ぶ', d: '英文の( )に入る単語を選ぶ(これまでの単語チェック)'},
      {k: 'mn', t: '意味だけでどんどん選ぶ', d: '英単語を見て、正しい意味のゲートをテンポよく選ぶ'}],
    o: sub => { const ids = learned();
      if (sub === 'mn') return {words: [], pool: () => meaningPool(pad(shuffle(ids))), noAI: true, title: '覚えた単語(意味)'};
      return {words: shuffle(ids).slice(0, 30).map(i => ({w: W[i][0], m: W[i][2], i})), pool: () => examPool(pad(ids)), aiNote: 'あなたが覚えた単語'}; }},
  {k: 'gram', ic: '📘', t: '文法', d: '時制・関係詞・比較・仮定法など、まちがえやすい文法',
    o: () => ({words: [], pool: () => GQ.slice(), aiNote: '文法の項目',
      gen: {sys: SYS_GRAM, user: `Grammar points to choose from:\n${gramPoints().join('\n') || 'tenses, relative pronouns, comparison, subjunctive, infinitives and gerunds, passive voice'}`}})},
  {k: 'ctx', ic: '📖', t: '文脈・受験単語', d: '前後の意味から入る単語を選ぶ受験問題。意味だけモードもあり',
    sub: [
      {k: 'ex', t: '例文で選ぶ', d: '前後の意味から( )に入る単語を選ぶ'},
      {k: 'mn', t: '意味だけでどんどん選ぶ', d: '受験の重要単語1000語から、意味をテンポよく選ぶ'}],
    o: sub => {
      if (sub === 'mn') return {words: [], pool: () => meaningPool(shuffle(range(0, W.length)).slice(0, 40)), noAI: true, title: '受験単語(意味)'}; const ids = shuffle(range(0, Math.min(W.length, EX.length))).slice(0, 30); return {words: ids.map(i => ({w: W[i][0], m: W[i][2], i})), pool: () => examPool(range(0, EX.length)), aiNote: '受験の重要単語'}; }},
  {k: 'hard', ic: '🔥', t: '難問', d: '難関大レベルの単語・熟語・文法。AIが作ります',
    o: () => ({words: [], pool: () => examPool(range(Math.min(800, EX.length - 50), EX.length)), aiNote: '難関大レベルの単語・熟語・文法', gen: {sys: SYS_HARD, user: 'Make them challenging but fair.'}})}
];

function menu() {
  if (window.GateGame) GateGame.stop();
  const key = hasKey();
  $('gmOut').innerHTML = `<p class="gmlead">左右のゲートから正しい答えを選んで進む「ワード・ゲートラン」。正解で仲間×2、まちがえると÷2。最後にボスと勝負!</p>
    <div class="gmgrid">${MODES.map(m => {
      const can = !m.ok || m.ok();
      return `<button class="gmcard" data-k="${m.k}"${can ? '' : ' disabled'}><span class="ic" aria-hidden="true">${m.ic}</span><b>${esc(m.t)}</b><small>${esc(can ? m.d : m.why)}</small>
        <span class="bt">最高 <b class="num">${S.best[m.k] || 0}</b>人${m.k === 'known' && can ? `・${learned().length}語` : ''}</span></button>`;
    }).join('')}</div>
    <p class="gmnote">${key ? 'APIキーが入っているので、スタートのたびにAIが新しい問題を作ります(1回ごとに少し料金がかかります)。' : 'APIキーを入れると、毎回AIが新しい問題を作ります。キーなしでも、アプリに入っている問題で遊べます。'}</p>`;
  $('gmOut').querySelectorAll('.gmcard').forEach(b => b.onclick = () => { const m = MODES.find(m => m.k === b.dataset.k); m.sub ? pick(m) : start(m); });
}
// 単語の問題は、遊び方を先に選ぶ
function pick(m) {
  $('gmOut').innerHTML = `<div class="gmpick"><p class="gmlead"><span aria-hidden="true">${m.ic}</span> <b>${esc(m.t)}</b>:どちらで遊ぶ?</p>
    <div class="gmgrid two">${m.sub.map(x => `<button class="gmcard" data-s="${x.k}"><b>${esc(x.t)}</b><small>${esc(x.d)}</small><span class="bt">最高 <b class="num">${S.best[m.k + '-' + x.k] || 0}</b>人</span></button>`).join('')}</div>
    <div class="rbtn"><button id="gmBack">戻る</button></div></div>`;
  $('gmOut').querySelectorAll('[data-s]').forEach(b => b.onclick = () => start(m, b.dataset.s));
  $('gmBack').onclick = menu;
}
function start(m, sub) {
  const fx = window.SFX || {se: () => {}, confetti: () => {}}, bk = sub ? m.k + '-' + sub : m.k;
  window.scrollTo(0, 0);
  GateGame.start(Object.assign({el: $('gmOut'), title: m.t, unit: 'tab-' + bk, se: fx.se, confetti: fx.confetti, best: S.best[bk] || 0,
    onBest: n => { S.best[bk] = n; S.best[m.k] = Math.max(S.best[m.k] || 0, n); save(); }, onBack: menu, backLabel: 'ゲームの一覧へ'}, m.o(sub)));
  if (window.CAL) CAL.bump('q');
}
document.addEventListener('tabchange', e => { if (e.detail === 'vGm') menu(); else if (window.GateGame && $('gmOut').querySelector('.gg')) GateGame.stop(); });
if (!$('vGm').hidden) menu();
}

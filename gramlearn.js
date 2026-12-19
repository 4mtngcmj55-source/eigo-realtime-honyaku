// 文法を学ぶ(インプット)。grammar.js の文法項目ごとに「ポイント・形・注意・よくある間違い・例文」を見て、
// 並べかえクイズで確かめる。APIは使わない。記録は localStorage(gram1)にだけ保存する。
'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';

// 項目ごとの [形, [注意…], よくある間違い(× → ○)]
const NOTE = {
  '名詞と冠詞(a / an / the)': ['a + 子音で始まる語 / an + 母音で始まる語 / the + 1つに決まるもの', ['an かどうかは「つづり」ではなく「音」で決める:an hour / a university', '数えられない名詞(water, money, information)は a も -s もつけない'], '× I have dog. → ○ I have a dog.'],
  '代名詞(I / my / me / mine)': ['主格 I・he / 所有格 my・his / 目的格 me・him / 所有代名詞 mine・his', ['動詞や前置詞の後ろは目的格:help me / with him', 'its(それの)と it\'s(= it is)はちがう'], '× Please help I. → ○ Please help me.'],
  '形容詞': ['形容詞 + 名詞 / be動詞・look・become + 形容詞', ['something・anything は後ろから:something cold', '-ing は「(人を)〜させる」、-ed は「(人が)〜した気持ち」:an exciting game / I am excited'], '× I want cold something. → ○ I want something cold.'],
  '副詞': ['動詞 + 副詞 / 副詞 + 形容詞', ['good は形容詞、well は副詞:She sings well.', 'fast・hard・early は形容詞も副詞も同じ形(hardly は「ほとんど〜ない」)'], '× He runs very fastly. → ○ He runs very fast.'],
  '頻度の副詞(always / usually / often / sometimes / never)': ['always > usually > often > sometimes > never', ['一般動詞の前:I often play tennis.', 'be動詞・助動詞の後ろ:She is always kind. / I can never forget it.'], '× I go always to school by bus. → ○ I always go to school by bus.'],
  '前置詞(時の at / on / in)': ['at 7:00 / on Monday・on May 5 / in May・in 2025・in summer', ['特定の日の朝なら on:on Sunday morning', 'this・next・last・every の前には前置詞をつけない:next week'], '× I was born on 2008. → ○ I was born in 2008.'],
  '前置詞(場所の at / on / in / under など)': ['at(地点)/ on(くっついている)/ in(中・広い場所)', ['at the station(地点)、in Tokyo(広い場所の中)', 'on は上だけでなく、壁や天井にくっついているときも:on the wall'], '× There is a picture in the wall. → ○ There is a picture on the wall.'],
  '前置詞(with / for / by / about)': ['with + 人・道具 / for + 人・期間 / by + 手段・期限 / about + 話題', ['交通手段の by には a・the をつけない:by bus', 'by(〜までに:期限)と until(〜までずっと:継続)はちがう'], '× I go to school by a bike. → ○ I go to school by bike.'],
  '接続詞(and / but / or / so)': ['A and B / A but B / A or B / 文, so 文', ['命令文, and 〜(そうすれば)/ 命令文, or 〜(さもないと)', 'so の前が理由、後ろが結果'], '× Because it was raining. → ○ It was raining, so I stayed home.'],
  '文の形(SVC / SVOO / SVOC)': ['S V C(S = C)/ S V O O(人に物を)/ S V O C(O = C)', ['SVOO は give a book to him / buy a cake for her とも言える', 'C(補語)は形容詞か名詞:The news made me happy.'], '× She looks happily. → ○ She looks happy.'],
  'be動詞': ['I am / you・複数 are / he・she・it is', ['否定は be動詞 + not、疑問文は be動詞を主語の前へ', '一般動詞と並べない'], '× I am like music. → ○ I like music.'],
  '一般動詞(三単現)': ['主語が3人称単数 → 動詞 + s / es', ['go → goes、study → studies、have → has', '否定・疑問は does + 動詞の原形(s はつけない)'], '× He don\'t likes fish. → ○ He doesn\'t like fish.'],
  '現在進行形': ['am / is / are + 〜ing', ['know・like・want など「状態」の動詞はふつう進行形にしない', 'make → making、run → running、swim → swimming'], '× I am knowing him. → ○ I know him.'],
  '過去形・過去進行形': ['動詞の過去形 / was・were + 〜ing', ['否定・疑問は did + 原形:Did you go?', '「〜したとき…していた」は when + 過去形、過去進行形'], '× Did you went there? → ○ Did you go there?'],
  '未来(will / be going to)': ['will + 原形 / be going to + 原形', ['その場で決めたことは will、前から決めていた予定は be going to', 'will not = won\'t'], '× I will going to visit him. → ○ I am going to visit him.'],
  '助動詞': ['助動詞 + 動詞の原形', ['must not は「〜してはいけない」、don\'t have to は「〜しなくてよい」', '助動詞は2つ並べない:will be able to 〜'], '× She can swims. → ○ She can swim.'],
  '命令文・Let\'s': ['原形 〜. / Don\'t + 原形 〜. / Let\'s + 原形 〜.', ['be動詞の命令文は Be で始める:Be quiet.', 'please を前か後ろにつけるとていねい'], '× Don\'t noisy. → ○ Don\'t be noisy.'],
  'There is / There are': ['There is + 単数 / There are + 複数(+ 場所)', ['the・my のついた決まったものには使わない:My bag is on the desk.', '疑問文は Is there 〜? / Are there 〜?'], '× There is two books. → ○ There are two books.'],
  '不定詞(名詞的)': ['to + 動詞の原形 =「〜すること」', ['want・hope・decide・plan の後ろは to 〜', 'enjoy・finish・stop の後ろは 〜ing(to 〜 は×)'], '× I want to playing soccer. → ○ I want to play soccer.'],
  '不定詞(副詞的・形容詞的)': ['to 〜(〜するために)/ 感情 + to 〜(〜して)/ 名詞 + to 〜(〜するための)', ['something to drink(何か飲むもの)', '目的をはっきり言うときは in order to 〜'], '× I went to the library for study. → ○ I went to the library to study.'],
  '動名詞': ['動詞 + ing =「〜すること」', ['前置詞の後ろは必ず 〜ing:good at swimming', 'stop 〜ing(〜するのをやめる)と stop to 〜(〜するために立ち止まる)はちがう'], '× I finished to do my homework. → ○ I finished doing my homework.'],
  '比較(比較級・最上級)': ['比較級 + than / the + 最上級 + in・of', ['in + 場所・グループ(in my class)、of + 複数(of the three)', '長い語は more・most:more interesting'], '× This is more bigger. → ○ This is bigger.'],
  'as 〜 as': ['as + 原級 + as / not as + 原級 + as', ['as と as の間は -er にしない', 'as 〜 as possible(できるだけ〜)'], '× He is as taller as me. → ○ He is as tall as me.'],
  '受け身': ['be動詞 + 過去分詞(+ by 〜)', ['時は be動詞で表す:was built / will be held', 'by 以外の前置詞もある:be interested in / be covered with'], '× This song is love by many people. → ○ This song is loved by many people.'],
  '現在完了(経験・完了)': ['have / has + 過去分詞', ['yesterday・ago・last 〜 など、過去をはっきり言う語とは使わない', 'have been to(行ったことがある)と have gone to(行ってしまった)'], '× I have visited Kyoto last year. → ○ I visited Kyoto last year.'],
  '現在完了(継続)': ['have / has + 過去分詞 + for 期間 / since 起点', ['期間をたずねるのは How long have you 〜?', 'since の後ろは過去の時点や文:since I was ten'], '× I live here since 2020. → ○ I have lived here since 2020.'],
  '接続詞(when / if / because)': ['when / if / because + 主語 + 動詞', ['if・when の中は未来のことでも現在形', 'Because 〜. だけで文を終えない'], '× If it will rain tomorrow, … → ○ If it rains tomorrow, …'],
  '疑問詞': ['疑問詞 + 疑問文の語順 ?', ['疑問詞が主語なら、そのまま動詞:Who made this?', 'How many + 複数名詞 / How much / How long / How often'], '× Where you live? → ○ Where do you live?'],
  '関係代名詞': ['名詞 + who / which / that + 動詞 …', ['人は who、ものは which、どちらにも that', '説明される名詞を後ろでもう一度言わない'], '× the man who he lives here → ○ the man who lives here'],
  '分詞の後置修飾': ['名詞 + 〜ing 語句 / 名詞 + 過去分詞 語句', ['1語だけなら名詞の前:a sleeping baby', '「〜している」なら 〜ing、「〜される」なら過去分詞'], '× a letter writing in English → ○ a letter written in English'],
  '間接疑問': ['疑問詞 + 主語 + 動詞(ふつうの語順)', ['Do you know + 間接疑問 ?', 'Yes / No でこたえる疑問は if・whether:I wonder if he will come.'], '× I don\'t know where does he live. → ○ I don\'t know where he lives.'],
  'want / tell / ask 人 to 〜': ['動詞 + 人 + to + 原形', ['人は目的格:want him to 〜', '否定は to の前に not:tell him not to 〜'], '× I want that you come. → ○ I want you to come.'],
  'It is 〜 for 人 to …': ['It is + 形容詞 + for 人 + to + 原形', ['kind・nice など人の性格は of:It is kind of you to 〜', 'To 〜 is … より It is … to 〜 が自然'], '× It is difficult for me speak English. → ○ It is difficult for me to speak English.'],
  '名詞節(that 〜)': ['動詞 + (that) + 主語 + 動詞', ['前の動詞が過去なら that の中も過去にそろえる(時制の一致)', '否定は前の動詞につけることが多い:I don\'t think 〜'], '× I think that he come tomorrow. → ○ I think that he will come tomorrow.'],
  '副詞節(when / before / after / until)': ['接続詞 + 主語 + 動詞, 文 / 文 + 接続詞 + 主語 + 動詞', ['until(〜までずっと)と by the time(〜までには)はちがう', '中は未来のことでも現在形:after I finish'], '× Before I will go out, … → ○ Before I go out, …'],
  '形容詞節(名詞を後ろから説明する節)': ['名詞 + 関係詞 + 主語 + 動詞', ['目的語になる that・which は省略できる:the book (that) I bought', '場所で、後ろに前置詞がなければ where:the town where I was born'], '× This is the book which I bought it. → ○ This is the book which I bought.'],
  '現在完了進行形': ['have / has been + 〜ing', ['know・like など状態の動詞は現在完了(have known)', 'for・since とよく使う'], '× I am studying English for three hours. → ○ I have been studying English for three hours.'],
  '過去完了': ['had + 過去分詞', ['過去の2つのことのうち、より前のほうを had + 過去分詞に', 'by the time・when・before とよく使う'], '× When I arrived, the train already left. → ○ When I arrived, the train had already left.'],
  '助動詞 + have + 過去分詞': ['助動詞 + have + 過去分詞', ['過去のことへの推量や後悔を表す', 'should have 〜 は「〜すべきだったのに(しなかった)」'], '× I should study harder yesterday. → ○ I should have studied harder yesterday.'],
  '仮定法過去': ['If + S + 過去形, S + would / could + 原形', ['今の事実と反対のことを言う', '主語が I・he でも be動詞は were がふつう'], '× If I have money, I would buy it. → ○ If I had money, I would buy it.'],
  '仮定法過去完了': ['If + S + had + 過去分詞, S + would have + 過去分詞', ['過去の事実と反対のことを言う', '「あの時〜なら、今…」は If + had 過去分詞, would + 原形'], '× If I studied harder, I would have passed. → ○ If I had studied harder, I would have passed.'],
  'I wish / as if': ['I wish + S + 過去形 / had + 過去分詞', ['実現しそうな願いは hope:I hope you will pass.', 'as if の後ろも仮定法の形'], '× I wish I can fly. → ○ I wish I could fly.'],
  'If it were not for / Without': ['If it were not for 〜 = Without 〜 = But for 〜', ['過去なら If it had not been for 〜', 'if を省いて Were it not for 〜 とも言う'], '× If it is not for water, … → ○ If it were not for water, …'],
  '関係代名詞 what': ['what + (S) + V =「〜すること・もの」', ['what の前に名詞(先行詞)を置かない', 'what I want = the thing which I want'], '× This is the thing what I wanted. → ○ This is what I wanted.'],
  '関係副詞': ['場所 + where / 時 + when / the reason + why / how', ['後ろが主語・目的語のそろった文なら関係副詞、欠けていれば関係代名詞', 'the way how とは言わない'], '× This is the house which I was born. → ○ This is the house where I was born.'],
  '関係詞の非制限用法': ['名詞, who / which 〜', ['コンマがあれば「そしてその人は・それは」と付け足す', ', which で前の文全体を受けられる'], '× My father, that is a doctor, … → ○ My father, who is a doctor, …'],
  '分詞構文': ['〜ing / 過去分詞 …, S + V', ['分詞の主語は、後ろの文の主語と同じ', '否定は Not 〜ing'], '× Seeing from the plane, the island looked small. → ○ Seen from the plane, the island looked small.'],
  '付帯状況の with': ['with + 名詞 + 〜ing / 過去分詞 / 形容詞', ['名詞が「している」なら 〜ing、「されている」なら過去分詞', 'with my eyes closed(目を閉じて)'], '× with my eyes closing → ○ with my eyes closed'],
  '使役動詞': ['make / let / have + 人 + 原形 / have + もの + 過去分詞', ['get 人 to 〜(〜してもらう)は to が必要', '受け身では to が出る:He was made to wait.'], '× My mother made me to clean my room. → ○ My mother made me clean my room.'],
  '知覚動詞': ['see / hear / feel + O + 原形 / 〜ing / 過去分詞', ['原形は「最初から最後まで」、〜ing は「している途中」', '受け身では to が出る:He was seen to enter.'], '× I heard him to sing. → ○ I heard him sing.'],
  'too 〜 to … / enough to …': ['too + 形容詞 + to 〜 / 形容詞 + enough to 〜', ['enough は形容詞の後ろ、名詞なら前:enough money', 'so 〜 that S can\'t … に言いかえられる'], '× He is enough old to drive. → ○ He is old enough to drive.'],
  '動名詞の慣用表現': ['前置詞の to + 〜ing', ['be used to 〜ing(〜に慣れている)と used to + 原形(以前は〜した)', 'It is no use 〜ing(〜してもむだだ)'], '× I look forward to see you. → ○ I look forward to seeing you.'],
  '比較の慣用表現': ['The + 比較級 〜, the + 比較級 …', ['名詞も一緒に前へ:The more books you read, …', 'than any other の後ろは単数名詞'], '× He is taller than any other students. → ○ He is taller than any other student.'],
  '強調構文': ['It is / was + 強調する語句 + that …', ['It is 〜 that を取っても文が成り立てば強調構文', '過去のことなら It was'], '× It is in 2020 when I met him. → ○ It was in 2020 that I met him.'],
  '倒置': ['否定語 + 助動詞・be動詞 + S + V', ['Never have I seen 〜 のように助動詞を前に出す', 'Not until 〜 did I …(〜して初めて…した)'], '× Never I have seen such a thing. → ○ Never have I seen such a thing.'],
  '否定の表現(部分否定・not until など)': ['not + always / all / every(部分否定)', ['not 〜 at all(まったく〜ない)は全部の否定', 'It was not until 〜 that …(〜して初めて…した)'], '× (全員ではない)All students don\'t like math. → ○ Not all students like math.'],
  '形式目的語 it': ['find / make / think + it + 形容詞 + to 〜 / that …', ['it を省かない', 'that 節も受けられる:I think it strange that 〜'], '× I found difficult to answer. → ○ I found it difficult to answer.'],
  '譲歩(no matter / however / whatever)': ['However + 形容詞・副詞 + S + V, … / Whatever + S + V, …', ['however のすぐ後ろに形容詞・副詞を置く', 'whoever・whenever・wherever も同じ仲間'], '× However you are tired, … → ○ However tired you are, …'],
  '提案・要求の that 節 / It is time': ['suggest that S (should) + 原形 / It is time S + 過去形', ['主語が he でも s をつけない(原形):He suggested that she go.', 'It is time to 〜 とも言える'], '× I suggested that he goes. → ○ I suggested that he (should) go.']
};

// 文法項目の一覧(grammar.js から)
const PT = [], byPt = new Map();
(window.GRAM || []).forEach(g => {
  let p = byPt.get(g[1]);
  if (!p) { p = {name: g[1], lv: g[0] === 0 ? 0 : 4, tip: g[2], ex: []}; byPt.set(g[1], p); PT.push(p); }
  p.ex.push({ja: g[3], en: g[4]});
});
const GROUPS = [[0, '習得', '品詞・基本文法'], [4, '文法', '高校・入試']];

let S = {d: {}, last: ''};
try { const v = JSON.parse(localStorage.getItem('gram1') || 'null'); if (v && typeof v === 'object') S = Object.assign(S, v); } catch {}
const save = () => { try { localStorage.setItem('gram1', JSON.stringify(S)); } catch {} };

// ---------- 読み上げ ----------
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

// ---------- 画面 ----------
let view = 'list', cur = null, showJa = false, Z = null;   // Z: 並べかえクイズ
const out = () => $('grOut');
function stat() {
  const n = PT.filter(p => S.d[p.name]).length;
  $('grStat').textContent = `わかった ${n}/${PT.length}`;
}
function list() {
  view = 'list'; cur = null; Z = null; stat();
  let h = `<p class="grlead">項目を選ぶと、ポイント・形・よくある間違い・例文が見られます。最後に並べかえで確かめよう。</p>`;
  for (const [lv, t, sub] of GROUPS) {
    const ps = PT.filter(p => p.lv === lv), n = ps.filter(p => S.d[p.name]).length;
    h += `<div class="grgh"><b>${t}</b><small>${sub}</small><span>${n}/${ps.length}</span></div><div class="grlist">`;
    h += ps.map(p => `<button class="gritem${S.d[p.name] ? ' gok' : ''}${S.last === p.name ? ' last' : ''}" data-p="${esc(p.name)}"><span>${esc(p.name)}</span><i>${S.d[p.name] ? '✓' : '›'}</i></button>`).join('');
    h += '</div>';
  }
  out().innerHTML = h;
  out().querySelectorAll('[data-p]').forEach(b => b.onclick = () => open(b.dataset.p));
  const l = out().querySelector('.gritem.last'); if (l) l.scrollIntoView({block: 'center'});
}
function open(name, keep) {
  const p = byPt.get(name); if (!p) return list();
  view = 'pt'; cur = p; S.last = name; save();
  if (!keep) { showJa = false; Z = null; }
  const nt = NOTE[name], lvN = p.lv === 0 ? '習得' : '文法';
  const ps = PT.filter(x => x.lv === p.lv), i = ps.indexOf(p);
  const [bad, good] = nt ? nt[2].split(' → ') : ['', ''];
  let h = `<div class="grtop"><button class="back" id="grBack">← 一覧</button><span>${lvN} ${i + 1}/${ps.length}</span></div>
  <div class="grcard"><h2>${esc(p.name)}</h2>
    <div class="grsec">ポイント</div><p class="grtip">${esc(p.tip)}</p>
    ${nt ? `<div class="grsec">形</div><p class="grform" lang="en">${esc(nt[0])}</p>
    <div class="grsec">注意</div><ul class="grnote">${nt[1].map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <div class="grsec">よくある間違い</div><p class="grmiss"><span class="x">${esc(bad)}</span><span class="o">${esc(good)}</span></p>` : ''}
  </div>
  <div class="grcard"><div class="grsec grrow">例文<button id="grJa">${showJa ? '訳をかくす' : '訳を全部見る'}</button></div>
    ${p.ex.map((e, k) => `<div class="grex"><button class="wasay" data-say="${esc(e.en)}" aria-label="読み上げ">${SPK}</button><div><p lang="en">${esc(e.en)}</p><button class="grja${showJa ? ' on' : ''}" data-k="${k}">${showJa ? esc(e.ja) : 'タップで訳'}</button></div></div>`).join('')}
  </div>
  <div class="grcard" id="grQz">${quiz()}</div>
  <div class="grcard"><div class="grsec">書いて練習(アウトプット)</div>
    <div class="gract"><button data-go="vWa">和英で練習</button><button data-go="vJa">日訳で練習</button></div>
    <button class="grdone${S.d[name] ? ' on' : ''}" id="grDone">${S.d[name] ? '✓ わかった' : 'わかった！にする'}</button>
  </div>
  <div class="grnav"><button class="back" id="grPrev"${i > 0 ? '' : ' disabled'}>← 前の項目</button><button class="back" id="grNext"${i < ps.length - 1 ? '' : ' disabled'}>次の項目 →</button></div>`;
  out().innerHTML = h;
  if (!keep) scrollTo(0, 0);
  bind(ps, i);
}
// ---------- 並べかえクイズ ----------
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const words = s => s.split(/\s+/).filter(Boolean);
function newQuiz() {
  const xs = shuf(cur.ex).slice(0, 3);
  Z = {xs, k: 0, ok: 0, pick: [], res: null};
  dealQ();
}
function dealQ() {
  const w = words(Z.xs[Z.k].en);
  let o = shuf(w.map((t, i) => i));
  for (let n = 0; n < 5 && o.every((v, i) => v === i) && w.length > 1; n++) o = shuf(o);
  Z.order = o; Z.pick = []; Z.res = null;
}
function quiz() {
  if (!Z) return `<div class="grsec">並べかえで確かめる</div><p class="grlead">日本語に合うように英単語を並べよう(${Math.min(3, cur.ex.length)}問)。</p><button class="pri grstart" id="grQs">はじめる</button>`;
  if (Z.k >= Z.xs.length) {
    const all = Z.ok === Z.xs.length;
    return `<div class="grsec">並べかえ 結果</div><p class="grres ${all ? 'gok' : ''}">${Z.xs.length}問中 ${Z.ok}問正解${all ? ' 🎉' : ''}</p>
      ${all ? '<p class="grlead">全問正解で「わかった」になりました。</p>' : '<p class="grlead">もう一度やると、ちがう順番で出ます。</p>'}
      <button class="pri grstart" id="grQs">もう一度</button>`;
  }
  const x = Z.xs[Z.k], w = words(x.en), used = new Set(Z.pick);
  let h = `<div class="grsec grrow">並べかえ ${Z.k + 1}/${Z.xs.length}<button id="grQr"${Z.pick.length && !Z.res ? '' : ' disabled'}>1つ戻す</button></div>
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
  if ($('grQn')) $('grQn').onclick = () => { Z.k++; if (Z.k < Z.xs.length) dealQ(); else finishQ(); redrawQ(); };
  b.querySelectorAll('[data-w]').forEach(c => c.onclick = () => {
    Z.pick.push(Number(c.dataset.w));
    const w = words(Z.xs[Z.k].en);
    if (Z.pick.length === w.length) {
      // 同じ単語が2回ある文でも、並んだ文字が同じなら正解
      const ok = Z.pick.map(i => w[i]).join(' ') === w.join(' ');
      Z.res = ok ? 'ok' : 'ng'; if (ok) Z.ok++;
      se(ok ? 'ok' : 'ng');
      try { CAL.bump('q'); } catch {}
    }
    redrawQ();
  });
}
function finishQ() {
  if (Z.ok === Z.xs.length) {
    if (!S.d[cur.name]) { S.d[cur.name] = 1; save(); }
    se('win'); try { window.SFX && SFX.confetti(); } catch {}
    const d = $('grDone'); if (d) { d.classList.add('on'); d.textContent = '✓ わかった'; }
    stat();
  }
}
function bind(ps, i) {
  const o = out();
  o.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(b.dataset.say));
  $('grBack').onclick = list;
  $('grJa').onclick = () => { showJa = !showJa; open(cur.name, true); };
  o.querySelectorAll('.grja').forEach(b => b.onclick = () => { b.classList.toggle('on'); const e = cur.ex[Number(b.dataset.k)]; b.textContent = b.classList.contains('on') ? e.ja : 'タップで訳'; });
  $('grPrev').onclick = () => { if (i > 0) open(ps[i - 1].name); };
  $('grNext').onclick = () => { if (i < ps.length - 1) open(ps[i + 1].name); };
  $('grDone').onclick = () => { if (S.d[cur.name]) delete S.d[cur.name]; else S.d[cur.name] = 1; save(); stat(); const d = $('grDone'); d.classList.toggle('on', !!S.d[cur.name]); d.textContent = S.d[cur.name] ? '✓ わかった' : 'わかった！にする'; };
  o.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
    const w = window.WAEI && WAEI[b.dataset.go];
    if (w) w.focus(cur.lv === 0 ? '0' : 'g', cur.name);
    if (window.showTab) showTab(b.dataset.go);
  });
  bindQ();
}
$('grStat').onclick = () => { if (view !== 'list') list(); };
list();
}

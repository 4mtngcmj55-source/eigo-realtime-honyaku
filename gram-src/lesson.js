// gram-src/les*.txt(文法の教材)から gramlesson.js を作る。 node gram-src/lesson.js
// 書き方:
//   @ 文法項目(grammar.js と同じ名前)
//   > 導入の文(何行でも)
//   # 表の見出し      その下に  | 左 | 右   の行
//   ## 使い方の見出し  その下に  説明の文 / - 英文 | 日本語 / * 補足
//   ! まちがい | 正しい文 | 理由
//   ? 問題文(空所は ( )) | 正解 | 誤り1 ; 誤り2 ; 誤り3 | 解説
//   = まとめ
const fs = require('fs'), path = require('path');
global.window = global;
eval(fs.readFileSync(path.join(__dirname, '..', 'grammar.js'), 'utf8'));
const names = new Set(GRAM.map(g => g[1]));
const L = {};
let cur = null, sec = null, bad = 0;
const err = (f, n, m) => { console.error(`${f}:${n} ${m}`); bad++; };
for (const f of fs.readdirSync(__dirname).filter(x => /^les\d+\.txt$/.test(x)).sort()) {
  fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n').forEach((raw, i) => {
    const line = raw.trim(), n = i + 1;
    if (!line || line.startsWith('//')) return;
    const tag = line.match(/^(@|>|##|#|\||-|\*|!|\?|=)\s?/);
    if (!tag) { if (sec && sec.k === 'u') { sec.p.push(line); return; } return err(f, n, '不明な行: ' + line); }
    const t = tag[1], body = line.slice(tag[0].length).trim();
    if (t === '@') {
      if (!names.has(body)) err(f, n, '項目名が grammar.js にない: ' + body);
      if (L[body]) err(f, n, '重複: ' + body);
      cur = L[body] = {intro: [], tables: [], uses: [], miss: [], quiz: [], sum: ''}; sec = null; return;
    }
    if (!cur) return err(f, n, '@ の前の行');
    const cells = () => body.split('|').map(s => s.trim());
    if (t === '>') cur.intro.push(body);
    else if (t === '#') { sec = {k: 't', h: body, r: []}; cur.tables.push(sec); }
    else if (t === '|') { if (!sec || sec.k !== 't') return err(f, n, '表の外の |'); const c = cells(); if (c.length !== 2) return err(f, n, '表は2列'); sec.r.push(c); }
    else if (t === '##') { sec = {k: 'u', h: body, p: [], ex: [], tip: []}; cur.uses.push(sec); }
    else if (t === '-') { if (!sec || sec.k !== 'u') return err(f, n, '使い方の外の例文'); const c = cells(); if (c.length !== 2 || !/[.?!"]$/.test(c[0])) return err(f, n, '例文: ' + body); sec.ex.push(c); }
    else if (t === '*') { if (!sec || sec.k !== 'u') return err(f, n, '使い方の外の補足'); sec.tip.push(body); }
    else if (t === '!') { const c = cells(); if (c.length !== 3) return err(f, n, 'まちがいは3つ'); cur.miss.push(c); }
    else if (t === '?') {
      const c = cells();
      if (c.length !== 4) return err(f, n, '問題は4つ: ' + body);
      const ds = c[2].split(';').map(s => s.trim()).filter(Boolean);
      if (!c[0].includes('( )')) err(f, n, '空所 ( ) がない');
      if (ds.length !== 3) err(f, n, '誤りの選択肢は3つ');
      if (ds.includes(c[1]) || new Set(ds).size !== ds.length) err(f, n, '選択肢が重複');
      cur.quiz.push({q: c[0], a: c[1], d: ds, e: c[3]});
    } else if (t === '=') cur.sum = body;
  });
}
for (const [k, v] of Object.entries(L)) {
  if (!v.intro.length || !v.uses.length || v.quiz.length < 4 || !v.sum || !v.miss.length) err('', 0, '足りない: ' + k + ` intro${v.intro.length} use${v.uses.length} quiz${v.quiz.length} miss${v.miss.length} sum${!!v.sum}`);
}
// 日本語で説明する問題の採点基準(rub.txt)
{
  let r = null;
  fs.readFileSync(path.join(__dirname, 'rub.txt'), 'utf8').split('\n').forEach((raw, i) => {
    const line = raw.trim(), n = i + 1;
    if (!line || line.startsWith('//')) return;
    const t = line[0], body = line.slice(1).trim(), c = body.split(' | ').map(x => x.trim());
    if (t === '@') { if (!L[body]) return err('rub.txt', n, '項目がない: ' + body); r = L[body].rub = {k: [], ex: null}; }
    else if (!r) err('rub.txt', n, '@ の前の行');
    else if (t === '+') { if (c.length !== 2) return err('rub.txt', n, '+ は2つ'); r.k.push([c[0], c[1].split(' / ').map(x => x.trim()).filter(Boolean)]); }
    else if (t === '=') { if (c.length !== 2) return err('rub.txt', n, '= は2つ'); try { new RegExp(c[0], 'i'); } catch (e) { return err('rub.txt', n, '正規表現: ' + e.message); } r.ex = c; }
    else err('rub.txt', n, '不明な行: ' + line);
  });
  for (const [k, v] of Object.entries(L)) if (!v.rub || v.rub.k.length < 3 || !v.rub.ex) err('rub.txt', 0, '採点基準が足りない: ' + k);
}
const miss = [...names].filter(x => !L[x]);
console.log('教材', Object.keys(L).length, '/', names.size, miss.length ? '未作成: ' + miss.join(' / ') : '');
console.log('問題', Object.values(L).reduce((s, v) => s + v.quiz.length, 0), '例文', Object.values(L).reduce((s, v) => s + v.uses.reduce((a, u) => a + u.ex.length, 0), 0));
if (bad) { console.error('エラー', bad); process.exit(1); }
fs.writeFileSync(path.join(__dirname, '..', 'gramlesson.js'),
  '// 文法の教材(gram-src/les*.txt から node gram-src/lesson.js で作る)\nwindow.GLES=' + JSON.stringify(L) + ';\n');

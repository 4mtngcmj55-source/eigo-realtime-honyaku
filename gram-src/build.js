// gram-src/0.txt(超基礎)・1.txt(文法)から grammar.js を作る。 node gram-src/build.js
const fs = require('fs'), path = require('path');
const out = [];
for (const [f, lv] of [['0.txt', 0], ['1.txt', 4]]) {
  let pt = null, tip = null, n = 0;
  for (const line of fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (line.startsWith('@')) { [pt, tip] = line.slice(1).split('|'); continue; }
    const [ja, en] = line.split('|');
    if (!ja || !en || !pt) throw new Error(f + ': ' + line);
    if (!/[。？]$/.test(ja) || !/[.?!]$/.test(en)) console.warn('WARN 句読点', f, line);
    out.push([lv, pt, tip, ja, en]); n++;
  }
  console.log(f, n);
}
fs.writeFileSync(path.join(__dirname, '..', 'grammar.js'),
  '// 和英の文法問題。[レベル(0=超基礎 4=文法), 文法項目, ポイント, 日本語, 模範解答]\nwindow.GRAM=' + JSON.stringify(out) + ';\n');

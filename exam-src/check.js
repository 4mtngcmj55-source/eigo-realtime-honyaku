// 受験問題の元データ(NN.txt)を検証して exam.js を書き出す。使い方: node exam-src/check.js
// 1行の形式: 単語|英文(空所は "( )")|正解の語形|誤りの選択肢1/2/3|和訳
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
global.window = {}; require(path.join(root, 'words.js'));
const W = window.WORDS, byW = new Map(W.map((r, i) => [r[0], i]));
function lemma(f) {
  f = f.toLowerCase();
  const c = [f, f.replace(/s$/, ''), f.replace(/es$/, ''), f.replace(/ies$/, 'y'), f.replace(/ied$/, 'y'), f.replace(/ed$/, ''), f.replace(/d$/, ''),
    f.replace(/ing$/, ''), f.replace(/ing$/, 'e'), f.replace(/([^aeiou])\1(ed|ing)$/, '$1'), f.replace(/ier$/, 'y'), f.replace(/er$/, ''), f.replace(/ly$/, '')];
  for (const x of c) if (byW.has(x)) return x;
  return null;
}
const out = new Array(W.length).fill(null);
let errs = 0, warns = 0, notes = 0;
const verbose = process.argv.includes('-v');
for (const f of fs.readdirSync(__dirname).filter(f => /^\d+\.txt$/.test(f)).sort()) {
  for (const [ln, line] of fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n').entries()) {
    if (!line.trim() || line.startsWith('#')) continue;
    const at = `${f}:${ln + 1}`;
    const p = line.split('|');
    if (p.length !== 5) { console.log('ERR fields', at, line); errs++; continue; }
    const [w, sen, ans, ds, ja] = p.map(x => x.trim());
    if (!byW.has(w)) { console.log('ERR unknown word', at, w); errs++; continue; }
    const i = byW.get(w);
    if (out[i]) { console.log('ERR dup', at, w); errs++; }
    if ((sen.match(/\( \)/g) || []).length !== 1) { console.log('ERR blank', at, sen); errs++; }
    const d = ds.split('/').map(x => x.trim());
    if (d.length !== 3 || new Set([ans, ...d]).size !== 4 || d.some(x => !x)) { console.log('ERR opts', at, ds); errs++; }
    if (!ja) { console.log('ERR ja', at); errs++; }
    const la = lemma(ans.split(' ')[0]);
    if (la !== w && !ans.toLowerCase().startsWith(w.slice(0, Math.max(3, w.length - 3)))) { console.log('WARN answer form', at, w, ans); warns++; }
    for (const x of d) if (!lemma(x.split(' ')[0])) { notes++; if (verbose) console.log('note distractor not in list', at, x); }
    const end = t => /ing$/.test(t) ? 'ing' : /ed$/.test(t) ? 'ed' : /s$/.test(t) ? 's' : '';
    const ea = end(ans);
    if (ea && d.filter(x => end(x) !== ea).length >= 2) { console.log('WARN form mismatch', at, ans, ds); warns++; }
    out[i] = [sen, ans, d, ja];
  }
}
const n = out.filter(Boolean).length;
const miss = W.map((r, i) => out[i] ? null : i).filter(x => x !== null);
console.log(`done: ${n} items, ${errs} errors, ${warns} warnings, ${notes} distractors outside the list; missing ${miss.length}: ${miss.slice(0, 20).join(',')}${miss.length > 20 ? ' …' : ''}`);
if (!errs) fs.writeFileSync(path.join(root, 'exam.js'),
  '// 受験(入試レベルの空所補充)。WORDS と同じ順番。[英文(空所は "( )"), 正解, [誤りの選択肢3つ], 和訳]\nwindow.EXAM=' + JSON.stringify(out) + ';\n');

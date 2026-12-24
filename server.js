// このPCの中からだけ開ける、表示用の小さなサーバー
const http = require('http'), fs = require('fs'), path = require('path');
const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/words.js': ['words.js', 'text/javascript; charset=utf-8'],
  '/exam.js': ['exam.js', 'text/javascript; charset=utf-8'],
  '/game.js': ['game.js', 'text/javascript; charset=utf-8'],
  '/vocab.js': ['vocab.js', 'text/javascript; charset=utf-8'],
  '/chat.js': ['chat.js', 'text/javascript; charset=utf-8'],
  '/wae.js': ['wae.js', 'text/javascript; charset=utf-8'],
  '/gametab.js': ['gametab.js', 'text/javascript; charset=utf-8'],
  '/gramlearn.js': ['gramlearn.js', 'text/javascript; charset=utf-8'],
  '/gramlesson.js': ['gramlesson.js', 'text/javascript; charset=utf-8'],
  '/cal.js': ['cal.js', 'text/javascript; charset=utf-8'],
  '/grammar.js': ['grammar.js', 'text/javascript; charset=utf-8'],
  '/check.html': ['check.html', 'text/html; charset=utf-8'],
  '/logo.svg': ['logo.svg', 'image/svg+xml'],
  '/manifest.json': ['manifest.json', 'application/manifest+json'],
  '/icon-180.png': ['icon-180.png', 'image/png'],
  '/icon-192.png': ['icon-192.png', 'image/png'],
  '/icon-512.png': ['icon-512.png', 'image/png']
};
const server = http.createServer((req, res) => {
  const f = files[req.url];
  if (!f) { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'Content-Type': f[1], 'Cache-Control': 'no-store'});
  fs.createReadStream(path.join(__dirname, f[0])).pipe(res);
});
server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? 'ポート8765は使用中です。すでに起動していないか確認してください。' : e.message);
  process.exit(1);
});
server.listen(8765, '127.0.0.1', () => console.log('起動しました: http://localhost:8765/  (この画面を閉じると終了)'));

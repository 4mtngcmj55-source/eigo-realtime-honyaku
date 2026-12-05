// このPCの中からだけ開ける、表示用の小さなサーバー
const http = require('http'), fs = require('fs'), path = require('path');
const page = path.join(__dirname, 'index.html');
const server = http.createServer((req, res) => {
  if (req.url !== '/') { res.writeHead(404); return res.end(); }
  res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
  fs.createReadStream(page).pipe(res);
});
server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? 'ポート8765は使用中です。すでに起動していないか確認してください。' : e.message);
  process.exit(1);
});
server.listen(8765, '127.0.0.1', () => console.log('起動しました: http://localhost:8765/  (この画面を閉じると終了)'));

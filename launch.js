// サーバーの準備ができてからChromeを開く。すでに起動中なら画面だけ開く。
const http = require('http'), {spawn} = require('child_process');
const url = 'http://localhost:8765/', chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
function probe(done) {
  const req = http.get('http://127.0.0.1:8765/', res => {
    let body = '';
    res.setEncoding('utf8');
    res.on('data', d => body += d);
    res.on('end', () => done(body.includes('<title>英語リアルタイム翻訳</title>')));
  });
  req.setTimeout(1000, () => req.destroy());
  req.on('error', () => done(false));
}
function open() {
  const c = spawn(chrome, [url], {detached: true, stdio: 'ignore'});
  c.on('error', e => console.error('Chromeを開けません: ' + e.message));
  c.unref();
}
probe(up => {
  if (up) return open();
  require('./server.js');
  let tries = 0;
  const wait = () => probe(ok => ok ? open() : ++tries < 25 ? setTimeout(wait, 200) : console.error('起動できませんでした。'));
  wait();
});

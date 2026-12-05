// 専用ウィンドウで開く。ページは読み込み後サーバー不要なので、30分で自動終了する。
const http = require('http'), {spawn} = require('child_process');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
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
  const c = spawn(chrome, ['--app=http://localhost:8765/', '--window-size=1100,750'], {detached: true, stdio: 'ignore'});
  c.on('error', () => process.exit(1));
  c.unref();
}
probe(up => {
  if (up) return open();
  require('./server.js');
  setTimeout(() => process.exit(0), 30 * 60 * 1000);
  let tries = 0;
  const wait = () => probe(ok => ok ? open() : ++tries < 25 ? setTimeout(wait, 200) : process.exit(1));
  wait();
});

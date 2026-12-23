// 스토어 앱(Capacitor)용 www/ 폴더 만들기: node build_www.js
// 웹 앱 파일을 www/로 복사하고, 앱 안에서만 다르게 동작할 표시(window.NATIVE_APP)를 index.html에 넣습니다.
// www/는 생성물이라 git에 넣지 않습니다. 바꾼 뒤에는 `npx cap sync`로 iOS/Android 프로젝트에 복사됩니다.
const fs = require('fs'), path = require('path');
const SRC = __dirname, OUT = path.join(__dirname, 'www');
const FILES = ['index.html', 'style.css', 'game.js', 'strategy.js', 'stats.js', 'i18n.js', 'app.js', 'icon.svg', 'apple-touch-icon.png', 'privacy.html'];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const f of FILES) fs.copyFileSync(path.join(SRC, f), path.join(OUT, f));

let html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8');
// 스토어 앱 표시: app.js가 이 값을 보고 웹 전용 기능(새 버전 알림)을 끔
html = html.replace('<head>', '<head>\n  <script>window.NATIVE_APP = true;</script>');
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log(`www/ ready (${FILES.length} files)`);

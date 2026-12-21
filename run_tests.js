// 터미널에서 테스트를 돌리는 간단한 실행기 (브라우저 없이): node run_tests.js
// tests.html을 브라우저에서 여는 것과 같은 테스트를 실행합니다.
const fs = require('fs'), path = require('path'), vm = require('vm');
const file = (name) => fs.readFileSync(path.join(__dirname, name), 'utf8');
const fakeElement = () => ({ textContent: '', className: '', appendChild() {} });
const ctx = { document: { getElementById: fakeElement, createElement: fakeElement }, window: {}, console };
// 번역 빠짐을 검사하는 테스트에 파일 내용을 넘겨줌
ctx.__files = { 'index.html': file('index.html'), 'app.js': file('app.js') };
vm.createContext(ctx);
for (const name of ['game.js', 'strategy.js', 'stats.js', 'i18n.js', 'tests.js']) vm.runInContext(file(name), ctx, { filename: name });
const r = ctx.window.__testResults;
for (const t of r.results) if (!t.ok) console.log('FAIL:', t.name, '-', t.error);
console.log(`passed ${r.passed}, failed ${r.failed}`);
process.exit(r.failed ? 1 : 0);

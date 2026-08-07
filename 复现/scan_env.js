// scan_env.js —— 静态扫描 ts1_level1.js + ts1_level2.js 的浏览器 API 依赖
// 输出三样东西:
//   1. 字面属性访问 (document.cookie / navigator.userAgent 这种写死的)
//   2. 动态取属性次数 (window[...] 这种解码访问, 只能看到模式)
//   3. new 构造函数 (可能需要模拟的环境对象)
const fs = require('fs');

const code1 = fs.readFileSync('./ts1/ts1_level1.js', 'utf8');
const code2 = fs.readFileSync('./ts1/ts1_level2.js', 'utf8');

function scan(code, label) {
  console.log(`\n========== ${label} (${code.length} 字符) ==========`);

  // 1. 字面属性访问: obj.prop
  console.log('\n【1. 字面属性访问】');
  const BROWSE = ['document', 'window', 'navigator', 'location', 'screen', 'localStorage', 'sessionStorage', 'history'];
  for (const obj of BROWSE) {
    const re = new RegExp(obj + '\\.([A-Za-z_$][A-Za-z0-9_$]*)', 'g');
    const props = new Set();
    let m;
    while ((m = re.exec(code))) props.add(m[1]);
    if (props.size) console.log(`  ${obj}: ${[...props].join(', ')}`);
  }

  // 2. 动态取属性次数: obj[解码名]
  console.log('\n【2. 动态取属性次数】(obj[...] 解码访问)');
  for (const obj of BROWSE) {
    const re = new RegExp('\\b' + obj + '\\[', 'g');
    const n = (code.match(re) || []).length;
    if (n) console.log(`  ${obj}[...] ×${n}`);
  }

  // 3. new 构造函数
  console.log('\n【3. new 构造函数】');
  const news = new Set();
  for (const m of code.matchAll(/\bnew\s+([A-Za-z_$][A-Za-z0-9_$]*)/g)) news.add(m[1]);
  if (news.size) console.log(`  ${[...news].join(', ')}`);

  // 4. 顶层 var 引用最多的符号 (可能藏着 window/document 的别名)
  console.log('\n【4. window/document 的别名候选】(动态引用, 看赋值)');
  for (const pat of [/\b(var\s+)?[A-Za-z_$]+=_?window\b/g, /\b[A-Za-z_$]+=_?document\b/g]) {
    const s = new Set();
    let m;
    while ((m = pat.exec(code))) s.add(m[0]);
    if (s.size) console.log(`  ${[...s].slice(0, 8).join(' | ')}`);
  }
}

scan(code1, 'ts1_level1.js (func 第一层脚本)');
scan(code2, 'ts1_level2.js (ts 外链包)');

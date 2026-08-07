// main_local.js —— 本地版: 不请求网络, 直接读 ts2/ 下保存的快照跑 vm
// 用途: 调试环境 / 补环境时不用每次等网络
// 分工: main.js 负责抓新快照 (ts2.html / ts2_level1.js / ts2_level2.js), 本文件负责跑本地快照
const fs = require('fs');
const vm = require('vm');

async function main() {
  // ① 读本地快照 (替代网络请求)
  const ts2_html = fs.readFileSync('./ts2/ts2.html', 'utf-8');

  // ② content: 从保存的 HTML 提取 + 解实体 (和 main.js 同一套逻辑)
  const ts2_content = ts2_html.match(/<meta\s+id="9DhefwqGPrzGxEp9hPaoag"[^>]*content="([^"]*)"/)?.[1]
      ?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

  // ③ 直接读已保存的代码文件
  const ts2_level1_js = fs.readFileSync('./ts2/ts2_level1.js', 'utf-8');  // func 第一层
  const ts2_level2_js = fs.readFileSync('./ts2/ts2_level2.js', 'utf-8');  // ts 外链包
  const ts2_env = fs.readFileSync('./ts2/ts2_env.js', 'utf-8');           // 环境

  // ④ 读 cookie: ts2_env.js 的 document.cookie 初始值需要 ts2_initial_cookie
  //    ⚠️ ts2_cookie.txt 是 T在前S在后, 不能用 split(';')[0]
  //    ⚠️ 初始值必须是"完整两个" (S + 服务器初始T), 只给 S 会算出 10 字符的假 T
  const rawCookie = fs.readFileSync('./ts2/ts2_cookie.txt', 'utf-8').trim();
  const S = rawCookie.match(/FSSBBIl1UgzbN7N80S=([^;]*)/)?.[1] || '';
  const initT = rawCookie.match(/FSSBBIl1UgzbN7N80T=([^;]*)/)?.[1] || '';
  const ts2_initial_cookie = `FSSBBIl1UgzbN7N80S=${S}; FSSBBIl1UgzbN7N80T=${initT}`;

  // ⑤ vm 执行
  const sandbox_ts2 = {
      console: console,        // 挂真实 console → 沙箱里 console.log 能打到主控制台
  };
  vm.createContext(sandbox_ts2);
  vm.runInContext(`var meta_content = ${JSON.stringify(ts2_content)};`, sandbox_ts2);
  vm.runInContext(`var ts2_initial_cookie = ${JSON.stringify(ts2_initial_cookie)};`, sandbox_ts2);
  vm.runInContext(ts2_env, sandbox_ts2);
  vm.runInContext(ts2_level2_js, sandbox_ts2);
  vm.runInContext(ts2_level1_js, sandbox_ts2);
  console.log("运行完毕");

  const c1 = vm.runInContext('document.cookie', sandbox_ts2);
  console.log('【第一轮 cookie】', c1);
  const t1 = [...c1.matchAll(/FSSBBIl1UgzbN7N80T=([^;]*)/g)].map(m => m[1]).pop() || '';
  console.log('【第一轮 T (vm 新生成的)】', t1.slice(0, 50), '... len', t1.length);

}

main().catch(e => {
    console.error('【错误消息】', e.message);          // 只要这句, 干净!
    const stackLines = (e.stack || '').split('\n')
      .filter(l => l.trim().startsWith('at '));       // 丢掉那坨源码, 只留调用栈
    console.error('【调用栈】');
    console.error(stackLines.join('\n'));
  });

// main_step2.js —— 第二轮: 用第一轮生成的 T 请求第二次, 验证 T 是否被服务器接受
// 流程: 读本地快照 → vm 跑第一轮生成 T → 带 S+T 发第二次请求 → 看返回 + 保存第二轮快照
const fs = require('fs');
const vm = require('vm');

const BASE = 'https://www.cde.org.cn';
const TARGET = '/main/policy/listpage/9f9c74c73e0f8f56a8bfbc646055026d';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';

async function main() {
  // ① 读本地快照 (复用第一轮)
  const ts1_html = fs.readFileSync('./ts1/ts1.html', 'utf-8');
  const ts1_content = ts1_html.match(/<meta\s+id="9DhefwqGPrzGxEp9hPaoag"[^>]*content="([^"]*)"/)?.[1]
      ?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const ts1_level1_js = fs.readFileSync('./ts1/ts1_level1.js', 'utf-8');
  const ts1_level2_js = fs.readFileSync('./ts1/ts1_level2.js', 'utf-8');
  const ts1_env = fs.readFileSync('./ts1/ts1_env.js', 'utf-8');
  const S = fs.readFileSync('./ts1/ts1_cookie.txt', 'utf-8').trim().split(';')[0];  // S=xxx

  // ② vm 跑第一轮, 拿 document.cookie
  const sandbox = { console: console };
  vm.createContext(sandbox);
  vm.runInContext(`var meta_content = ${JSON.stringify(ts1_content)};`, sandbox);
  vm.runInContext(`var ts1_initial_cookie = ${JSON.stringify(S)};`, sandbox);
  vm.runInContext(ts1_env, sandbox);
  vm.runInContext(ts1_level2_js, sandbox);
  vm.runInContext(ts1_level1_js, sandbox);
  const cookie = vm.runInContext('document.cookie', sandbox);
  console.log('【第一轮 cookie】', cookie);

  // ③ 提取 T (cookie 名=值, 去掉 path/expires 等属性)
  const T = cookie.split(';')[0];
  console.log('【提取 T】', T);

  // ④ 第二次请求: 带 S + T
  const headers = {
      'cookie': `${S}; ${T}`,
      'User-Agent': UA,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
      'Accept-Language': 'zh-CN,zh;q=0.9,ms;q=0.8',
      'Referer': BASE + TARGET,
  };
  const res = await fetch(BASE + TARGET, { headers });
  const html = await res.text();
  console.log('\n【第二次响应状态】', res.status);
  console.log('【第二次内容前 400 字】');
  console.log(html.slice(0, 400));

  // ⑤ 保存第二轮快照 + 提取挑战脚本 (如果有)
  fs.writeFileSync('./ts1/ts2.html', html);
  const funcs = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
      .map(m => m[1])
      .filter(s => s.trim().length > 100);
  if (funcs.length) {
      fs.writeFileSync('./ts1/ts2_level1.js', funcs.sort((a, b) => b.length - a.length)[0]);
      console.log('\n【第二轮 func 已保存】ts1/ts2_level1.js');
  } else {
      console.log('\n【第二轮没有内联 func】→ 大概率是真正页面, 说明 T 通过了!');
  }
  const src = html.match(/<script[^>]*\ssrc="([^"]+)"/)?.[1];
  if (src) {
      const level2 = await (await fetch(BASE + src, { headers })).text();
      fs.writeFileSync('./ts1/ts2_level2.js', level2);
      console.log('【第二轮 ts 包已保存】ts1/ts2_level2.js');
  }
}

main().catch(e => {
    console.error('【错误消息】', e.message);
    const stackLines = (e.stack || '').split('\n')
      .filter(l => l.trim().startsWith('at '));
    console.error('【调用栈】');
    console.error(stackLines.join('\n'));
});

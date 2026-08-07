// main_full.js —— 完整流程一次跑通: 重抓 → 第一层(ts1_env, 今天 vm 自己补的) → 第二层(setup_env2, 昨天参考项目) → 数据接口
// 目标: 验证"今天第一层 + 昨天第二层"结合能拿到真实数据
// 核心: S cookie 有有效期, 必须重新请求拿新鲜 S (旧 ts1_cookie.txt 的 S 已过期 → 400)
const fs = require('fs');
const vm = require('vm');

const BASE = 'https://www.cde.org.cn';
const TARGET = '/main/policy/listpage/9f9c74c73e0f8f56a8bfbc646055026d';   // 用户当前页面
const NEWS_API = '/main/news/getHotNewsList';                              // 昨天参考项目验证过的接口
const NEWS_REF = '/main/news/listpage/1e0a362d64015ebcbf32d6949acbba11';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';
const REF_JS = 'F:/JS逆向/AST/ruishu3-reverse/js_files';

function extractContent(html) {
  return html.match(/<meta\s+id="9DhefwqGPrzGxEp9hPaoag"[^>]*content="([^"]*)"/)?.[1]
    ?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
}

const pageHeaders = {
  'User-Agent': UA,
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
  'Accept-Language': 'zh-CN,zh;q=0.9',
  'Referer': BASE + TARGET,
};

async function main() {
  // ① 第一次请求: 拿挑战页 + S + 初始T (服务器 Set-Cookie)
  console.log('=== ① 请求挑战页 (拿新鲜 S) ===');
  const r1 = await fetch(BASE + TARGET, { headers: pageHeaders });
  const html1 = await r1.text();
  const setC = r1.headers.getSetCookie();
  const S = setC.map(c => c.match(/FSSBBIl1UgzbN7N80S=([^;]*)/)).find(Boolean)?.[1] || '';
  const initT = setC.map(c => c.match(/FSSBBIl1UgzbN7N80T=([^;]*)/)).find(Boolean)?.[1] || '';
  console.log('状态:', r1.status, '| S:', S.slice(0, 25) + '...', '| 初始T:', initT.slice(0, 25) + '...');
  // 保存快照
  const level2Url = html1.match(/<script[^>]*\ssrc="([^"]+)"/)?.[1];
  const level2 = await (await fetch(BASE + level2Url, { headers: pageHeaders })).text();
  const inline = [...html1.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim().length > 100);
  const level1 = inline.sort((a, b) => b.length - a.length)[0];
  fs.writeFileSync('./ts1/ts1.html', html1);
  fs.writeFileSync('./ts1/ts1_level1.js', level1);
  fs.writeFileSync('./ts1/ts1_level2.js', level2);
  // 保存配对的 cookie 快照 (供 main_local.js 本地调试) — 和 html/level1/level2 必须同一次抓的!
  fs.writeFileSync('./ts1/ts1_cookie.txt', `FSSBBIl1UgzbN7N80T=${initT}; FSSBBIl1UgzbN7N80S=${S}`);

  // ② 第一轮 vm: ts1_env (初始 cookie = S + 初始T, 和真实浏览器一致)
  console.log('\n=== ② 第一轮 vm (今天自己补的 ts1_env) ===');
  const content1 = extractContent(html1);
  const sb1 = { console };
  vm.createContext(sb1);
  vm.runInContext(`var meta_content = ${JSON.stringify(content1)};`, sb1);
  vm.runInContext(`var ts1_initial_cookie = ${JSON.stringify(`FSSBBIl1UgzbN7N80S=${S}; FSSBBIl1UgzbN7N80T=${initT}`)};`, sb1);
  vm.runInContext(fs.readFileSync('./ts1/ts1_env.js', 'utf-8'), sb1);
  vm.runInContext(level2, sb1);
  vm.runInContext(level1, sb1);
  const c1 = vm.runInContext('document.cookie', sb1);
  const T1 = [...c1.matchAll(/FSSBBIl1UgzbN7N80T=([^;]*)/g)].map(m => m[1]).pop() || '';
  console.log('第一轮 T1:', T1.slice(0, 50) + '... len', T1.length);

  // ③ 第二次请求: 带 S + T1 → 看是否进入第二轮挑战页 (T1 被服务器接受)
  console.log('\n=== ③ 第二次请求 (验证 T1) ===');
  const h2 = { ...pageHeaders, 'Cookie': `FSSBBIl1UgzbN7N80S=${S}; FSSBBIl1UgzbN7N80T=${T1}` };
  const r2 = await fetch(BASE + TARGET, { headers: h2 });
  const html2 = await r2.text();
  const isCh2 = html2.includes('9DhefwqGPrzGxEp9hPaoag');
  console.log('状态:', r2.status, '| 是第二轮挑战页:', isCh2);
  if (!isCh2) { console.log('→ T1 直接通过? 保存页面'); }
  // 保存 ts2 快照
  const l2url = html2.match(/<script[^>]*\ssrc="([^"]+)"/)?.[1];
  const l2js = l2url ? await (await fetch(BASE + l2url, { headers: h2 })).text() : '';
  const inline2 = [...html2.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim().length > 100);
  const l1js2 = inline2.sort((a, b) => b.length - a.length)[0] || '';
  const content2 = extractContent(html2);
  fs.writeFileSync('./ts1/ts2.html', html2);
  if (l1js2) fs.writeFileSync('./ts1/ts2_level1.js', l1js2);
  if (l2js) fs.writeFileSync('./ts1/ts2_level2.js', l2js);

  // ④ 第二轮 vm: setup_env2 (种子换成 T1)
  console.log('\n=== ④ 第二轮 vm (昨天 setup_env2) ===');
  let setup2 = fs.readFileSync(REF_JS + '/setup_env2.js', 'utf8');
  setup2 = setup2.replace(/document\.cookie = '[^']*'/, `document.cookie = 'FSSBBIl1UgzbN7N80T=${T1}'`);
  const sb2 = {};
  vm.createContext(sb2);
  vm.runInContext(setup2, sb2);
  vm.runInContext(`content = ${JSON.stringify(content2)};`, sb2);
  vm.runInContext('meta1.content = content;', sb2);
  vm.runInContext(l2js, sb2);
  vm.runInContext(l1js2, sb2);
  const c2 = vm.runInContext('document.cookie', sb2);
  const finalT = c2.match(/FSSBBIl1UgzbN7N80T=([^;]*)/)?.[1] || '';
  console.log('最终 T:', finalT.slice(0, 50) + '... len', finalT.length);
  vm.runInContext(`var g = new XMLHttpRequest(); g.open("POST", "${BASE}${NEWS_API}", true);`, sb2);
  const mm = String(vm.runInContext('req_param', sb2)).match(/[?&]MmEwMD=([^&]+)/)?.[1] || '';
  console.log('MmEwMD:', mm.slice(0, 50) + '...');

  // ⑤ 请求数据接口
  console.log('\n=== ⑤ 请求数据接口 ===');
  const res = await fetch(`${BASE}${NEWS_API}?MmEwMD=${mm}`, {
    method: 'POST',
    headers: {
      'Cookie': `FSSBBIl1UgzbN7N80S=${S}; FSSBBIl1UgzbN7N80T=${finalT}`,
      'sec-ch-ua-platform': '"Windows"',
      'X-Requested-With': 'XMLHttpRequest',
      'User-Agent': UA,
      'Accept': 'application/json, text/javascript, */*; q=0.01',
      'sec-ch-ua': '"Chromium";v="142", "Google Chrome";v="142", "Not_A Brand";v="99"',
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'sec-ch-ua-mobile': '?0',
      'Origin': BASE,
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
      'Referer': BASE + NEWS_REF,
      'Accept-Language': 'zh-CN,zh;q=0.9',
    },
    body: 'pageNum=1&pageSize=10&searchTitle=&ishot=1',
  });
  const txt = await res.text();
  console.log('数据接口状态:', res.status);
  if (res.status === 200 && txt.trim().startsWith('{')) {
    const j = JSON.parse(txt);
    console.log('code:', j.code, '| msg:', j.msg, '| 总数 total:', j.data?.total);
    console.log('第一条标题:', j.data?.records?.[0]?.title);
    console.log('第一条发布日期:', j.data?.records?.[0]?.publishDate);
  } else {
    console.log('响应:', txt.slice(0, 400));
  }
}

main().catch(e => {
  console.error('【错误消息】', e.message);
  const stackLines = (e.stack || '').split('\n').filter(l => l.trim().startsWith('at '));
  console.error('【调用栈】\n' + stackLines.join('\n'));
});

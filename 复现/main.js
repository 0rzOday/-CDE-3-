const fs = require('fs');
const vm = require('vm');

// ============ cookie 提取工具 ============
// 解析任意 cookie 串 (Set-Cookie 原始格式 / document.cookie 混合串), 返回 { key: value }
// 同名 key 取最后一个 → 天然拿到"最新写入"的值 (如 vm 新生成的 T, 会覆盖服务器初始 T)
// 自动忽略 path/expires/max-age/domain/samesite/httponly/secure 等属性
function parseCookies(str) {
  const out = {};
  const re = /([^;,=\s]+)=([^;,]*)/g;
  let m;
  while ((m = re.exec(str))) {
    const k = m[1].trim();
    if (k && !/^(path|expires|max-age|domain|samesite|httponly|secure)$/i.test(k)) {
      out[k] = m[2].trim();
    }
  }
  return out;
}

const BASE = 'https://www.cde.org.cn';
const TARGET = '/main/policy/listpage/9f9c74c73e0f8f56a8bfbc646055026d';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36';

const headers = {
    'cookie': '',
    'User-Agent': UA,
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
    'Accept-Language': 'zh-CN,zh;q=0.9,ms;q=0.8',
    'Referer': BASE + TARGET,
};

function requests(path, headers) {
    return fetch(BASE + path, { headers });   // 内部拼 BASE, path 传相对路径
}

async function main() {
      const ts1_html_response = await requests(TARGET, headers);
      const ts1_html = await ts1_html_response.text();
      const ts1_content = ts1_html.match(/<meta\s+id="9DhefwqGPrzGxEp9hPaoag"[^>]*content="([^"]*)"/)?.[1]
          ?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      const ts1_cookie = ts1_html_response.headers.getSetCookie();
      console.log('第一次原始cookie：'+ts1_cookie);
      const p0 = {};
      for (const c of ts1_cookie) Object.assign(p0, parseCookies(c));
      const S_cookie = p0['FSSBBIl1UgzbN7N80S'] || '';
      const initT_cookie = p0['FSSBBIl1UgzbN7N80T'] || '';
      console.log('【提取】S:', S_cookie.slice(0, 25) + '...', '| 初始T:', initT_cookie.slice(0, 25) + '...');
      const ts1_level2_url = ts1_html.match(/<script[^>]*\ssrc="([^"]+)"/)?.[1];
      const ts1_level2_js = await (await requests(ts1_level2_url, headers)).text();
      const funcs = [...ts1_html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
          .map(m => m[1])
          .filter(s => s.trim().length > 100);
      const ts1_level1_js = funcs.sort((a, b) => b.length - a.length)[0];
      fs.writeFileSync('./ts1/ts1.html', ts1_html);
      fs.writeFileSync('./ts1/ts1_level1.js', ts1_level1_js);
      fs.writeFileSync('./ts1/ts1_level2.js', ts1_level2_js);
      const ts1_cookie_str = `FSSBBIl1UgzbN7N80T=${initT_cookie}; FSSBBIl1UgzbN7N80S=${S_cookie}`;
      fs.writeFileSync('./ts1/ts1_cookie.txt', ts1_cookie_str);
      const ts1_env = fs.readFileSync("./ts1/ts1_env.js", "utf-8");
      const sandbox_ts1 = {
          console: console,
      };
      vm.createContext(sandbox_ts1);
      vm.runInContext(`var meta_content = ${JSON.stringify(ts1_content)};`, sandbox_ts1);
      vm.runInContext(`var ts1_initial_cookie = ${JSON.stringify(ts1_cookie_str)};`, sandbox_ts1);
      vm.runInContext(ts1_env, sandbox_ts1);
      vm.runInContext(ts1_level2_js, sandbox_ts1);
      vm.runInContext(ts1_level1_js, sandbox_ts1);
      var document_value=vm.runInContext("document;",sandbox_ts1);
      console.log('第一次生成cookie：'+document_value.cookie);
      const p1 = parseCookies(document_value.cookie);
      const newT = p1['FSSBBIl1UgzbN7N80T'] || '';
      const S2 = p1['FSSBBIl1UgzbN7N80S'] || '';
      console.log('【第一轮 vm 新生成的 T】', newT.slice(0, 50), '... len', newT.length);
      console.log('【第一轮 S】', S2.slice(0, 25) + '...');
      const secondReqCookie = `FSSBBIl1UgzbN7N80S=${S2}; FSSBBIl1UgzbN7N80T=${newT}`;
      console.log('【第二次请求 Cookie (S+新T 放一块)】', secondReqCookie);
      // 第二次挑战
      headers.cookie=secondReqCookie;
      fs.writeFileSync("./ts2/ts2_cookie.txt",secondReqCookie);
      const ts2_html_response = await requests(TARGET, headers);
      const ts2_html=await ts2_html_response.text();   
      const ts2_content = ts2_html.match(/<meta\s+id="9DhefwqGPrzGxEp9hPaoag"[^>]*content="([^"]*)"/)?.[1]
          ?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      const ts2_level2_url = ts2_html.match(/<script[^>]*\ssrc="([^"]+)"/)?.[1];
      const ts2_level2_js = await (await requests(ts2_level2_url, headers)).text();
      const funcs2 = [...ts2_html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
          .map(m => m[1])
          .filter(s => s.trim().length > 100);
      const ts2_level1_js = funcs2.sort((a, b) => b.length - a.length)[0];
      fs.writeFileSync('./ts2/ts2.html', ts2_html);
      fs.writeFileSync('./ts2/ts2_level1.js', ts2_level1_js);
      fs.writeFileSync('./ts2/ts2_level2.js', ts2_level2_js);
      const sandbox_ts2={
        console:console,
        _realFetch: fetch,    
      }
      const ts2_env = fs.readFileSync('./ts2/ts2_env.js', 'utf-8');
      vm.createContext(sandbox_ts2);
      vm.runInContext(`var meta_content = ${JSON.stringify(ts2_content)};`, sandbox_ts2);
      vm.runInContext(`var ts2_initial_cookie = ${JSON.stringify(secondReqCookie)};`, sandbox_ts2);
      vm.runInContext(ts2_env, sandbox_ts2);
      vm.runInContext(ts2_level2_js, sandbox_ts2);
      vm.runInContext(ts2_level1_js, sandbox_ts2);
      vm.runInContext(`var g = new XMLHttpRequest();`,sandbox_ts2);
      const policyBody = "pageNum=1&pageSize=10&fclass=0&keyName=TITLE&logicC=bh&keyValue=";
      vm.runInContext(`g.open("POST","/main/policy/getPolicyList",true,undefined,undefined);`,sandbox_ts2);
      const mmUrl = vm.runInContext(`MmEwMD_value;`,sandbox_ts2);
      console.log('【MmEwMD url】', mmUrl);

      if (!mmUrl || !String(mmUrl).includes('MmEwMD=')) {
        console.log('MmEwMD参数生成失败');
        return;
      }
      const ts2Cookie = vm.runInContext('document.cookie;', sandbox_ts2);
      const S3 = (ts2Cookie.match(/FSSBBIl1UgzbN7N80S=([^;]*)/) || [])[1] || '';
      const finalT = [...ts2Cookie.matchAll(/FSSBBIl1UgzbN7N80T=([^;]*)/g)].map(m => m[1]).pop() || '';
      console.log('【最终 T】', finalT.slice(0, 50), '... len', finalT.length);

      const dataRes = await fetch(mmUrl, {
        method: 'POST',
        headers: {
          'Cookie': `FSSBBIl1UgzbN7N80S=${S3}; FSSBBIl1UgzbN7N80T=${finalT}`,
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest',
          'User-Agent': UA,
          'Accept': 'application/json, text/javascript, */*; q=0.01',
          'Origin': BASE,
          'Referer': BASE + TARGET,
          'sec-ch-ua': '"Chromium";v="142", "Google Chrome";v="142", "Not_A Brand";v="99"',
          'sec-ch-ua-mobile': '?0',
          'sec-ch-ua-platform': '"Windows"',
          'Sec-Fetch-Site': 'same-origin',
          'Sec-Fetch-Mode': 'cors',
          'Sec-Fetch-Dest': 'empty',
          'Accept-Language': 'zh-CN,zh;q=0.9',
        },
        body: policyBody,
      });
      const data = await dataRes.text();
      console.log('【数据接口状态】', dataRes.status);
      console.log('【数据响应前 300 字符】', data.slice(0, 300));

  }


main().catch(e => {
    console.error('【错误消息】', e.message);          
    const stackLines = (e.stack || '').split('\n')
      .filter(l => l.trim().startsWith('at '));       
    console.error('【调用栈】');
    console.error(stackLines.join('\n'));
  });

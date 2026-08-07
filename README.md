# 国药局 CDE 网站实战

> **目标接口**：https://www.cde.org.cn/main/policy/getPolicyList?MmEwMD=xxxxxxxxx
> **反爬方案**：瑞数（RiverSecurity）3 代
> **逆向方式**：vm 方式还原浏览器环境，跑通三轮挑战，拿到真实数据

## 目录

- [第一部分 抓包分析与工作模式](#第一部分-抓包分析与工作模式)
- [第二部分 第一次挑战解析](#第二部分-第一次挑战解析)
- [第三部分 第二次挑战解析](#第三部分-第二次挑战解析)
- [第四部分 完整数据流总结](#第四部分-完整数据流总结)

# 第一部分-抓包分析与工作模式

![接口抓包分析](./img/接口抓包分析.png)
![接口抓包分析1](./img/接口抓包分析1.png)

### 三轮挑战工作模式

请求数据接口 → 服务器 **202** 返回第一次挑战（ts1）→ 本地 vm 跑 ts1 生成新 T → 携带 S+新T 重新请求 → 校验通过后返回第二次挑战（ts2）→ 本地 vm 跑 ts2 生成 **MmEwMD** 参数 → 携带 MmEwMD 请求数据接口 → **200 返回真实数据**。

```
请求 -> 202 + ts1挑战(meta content + 两层js)
  -> 本地vm跑ts1 -> 生成新T
  -> 带 Cookie(S + 新T) 再请求
  -> 校验通过 -> 202 + ts2挑战
  -> 本地vm跑ts2 -> 生成 MmEwMD
  -> 请求 getPolicyList?MmEwMD=xxx
  -> 200 真实数据
```

### 两个 cookie 的角色

- **S**（`FSSBBIl1UgzbN7N80S`）：会话标识，第一轮定下，全程不变。
- **T**（`FSSBBIl1UgzbN7N80T`）：时间戳加密体，**每次运行都会变**，每一轮挑战都会生成新值，最终请求用 ts2 生成的"最终 T"。

> 注意 T 的值形如 `xxx.xxx.xxx.xxx`，中间的小数点是 T 的 base64 字母表伪属性（分段标记），不是普通 cookie 分段，别被带偏。

# 第二部分-第一次挑战解析

代码手撕细节见 `瑞数3逆向分析.md`，这里只看主流程代码。

### 1. 请求列表页，拿到第一次挑战

```js
const ts1_html_response = await requests(TARGET, headers);
const ts1_html = await ts1_html_response.text();

// meta 标签 content：挑战用的加密参数，需要反转义
const ts1_content = ts1_html.match(/<meta\s+id="9DhefwqGPrzGxEp9hPaoag"[^>]*content="([^"]*)"/)?.[1]
    ?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

// Set-Cookie 里有 S 和初始 T
const ts1_cookie = ts1_html_response.headers.getSetCookie();
const p0 = {};
for (const c of ts1_cookie) Object.assign(p0, parseCookies(c));
const S_cookie = p0['FSSBBIl1UgzbN7N80S'] || '';
const initT_cookie = p0['FSSBBIl1UgzbN7N80T'] || '';
```

### 2. 拉第二层 js + 提取第一层内联 js

```js
// 第二层：html 里的 <script src="..."> 外部引用，就是 $_ts 的生成代码
const ts1_level2_url = ts1_html.match(/<script[^>]*\ssrc="([^"]+)"/)?.[1];
const ts1_level2_js = await (await requests(ts1_level2_url, headers)).text();

// 第一层：html 里最长的内联 script
const funcs = [...ts1_html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
    .map(m => m[1])
    .filter(s => s.trim().length > 100);
const ts1_level1_js = funcs.sort((a, b) => b.length - a.length)[0];
```

### 3. 沙箱跑第一层，生成新 T

```js
const ts1_env = fs.readFileSync("./ts1/ts1_env.js", "utf-8");
const sandbox_ts1 = { console: console };       // 只喂 console，缺啥补啥
vm.createContext(sandbox_ts1);

// 注入两个变量：meta content + 初始 cookie
vm.runInContext(`var meta_content = ${JSON.stringify(ts1_content)};`, sandbox_ts1);
vm.runInContext(`var ts1_initial_cookie = ${JSON.stringify(ts1_cookie_str)};`, sandbox_ts1);

vm.runInContext(ts1_env, sandbox_ts1);       // 先跑补好的环境
vm.runInContext(ts1_level2_js, sandbox_ts1); // 再跑第二层
vm.runInContext(ts1_level1_js, sandbox_ts1); // 最后第一层触发整条链

const document_value = vm.runInContext("document;", sandbox_ts1);
const newT = parseCookies(document_value.cookie)['FSSBBIl1UgzbN7N80T'];  // 第一轮生成的 T
```

### 4. 补环境要点

补环境本质是**报错驱动**：把代码扔进沙箱跑，缺什么全局补什么，把会被调用到的函数 mock 成能闭环的假实现。

- 第二层是 `eval` 执行的，沙箱里单步不好使 → 在第一层开头打 `debugger`，用 `node --inspect-brk` 启动，在 Chrome `chrome://inspect` 里连上后单步进入 eval 后的第二层，好用很多。
- mock 要点：`document.cookie` 用**赋值追加**（`set: v => _cookie += v + '; '`），这样沙箱里每轮生成的 T 会一层层叠上去，最后能拿到全部历史 T（取最后一个 = 最新）。
- 关键：沙箱里 `var` 声明跨 `runInContext` 持久化（挂在沙箱全局上），`const`/`let` 不会 → 所有全局钩子变量都用 `var` 声明。

# 第三部分-第二次挑战解析

和第一次挑战基本一致，可以复用 ts1 的 env 文件，**唯一差别是这里产生 MmEwMD**。加密点调试见下图，这里就是 MmEwMD 生成后拼进 URL 的位置。

![请求参数分析](./img/请求参数分析.png)
![请求参数分析1](./img/请求参数分析1.png)
![请求参数分析3](./img/请求参数分析3.png)
![请求参数分析4](./img/请求参数分析4.png)

### MmEwMD 是怎么"漏"出来的 —— 一个 hook

瑞数在 ts2 里重写了 `XMLHttpRequest.prototype.open`：

```
保存原始 open（_$ee）
重写 open:  arguments[1] = 加密后的 url（带上 MmEwMD）
            return _$ee.apply(this, arguments)   // 最后调用"原始 open"
```

瑞数把原始 open 存下来，重写后再去调用原始 open。**我们 mock 的这个 open，正是瑞数眼里的"原始 open"** —— 所以 `arguments[1]` 收到的是它加密完的完整 url，MmEwMD 就这样在 open 出口处被截获了。这就是个 hook。send 不用碰（瑞数没重写 send，只带 body）。

```js
window.XMLHttpRequest = function() {};
window.XMLHttpRequest.prototype.send = function(){ };
window.XMLHttpRequest.prototype.open = function() {
    MmEwMD_value = arguments[1];   // 截获加密后的完整 url
};
```

`MmEwMD_value` 放在沙箱顶层，用 `var` 声明，跨 runInContext 持久化。

### ts2 沙箱里触发一次 XHR

```js
vm.runInContext(`var g = new XMLHttpRequest();`, sandbox_ts2);
vm.runInContext(`g.open("POST", "/main/policy/getPolicyList", true);`, sandbox_ts2);
const mmUrl = vm.runInContext(`MmEwMD_value;`, sandbox_ts2);
```

# 第四部分-完整数据流总结

### 完整流程

```
1. GET 列表页
   -> 202 + 第一层挑战(meta content + 内联js + 外部js) + Set-Cookie(S, 初始T)
2. vm 跑 ts1 两层 js -> 生成新 T
3. GET 列表页 (Cookie: S + 新T)
   -> 202 + 第二层挑战(d链)
4. vm 跑 ts2 两层 js -> mock XHR open 截获 MmEwMD url，document.cookie 里得到最终 T
5. POST {mmUrl}?MmEwMD=xxx (Cookie: S + 最终T, body: pageNum=...)
   -> 200 真实数据
```

### 真实请求验证

MmEwMD 拿到后，从 ts2 沙箱的 `document.cookie`（追加式）里提取 **S + 最终 T**，再用 Node 外层直接发 POST：

```js
// 从 ts2 沙箱 cookie 提取 S + 最终 T（同名取最后一个 = 最新）
const ts2Cookie = vm.runInContext('document.cookie;', sandbox_ts2);
const S3 = (ts2Cookie.match(/FSSBBIl1UgzbN7N80S=([^;]*)/) || [])[1] || '';
const finalT = [...ts2Cookie.matchAll(/FSSBBIl1UgzbN7N80T=([^;]*)/g)].map(m => m[1]).pop() || '';

const dataRes = await fetch(mmUrl, {
  method: 'POST',
  headers: {
    'Cookie': `FSSBBIl1UgzbN7N80S=${S3}; FSSBBIl1UgzbN7N80T=${finalT}`,
    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    'X-Requested-With': 'XMLHttpRequest',
    'User-Agent': UA,
    'Accept': 'application/json, text/javascript, */*; q=0.01',
    'Origin': BASE, 'Referer': BASE + TARGET,
    // ... sec-ch-ua / Sec-Fetch-* 照抄浏览器
  },
  body: 'pageNum=1&pageSize=10&fclass=0&keyName=TITLE&logicC=bh&keyValue=',
});
const data = await dataRes.text();
console.log(dataRes.status, data.slice(0, 300));
```

**验证结果**：

```
【数据接口状态】 200
【数据响应】 {"msg":"操作成功","code":200,"data":{"records":[... 真实政策数据 ...]}}
```


结果演示
![结果演示](./img/结果演示.png)

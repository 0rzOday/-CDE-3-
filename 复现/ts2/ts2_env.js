// ts1_env.js —— 空壳环境, 报错驱动补充
// 关键: vm 沙箱里没有 global/process/require, this 才是全局对象
var MmEwMD_value;
var window = this;
var document = {

};
var navigator = {};
var screen = {
    width: 1920,
    height: 1080,
    availWidth: 1920,
    availHeight: 1040,
    availLeft: 0,
    availTop: 0,
    colorDepth: 24,
    pixelDepth: 24,
};
var location = {
    "ancestorOrigins": {},
    "href": "https://www.cde.org.cn/main/policy/listpage/9f9c74c73e0f8f56a8bfbc646055026d",
    "origin": "https://www.cde.org.cn",
    "protocol": "https:",
    "host": "www.cde.org.cn",
    "hostname": "www.cde.org.cn",
    "port": "",
    "pathname": "/main/policy/listpage/9f9c74c73e0f8f56a8bfbc646055026d",
    "search": "",
    "hash": ""
};

// 挂好 window 引用链
window.document = document;
window.navigator = navigator;
window.location = location;
window.screen = screen;
window.top = window;

document.getElementById = function(id) {
        return {
            content: meta_content,
            parentNode:{
                removeChild:function(value){

                }
            }
        };
}

// document.cookie: 可读可写(赋值是追加), 初始值来自 main.js 保存的 S cookie
var _cookie = ts2_initial_cookie ? ts2_initial_cookie + '; ' : '';
Object.defineProperty(document, 'cookie', {
    get: function() { return _cookie; },
    set: function(v) { if (typeof v === 'string') _cookie += v + '; '; }
});
document.createElement=function(dom){
    return {
        // 暂时为空
        getElementsByTagName:function(){
            return [];
        }
    }
}
document.getElementsByTagName=function (dom_name){
    return [{
        getAttribute:function(){},
        parentElement:function(){
            return {
                removeChild:function(){}
            }
        },
        
    }]
}
window.addEventListener=function(parm1,parm2){
}
document.addEventListener=function(parm1,parm2){
}
window.setInterval=function(){
    return 1;
}
window.setTimeout=function(){
    return 1;
}
window.XMLHttpRequest = function() {};
window.XMLHttpRequest.prototype.send=function(){
}
window.XMLHttpRequest.prototype.open = function() {
      MmEwMD_value = arguments[1];               
};
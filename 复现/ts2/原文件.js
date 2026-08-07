vm.runInContext(`
        var req_param = undefined;
        var _result = undefined;
        var XMLHttpRequest = function() {};   
        XMLHttpRequest.prototype.open = function(method, url, args) {
            console.log('XHR.open:', method, url);
            req_param = url;
            this._method = method;
            return {};
        };
        XMLHttpRequest.prototype.send = function(data) {
            console.log('XHR.send:', data);
            var self = this;
            var ts = document.cookie.match(/FSSBBIl1UgzbN7N80T=([^;]*)/g) || [];
            var finalT = ts.length ? ts[ts.length-1].split('=')[1] : '';
            var S = (document.cookie.match(/FSSBBIl1UgzbN7N80S=([^;]*)/) || [])[1] || '';
            _realFetch(req_param, {
                method: (self._method || 'POST').toUpperCase(),
                headers: {
                    'Cookie': 'FSSBBIl1UgzbN7N80S=' + S + '; FSSBBIl1UgzbN7N80T=' + finalT,
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'X-Requested-With': 'XMLHttpRequest',
                    'User-Agent': '${UA}',
                    'Accept': 'application/json, text/javascript, */*; q=0.01',
                    'Origin': '${BASE}',
                    'Referer': '${BASE}${TARGET}',
                    'sec-ch-ua': '"Chromium";v="142", "Google Chrome";v="142", "Not_A Brand";v="99"',
                    'sec-ch-ua-mobile': '?0',
                    'sec-ch-ua-platform': '"Windows"',
                    'Sec-Fetch-Site': 'same-origin',
                    'Sec-Fetch-Mode': 'cors',
                    'Sec-Fetch-Dest': 'empty',
                },
                body: data,
            }).then(function(r){ return r.text(); }).then(function(txt){
                _result = txt;
                self.status = 200; self.readyState = 4; self.responseText = txt;
                if (self.onload) self.onload();
            }).catch(function(e){ if (self.onerror) self.onerror(e); });
        };
      `, sandbox_ts2);
      vm.runInContext(ts2_level2_js, sandbox_ts2);
      vm.runInContext(ts2_level1_js, sandbox_ts2);
      vm.runInContext(`var g = new XMLHttpRequest();
g.open("POST", "/main/policy/getPolicyList", true);
g.send("pageNum=1&pageSize=10&fclass=0&keyName=TITLE&logicC=bh&keyValue=");`, sandbox_ts2);
      for (let i = 0; i < 60 && !vm.runInContext('_result', sandbox_ts2); i++) {
          await new Promise(r => setTimeout(r, 100));
      }
      console.log('【vm 内 XHR 请求结果】', vm.runInContext('_result', sandbox_ts2));

  }
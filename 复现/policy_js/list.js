var defaultObj = {
    data:{
        dataList:[],
        classId: null,
        activeNav: "",
        isChild: false,//是否子导航
        childUrl: ""
    },
    created: function () {
        var $this = defaultObj;
        var id = $("#activeNav").val();
        if(id){
            $this.methods.initSelect("keyName", ERPKeyNameOptions)
            $this.methods.initSelect("logicC", logicOptions)
            $this.methods.initSelect("fclass", infoClassOptions)
            layui.use(['form'], function(){
                var form = layui.form;
                form.render();
            });
            layui.form.on('select(fclass)', function(data){
                $this.methods.getList()
            });
            $this.data.classId = id;
            $this.methods.setActiveName()
            $this.methods.addNav();
            $this.methods.getList()
            $this.methods.setActiveNav();
            $this.methods.clickNav()
        }
    },
    methods: {
        /**
         * 初始化下拉框的项
         */
        initSelect: function(id, obj){
            var html = "";//<option value=''></option>
            $.each(obj, function (index, item) {
                html += "<option value=" + item.value + ">" + item.label + "</option> ";
            })
            $("#" + id).append(html);
        },
        /**
         * 根据id设置activeName
         */
        setActiveName: function(){
            var $this = defaultObj;
            var id = $this.data.classId;

            $.each(tabList, function (index, item) {
                if(item.name == "政策法规"){
                    $.each(item.children, function (i, child) {
                        if(child.id == id){
                            $this.data.activeNav = child.name;
                        }
                    })
                }
            })
        },
        /**
         * 动态添加左侧目录树
         */
        addNav: function(){
            var html = "";
            $.each(tabList, function (index, item) {
                if(item.name === "政策法规"){
                    $.each(item.children, function (i, child) {
                        if(child.id == defaultObj.data.classId){
                            html += "<li class='is_active' data-id = '"+ child.id +"'>" + child.name +"</li>";
                            $(".currentNav").html(child.name)
                            $("meta[name=ColumnType]").attr('content', child.name)
                            $("meta[name=ColumnKeywords]").attr('content', child.name)
                            $(".currentModule").html("")
                        }else {
                            html += "<li data-id = '"+ child.id +"'>" + child.name +"</li>";
                        }
                    })
                }
            })

            $(".etcd_nav_ul").append(html);
        },
        /**
         * 设置顶部导航选中的子选项
         */
        setActiveNav: function(){
            $(".nav_item").each(function () {
                $(this).removeClass("nav_selected")
                if ($(this).children("a").html() == "政策法规") {
                    $(this).addClass("nav_selected").siblings().removeClass("nav_selected")
                }
            })
        },
        /**
         * 改变左侧导航
         */
        clickNav: function () {
            $(".etcd_nav_ul li").on("click", function () {
                defaultObj.methods.clearFilter();
                var _itemName = $(this).text()
                $("meta[name=ColumnType]").attr('content', _itemName)
                $("meta[name=ColumnKeywords]").attr('content', _itemName)
                var icon = $(this).find(".layui-icon")

                if(icon.length > 0){
                    if(icon.hasClass("layui-icon-down")){
                        icon.removeClass("layui-icon-down").addClass("layui-icon-up");
                    }else {
                        icon.removeClass("layui-icon-up").addClass("layui-icon-down");
                    }
                    $(this).find(".nav-child").toggle();
                    $(this).siblings().find(".nav-child").hide();
                }else {
                    defaultObj.data.classId = $(this).attr("data-id");
                    if (defaultObj.data.classId === "fc528384dbd9f6691ff56f7e1167b4ad") { //指导原则跳转至指导原则专栏
                        $.each(tabList, function (index, item) {
                            if (item.name === "政策法规") {
                                $.each(item.children, function (i, child) {
                                    if (defaultObj.data.classId === child.id) {
                                        window.open(child.path)
                                    }
                                })
                            }
                        });
                    } else {
                        defaultObj.methods.setActiveName();
                        $(this).siblings().find("dd").removeClass("is_active")
                        $(this).addClass("is_active").siblings("li").removeClass("is_active")
                        $(".currentNav").html(_itemName)
                        $(".currentModule").html("")
                        defaultObj.methods.getList();
                        defaultObj.methods.setActiveNav();
                    }
                }
            })

            $(".nav-child dd").on("click", function () {
                var _itemName = $(this).text()
                $(this).parent().toggle();
                $(this).parent().find(".layui-icon").removeClass("layui-icon-down").addClass("layui-icon-up");

                $(this).parent().parent().siblings().removeClass("is_active")
                defaultObj.data.classId = $(this).attr("data-id");
                defaultObj.methods.setActiveName()

                $(this).addClass("is_active").siblings().removeClass("is_active")
                $(".currentNav").html(defaultObj.data.activeNav)
                $(".currentModule").html("＞＞" + _itemName)
                defaultObj.methods.getList();
                defaultObj.methods.setActiveNav();
            });
        },
        keyup_submit: function (event) {
            var evt = window.event || e;
            if (evt.keyCode == 13) {
                //回车事件
                defaultObj.methods.searchFn()
            }
        },
        searchFn: function () {
            defaultObj.methods.getList()
        },
        clearFilter: function(){
            $("#keyName").val("TITLE");
            $("#logicC").val("bh");
            $("#fclass").val("0");
            $("#searchTitle").val("")
            layui.form.render();
        },
        /**
         * 获取列表数据接口
         * @param clasId
         */
        getList: function (pageNum, pageSize) {
            var $this = defaultObj;
            var url = "";
            var params = {
                pageNum: pageNum ? pageNum : 1,
                pageSize: pageSize ? pageSize : 10,
                fclass: 0,
                keyName: getInputTextValue('keyName'),
                logicC: getInputTextValue('logicC'),
                keyValue: getInputTextValue('searchTitle')
            }
            console.log($this)
            if($this.data.classId == "9f9c74c73e0f8f56a8bfbc646055026d"){//法律法规
                url = "/policy/getPolicyList"
                $("#infoClass").addClass("disnone");
            }
//            else  if($this.data.classId == "369ac7cfeb67c6000c33f85e6f374044"){//中心制度
//                url = "/policy/getRuleList"
//                $("#infoClass").removeClass("disnone");
//                params.fclass = $("#fclass").val() == "" ? 0 : $("#fclass").val()
//            }
            else {
                url = "/policy/getZcjdList"
                $("#infoClass").addClass("disnone");
            }

            myAjax(url, params, "post").done(function (res) {
                if (res && res.code === 200) {
                    defaultObj.methods.initPage(pageSize, pageNum, res.data)
                }else {
                    alert(res.msg)
                }
            }).fail(function (error) {
                alert(error)
            })
        },
        /**
         * 初始化页面布局内容
         */
        initPage: function(pageSize, pageNum, data){
            var resultList = data.records;
            // if(resultList && resultList.length > 0){
                layui.use(['laypage', 'layer'], function(){
                    var laypage = layui.laypage;
                    laypage.render({
                        elem: 'page'
                        ,count: data.total
                        ,layout: ['count', 'prev', 'page', 'next', 'limit', 'refresh', 'skip']
                        ,limit: pageSize
                        ,curr: pageNum
                        ,jump: function(obj, first){
                            if(!first) {
                                defaultObj.methods.getList(obj.curr, obj.limit)
                            }
                        }
                    });
                });
            // }
                $.each(resultList, function (_index, item) {
                    var timeKey = "issueDate"
                    if (item[timeKey].indexOf("-") > -1) {
                        var dateArray = item[timeKey].split("-")
                        item.ymValue = dateArray[0] + "." + dateArray[1]
                        item.dValue = dateArray[2].substring(0, 2)
                    } else {
                        item.ymValue = item[timeKey].substring(0, 4) + "." + item[timeKey].substring(4, 6)
                        item.dValue = item[timeKey].substring(6, 8)
                    }
                })
            defaultObj.data.dataList = resultList
            var html = "";
            html = template("listTpl", defaultObj.data)
            document.getElementById('listBox').innerHTML = html;
            $(".etcd_nav").height($(".cde_iframe").height())
        }
    }
}

#if QA
using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Drawing;
using System.Text;
using System.Diagnostics;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

partial class Desk {
    const string QAInjection=@"
(() => {
 window.qaErrors=[];
 const qObserver=new MutationObserver(()=>{
  if(!document.body?.dataset.page)return
  qObserver.disconnect()
  requestAnimationFrame(()=>requestAnimationFrame(()=>{window.qaFirstPage=Date.now()}))
 })
 qObserver.observe(document,{subtree:true,attributes:true,attributeFilter:['data-page']});
 addEventListener('error',e=>window.qaErrors.push(String(e.error?.stack||e.message||e.target?.src||'资源加载失败')),true);
 addEventListener('unhandledrejection',e=>window.qaErrors.push(String(e.reason?.stack||e.reason)));
 const jobs=new Map();let n=0;
 function qa(op,args){
   return new Promise((ok,bad)=>{
      const id='qa-'+(++n);
      jobs.set(id,{ok,bad});chrome.webview.postMessage({op,id,args});
   });
 }
 chrome.webview.addEventListener('message',e=>{
   const data=e.data;
   if(data.event==='error')window.qaErrors.push(data.error);
   const job=jobs.get(data.id);if(!job)return;
   jobs.delete(data.id);data.error?job.bad(Error(data.error)):job.ok(data.result);
 });
 window.qaShot=name=>qa('qaShot',{name});
 window.qaResize=(width,height)=>qa('qaResize',{width,height});
 window.qaRPC=qa;
})();";
    async Task SetupQA(){await page.AddScriptToExecuteOnDocumentCreatedAsync(QAInjection);}
    async Task Snapshot(string name){
        if(String.IsNullOrWhiteSpace(name)||name.Length>110||name.IndexOfAny(Path.GetInvalidFileNameChars())>=0)throw new ArgumentException("截图名无效。");
        if(!name.EndsWith(".png",StringComparison.OrdinalIgnoreCase))name+=".png";
        using(var output=File.Create(Path.Combine(App.Output,name)))
            await page.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,output);
    }
    async void QATool(object id,string op,Dictionary<string,object> args){
        try{
            if(op=="qaKey"){
                var key=Get(args,"key");
                if(key!="Tab"&&key!="Space"&&key!="Enter"&&key!="Escape")throw new ArgumentException();
                foreach(string kind in new[]{"rawKeyDown","keyUp"}){
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent",json.Serialize(new{type=kind,key=key=="Space"?" ":key,code=key,windowsVirtualKeyCode=key=="Tab"?9:key=="Space"?32:key=="Enter"?13:27}));
                }
            }else if(op=="qaClick"){
                double x=Convert.ToDouble(args["x"]),y=Convert.ToDouble(args["y"]);
                if(x<0||x>4096||y<0||y>4096)throw new ArgumentException("鼠标坐标越界");
                if(Get(args,"button")=="right"){
                    foreach(var action in new[]{"mousePressed","mouseReleased"}){
                        await page.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",json.Serialize(new{type=action,x=x,y=y,button="right",buttons=action=="mousePressed"?2:0,clickCount=1}));
                    }
                    Post(new{id=id,result=true});
                    return;
                }
                if(args.ContainsKey("step")){
                    var step=Get(args,"step");
                    if(!new[]{"hover","down","drag","up"}.Contains(step))throw new ArgumentException("未知的鼠标状态");
                    var action=step=="down"?"mousePressed":step=="up"?"mouseReleased":"mouseMoved";
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",json.Serialize(new{type=action,x=x,y=y,button=step=="hover"?"none":"left",buttons=step=="down"||step=="drag"?1:0,clickCount=step=="down"||step=="up"?1:0}));
                    Post(new{id=id,result=true});
                    return;
                }
                foreach(string kind in new[]{"mouseMoved","mousePressed","mouseReleased"}){
                    bool move=kind=="mouseMoved",press=kind=="mousePressed";
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",json.Serialize(new{type=kind,x=x,y=y,button=move?"none":"left",buttons=press?1:0,clickCount=move?0:1}));
                    await Task.Delay(press?46:12);
                    if(press&&args.ContainsKey("dx")){
                        x+=Convert.ToDouble(args["dx"]);y+=Convert.ToDouble(args["dy"]);
                        await page.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",json.Serialize(new{type="mouseMoved",x=x,y=y,button="left",buttons=1,clickCount=0}));
                        await Task.Delay(32);
                    }
                }
            }else if(op=="qaResize"){
                int w=Convert.ToInt32(args["width"]),h=Convert.ToInt32(args["height"]);
                if(w<200||w>4096||h<200||h>4096)throw new ArgumentException("QA 尺寸无效。");
                if(large)Zoom();ClientSize=new Size(Px(w)+gap*2,Px(h)+gap*2);
                await Task.Delay(240);
            }else{
                string name=Get(args,"name");
                if(name!=null && name.StartsWith("take") && name.Length==8 && name.All(Char.IsLetterOrDigit)){
                    await Task.Delay(10);
                    var img=await page.CallDevToolsProtocolMethodAsync("Page.captureScreenshot","{\"format\":\"jpeg\",\"quality\":94,\"fromSurface\":true}");
                    int start=img.IndexOf(":\"")+2;int end=img.IndexOf("\"",start);
                    File.WriteAllBytes(Path.Combine(App.Output,name+".jpg"),Convert.FromBase64String(img.Substring(start,end-start)));
                }else{await Task.Delay(64);await Snapshot(name);}
            }
            Post(new{id=id,result=true});
        }catch(Exception ex){ReplyError(id,ex);}
    }
    async void RunQA(){
        try{
            var fixture=Environment.GetEnvironmentVariable("YUNXI_QA_FIXTURE")=="1";
            string file=Path.Combine(App.Here,fixture?"fixture/check.js":"qa.js");
            string command=File.Exists(file)?File.ReadAllText(file):"await qaShot('window');return {w:innerWidth,h:innerHeight,dpr:devicePixelRatio};";
            await Task.Delay(630);
            var startup=await page.ExecuteScriptAsync("[location.href,innerWidth,innerHeight,devicePixelRatio,document.visibilityState,document.readyState,document.title,typeof qaShot]");
            File.WriteAllText(Path.Combine(App.Output,"start.json"),startup,App.UTF8);
            // Script runs through the browser developer protocol in this QA-only executable.
            // Inject the function itself rather than using eval, so the production CSP stays intact.
            var script="(()=>{(async()=>{\n"+command+"\n})().then(v=>{if(v!==undefined)window.qaDone=v;"+(command.Contains("qaDone")?"":"else if(window.qaDone==null)window.qaDone=true;")+"}).catch(e=>{qaErrors.push(String(e.stack||e));window.qaDone={error:String(e)}});return true})()";
            string ok=await page.ExecuteScriptAsync(script);
            if(ok!="true")throw new Exception("检查 qa.js 的语法。");
            var sw=Stopwatch.StartNew();string result;
            do{
                await Task.Delay(140);
                result=await page.ExecuteScriptAsync("window.qaDone===false||window.qaDone==null?null:window.qaDone");
                if(sw.Elapsed.TotalSeconds>180)throw new TimeoutException("QA 超时。");
            }while(String.IsNullOrEmpty(result)||result=="null");
            File.WriteAllText(Path.Combine(App.Output,"result.json"),result,App.UTF8);
            var errors=await page.ExecuteScriptAsync("window.qaErrors");
            if(errors!="[]"&&errors!="null"){
                File.AppendAllText(Path.Combine(App.Output,"errors.log"),errors,App.UTF8);
                Environment.ExitCode=2;
            }
        }catch(Exception ex){
            App.Fail(ex);

        }
        if(Environment.ExitCode!=0)try{await Snapshot("failure");}catch{}
        Shutdown();
    }
}
#endif

using System;
using System.Text;
using System.Linq;
using System.IO;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;

partial class Desk {
    const string Injection=@"
(() => {
 if (window !== window.top || location.origin !== 'https://yunxi.local') return;
 const native = window.chrome.webview;
 window.addEventListener('dragover',e=>{
   if(e.dataTransfer && e.dataTransfer.types.includes('Files'))e.preventDefault();
 },true);
 window.addEventListener('drop',e=>{
   const f = e.dataTransfer && e.dataTransfer.files;
   if(!f||!f.length)return;
   e.preventDefault();
   try { native.postMessageWithAdditionalObjects({op:'dropped',args:{x:e.clientX,y:e.clientY}},Array.from(f)); }
   catch(err) { native.postMessage({op:'dropFailed'}); }
 },true);
})();";
    static readonly HashSet<string> services=new HashSet<string>{
        "load","save","mcpStatus","mcpAccess","reviewPreview","checkReference","review","export","restorePreview","restore","backup","stat","loadSiteIcons","importSiteIcons","saveStarPhoto","knowledgeMove","knowledgeDir"
    };
    static readonly HashSet<string> docs=new HashSet<string>(StringComparer.OrdinalIgnoreCase){
        ".txt",".md",".markdown",".csv",".tsv",".rtf",".pdf",".epub",
        ".doc",".docx",".xls",".xlsx",".ppt",".pptx",".odt",".ods",".odp",
        ".jpg",".jpeg",".jfif",".png",".webp",".bmp",".gif",".avif",".tif",".tiff",".heic",
        ".mp4",".m4v",".webm",".mov",".avi",".mkv",".flac",".mp3",".wav",".ogg",".m4a",".aac"
    };
    static string Get(Dictionary<string,object> o,string key){
        object v;return o!=null&&o.TryGetValue(key,out v)?v as string:null;
    }
    static string Local(string path){
        if(String.IsNullOrWhiteSpace(path)||path.Length<3||path[1]!=':'||!Char.IsLetter(path[0])||
           (path[2]!='\\'&&path[2]!='/')||path.IndexOf(':',2)>=0||path.Any(Char.IsControl))
            throw new IOException("请选择本机文件或文件夹的绝对路径。");
        string p=Path.GetFullPath(path);
        if(new DriveInfo(Path.GetPathRoot(p)).DriveType==DriveType.Network)throw new IOException("不支持网络驱动器。");
        if(!Directory.Exists(p)&&!File.Exists(p))throw new FileNotFoundException("原路径不存在或无法访问，请重新定位。");
        return p;
    }
    static string VaultId(DirectoryInfo folder){
#if QA
        return folder.Name;
#else
        // The vault URI expects a vault name or its registered ID, not a filesystem path.
        var config=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),"obsidian","obsidian.json");
        if(!File.Exists(config))throw new IOException("未找到 Obsidian 已注册的库，请先在 Obsidian 中打开该库。");
        var state=new System.Web.Script.Serialization.JavaScriptSerializer().Deserialize<Dictionary<string,object>>(File.ReadAllText(config));
        object value;
        var vaults=state!=null&&state.TryGetValue("vaults",out value)?value as Dictionary<string,object>:null;
        if(vaults!=null)foreach(var kv in vaults){
            var item=kv.Value as Dictionary<string,object>;
            var location=Get(item,"path");
            if(!String.IsNullOrEmpty(location)&&String.Equals(Path.GetFullPath(location).TrimEnd('\\'),folder.FullName.TrimEnd('\\'),StringComparison.OrdinalIgnoreCase))return kv.Key;
        }
        throw new IOException("所选目录所属的库尚未在 Obsidian 注册，请先在 Obsidian 中打开该库。");
#endif
    }
    static bool RevealOnly(string extension){
        return new[]{".zip",".hdx",".blend",".html",".htm",".7z",".rar",".json",".js",".mjs",".cjs",".ts",".py"}.Contains(extension,StringComparer.OrdinalIgnoreCase);
    }
    // Explorer receives only an existing local target. Never execute its association.
    static bool Reveal(string value){
        var target=Local(value);
        if(target.IndexOf('"')>=0)throw new IOException("文件位置无效，请检查路径。");
        bool directory=Directory.Exists(target);
        string argument=(directory?"":"/select,")+"\""+(directory?target.TrimEnd('\\')+"\\.":target)+"\"";
#if !QA
        try{
            var exe=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"explorer.exe");
            using(var process=Process.Start(new ProcessStartInfo(exe,argument){UseShellExecute=false})){}
        }catch(System.ComponentModel.Win32Exception){
            throw new IOException("无法打开资源管理器，请检查文件位置。");
        }
#endif
        return true;
    }
    static bool Open(string value,bool vault){
        if(String.IsNullOrWhiteSpace(value))throw new IOException("请先选择路径。");
        string target;
        if(!vault&&(value.StartsWith("http://",StringComparison.OrdinalIgnoreCase)||value.StartsWith("https://",StringComparison.OrdinalIgnoreCase))){
            Uri url;
            if(!Uri.TryCreate(value,UriKind.Absolute,out url)||String.IsNullOrEmpty(url.Host)||!String.IsNullOrEmpty(url.UserInfo)||value.Any(Char.IsControl))
                throw new FormatException("请输入有效的 HTTP 或 HTTPS 网址。");
            target=url.AbsoluteUri;
        }else{
            target=Local(value);
            if(vault){
                if(!Directory.Exists(target))throw new IOException("请选择现有的记忆库目录。");
                var folder=new DirectoryInfo(target);
                while(folder!=null&&!Directory.Exists(Path.Combine(folder.FullName,".obsidian")))folder=folder.Parent;
                if(folder==null)throw new IOException("未找到已有的 Obsidian 库。请检查路径或打开目录。");
                target="obsidian://open?vault="+Uri.EscapeDataString(VaultId(folder));
            }else if(!Directory.Exists(target)){
                if(RevealOnly(Path.GetExtension(target)))return Reveal(target);
                if(!docs.Contains(Path.GetExtension(target)))throw new IOException("此文件类型不允许直接启动，请在所在目录自行检查。");
                if((File.GetAttributes(target)&FileAttributes.ReparsePoint)!=0)throw new IOException("请选择普通文件或真实路径。");
            }
        }
#if !QA
        try{
            using(var opened=Process.Start(new ProcessStartInfo(target){UseShellExecute=true,Verb="open"})){}
        }catch(System.ComponentModel.Win32Exception){throw new IOException(vault?"无法打开 Obsidian，请检查本机应用关联。":"系统未能打开此项，请检查默认应用和路径。");}
#endif
        return true;
    }
    string[] Pick(string kind){
#if QA
        return new string[0];
#else
        if(kind=="folder"){
            using(var d=new FolderBrowserDialog {Description="选择本机文件夹",ShowNewFolderButton=true}){
                return d.ShowDialog(this)==DialogResult.OK?new[]{d.SelectedPath}:new string[0];
            }
        }
        if(kind!="files"&&kind!="file"&&kind!="photo")throw new ArgumentException("选择类型无效。");
        using(var d=new OpenFileDialog{Multiselect=kind=="files",CheckFileExists=true,RestoreDirectory=true,AutoUpgradeEnabled=true,DereferenceLinks=false}){
            if(kind=="photo"){d.Title="选择星潮背景";d.Filter="图片 (*.jpg, *.png, *.webp, *.avif, *.bmp)|*.jpg;*.jpeg;*.jfif;*.png;*.webp;*.avif;*.bmp";}
            return d.ShowDialog(this)==DialogResult.OK?d.FileNames:new string[0];
        }
#endif
    }
    void Received(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(canClose||e.Source!=Origin)return;
        object id=null;
        try{
            var line=e.WebMessageAsJson;
            var msg=json.Deserialize<Dictionary<string,object>>(line);
            var op=Get(msg,"op");msg.TryGetValue("id",out id);
            if(op=="firstView"){
                FinishWelcome();
                Post(new{@event="max",value=large});
                return;
            }
            if(op=="windowMotion"){
#if !QA
                object flag,reduce;
                bool reduced=msg.TryGetValue("reduced",out reduce)&&true.Equals(reduce);
                if(msg.TryGetValue("enabled",out flag)&&flag is bool)SetMotion((bool)flag,true,reduced);
#endif
                return;
            }
            if(op=="needAttention"){
#if !QA
                if(!Visible||WindowState==FormWindowState.Minimized)OpenDesk(false);
#endif
                return;
            }
            if(services.Contains(op)){
                store.Send(line.Replace("\r","").Replace("\n",""));return;
            }
            object input;
            var args=msg.TryGetValue("args",out input)?input as Dictionary<string,object>:null;
            if(op=="dropped"){
                var files=e.AdditionalObjects.OfType<CoreWebView2File>().Select(x=>x.Path).Where(x=>!String.IsNullOrWhiteSpace(x)).ToArray();
                if(files.Length==0)throw new IOException("未读到拖入的文件，请用添加文件。");
                Post(new{@event="files",paths=files,x=args["x"],y=args["y"]});return;
            }
#if QA
            if(op=="qaShot"||op=="qaResize"||op=="qaClick"||op=="qaKey"){
                BeginInvoke(new Action(()=>QATool(id,op,args)));return;
            }
#endif
            BeginInvoke(new Action(()=>DesktopMessage(id,op,args)));
        }catch(Exception ex){ReplyError(id,ex);}
    }
    void ReplyError(object id,Exception ex){
        if(id==null)Post(new{@event="error",error=ex.Message});else Post(new{id=id,error=ex.Message});
    }
    async void DesktopMessage(object id,string op,Dictionary<string,object> args){
        if(canClose)return;
        try{
            object result=true;
            switch(op){
              case "min":Minimize();break;
              case "max":Zoom();break;
              case "drag":
                if(!large&&(Control.MouseButtons&MouseButtons.Left)!=0){
                    ReleaseCapture();SendMessage(Handle,0xA1,new IntPtr(2),IntPtr.Zero);
                }
                break;
              case "close":
                if(id!=null)Post(new{id=id,result=true});
                BeginInvoke(new Action(Shutdown));return;
              case "pick":result=Pick(Get(args,"kind"));break;
              case "reveal":result=Reveal(Get(args,"path"));break;
              case "open":case "vault": result=Open(Get(args,"path"),op=="vault");break;
              case "pasteImage": result=await System.Threading.Tasks.Task.Run(()=>SaveClipboardPicture(Get(args,"data")));break;
              case "copy":
                var text=Get(args,"text");
                if(String.IsNullOrEmpty(text))throw new IOException("没有可复制的文字。");
#if !QA
                Clipboard.SetDataObject(text,true,5,25);
#endif
                break;
              case "dropFailed":throw new IOException("当前运行时无法接收拖放，请点击选择文件。");
              default:throw new ArgumentException("未知的窗口操作。");
            }
            if(id!=null)Post(new{id=id,result=result});
        }catch(Exception ex){ReplyError(id,ex);}
    }
}

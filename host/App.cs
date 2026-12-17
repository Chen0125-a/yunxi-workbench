using System;
using System.IO;
using System.Collections.Generic;
using System.Diagnostics;
using System.Text;
using System.Drawing;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly: AssemblyTitle("云汐 · 个人工作台")]
[assembly: AssemblyProduct("云汐")]
[assembly: AssemblyVersion("2.15.0.0")]
[assembly: AssemblyFileVersion("2.15.0.0")]
static class App {
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h,int how);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    internal static readonly string Here=Path.GetDirectoryName(Application.ExecutablePath);
    internal static string Root=Here,Data,Runtime;
#if QA
    internal static string Output;
#endif
    internal static readonly Encoding UTF8=new UTF8Encoding(false);
    internal static byte[] Bytes(string name){
        using(var f=Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        using(var m=new MemoryStream()){f.CopyTo(m);return m.ToArray();}
    }
    static Assembly Resolve(object sender,ResolveEventArgs args){
        string n=new AssemblyName(args.Name).Name;
        if(n=="Microsoft.Web.WebView2.WinForms"||n=="Microsoft.Web.WebView2.Core")return Assembly.Load(Bytes(n));
        return null;
    }
    static string Hash(byte[] bytes){
        using(var h=SHA256.Create())return BitConverter.ToString(h.ComputeHash(bytes)).Replace("-","");
    }
    static void FindRunning(string[] args){
        using(var me=Process.GetCurrentProcess()){
            for(int i=0;i<15;i++){
                foreach(var p in Process.GetProcessesByName(me.ProcessName))using(p){
                    try{
                        if(p.Id!=me.Id&&String.Equals(p.MainModule.FileName,Application.ExecutablePath,StringComparison.OrdinalIgnoreCase)){
                            #if !QA
                            if(Desk.Recall(p.Id,args))return;
#endif
                            var w=p.MainWindowHandle;
                            if(w==IntPtr.Zero)continue;
                            if(IsIconic(w))ShowWindow(w,9);
                            SetForegroundWindow(w);return;
                        }
                    }catch(System.ComponentModel.Win32Exception){}catch(InvalidOperationException){}
                }
                Thread.Sleep(130);
            }
        }
    }
    [STAThread] static void Main(string[] args){
        try{SetProcessDpiAwarenessContext(new IntPtr(-4));}catch{SetProcessDPIAware();}
        AppDomain.CurrentDomain.AssemblyResolve+=Resolve;
        bool created;
        using(var gate=new Mutex(true,@"Local\YunXi2_"+Hash(UTF8.GetBytes(Here.ToLowerInvariant())).Substring(0,24),out created)){
            if(!created){FindRunning(args);return;}
#if !QA
            Desk.RegisterIdentity();
#endif
            Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
            try{
#if QA
                Root=Path.GetDirectoryName(Here);
                var tests=Environment.GetEnvironmentVariable("YUNXI_TEST_ROOT");
                if(String.IsNullOrWhiteSpace(tests))tests=Path.Combine(Path.GetTempPath(),"YunXi-"+Guid.NewGuid().ToString("N"));
                Data=Path.GetFullPath(tests);
                if(String.Equals(Data.TrimEnd('\\'),Root.TrimEnd('\\'),StringComparison.OrdinalIgnoreCase))throw new Exception("QA 不能用正式目录。");
                Environment.SetEnvironmentVariable("YUNXI_TEST_ROOT",Data);
                Output=Path.Combine(Data,"QA");
                Directory.CreateDirectory(Output);
                File.WriteAllText(Path.Combine(Output,"errors.log"),"",UTF8);
                Environment.SetEnvironmentVariable("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS","--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion");
#else
                Data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"YunXi-V2",Hash(UTF8.GetBytes(Here.ToLowerInvariant())).Substring(0,16));
#endif
                var dll=Bytes("loader");var hash=Hash(dll);
                Runtime=Path.Combine(Data,"runtime",hash.Substring(0,20));Directory.CreateDirectory(Runtime);
                string loader=Path.Combine(Runtime,"WebView2Loader.dll");
                if(!File.Exists(loader)){
                    string tmp=loader+"."+Guid.NewGuid().ToString("N");File.WriteAllBytes(tmp,dll);
                    try{File.Move(tmp,loader);}catch(IOException){if(!File.Exists(loader))throw;}
                }
                if(Hash(File.ReadAllBytes(loader))!=hash)throw new IOException("WebView2 组件校验失败。");
                Run(args);
            }catch(Exception ex){Fail(ex);}
        }
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Run(string[] args){using(var form=new Desk(args))Application.Run(form);}
    internal static void Fail(Exception ex){
        Environment.ExitCode=1;
#if QA
        if(Output!=null)File.AppendAllText(Path.Combine(Output,"errors.log"),ex.ToString()+Environment.NewLine,UTF8);
#else
        MessageBox.Show("云汐遇到问题。\n"+ex.Message+"\n请核对程序目录、Edge WebView2 运行时和 Node.js 24 环境。","云汐",MessageBoxButtons.OK,MessageBoxIcon.Error);
#endif
    }
}

partial class Desk : Form {
    const string Origin="https://yunxi.local/index.html";
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h,int msg,IntPtr w,IntPtr l);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr w);
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h,int attr,ref int v,int cb);
    [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
    readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=Int32.MaxValue,RecursionLimit=256};
    readonly WebView2 web;
    CoreWebView2 page;
    StoreService store;
    Panel welcome;
    System.Windows.Forms.Timer welcomeLimit;
    void FinishWelcome(){
        if(welcomeLimit!=null){welcomeLimit.Stop();welcomeLimit.Dispose();welcomeLimit=null;}
        if(welcome!=null){welcome.Dispose();welcome=null;}
    }
    void ShowWelcome(){
        welcome=new Panel{Dock=DockStyle.Fill,TabStop=false,BackColor=BackColor};
        welcome.Paint+=(sender,args)=>{
            var g=args.Graphics;
            int x=welcome.Width/2,y=welcome.Height/2;
            g.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
            g.DrawIcon(Icon,new Rectangle(x-Px(30),y-Px(62),Px(60),Px(60)));
            using(var f=new Font("Microsoft YaHei UI",17,FontStyle.Bold))
            using(var hint=new Font("Microsoft YaHei UI",10)){
                var center=TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter;
                TextRenderer.DrawText(g,"云汐工作台",f,new Rectangle(0,y+Px(7),welcome.Width,Px(37)),Color.FromArgb(27,55,94),center);
                TextRenderer.DrawText(g,"正在打开本地资料",hint,new Rectangle(0,y+Px(45),welcome.Width,Px(26)),Color.FromArgb(81,109,146),center);
            }
        };
        Controls.Add(welcome);welcome.BringToFront();
        welcomeLimit=new System.Windows.Forms.Timer{Interval=5000};
        welcomeLimit.Tick+=(s,e)=>FinishWelcome();
        welcomeLimit.Start();
    }
    double dpi=1;
    int gap=4;
#if QA
    Rectangle restore;
#endif
    bool large,canClose,ready;
    DateTime asked;
    internal Desk(string[] args){
        Text="云汐 · 个人工作台";AutoScaleMode=AutoScaleMode.None;
        FormBorderStyle=FormBorderStyle.None;
        BackColor=Color.FromArgb(236,245,255);Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition=FormStartPosition.Manual;
        var a=Screen.FromPoint(Cursor.Position).WorkingArea;
        Location=new Point(a.X+24,a.Y+24);
        using(var g=Graphics.FromHwnd(IntPtr.Zero))dpi=g.DpiX/96d;
        try{dpi=GetDpiForWindow(Handle)/96d;}catch{}
        gap=Px(4);
        int width=1376,height=864;
        MinimumSize=new Size(Math.Min(a.Width,Px(900)+gap*2), Math.Min(a.Height,Px(600)+gap*2));
#if QA
        if(args.Length>=2){width=int.Parse(args[0]);height=int.Parse(args[1]);}
        MinimumSize=Size.Empty;
        ShowInTaskbar=false; Bounds=new Rectangle(-11000,-11000,Px(width)+2*gap,Px(height)+2*gap);
#else
        int w=Math.Min(Px(width)+2*gap,a.Width-Px(26)),h=Math.Min(Px(height)+2*gap,a.Height-Px(32));
        Bounds=new Rectangle(a.X+(a.Width-w)/2,a.Y+(a.Height-h)/2,w,h);
#endif
        Padding=new Padding(gap);
        web=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor};
        Controls.Add(web);ShowWelcome();
#if !QA
        SetupShell(args);
#endif
        Shown+=Init;
    }
    int Px(int n){return (int)Math.Round(n*dpi);}
#if QA
    protected override bool ShowWithoutActivation{get{return true;}}
#endif
#if !QA
    int positionDepth;
#endif
    protected override CreateParams CreateParams{
        get{
            var cp=base.CreateParams;
            cp.Style|=0x00020000|0x00010000|0x00080000;
#if !QA
            // Keep the DWM caption and resize capabilities. Our WebView owns
            // their client pixels, the OS owns the window placement/animation.
            // During WM_WINDOWPOSCHANGED WinForms converts the saved client
            // dimensions back to outer bounds. Our non-client area is zero.
            if(positionDepth==0)cp.Style=(cp.Style&0x7fffffff)|0x00c40000;
#endif
            return cp;
        }
    }
    protected override void OnHandleCreated(EventArgs e){
        base.OnHandleCreated(e);
#if !QA
        ConfigureMotion();
#endif
        try{int radius=2,color=0xeddaca;DwmSetWindowAttribute(Handle,33,ref radius,4);DwmSetWindowAttribute(Handle,34,ref color,4);}catch{}
    }
    protected override void WndProc(ref Message m){
        #if !QA
        if(m.Msg==0x47){ // Restore from min/max without counting native chrome twice.
            positionDepth++;
            try{base.WndProc(ref m);}finally{positionDepth--;}
            return;
        }
        if(m.Msg==0x83){ // The OS may keep the resize border outside the work area.
            if(m.WParam!=IntPtr.Zero&&IsZoomed(m.HWnd)){
                var target=new Rectangle(Marshal.ReadInt32(m.LParam,0),Marshal.ReadInt32(m.LParam,4),
                    Marshal.ReadInt32(m.LParam,8)-Marshal.ReadInt32(m.LParam,0),
                    Marshal.ReadInt32(m.LParam,12)-Marshal.ReadInt32(m.LParam,4));
                var area=Screen.FromRectangle(target).WorkingArea;
                Marshal.WriteInt32(m.LParam,0,area.Left);
                Marshal.WriteInt32(m.LParam,4,area.Top);
                Marshal.WriteInt32(m.LParam,8,area.Right);
                Marshal.WriteInt32(m.LParam,12,area.Bottom);
            }
            m.Result=IntPtr.Zero;return;
        }
        if(m.Msg==5&&m.WParam==new IntPtr(1))FinishReveal();
        if(m.Msg==5&&(m.WParam==IntPtr.Zero||m.WParam==new IntPtr(2))){
            bool zoom=m.WParam!=IntPtr.Zero;
            if(zoom!=large){
                large=zoom;
                Padding=zoom?Padding.Empty:new Padding(gap);
                Post(new{ @event="max",value=zoom});
            }
        }
        if(m.Msg==ActivateMessage){OpenDesk(m.WParam.ToInt32()==1);return;}
#endif
        if(m.Msg==0x84&&!large){
            var p=PointToClient(new Point(unchecked((int)(long)m.LParam)));
            int n=gap+1; bool l=p.X<n,r=p.X>=Width-n,u=p.Y<n,d=p.Y>=Height-n;
            if(l||r||u||d){m.Result=new IntPtr(u?(l?13:r?14:12):d?(l?16:r?17:15):l?10:11);return;}
        }

        if(m.Msg==0x02e0){
            dpi=((int)m.WParam&0xffff)/96d;
            gap=Px(4);
            if(!large)Padding=new Padding(gap);
            var a=Screen.FromControl(this).WorkingArea;
            MinimumSize=new Size(Math.Min(a.Width,Px(900)+gap*2),Math.Min(a.Height,Px(600)+gap*2));
        }
        base.WndProc(ref m);
    }
    void Minimize(){
        SendMessage(Handle,0x112,new IntPtr(0xf020),IntPtr.Zero);
    }
    void Zoom(){
#if !QA
        SendMessage(Handle,0x112,new IntPtr(large?0xf120:0xf030),IntPtr.Zero);
#else
        if(!large){restore=Bounds;large=true;Padding=Padding.Empty;Bounds=Screen.FromControl(this).WorkingArea;}
        else{large=false;Padding=new Padding(gap);Bounds=restore;}
        Post(new{ @event="max",value=large});
#endif
    }
    protected override void OnFormClosing(FormClosingEventArgs e){
        if(!canClose&&ready&&e.CloseReason==CloseReason.UserClosing){
            e.Cancel=true;
            if(asked!=DateTime.MinValue&&(DateTime.UtcNow-asked).TotalSeconds>6){
                if(MessageBox.Show(this,"程序尚未确认保存。强制退出可能丢失未保存的内容，仍然退出？","云汐",MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)==DialogResult.Yes)e.Cancel=false;
            }
            if(e.Cancel){asked=DateTime.UtcNow;Post(new{ @event="closing"});}
        }
        base.OnFormClosing(e);
    }
    protected override void OnFormClosed(FormClosedEventArgs e){
        #if !QA
        TeardownShell();
#endif
        canClose=true;ready=false;FinishWelcome();if(store!=null)store.Dispose();
        base.OnFormClosed(e);
    }
    void Shutdown(){
#if !QA
        FinishReveal();
#endif
        canClose=true;Close();
    }
    void Post(object data){if(page!=null&&!canClose)page.PostWebMessageAsJson(json.Serialize(data));}
    void ServiceReply(string line,bool error){
        if(canClose||IsDisposed||!IsHandleCreated)return;
        try{BeginInvoke(new Action(delegate{
            if(canClose||IsDisposed||page==null)return;
            if(error)Post(new{@event="error",error=line});
            else page.PostWebMessageAsJson(line);
        }));}catch(InvalidOperationException){}
    }
    async void Init(object sender,EventArgs args){
        try{
            string ui=Path.Combine(App.Root,"ui");
#if QA
            if(Environment.GetEnvironmentVariable("YUNXI_QA_FIXTURE")=="1")ui=Path.Combine(App.Here,"fixture");
#endif
            if(!File.Exists(Path.Combine(ui,"index.html")))throw new IOException("找不到 ui/index.html。请保留完整的程序目录。");
#if QA
            using(var screen=new Bitmap(Width,Height)){if(welcome!=null&&welcome.Visible&&Controls.GetChildIndex(welcome)==0)welcome.DrawToBitmap(screen,welcome.Bounds);else DrawToBitmap(screen,ClientRectangle);screen.Save(Path.Combine(App.Output,"start-frame.png"));}
#endif
            CoreWebView2Environment.SetLoaderDllFolderPath(App.Runtime);
            var environment=CoreWebView2Environment.CreateAsync(null,Path.Combine(App.Data,"profile"));
            store=new StoreService(ServiceReply);
            var env=await environment;
            if(canClose||IsDisposed)return;
            await web.EnsureCoreWebView2Async(env);
            if(canClose||IsDisposed)return;
            page=web.CoreWebView2;
            if(welcome!=null)welcome.BringToFront();
            var s=page.Settings;
            s.IsStatusBarEnabled=false;s.AreDefaultContextMenusEnabled=false;s.AreBrowserAcceleratorKeysEnabled=false;
            s.IsZoomControlEnabled=false;s.IsPinchZoomEnabled=false;s.AreDevToolsEnabled=false;
            s.IsGeneralAutofillEnabled=false;s.IsPasswordAutosaveEnabled=false;s.AreHostObjectsAllowed=false;
            page.SetVirtualHostNameToFolderMapping("yunxi.local",ui,CoreWebView2HostResourceAccessKind.DenyCors);
            page.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            page.WebResourceRequested+=(o,e)=>RouteResource(env,e);
            page.NavigationStarting+=(o,e)=>{if(e.Uri!=Origin)e.Cancel=true;};
            page.FrameNavigationStarting+=(o,e)=>e.Cancel=true;
            page.NewWindowRequested+=(o,e)=>e.Handled=true;
            page.PermissionRequested+=(o,e)=>e.State=CoreWebView2PermissionState.Deny;
            page.DownloadStarting+=(o,e)=>e.Cancel=true;
            page.LaunchingExternalUriScheme+=(o,e)=>e.Cancel=true;
            page.ProcessFailed+=(o,e)=>{if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited)ServiceReply("界面进程已退出，请重新启动工作台。",true);};
            page.WebMessageReceived+=Received;
            await page.AddScriptToExecuteOnDocumentCreatedAsync(Injection);
#if QA
            await SetupQA();
#endif
            page.NavigationCompleted+=(o,e)=>{
                if(!e.IsSuccess){
                    if(!ready){ App.Fail(new Exception("加载失败。"+e.WebErrorStatus)); Shutdown(); }
                    return;
                }
                if(ready)return;ready=true;
#if QA
                RunQA();
#endif
            };
            #if !QA
            if(startProjects)await page.AddScriptToExecuteOnDocumentCreatedAsync("window.yunxiInitialRoute='projects'");
#endif
            page.Navigate(Origin);
        }catch(Exception ex){App.Fail(ex);Shutdown();}
    }
}

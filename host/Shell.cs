using System;
using System.Drawing;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Diagnostics;
using System.IO;

partial class Desk {
#if !QA
    const string Marker="YunXi.Desktop.V2.Main";
    const int ActivateMessage=0x8000+327;
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern bool SetProp(IntPtr hwnd,string prop,IntPtr val);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr GetProp(IntPtr hwnd,string prop);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr RemoveProp(IntPtr hwnd,string prop);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr hwnd,int msg,IntPtr wp,IntPtr lp);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out int id);
    [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int id);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("shell32.dll",CharSet=CharSet.Unicode)] static extern int SetCurrentProcessExplicitAppUserModelID(string name);
    delegate bool WindowCallback(IntPtr hwnd, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(WindowCallback callback, IntPtr arg);
    NotifyIcon trayIcon;
    ContextMenuStrip trayMenu;
    bool startProjects,startHidden;
    internal static void RegisterIdentity(){SetCurrentProcessExplicitAppUserModelID("YunXi.Personal.Workbench.V2");}
    internal static bool Recall(int target,string[] args){
        bool found=false;
        EnumWindows(delegate(IntPtr w, IntPtr data){
            int pid;GetWindowThreadProcessId(w,out pid);
            if(pid!=target || GetProp(w,Marker)==IntPtr.Zero)return true;
            AllowSetForegroundWindow(pid);
            found=PostMessage(w,ActivateMessage,new IntPtr(Array.IndexOf(args,"--projects")>=0?1:0),IntPtr.Zero);
            return !found;
        },IntPtr.Zero);
        return found;
    }
    // Let Windows composite minimize / maximize / close. A previously hidden
    // tray window doesn't always get a native entrance, so fade it in once.
    bool effects=true;
    string MotionFlag{get{return Path.Combine(App.Data,"window-motion.flag");}}
    [DllImport("user32.dll")]static extern bool SystemParametersInfo(uint action,uint param,out int value,uint flags);
    void ConfigureMotion(){
        bool enabled=true;
        try{if(File.Exists(MotionFlag))enabled=File.ReadAllText(MotionFlag)!="0";}catch(IOException){}catch(UnauthorizedAccessException){}
        SetMotion(enabled,false);
    }
    void SetMotion(bool enabled,bool persist,bool reduced=false){
        int system;
        effects=enabled && !reduced && (!SystemParametersInfo(0x1042,0,out system,0)||system!=0);
        if(!effects)FinishReveal();
        try{
            int off=effects?0:1;
            DwmSetWindowAttribute(Handle,3,ref off,4);
        }catch(DllNotFoundException){}catch(EntryPointNotFoundException){}
        if(persist)try{
            string value=enabled?"1":"0";
            if(!File.Exists(MotionFlag)||File.ReadAllText(MotionFlag)!=value)File.WriteAllText(MotionFlag,value);
        }catch(IOException){}catch(UnauthorizedAccessException){}
    }
    Timer reveal;
    void FinishReveal(){
        if(reveal==null)return;
        reveal.Stop();reveal.Dispose();reveal=null;
        if(!IsDisposed)Opacity=1;
    }
    void Reveal(){
        if(!effects||WindowState==FormWindowState.Minimized){Show();return;}
        FinishReveal();
        Opacity=.08;Show();
        var watch=Stopwatch.StartNew();
        reveal=new Timer{Interval=12};
        reveal.Tick+=(o,e)=>{
            if(reveal==null||o!=reveal)return;
            double t=watch.Elapsed.TotalMilliseconds/185;
            if(t>=1||!Visible){FinishReveal();return;}
            Opacity=.08+.92*(1-(1-t)*(1-t));
        };
        reveal.Start();
    }
    void OpenDesk(bool projects){
        startHidden=false;
        bool covered=Visible&&WindowState!=FormWindowState.Minimized&&!ContainsFocus;
        if(!Visible)Reveal();
        if(WindowState==FormWindowState.Minimized)SendMessage(Handle,0x112,new IntPtr(0xf120),IntPtr.Zero);
        Activate();SetForegroundWindow(Handle);web.Focus();
        if(covered&&ready&&effects&&!projects)Post(new{@event="uncover"});
        if(projects){
            if(ready)Post(new{ @event="projects"});
            else startProjects=true;
        }
    }
    void SetupShell(string[] args){
        startHidden=Array.IndexOf(args,"--tray")>=0;
        startProjects=Array.IndexOf(args,"--projects")>=0;
        SetProp(Handle,Marker,new IntPtr(1));
        trayMenu=new ContextMenuStrip{ShowImageMargin=false};
        trayMenu.Items.Add("打开云汐工作台",null,(s,e)=>OpenDesk(false));
        trayMenu.Items.Add("项目中心",null,(s,e)=>OpenDesk(true));
        trayMenu.Items.Add("收起到托盘",null,(s,e)=>{FinishReveal();Hide();});
        trayMenu.Items.Add(new ToolStripSeparator());
        trayMenu.Items.Add("保存并退出",null,(s,e)=>{if(!ready)Shutdown();else Close();});
        trayIcon=new NotifyIcon{Icon=Icon,Text="云汐工作台",ContextMenuStrip=trayMenu,Visible=true};
        trayIcon.MouseClick+=(s,e)=>{if(e.Button==MouseButtons.Left)OpenDesk(false);};
        if(startHidden){Opacity=0;Shown+=(s,e)=>{if(startHidden)Hide();Opacity=1;};}
    }
    void TeardownShell(){
        FinishReveal();
        if(IsHandleCreated)RemoveProp(Handle,Marker);
        if(trayIcon!=null){trayIcon.Visible=false;trayIcon.Dispose();trayIcon=null;}
        if(trayMenu!=null)trayMenu.Dispose();
    }
#endif
}

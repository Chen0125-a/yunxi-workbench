using System;
using System.Text;
using System.IO;
using System.Threading;
using System.Diagnostics;
using System.Collections.Concurrent;
using System.Collections.Generic;

// One native child and one UTF-8, newline-delimited pipe. The UI never blocks on a large save.
sealed class StoreService : IDisposable {
    readonly Action<string,bool> reply;
    readonly Process node;
    readonly BlockingCollection<string> writes=new BlockingCollection<string>();
    readonly Thread writer;
    volatile bool stopping;
    int failed;
    public StoreService(Action<string,bool> callback){
        reply=callback;
        string exe=Path.Combine(App.Root,"runtime","node.exe");
        if(!File.Exists(exe))exe=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe");
        string entry=Path.Combine(App.Root,"server","bridge.cjs");
        if(!File.Exists(entry))throw new FileNotFoundException("缺少 server/bridge.cjs。");
        if(!File.Exists(exe))throw new FileNotFoundException("需要本机 Node.js 24。未找到 "+exe);
        var start=new ProcessStartInfo(exe,"\""+entry+"\""){
            WorkingDirectory=App.Root,UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden,
            RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,
            StandardOutputEncoding=App.UTF8,StandardErrorEncoding=App.UTF8
        };
        start.EnvironmentVariables.Remove("NODE_OPTIONS");start.EnvironmentVariables.Remove("NODE_PATH");
#if !QA
        start.EnvironmentVariables.Remove("YUNXI_TEST_ROOT");
#endif
        node=new Process{StartInfo=start};
        node.OutputDataReceived+=(s,e)=>{if(!stopping){if(e.Data==null)Fault();else if(e.Data.Length>0)reply(e.Data,false);}};
        node.ErrorDataReceived+=(s,e)=>{
#if QA
            if(e.Data!=null)try{File.AppendAllText(Path.Combine(App.Output,"node.log"),e.Data+Environment.NewLine,App.UTF8);}catch{}
#endif
        };
        if(!node.Start())throw new InvalidOperationException("本机数据进程未启动。");
        node.BeginOutputReadLine();node.BeginErrorReadLine();
        writer=new Thread(WritePump){IsBackground=true,Name="YunXi.Database"};writer.Start();
    }
    void Fault(){
        if(!stopping&&Interlocked.Exchange(ref failed,1)==0)
            reply("本机数据服务已停止，请保留尚未保存的草稿，再重启云汐。",true);
    }
    void WritePump(){
        try{
            using(var stream=new StreamWriter(node.StandardInput.BaseStream,App.UTF8,16384)){
                stream.NewLine="\n";
                foreach(var line in writes.GetConsumingEnumerable()){stream.WriteLine(line);stream.Flush();}
            }
        }catch{Fault();}
    }
    public void Send(string line){
        if(stopping||Interlocked.CompareExchange(ref failed,0,0)!=0)throw new IOException("数据服务已停止。");
        writes.Add(line);
    }
    public void Dispose(){
        if(stopping)return;
        stopping=true;writes.CompleteAdding();
        try{
            writer.Join(900);
            // EOF ends the bridge after any in-flight synchronous verified copy finishes.
            if(node.WaitForExit(1400))node.WaitForExit();
        }catch(InvalidOperationException){}
        node.Dispose();
    }
}

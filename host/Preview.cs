using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;

partial class Desk {
    static readonly Dictionary<string,string> types=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase){
        {".jpg","image/jpeg"},{".jpeg","image/jpeg"},{".jfif","image/jpeg"},{".png","image/png"},
        {".webp","image/webp"},{".gif","image/gif"},{".bmp","image/bmp"},{".avif","image/avif"},
        {".mp4","video/mp4"},{".m4v","video/mp4"},{".webm","video/webm"}
    };
    static bool LooksLike(FileStream f,string type){
        byte[] b=new byte[20];
        int n=f.Read(b,0,b.Length);f.Position=0;
        if(n<12)return false;
        string prefix=Encoding.ASCII.GetString(b);
        switch(type){
            case "image/jpeg":return b[0]==255&&b[1]==216&&b[2]==255;
            case "image/png":return b[0]==137&&prefix.Substring(1,7)=="PNG\r\n\x1a\n";
            case "image/gif":return prefix.StartsWith("GIF87a")||prefix.StartsWith("GIF89a");
            case "image/webp":return prefix.StartsWith("RIFF")&&prefix.Substring(8,4)=="WEBP";
            case "image/bmp":return prefix.StartsWith("BM");
            case "image/avif":return prefix.Substring(4,8)=="ftypavif"||prefix.Substring(4,8)=="ftypavis";
            case "video/mp4":return prefix.Substring(4,4)=="ftyp";
            case "video/webm":return b[0]==26&&b[1]==69&&b[2]==223&&b[3]==163;
        }
        return false;
    }
    static void RouteResource(CoreWebView2Environment env,CoreWebView2WebResourceRequestedEventArgs e){
        var request=e.Request;
        Uri url;
        if(Uri.TryCreate(request.Uri,UriKind.Absolute,out url)&&url.Scheme==Uri.UriSchemeHttps&&url.IsDefaultPort&&String.IsNullOrEmpty(url.UserInfo)&&request.Method=="GET"){
            if(url.Host=="yunxi.local")return; // Virtual mapping is limited to the ui directory.
            if(url.Host=="media.yunxi.local"&&url.AbsolutePath=="/file"&&url.Query.StartsWith("?p=",StringComparison.Ordinal)&&
               (e.ResourceContext==CoreWebView2WebResourceContext.Image||e.ResourceContext==CoreWebView2WebResourceContext.Media)){
                try{
                    string p=Local(Uri.UnescapeDataString(url.Query.Substring(3))),mime;
                    if(!types.TryGetValue(Path.GetExtension(p),out mime))throw new IOException();
                    if((File.GetAttributes(p)&(FileAttributes.Directory|FileAttributes.ReparsePoint))!=0)throw new IOException();
                    var stream=new FileStream(p,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete);
                    try{
                        if(!LooksLike(stream,mime))throw new IOException();
                        long size=stream.Length,from=0,to=size-1;
                        bool partial=request.Headers.Contains("Range");
                        if(partial){
                            string req=request.Headers.GetHeader("Range");
                            if(!req.StartsWith("bytes=",StringComparison.OrdinalIgnoreCase))throw new IOException();
                            string[] span=req.Substring(6).Split('-');
                            if(span.Length!=2)throw new IOException();
                            if(span[0].Length==0)from=Math.Max(0,size-Int64.Parse(span[1]));
                            else{
                                from=Int64.Parse(span[0]);
                                if(span[1].Length>0)to=Math.Min(Int64.Parse(span[1]),to);
                            }
                            if(from>to||from<0){
                                e.Response=env.CreateWebResourceResponse(new MemoryStream(),416,"Range Not Satisfiable","Content-Range: bytes */"+size);
                                return;
                            }
                        }
                        string headers="Content-Type: "+mime+"\r\nContent-Length: "+(to-from+1)+"\r\nAccept-Ranges: bytes\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nAccess-Control-Allow-Origin: https://yunxi.local";
                        if(partial)headers+="\r\nContent-Range: bytes "+from+"-"+to+"/"+size;
                        var body=new RegionStream(stream,from,to-from+1);
                        e.Response=env.CreateWebResourceResponse(body,partial?206:200,partial?"Partial Content":"OK",headers);
                        stream=null;
                        return;
                    }finally{if(stream!=null)stream.Dispose();}
                }catch(Exception){}
            }
        }
        e.Response=env.CreateWebResourceResponse(new MemoryStream(),404,"Not Found","Content-Type: text/plain\r\nCache-Control: no-store");
    }
    // WebView2 reads on its own worker thread. Never bring a whole video into the UI process.
    sealed class RegionStream:Stream{
        readonly FileStream src;
        readonly long begin,count;
        internal RegionStream(FileStream f,long offset,long size){ src=f;begin=offset;count=size;src.Position=offset; }
        public override long Position{get{return src.Position-begin;}set{if(value<0||value>count)throw new IOException();src.Position=begin+value;}}
        public override long Length{get{return count;}}
        public override int Read(byte[] buffer,int offset,int requested){return src.Read(buffer,offset,(int)Math.Min((long)requested,count-Position));}
        public override long Seek(long offset,SeekOrigin basis){
            Position=(basis==SeekOrigin.Begin?0:basis==SeekOrigin.Current?Position:count)+offset;return Position;
        }
        public override bool CanRead{get{return true;}}
        public override bool CanWrite{get{return false;}}
        public override bool CanSeek{get{return true;}}
        public override void SetLength(long v){throw new NotSupportedException();}
        public override void Write(byte[] buf,int start,int n){throw new NotSupportedException();}
        public override void Flush(){}
        protected override void Dispose(bool d){if(d)src.Dispose();base.Dispose(d);}
    }
}

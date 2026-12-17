using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Security.Cryptography;

// The web layer normalizes supported image formats to PNG before invoking this
// operation. No file names or destination paths are accepted from the renderer.
partial class Desk {
    const int PasteMaxBytes=4*1024*1024;
    static uint PasteUInt(byte[] b,int i){
        return ((uint)b[i]<<24)|((uint)b[i+1]<<16)|((uint)b[i+2]<<8)|b[i+3];
    }
    static void CheckPasteHeader(byte[] b){
        if(b.Length<45||b.Length>PasteMaxBytes||PasteUInt(b,0)!=0x89504e47u||
           PasteUInt(b,4)!=0x0d0a1a0au||PasteUInt(b,8)!=13||PasteUInt(b,12)!=0x49484452u||
           b[24]!=8||(b[25]!=6&&b[25]!=2)||b[26]!=0||b[27]!=0||b[28]!=0)
            throw new InvalidDataException("粘贴数据不是有效的 PNG 图像。");
        uint w=PasteUInt(b,16),h=PasteUInt(b,20);
        if(w==0||h==0||w>3072||h>3072||(long)w*h>5*1024*1024)
            throw new InvalidDataException("粘贴图片分辨率超过限制。");
        // Avoid decoding animation or compressed text/profile payloads.
        bool pixels=false;
        for(int i=33;i<=b.Length-12;){
            uint len=PasteUInt(b,i),tag=PasteUInt(b,i+4);
            if(len>b.Length-12-i)break;
            if(tag==0x49444154u)pixels=true;
            else if(tag==0x49454e44u&&len==0&&i+12==b.Length&&pixels)return;
            else if(tag!=0x73524742u&&tag!=0x70485973u&&tag!=0x67414d41u&&tag!=0x6348524du)
                throw new InvalidDataException("图片包含不支持的附加数据。");
            i+=12+(int)len;
        }
        throw new InvalidDataException("图片数据不完整，请重新复制。");
    }
    static string PasteHash(Stream stream){
        using(var h=SHA256.Create())
            return BitConverter.ToString(h.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
    }
    static void CheckPastePath(string path){
        if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)
            throw new IOException("便签附件位置不能是目录联接或符号链接。");
    }
    static readonly object PasteLock=new object();
    object SaveClipboardPicture(string data){
        if(String.IsNullOrEmpty(data)||data.Length>((PasteMaxBytes+2)/3)*4||data.Length%4!=0||
           data.IndexOfAny(new char[]{' ','\r','\n','\t',':',','})>=0)
            throw new InvalidDataException("图片编码无效或超过大小限制。");
        byte[] bytes;
        try{bytes=Convert.FromBase64String(data);}
        catch(FormatException){throw new InvalidDataException("图片编码无效。");}
        CheckPasteHeader(bytes);
        using(var png=new MemoryStream()){
            try{
                using(var input=new MemoryStream(bytes,false))
                using(var image=System.Drawing.Image.FromStream(input,false,true)){
                    if(image.RawFormat.Guid!=ImageFormat.Png.Guid||image.Width!=PasteUInt(bytes,16)||image.Height!=PasteUInt(bytes,20))
                        throw new InvalidDataException("图片尺寸或格式不匹配。");
                    using(var clean=new Bitmap(image.Width,image.Height,PixelFormat.Format32bppArgb)){
                        using(var painter=Graphics.FromImage(clean)){
                            painter.CompositingMode=CompositingMode.SourceCopy;
                            painter.DrawImageUnscaled(image,0,0);
                        }
                        clean.Save(png,ImageFormat.Png);
                    }
                }
            }catch(ArgumentException){throw new InvalidDataException("无法解码图片，请重新复制。");}
             catch(OutOfMemoryException){throw new InvalidDataException("图片损坏或内存不足。");}
            if(png.Length==0||png.Length>8*1024*1024)
                throw new InvalidDataException("图片重新编码后过大，请裁剪后再试。");
            png.Position=0;
            string hash=PasteHash(png);
            string root=App.Root;
#if QA
            var tests=Environment.GetEnvironmentVariable("YUNXI_TEST_ROOT");
            if(String.IsNullOrWhiteSpace(tests))throw new IOException("未设置测试目录。");
            root=Path.GetFullPath(tests);
#endif
            lock(PasteLock){
                string store=Path.Combine(root,"数据"),folder=Path.Combine(store,"便签附件");
                Directory.CreateDirectory(store);CheckPastePath(store);
                Directory.CreateDirectory(folder);CheckPastePath(folder);
                string path=Path.Combine(folder,hash+".png");
                if(File.Exists(path)){
                    CheckPastePath(path);
                    using(var old=File.OpenRead(path)){
                        if(old.Length!=png.Length||PasteHash(old)!=hash)
                            throw new IOException("已有同名附件内容不同，未覆盖原文件。");
                    }
                }else{
                    using(var output=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                        png.WriteTo(output);output.Flush(true);
                    }
                }
                return path;
            }
        }
    }
}

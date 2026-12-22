using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

// Only accepts PDF bytes from the bundled page. Paths and arguments are host-controlled.
sealed class Omr {
    const string Url="https://github.com/Audiveris/audiveris/releases/download/5.11.0/Audiveris-5.11.0-windowsConsole-x86_64.msi";
    const string Digest="5f1b4e96a12c53c7da426814b76e599363c4181e291855996e0a6878dda95f71";
#if VERIFY
    static readonly string Home=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"work","ear-test","verify OMR");
#else
    static readonly string Home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MUSE-Solfege","OMR");
#endif
    static readonly string Installed=Path.Combine(Home,"5.11.0");
    static string Engine(){
#if VERIFY
        if(Environment.GetEnvironmentVariable("MUSE_TEST_DOWNLOAD")=="1"){
            var local=Path.Combine(Installed,"Audiveris","Audiveris.exe");
            return File.Exists(local)?local:null;
        }
#endif
        foreach(string root in new[]{Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"tools"),Installed,Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles)}){
            var file=Path.Combine(root,"Audiveris","Audiveris.exe");
            if(File.Exists(file))return file;
        }
        return null;
    }
    CancellationTokenSource current;
    public void Cancel(){if(current!=null)current.Cancel();}
    static void Cleanup(string dir){
        try{if(Directory.Exists(dir))Directory.Delete(dir,true);}catch(IOException){}catch(UnauthorizedAccessException){}
    }
    static void Install(string temp,CancellationToken ct,IProgress<string> progress){
        var msi=Path.Combine(temp,"omr.msi");
        ServicePointManager.SecurityProtocol|=SecurityProtocolType.Tls12;
        const long size=85062430;
        var request=(HttpWebRequest)WebRequest.Create(Url);
        request.UserAgent="MUSE-Solfege/2.4";
        request.Timeout=45000;request.ReadWriteTimeout=45000;
        using(ct.Register(request.Abort))
        using(var response=request.GetResponse())
        using(var stream=response.GetResponseStream())
        using(var file=File.Create(msi)){
            var clock=Stopwatch.StartNew();
            long received=0;
            var buffer=new byte[65536];
            int read;
            while((read=stream.Read(buffer,0,buffer.Length))>0){
                ct.ThrowIfCancellationRequested();
                received+=read;
                if(received>size)throw new InvalidDataException("组件大小异常。");
                file.Write(buffer,0,read);
                if(received==read||clock.ElapsedMilliseconds>=120||received==size){
                    progress.Report("omr:progress:"+received+":"+size);clock.Restart();
                }
            }
            if(received!=size)throw new InvalidDataException("下载不完整，请重试。");
        }
        ct.ThrowIfCancellationRequested();
        progress.Report("omr:verify");
        using(var file=File.OpenRead(msi))using(var sha=SHA256.Create()){
            if(BitConverter.ToString(sha.ComputeHash(file)).Replace("-","").ToLowerInvariant()!=Digest)
                throw new InvalidDataException("组件校验失败，已停止。");
        }
        var dest=Path.Combine(temp,"extract");
        ct.ThrowIfCancellationRequested();
        progress.Report("omr:extract");
        var info=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"msiexec.exe"),
            "/a \""+msi+"\" /qn TARGETDIR=\""+dest+"\""){UseShellExecute=false,CreateNoWindow=true};
        using(var process=Process.Start(info)){
            process.WaitForExit();
            if(process.ExitCode!=0)throw new IOException("组件解压失败，请检查磁盘或安装官方 Audiveris。");
        }
        if(!File.Exists(Path.Combine(dest,"Audiveris","Audiveris.exe")))throw new IOException("未发现识谱组件。");
        Directory.Move(Path.Combine(dest,"Audiveris"),Path.Combine(Directory.CreateDirectory(Installed).FullName,"Audiveris"));
    }
    static string[] ConvertPdf(string temp,string data,CancellationToken ct){
        var exe=Engine();
        if(exe==null)throw new IOException("请先下载识谱组件。");
        if(data.Length>68*1024*1024)throw new IOException("PDF 超过 50 MB，请拆分后导入。");
        var pdf=Convert.FromBase64String(data);
        if(pdf.Length<5||System.Text.Encoding.ASCII.GetString(pdf,0,5)!="%PDF-")throw new IOException("不是有效的 PDF 文件。");
        var input=Path.Combine(temp,"score.pdf");
        File.WriteAllBytes(input,pdf);
        var args="-batch -export -output \""+temp+"\" -- \""+input+"\"";
        // Run the private JVM directly so cancelling also terminates recognition.
        var root=Path.GetDirectoryName(exe);
        var java=Path.Combine(root,"runtime","bin","java.exe");
        if(File.Exists(java)&&File.Exists(Path.Combine(root,"app","audiveris.jar"))){
            args="-Djpackage.app-version=5.11.0 --add-exports=java.desktop/sun.awt.image=ALL-UNNAMED --enable-native-access=ALL-UNNAMED -Dfile.encoding=UTF-8 -Xmx4G -cp \""+
              Path.Combine(root,"app","*")+"\" Audiveris "+args;
            exe=java;
        }
        var info=new ProcessStartInfo(exe,args){
            UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=temp
        };
        // Keep source paths, score files and logs private to this job.
        info.EnvironmentVariables["APPDATA"]=temp;
        info.EnvironmentVariables["LOCALAPPDATA"]=temp;
        info.EnvironmentVariables["TEMP"]=temp;
        info.EnvironmentVariables["TMP"]=temp;
        info.EnvironmentVariables["JAVA_TOOL_OPTIONS"]="\"-Duser.home="+temp+"\"";
        using(var process=Process.Start(info)){
            var start=Stopwatch.StartNew();
            while(!process.WaitForExit(250)){
                if(!ct.IsCancellationRequested&&start.Elapsed.TotalMinutes<20)continue;
                try{process.Kill();process.WaitForExit();}catch(InvalidOperationException){}
                ct.ThrowIfCancellationRequested();
                throw new IOException("识别超时，请分成较短的 PDF 重试。");
            }
            if(process.ExitCode!=0)throw new IOException("未能完整识别。请裁去封面、空白页，换用清晰的印刷五线谱或分段导入。");
        }
        var files=Directory.EnumerateFiles(temp,"*.*",SearchOption.AllDirectories)
          .Where(p=>p.EndsWith(".mxl",StringComparison.OrdinalIgnoreCase)||p.EndsWith(".musicxml",StringComparison.OrdinalIgnoreCase))
          .OrderBy(p=>p).ToArray();
        if(files.Length==0||files.Sum(f=>new FileInfo(f).Length)>32*1024*1024)throw new IOException("未获得可用曲谱，请尝试更短或更清晰的乐谱。");
        return files.Select(f=>Convert.ToBase64String(File.ReadAllBytes(f))).ToArray();
    }
    public async void Handle(string action,CoreWebView2 core){
        if(action=="omr:check"){core.PostWebMessageAsString(Engine()!=null?"omr:ready":"omr:missing");return;}
        if(action=="omr:cancel"){Cancel();return;}
        if(current!=null||!(action.StartsWith("omr:pdf:")||action=="omr:install"))return;
        current=new CancellationTokenSource();
        var token=current.Token;
        var dir=Path.Combine(Home,Guid.NewGuid().ToString("N"));
        string reply;
        try{
            Directory.CreateDirectory(dir);
            if(action=="omr:install"){
                var progress=new Progress<string>(msg=>{
                    try{if(!token.IsCancellationRequested)core.PostWebMessageAsString(msg);}
                    catch(InvalidOperationException){}catch(System.Runtime.InteropServices.COMException){}
                });
                if(Engine()==null)await Task.Run(()=>Install(dir,token,progress));
                reply="omr:ready";
            }else{
                var files=await Task.Run(()=>ConvertPdf(dir,action.Substring(8),token));
                token.ThrowIfCancellationRequested();
                reply="omr:done:"+String.Join(",",files);
            }
        }catch(Exception e){
            bool install=action=="omr:install";
            reply="omr:error:"+(token.IsCancellationRequested?(install?"已取消下载。":"已取消 PDF 识别。"):
               install?"下载或解压失败，请检查 GitHub 连接后重试。"+e.Message:e.Message);
        }
        finally{current.Dispose();current=null;}
        await Task.Run(()=>Cleanup(dir));
        try{core.PostWebMessageAsString(reply);}catch(InvalidOperationException){}catch(System.Runtime.InteropServices.COMException){}
    }
}


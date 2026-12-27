using System;
using System.IO;
using System.Reflection;
using System.Drawing;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly: AssemblyTitle("拾谱 · 合唱视唱练耳")]
[assembly: AssemblyProduct("拾谱 MUSE")]
[assembly: AssemblyVersion("2.7.0.0")]
class Launcher {
    public static readonly string Folder=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"solfege");
    public static readonly string Runtime=Path.Combine(Folder,"runtime");
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr mode);
    [STAThread] static void Main() {
        try {
            try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch(EntryPointNotFoundException){}
            AppDomain.CurrentDomain.AssemblyResolve+=(sender,e)=>{
                var name=new AssemblyName(e.Name).Name;
                if(name!="Microsoft.Web.WebView2.Core"&&name!="Microsoft.Web.WebView2.WinForms")return null;
                return Assembly.LoadFrom(Path.Combine(Runtime,name+".dll"));
            };
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Run();
        } catch(Exception ex) { MessageBox.Show(ex.Message+"\n请完整解压文件夹，也可用 Edge 打开 solfege/index.html。","拾谱"); }
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Run(){ Application.Run(new PracticeWindow()); }
}
class PracticeWindow : Form {
    const string Page="https://muse-solfege.example/index.html";
    readonly WebView2 web=new WebView2();
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h,int m,IntPtr w,IntPtr l);
    [DllImport("user32.dll")] static extern int GetDoubleClickTime();
    long lastDrag;
    public PracticeWindow(){
        Text="拾谱 · 合唱视唱练耳 2.7";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        FormBorderStyle=FormBorderStyle.None;
        StartPosition=FormStartPosition.CenterScreen;
        var area=Screen.FromPoint(Cursor.Position).WorkingArea;
        float scale;using(var g=Graphics.FromHwnd(IntPtr.Zero)){scale=g.DpiX/96f;}
        MinimumSize=new Size(Math.Min(area.Width,740),Math.Min(area.Height,490));
        Size=new Size(Math.Min(area.Width,(int)(1260*scale)),Math.Min(area.Height,(int)(880*scale)));
        BackColor=Color.FromArgb(231,230,227);web.DefaultBackgroundColor=BackColor;
        web.Dock=DockStyle.Fill;Controls.Add(web);
    }
    protected override async void OnShown(EventArgs args){
        base.OnShown(args);
        try{
            if(!File.Exists(Path.Combine(Launcher.Folder,"index.html")))throw new IOException("缺少 solfege/index.html");
            CoreWebView2Environment.SetLoaderDllFolderPath(Launcher.Runtime);
            string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MUSE-Solfege","WebView2");
            var options=new CoreWebView2EnvironmentOptions();
#if VERIFY
            profile=Path.Combine(Launcher.Folder,"..","work","ear-test","testprofile");
            options.AdditionalBrowserArguments="--use-fake-device-for-media-stream --use-fake-ui-for-media-stream";
#endif
            var env=await CoreWebView2Environment.CreateAsync(null,profile,options);
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("muse-solfege.example",Launcher.Folder,CoreWebView2HostResourceAccessKind.DenyCors);
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.NavigationStarting+=(s,e)=>{if(e.Uri!=Page)e.Cancel=true;};
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            var omr=new Omr(); FormClosing+=(s,e)=>omr.Cancel();
            core.WebMessageReceived+=(s,e)=>{
                if(e.Source!=Page)return;
                string action=e.TryGetWebMessageAsString();
                if(action=="source"){try{System.Diagnostics.Process.Start("https://github.com/MrNobodyWu4644/MUSE-Solfege");}catch{}return;}
                if(action.StartsWith("omr:")){omr.Handle(action,core);return;}
                if(action=="close"){BeginInvoke(new Action(Close));return;}
                if(action=="min")WindowState=FormWindowState.Minimized;
                if(action=="max"){Toggle();return;}
                if(action=="drag"){
                    long now=DateTime.UtcNow.Ticks/10000;
                    if(now-lastDrag<GetDoubleClickTime()){lastDrag=0;Toggle();return;}
                    lastDrag=now;
                    if(WindowState==FormWindowState.Maximized)return;
                    ReleaseCapture();SendMessage(Handle,0x112,(IntPtr)0xF012,IntPtr.Zero);
                }
                int side;
                if(action.StartsWith("edge:")&&int.TryParse(action.Substring(5),out side)&&side>=1&&side<=8&&WindowState==FormWindowState.Normal){
                    ReleaseCapture();SendMessage(Handle,0x112,(IntPtr)(0xF000+side),IntPtr.Zero);
                }
            };
            Resize+=(s,e)=>{if(!web.IsDisposed&&WindowState!=FormWindowState.Minimized)core.PostWebMessageAsString(WindowState==FormWindowState.Maximized?"max":"normal");};
#if VERIFY
            core.NavigationCompleted+=async(s,e)=>{await Verify.Run(this,core);};
#endif
            core.Navigate(Page);
        }catch(Exception e){
#if VERIFY
            File.WriteAllText("work/ear-test/native.log",e.ToString());
#else
            MessageBox.Show("无法启动拾谱。请检查 WebView2 运行时和 solfege 文件夹。\n"+e.Message+"\n也可用 Edge 打开 solfege/index.html。","拾谱");
#endif
            Close();
        }
    }
    void Toggle(){
        if(WindowState==FormWindowState.Maximized)WindowState=FormWindowState.Normal;
        else{
            var screen=Screen.FromControl(this);
            MaximizedBounds=new Rectangle(screen.WorkingArea.X-screen.Bounds.X,screen.WorkingArea.Y-screen.Bounds.Y,screen.WorkingArea.Width,screen.WorkingArea.Height);
            WindowState=FormWindowState.Maximized;
        }
    }
}


using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using System.Windows.Forms;
class Verify {
  static string log="work/ear-test/native.log";
  static async Task Check(CoreWebView2 core,string js){
    File.AppendAllText(log,await core.ExecuteScriptAsync(js)+"\n");
  }
  public static async Task Run(Form f,CoreWebView2 core){
    try{
      File.WriteAllText(log,f.FormBorderStyle.ToString()+"\n");
      await Task.Delay(400);
      if(Environment.GetEnvironmentVariable("MUSE_TEST_DOWNLOAD")=="1"){
        await Check(core,"tabs[5].click();$('installOmr').click();$('downloadStage').innerText");
        bool snapshot=false;
        for(int i=0;i<360;i++){
          await Task.Delay(500);
          var stage=await core.ExecuteScriptAsync("[$('downloadStage').textContent,$('downloadSize').innerText,$('importInfo').innerText]");
          File.AppendAllText(log,stage+"\n");
          if(!snapshot&&stage.Contains("MB")){
            using(var fs=File.Create("work/ear-test/download.png"))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,fs);
            snapshot=true;
          }
          if(stage.Contains("已就绪")||stage.Contains("失败"))break;
        }
      }
      if(File.Exists("work/test.pdf")){
        string data=Convert.ToBase64String(File.ReadAllBytes("work/test.pdf"));
        await Check(core,"tabs[5].click();$('pdfInfo').innerText");
        await Check(core,"(()=>{const d=new DataTransfer();d.items.add(new File([Uint8Array.from(atob('"+data+"'),c=>c.charCodeAt(0))],'测试五线谱.pdf',{type:'application/pdf'}));$('fileScore').files=d.files;$('fileScore').dispatchEvent(new Event('change'));return $('importInfo').innerText})()");
        for(int i=0;i<120;i++){
          await Task.Delay(500);
          if(await core.ExecuteScriptAsync("Book.opened()||$('importInfo').classList.contains('warn')")=="true")break;
        }
        await Check(core,"[$('importInfo').innerText,$('title').innerText,ex.music?.bars.length,ex.music?.tracks[0].notes.length,drawn.length]");
        using(var fs=File.Create("work/ear-test/pdf-native.png"))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,fs);
        await Check(core,"tabs[0].click();'return'");
      }
      await Check(core,"[location.href,document.body.className,document.querySelectorAll('.windowControls button').length,document.querySelectorAll('#score svg').length]");
      await Check(core,"$('devices').click();$('scan').click();'scan'");
      await Task.Delay(1600);
      await Check(core,"[$('deviceStatus').innerText,$('input').innerText,$('output').innerText,!!scanStream]");
      await Check(core,"$('input').selectedIndex=2;$('input').onchange();$('output').selectedIndex=2;$('output').onchange();'switch'");
      await Task.Delay(600);
      await Check(core,"$('testIn').click();'test'");
      await Task.Delay(1000);
      await Check(core,"[recordStream?.getAudioTracks()[0]?.label,recordStream?.getAudioTracks()[0]?.getSettings().deviceId===device.input,device.output.length,audio.sinkId===device.output]");
      using(var fs=File.Create("work/ear-test/native.png"))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,fs);
      await Task.Delay(3500);
      await Check(core,"[$('deviceStatus').innerText,testData?.duration]");
      await Check(core,"$('closeAudio').click();$('winmax').click();'max'");
      await Task.Delay(400);
      File.AppendAllText(log,f.WindowState.ToString()+"\n");
      await Check(core,"$('winmax').click();'restore'");
      await Task.Delay(450);
      File.AppendAllText(log,f.WindowState.ToString()+"\n");
      await Check(core,"tabs[4].click();$('signature').value='8';$('signature').onchange();$('pitched').click();$('names').checked=true;render();[mode,ex.combined,ex.meters,drawn.length,ex.notes.length]");
      await Task.Delay(250);
      using(var fs=File.Create("work/ear-test/rh-native.png"))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,fs);
      await Check(core,"tabs[0].click();'return'");
      using(var fs=File.Create("work/ear-test/title.png"))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,fs);
    }catch(Exception e){File.AppendAllText(log,e.ToString());}
    f.Close();
  }
}

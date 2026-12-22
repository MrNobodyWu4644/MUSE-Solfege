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

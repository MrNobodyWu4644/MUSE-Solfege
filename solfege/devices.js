'use strict';
const panel=$('audioPanel'), device=read('devices')||{input:'',output:''};
let recording,recordStream,recordTimer,levelTimer,testData,testPlayer,session=0,scanId=0;
const tell=s=>$('deviceStatus').textContent=s;
const release=s=>s?.getTracks().forEach(t=>t.stop());
async function routeOutput(){
  const id=device.output||'';
  if(!audio.setSinkId||audio.sinkId===id)return;
  try{await audio.setSinkId(id)}
  catch{
    await audio.setSinkId('');
    device.output='';$('output').value='';save('devices',device);
    tell('该输出不可用，已切换到系统默认设备。')
  }
}
async function openInput(){
  const constraints={echoCancellation:false,noiseSuppression:false,autoGainControl:false};
  if(device.input)constraints.deviceId={exact:device.input};
  return navigator.mediaDevices.getUserMedia({audio:constraints})
}
let scanStream,scanGeneration=0;
async function listDevices(announce=false){
  const ticket=++scanId;
  try{
    const devices=await navigator.mediaDevices.enumerateDevices();
    if(ticket!==scanId||!panel.open)return;
    const counts=[];
    for(const kind of ['input','output']){
      const list=devices.filter(d=>d.kind==='audio'+kind&&d.deviceId&&!['default','communications'].includes(d.deviceId));
      const el=$(kind);
      counts.push(list.length);
      if(!list.length&&!announce&&el.options.length>1&&!stream&&!recordStream)continue;
      el.replaceChildren(new Option('系统默认设备',''),...list.map((d,i)=>new Option(d.label||('设备 '+(i+1)),d.deviceId)));
      if(device[kind]&&!list.some(d=>d.deviceId===device[kind])){
        el.add(new Option('上次设备 · 请授权或重新选择',device[kind]))
      }
      el.value=device[kind]||'';
    }
    $('output').disabled=!AudioContext.prototype.setSinkId;
    if($('output').disabled)tell('当前环境只支持系统默认输出，请使用新版 WebView2。');
    else if(announce){
      tell(counts.every(n=>n>0)?'已识别 '+counts[0]+' 个输入、'+counts[1]+' 个输出。请选择设备并测试。':
        '可选输入 '+counts[0]+' 个，输出 '+counts[1]+' 个。未列出设备的下拉框只能用系统默认，请检查麦克风权限或重新连接设备。')
    }else if(!counts.some(Boolean)&&$('input').options.length===1)tell('目前只读到系统默认设备。请点击「授权并刷新设备」。')
  }catch{tell('未能读取设备，请检查系统音频设置和麦克风权限。')}
}
$('devices').onclick=()=>{
  if(isPlaying)stop();
  panel.showModal();listDevices();
  tell('可播放测试音，或试录一段歌声。')
};
$('scan').onclick=async()=>{
  const gen=++scanGeneration;
  $('scan').disabled=$('testIn').disabled=true;
  tell('正在读取音频设备…');
  let s;
  try{
    if(!stream)s=await navigator.mediaDevices.getUserMedia({audio:true});
    if(gen!==scanGeneration||!panel.open)return;
    scanStream=s;
    await listDevices(true);
  }catch(e){if(gen===scanGeneration)tell(e.name==='NotAllowedError'?'没有获得麦克风权限，请允许拾谱访问麦克风。':'无法打开麦克风，请检查设备连接或是否被其他应用独占。')}
  finally{
    release(s);
    if(gen===scanGeneration){
      scanStream=null;
      $('scan').disabled=$('testIn').disabled=false
    }
  }
};
navigator.mediaDevices?.addEventListener('devicechange',()=>{if(panel.open&&!$('scan').disabled)listDevices()});
function silence(){
  if(testPlayer){testPlayer.disconnect();testPlayer=null}
}
function resetTest(){
  session++;silence();
  clearTimeout(recordTimer);clearInterval(levelTimer);
  if(recording?.state==='recording')recording.stop();
  release(recordStream);recordStream=null;recording=null;testData=null;
  $('level').style.width='0%';$('replay').disabled=true;
  $('testIn').disabled=$('testOut').disabled=$('scan').disabled=false;
  $('testIn').textContent='试录 4 秒';
}
$('input').onchange=async()=>{
  resetTest();
  device.input=$('input').value;save('devices',device);
  if(stream){micOff();await $('mic').onclick();tell(stream?'练唱麦克风已切换。':'无法使用这个输入，请重新选择。')}
  else tell('输入已选择，点击试录检查声音。')
};
$('output').onchange=async()=>{
  silence();device.output=$('output').value;save('devices',device);
  tell('输出已选择，点击播放测试音确认。');
  try{await sound()}catch{tell('无法切换输出，请检查耳机或扬声器。')}
};
$('testOut').onclick=async()=>{
  try{
    silence();await sound();if(!panel.open)return;
    testPlayer=audio.createGain();testPlayer.connect(audio.destination);
    const t=audio.currentTime+.03;
    [261.626,329.628,391.995].forEach((hz,i)=>{
      const oscillator=audio.createOscillator(),amp=audio.createGain(),start=t+i*.33;
      oscillator.frequency.value=hz;oscillator.connect(amp);amp.connect(testPlayer);
      amp.gain.setValueAtTime(0,start);amp.gain.linearRampToValueAtTime(.16,start+.025);amp.gain.exponentialRampToValueAtTime(.0001,start+.32);
      oscillator.start(start);oscillator.stop(start+.33)
    })
  }catch{tell('播放失败，请重新选择输出设备。')}
};
$('testIn').onclick=async()=>{
  resetTest();const token=session;
  $('testIn').disabled=$('testOut').disabled=$('scan').disabled=true;
  tell('正在连接麦克风…');
  try{
    await sound();if(token!==session)return;
    const input=stream?stream.clone():await openInput();
    if(token!==session){release(input);return}
    recordStream=input;listDevices();
    const source=audio.createMediaStreamSource(input),meter=audio.createAnalyser();
    source.connect(meter);meter.fftSize=2048;
    const samples=new Float32Array(meter.fftSize),chunks=[];
    const recorder=recording=new MediaRecorder(input);
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    recorder.onstop=async()=>{
      source.disconnect();release(input);
      if(token!==session)return;
      clearInterval(levelTimer);$('level').style.width='0%';
      try{
        const decoded=await audio.decodeAudioData(await new Blob(chunks,{type:recorder.mimeType}).arrayBuffer());
        if(token!==session)return;
        testData=decoded;$('replay').disabled=false;
        tell(peak>.003?'试录完成。点击回听，检查声音是否清楚。':'输入音量很低，请检查输入设备或麦克风音量。')
      }catch{if(token===session)tell('无法解码试录，请重新试录。')}
      finally{
        if(token===session){
          $('testIn').textContent='重新试录';$('testIn').disabled=$('testOut').disabled=$('scan').disabled=false;
        }
      }
    };
    let peak=0;recorder.start();const start=performance.now();
    tell('正在试录，请唱一个长音…');
    levelTimer=setInterval(()=>{
      meter.getFloatTimeDomainData(samples);
      const rms=Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length);
      peak=Math.max(peak,rms);$('level').style.width=Math.min(100,Math.sqrt(rms)*180)+'%';
      $('testIn').textContent='试录中 '+Math.max(1,Math.ceil(4-(performance.now()-start)/1000))+' 秒'
    },60);
    recordTimer=setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},4000);
  }catch{if(token===session){resetTest();tell('试录失败，请检查设备与权限，或重新选择输入。')}}
};
$('replay').onclick=async()=>{
  try{
    silence();await sound();if(!testData)return;
    testPlayer=audio.createBufferSource();testPlayer.buffer=testData;
    testPlayer.connect(audio.destination);testPlayer.start()
  }catch{tell('回听失败，请重新选择输出。')}
};
$('closeAudio').onclick=()=>panel.close();
panel.addEventListener('close',()=>{scanId++;scanGeneration++;release(scanStream);scanStream=null;resetTest()});
window.addEventListener('pagehide',resetTest);

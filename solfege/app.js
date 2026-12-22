'use strict';
const $=id=>document.getElementById(id),tabs=[...$('tabs').children];
const dateKey=()=>new Date().toLocaleDateString();
function read(k){try{return JSON.parse(localStorage.getItem('muse2.'+k))}catch{return null}}
function save(k,v){try{localStorage.setItem('muse2.'+k,JSON.stringify(v))}catch{}}
const prefs=read('prefs')||{},daily=read('today')||{};
let mode=prefs.mode||0,ex,answered=false,reviewing=false,active=-1,drawn=[],isPlaying=false,heard=false;
let audio,bus,timers=[],version=0,stream,analyser,buffer,goal=null,results=[],micTimer,singing=false;
const pad=n=>String(n).padStart(2,'0');
let manual=false,lastTick=performance.now(),counting=false;
function tick(){
  const now=new Date(),stamp=performance.now(),day=dateKey();
  const changed=day!==daily.date;
  let delta=Math.max(0,stamp-lastTick);
  if(changed){
    Object.assign(daily,{date:day,done:[],seconds:0,ms:0,miss:[]});
    delta=Math.min(delta,now.getTime()-new Date(now).setHours(0,0,0,0));
  }
  if(daily.ms==null)daily.ms=(daily.seconds||0)*1000;
  if(counting)daily.ms+=delta;
  lastTick=stamp;
  counting=(isPlaying||manual)&&!document.hidden;
  const t=Math.floor(daily.ms/1000);
  $('localTime').textContent=pad(now.getHours())+':'+pad(now.getMinutes());
  $('elapsed').textContent=[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(pad).join(':');
  if(changed||daily.seconds!==t){
    daily.seconds=t;
    stats();
  }
}
function stats(){
  $('count').textContent=daily.done.length;
  $('bad').textContent=daily.miss.length;
  $('review').disabled=!daily.miss.length;
  $('reviewText').textContent=daily.miss.length?'从最近标记或答错的题目重新开始。':'点「再练一次」可将当前题目加入复习。';
  save('today',daily)
}
tick();stats();setInterval(tick,500);
function setManual(on){
  manual=on;tick();
  $('manual').textContent=manual?'结束自主计时':'开始自主计时';
  $('manual').setAttribute('aria-pressed',String(manual));
  save('today',daily);
}
$('manual').onclick=()=>setManual(!manual);
document.addEventListener('visibilitychange',()=>{tick();save('today',daily)});
function mark(ok){
  tick();
  if(!daily.done.includes(ex.id))daily.done.push(ex.id);
  daily.miss=daily.miss.filter(x=>x.id!==ex.id);
  if(!ok)daily.miss.unshift(ex);
  stats()
}
const types=[['基础 · 二度至纯四度','全部音程',...sizes.map(i=>intervals[i])],['级进与小跳','跳进与八分音符'],['随机近关系转调','转向属调','转向下属调']];
const settings=['part','tonic','dir','speed','names','beat','harm'];
function options(id,arr){$(id).replaceChildren(...arr.map((v,i)=>new Option(v,i)))}
const keyName=k=>keys[k].replace('b','♭').replace('#','♯')+' 大调';
const allKeys=Array.from({length:12},(_,i)=>i-1);
const bags={common:[],all:[]};
function nextKey(value,last){
  if(!Object.hasOwn(bags,value))return Number(value)+1;
  const bag=bags[value];
  if(!bag.length)bag.push(...(value==='all'?allKeys:allKeys.slice(2,9)));
  const k=pick(bag.length>1?bag.filter(n=>n!==last):bag);
  bag.splice(bag.indexOf(k),1);
  return k
}
const fixed=document.createElement('optgroup');fixed.label='固定调性';
fixed.append(...allKeys.map(k=>new Option(keyName(k),k-1)));
$('tonic').replaceChildren(new Option('随机 · 常用 7 调','common'),new Option('随机 · 全部 12 调','all'),fixed);
$('tonic').value='3';
for(let id of settings)if(prefs[id]!=null)$(id)[$(id).type==='checkbox'?'checked':'value']=prefs[id];
function config(){
  tabs.forEach((b,i)=>b.classList.toggle('active',i===mode));
  Book.configure(mode===5);
  $('classroom').hidden=mode!==6;
  if(mode===6){
    document.querySelector('.layout').hidden=document.querySelector('footer').hidden=true;
    return;
  }
  document.body.classList.toggle('rhythm',mode===4);
  $('rhSettings').hidden=$('rhSwitch').hidden=$('tapPanel').hidden=mode!==4;
  $('partLabel').hidden=$('keyLabel').hidden=document.querySelector('.mic').hidden=false;
  if(mode===5)return Book.settings();
  $('pass').textContent='唱准了 ✓';
  $('bridge').hidden=mode!==2;
  const pair=mode===0||mode===3;
  $('dirLabel').hidden=!pair;$('harmLabel').hidden=pair;
  $('namesLabel').hidden=$('marks').hidden=$('listen').hidden=$('reference').hidden=$('show').hidden=mode===3;
  $('typeTitle').textContent=['音程范围','旋律难度','转调方向','音程范围','节奏型'][mode];
  options('type',mode===4?rhythmKinds:types[mode===3?0:mode]);
  if(mode===3)$('type').options.length=2;
  $('type').selectedIndex=+prefs['type'+mode]||0;
  $('go').textContent=['▶　开始构唱','▶　开始视唱','▶　开始接唱','▶　播放音程','▶　开始练习'][mode];
}
function remember(){
  for(let id of settings)prefs[id]=$(id).type==='checkbox'?$(id).checked:$(id).value;
  prefs.mode=mode;prefs['type'+mode]=$('type').selectedIndex;save('prefs',prefs);
}
function fresh(item){
  stop();reviewing=!!item;
  if(mode===6&&!item){Lessons.open();return}
  clearTapResult();
  if(mode===5&&!item){Book.home();return}
  if(item){
    mode=item.mode;config();
    $('part').selectedIndex=item.part;
    if(!Object.hasOwn(bags,$('tonic').value))$('tonic').value=item.k-1;
    $('type').selectedIndex=item.type;$('dir').selectedIndex=item.dir;
  }else remember();
  const old=ex;
  const start=item?item.k:nextKey($('tonic').value,old?.k);
  if(mode===4){
    if(item){
      ex=item;ex.notes=ex.bars.flat();
      restoreRhythm(ex);
    }else{
      ex=makeRhythm(selectedMeters(),+$('type').value,$('part').selectedIndex,start,$('spanChoice').selectedIndex,!!prefs.combined);
    }
    $('quiz').hidden=true;
    showRhythm();return;
  }
  for(let i=0;i<10;i++){
    ex=item||makeExercise(mode,$('part').selectedIndex,start,+$('type').value,$('dir').selectedIndex);
    if(item||!old||old.notes.map(n=>n.m).join()!==ex.notes.map(n=>n.m).join())break;
  }
  answered=heard=false;
  const {notes,k,pivot}=ex,a=notes[Math.max(0,pivot-1)],b=notes[pivot<0?1:pivot];
  const key=keyName;
  $('tag').textContent=(reviewing?'错题复习　·　':'')+['01   /   音程构唱','02   /   声部视唱','03   /   转调接唱','04   /   音程听辨'][mode];
  $('title').textContent=[leap(a,b),'四小节视唱',key(k)+' → '+key(b.k),'听辨两个音的距离'][mode];
  $('desc').textContent=['听两拍起音，接着唱第二个音并保持两拍。最后听答案，对比音高。','先听主和弦和起音，数完四拍后唱全句。试着提前看下一拍。','听前两小节，从第三小节起接唱。留意调号变化，直接唱出新调第一音。','听完后选出音程。先判断两个音相隔多远，再分辨大小。'][mode];
  $('key').textContent=key(k)+'　·　'+$('part').selectedOptions[0].text.slice(0,3);
  $('hint').hidden=true;$('show').textContent='查看提示';
  $('hint').textContent=mode===1?notes.map(n=>syll[n.deg]).join('  ·  '):a.name+'（'+syll[a.deg]+'） → '+b.name+'（'+syll[b.deg]+'）　'+leap(a,b)+'，相距 '+Math.abs(b.m-a.m)+' 个半音。';
  $('status').textContent=['准备好后开始构唱，也可以先听示范。','准备好后开始视唱。','第 3 小节由你接唱。','点击播放，听完再作答。'][mode];
  $('quiz').hidden=mode!==3;
  if(mode===3){
    const right=Math.abs(a.m-b.m),choices=ex.type===0?sizes.slice(0,5):sizes;
    $('quiz').replaceChildren(...choices.map(v=>{
      let btn=document.createElement('button');btn.textContent=intervals[v];btn.disabled=true;
      btn.onclick=()=>{
        if(answered||!heard)return;
        answered=true;stop();mark(v===right);
        btn.className=v===right?'correct':'wrong';
        $('status').textContent=(v===right?'正确！':'答案是')+leap(a,b)+'　'+a.name+' → '+b.name;
        $('quiz').children[choices.indexOf(right)].className='correct';render();
      };return btn
    }))
  }
  resetMeter();tempo();render();
}
function render(){
  if(mode===6){Lessons.draw();return}
  if(mode===5){Book.render();return}
  const el=$('score');el.replaceChildren();drawn=[];
  el.hidden=mode===3&&!answered;$('question').hidden=!el.hidden;if(el.hidden)return;
  if(mode===4){drawRhythm(el);return}
  const vf=Vex.Flow,renderer=new vf.Renderer(el,vf.Renderer.Backends.SVG);
  const {bars,part,notes}=ex,clef=part===3?'bass':'treble';
  const width=el.clientWidth||680,single=bars.length===1,cols=single?1:width<590?1:2;
  const w=single?Math.min(width,420):Math.max(320,width),rh=$('names').checked?150:132,h=single?154:rh*bars.length/cols;
  renderer.resize(w,h);const ctx=renderer.getContext();ctx.setFillStyle('#19362f');ctx.setStrokeStyle('#19362f');
  let index=0;
  bars.forEach((bar,j)=>{
    const first=j%cols===0,x=j%cols*(w-10)/cols+5,y=Math.floor(j/cols)*rh+(single?20:10);
    let stave=new vf.Stave(x,y,(w-10)/cols);
    if(first){
      stave.addClef(clef,'default',part===2?'8vb':undefined);
      let prev=j&&bars[j-1][0].k!==bar[0].k?keys[bars[j-1][0].k]:undefined;
      stave.addKeySignature(keys[bar[0].k],prev);
      if(!j)stave.addTimeSignature('4/4');
    }
    if(j===bars.length-1)stave.setEndBarType(vf.Barline.type.END);
    stave.setContext(ctx).draw();
    const glyphs=bar.map(n=>{
      let key=letter[mod(n.x,7)].toLowerCase()+'/'+(Math.floor(n.x/7)+(part===2?1:0));
      let g=new vf.StaveNote({clef,keys:[key],duration:({2:'h',1:'q',0.5:'8'})[n.dur],auto_stem:true});
      let color=index===ex.pivot&&mode!==3?'#bf5827':'#20362e';
      g.setStyle({fillStyle:color,strokeStyle:color});
      if($('names').checked)g.addModifier(new vf.Annotation(syll[n.deg]).setFont('Arial',13).setVerticalJustification(vf.Annotation.VerticalJustify.BOTTOM),0);
      drawn.push({g,color});index++;return g;
    });
    const beams=vf.Beam.generateBeams(glyphs),voice=new vf.Voice({num_beats:4,beat_value:4}).addTickables(glyphs);
    new vf.Formatter().joinVoices([voice]).formatToStave([voice],stave);
    voice.draw(ctx,stave);beams.forEach(b=>b.setContext(ctx).draw());
  });
  const svg=el.querySelector('svg');svg.setAttribute('viewBox','0 0 '+w+' '+h);
  svg.style.height='auto';
  for(const {g} of drawn){
    const rect=document.createElementNS(svg.namespaceURI,'rect');
    let y=g.getYs()[0];Object.entries({x:g.getAbsoluteX()-8,y:y-17,width:30,height:34,rx:8,fill:'#afe0bf',opacity:0}).forEach(([k,v])=>rect.setAttribute(k,v));
    svg.insertBefore(rect,svg.firstChild);g.halo=rect;
  }
  light(active)
}
function light(i){active=i;drawn.forEach(({g,bookIndex},j)=>g.halo?.setAttribute('opacity',i===(bookIndex??j)?1:0))}
function tempo(){$('tempo').textContent=(mode===4&&beatQuarters(ex)===1.5?'♩.':'♩')+' = '+$('speed').value;$('speedText').textContent=$('speed').value+' BPM'}

async function sound(){
  audio??=new AudioContext();await audio.resume();await routeOutput()
}
function stop(){
  $('hearExample').textContent='▶　听谱例';
  endTapping();
  version++;timers.forEach(clearTimeout);timers=[];
  if(bus){bus.disconnect();bus=null}
  goal=null;singing=false;light(-1);isPlaying=false;tick();save('today',daily);
  $('status').textContent='已停止。';
}
function tone(m,t,len,vol,kind='sine'){
  const o=audio.createOscillator(),g=audio.createGain();o.type=kind;
  o.frequency.value=440*2**((m-69)/12);
  const a=g.gain;a.setValueAtTime(0,t);a.linearRampToValueAtTime(vol,t+.012);
  a.exponentialRampToValueAtTime(vol*.6,t+len*.7);a.linearRampToValueAtTime(0,t+len);
  o.connect(g);g.connect(bus);o.start(t);o.stop(t+len+.01)
}
async function play(which){
  if(mode===5&&!Book.opened())return;
  stop();const v=version;
  try{await sound()}catch{$('status').textContent='音频设备不可用，请检查系统输出。';return}
  if(v!==version)return;
  isPlaying=true;tick();bus=audio.createGain();bus.connect(audio.destination);
  if(mode===5){Book.play(which);return}
  if(mode===4){playRhythm(which);return}
  const {notes,beats,part,k,pivot}=ex,unit=60/+$('speed').value,t0=audio.currentTime+.09;
  const at=(b,f)=>timers.push(setTimeout(f,Math.max(0,(t0+b*unit-audio.currentTime)*1000)));
  const soundNote=(m,b,d,amp=.175,wave='triangle')=>tone(m,t0+b*unit,unit*d*.94,amp,wave);
  const bridge=which==='bridge',run=which==='go'||bridge,solo=which==='ref',pair=notes.length===2||bridge,lead=!pair&&!solo&&run?6:0;
  const total=bridge?4:beats;
  results=notes.map(()=>[]);
  if(lead){
    let root=note(k,letter.indexOf(keys[k][0])+7*(part<2?4:3)).m;
    if(root>notes[0].m+3)root-=12;
    [0,4,7].forEach(d=>soundNote(root+d,0,1,.09));
    soundNote(notes[0].m,1,1);
    at(0,()=>$('status').textContent='主和弦');at(1,()=>$('status').textContent='起音');
    for(let j=0;j<4;j++)at(j+2,()=>$('status').textContent='预备　'+(j+1)+' / 4')
  }
  if(!solo&&mode!==3)for(let j=lead?2:0;j<lead+total;j++){
    if(j<lead||$('beat').checked)tone((j-lead)%4===0?89:84,t0+j*unit,.052,.056)
  }
  notes.forEach((n,i)=>{
    if((solo&&i)||(bridge&&i!==pivot-1&&i!==pivot))return;
    const b=solo?0:bridge?(i-pivot+1)*2:lead+n.start;
    const sing=run&&mode!==3&&(mode===1||i>=pivot);
    if(!sing)soundNote(n.m,b,solo||bridge?2:n.dur);
    if(!pair&&!solo&&$('harm').checked)n.harmony.forEach(m=>soundNote(m,b,n.dur,.064,'sine'));
    at(b,()=>{
      light(i);goal=sing?n.m:null;singing=sing;
      $('status').textContent=bridge?(sing?'直接唱出新调第一音，保持两拍':'听旧调末音，两拍后接唱'):solo?'听起音':mode===3?'听音中…':(sing?'请唱':run?'听示范音':'示范')+'　'+(pair?(i+1)+' / 2':'第 '+(1+Math.floor(n.start/4))+' 小节　·　第 '+(1+n.start%4)+' 拍');
    })
  });
  let end=solo?2:lead+total;
  if(pair&&run&&mode!==3){
    soundNote(notes[pivot].m,end,2);at(end,()=>{goal=null;singing=false;$('status').textContent='核对目标音　'+notes[pivot].name});end+=2
  }
  at(end,()=>{
    isPlaying=false;tick();save('today',daily);singing=false;goal=null;light(-1);
    if(mode===3){
      heard=true;for(const btn of $('quiz').children)btn.disabled=false;
      $('status').textContent=answered?$('hint').textContent:'请选择音程。';
    }else{
      $('status').textContent=solo?'起音结束。':run?'练唱结束。可听示范核对，再记录结果。':'示范结束。';
      if(run&&stream)report(bridge);
    }
  })
}
function resetMeter(){
  $('feedback').textContent=stream?'戴好耳机，开始练唱后会逐音比较。':'戴耳机后开启，练唱时逐音检查。声音只在本机分析，不保存录音。';
  $('meter').hidden=!stream;
}
function measure(){
  analyser.getFloatTimeDomainData(buffer);const pitch=detect(buffer,audio.sampleRate);
  $('needle').hidden=pitch==null||goal==null;
  if(pitch==null){$('pitch').textContent='—';$('delta').textContent='等待歌声';return}
  const m=Math.round(pitch);
  $('pitch').textContent=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][mod(m,12)]+(Math.floor(m/12)-1);
  const cents=Math.round((pitch-(goal??m))*100);
  $('delta').textContent=(goal==null?'距最近音　':'距目标　')+(cents>0?'+':'')+cents+' 音分';
  $('needle').style.left=Math.min(100,Math.max(0,50+cents/3))+'%';
  if(singing&&active>=0)results[active].push(cents);
}
function report(bridge){
  let count=0,good=0,miss=[],targets=0;
  results.forEach((arr,i)=>{
    if(ex.notes[i].rest||(mode!==1&&i<ex.pivot)||(bridge&&i!==ex.pivot))return;
    targets++;if(arr.length<3)return;
    const vals=arr.slice(Math.floor(arr.length*.22)).sort((a,b)=>a-b);
    const c=vals[Math.floor(vals.length/2)];count++;
    if(Math.abs(c)<=30)good++;
    else miss.push('第'+(i+1)+'音 '+ex.notes[i].name+(c>0?' 偏高 ':' 偏低 ')+Math.abs(c)+' 音分')
  });
  $('feedback').textContent=count?'应唱 '+targets+' 音，测到 '+count+' 音，'+good+' 音在 ±30 音分内。'+miss.join('，'):'未检测到足够稳定的歌声，请检查麦克风和音量。';
}
function micOff(){
  clearInterval(micTimer);stream?.getTracks().forEach(t=>t.stop());stream=null;analyser?.disconnect();$('mic').textContent='开启麦克风';resetMeter();
}
$('mic').onclick=async()=>{
  if(stream){micOff();return}
  $('mic').disabled=true;
  try{
    await sound();stream=await openInput();
    analyser=audio.createAnalyser();analyser.fftSize=4096;buffer=new Float32Array(4096);
    audio.createMediaStreamSource(stream).connect(analyser);micTimer=setInterval(measure,55);
    $('mic').textContent='关闭麦克风';resetMeter()
  }catch{micOff();$('feedback').textContent='无法开启麦克风，请检查设备和浏览器权限。也可以继续听示范、自行核对。'}
  finally{$('mic').disabled=false}
};
window.addEventListener('pagehide',()=>{stop();micOff()});
tabs.forEach((btn,i)=>btn.onclick=()=>{mode=i;config();fresh()});
for(let id of ['type','part','tonic','dir'])$(id).onchange=()=>mode===4&&['part','tonic'].includes(id)?changeMelody(id):fresh();
for(let id of ['beat','harm','names','speed'])$(id).oninput=()=>{if(isPlaying&&id!=='names')stop();if(mode===5)Book.remember();else remember();tempo();if(id==='names')render()};
$('new').onclick=()=>fresh();$('halt').onclick=stop;
$('bridge').onclick=()=>play('bridge');
$('go').onclick=()=>play('go');$('listen').onclick=()=>play('demo');$('reference').onclick=()=>play('ref');
$('pass').onclick=()=>{mark(true);fresh()};
$('redo').onclick=()=>{mark(false);play('go')};
$('review').onclick=()=>fresh(daily.miss[0]);
$('show').onclick=()=>{$('hint').hidden=!$('hint').hidden;$('show').textContent=$('hint').hidden?'查看提示':'收起提示'};
window.addEventListener('keydown',e=>{
  if(mode===6||document.querySelector('dialog[open]')||mode===5&&!Book.opened())return;
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||['INPUT','SELECT'].includes(e.target.tagName))return;
  if(e.code==='Space'){e.preventDefault();isPlaying?stop():play('go')}
  if(e.code==='KeyN'&&mode!==5)fresh();
  if(e.code==='KeyR')play(mode===3?'go':'demo');
});
window.addEventListener('resize',render);
Book.init();initRhythm();config();fresh();



'use strict';
let tapRun=null,trace=null;
const customIds=['bar1','bar2','bar3','bar4'];
function initRhythm(){
  $('drum').checked=prefs.drum!==false;
  $('drum').onchange=()=>{prefs.drum=$('drum').checked;remember()};
  options('signature',[...meterPresets.map(a=>a.every(m=>m===a[0])?a[0]:a.join(' → ')),'自选每小节拍号']);
  $('signature').value=prefs.signature??0;
  $('spanChoice').selectedIndex=prefs.spanChoice||0;
  customIds.forEach((id,j)=>{
    const label=document.createElement('label'),s=document.createElement('select');
    label.textContent='第 '+(j+1)+' 小节';s.id=id;label.append(s);$('customBars').append(label);
    for(const m of Object.keys(meterGroups))s.add(new Option(m,m));
    s.value=prefs.custom?.[j]||['4/4','3/4','6/8','4/4'][j];
  });
  for(const id of ['signature',...customIds])$(id).onchange=()=>{
    prefs.signature=$('signature').value;prefs.custom=customIds.map(x=>$(x).value);fresh();
  };
  $('spanChoice').onchange=()=>changeMelody('spanChoice');
  for(const [id,combined] of [['plain',false],['pitched',true]])$(id).onclick=()=>{
    if(ex.combined===combined)return;
    stop();clearTapResult();ex={...ex,combined};prefs.combined=combined;remember();showRhythm();
  };
  $('tap').onpointerdown=e=>{if(e.button===0){e.preventDefault();tapNow(e)}};
  window.addEventListener('keydown',e=>{
    if(mode!==4||e.repeat||e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]'))return;
    if(['KeyF','KeyJ'].includes(e.code)&&tapRun){e.preventDefault();tapNow(e)}
  });
}
function selectedMeters(){return meterPresets[+$('signature').value]||customIds.map(x=>$(x).value)}
function restoreRhythm(e){
  const idx=meterPresets.findIndex(ms=>ms.join()===e.meters.join());
  $('signature').value=idx<0?meterPresets.length:idx;
  if(idx<0)customIds.forEach((id,i)=>$(id).value=e.meters[i]);
  $('spanChoice').selectedIndex=e.wide;
  prefs.combined=e.combined;prefs.spanChoice=e.wide;
  prefs.signature=$('signature').value;prefs.custom=customIds.map(x=>$(x).value);
}
function changeMelody(id){
  stop();clearTapResult();
  const k=id==='tonic'?nextKey($('tonic').value,ex.k):ex.k;
  prefs.spanChoice=$('spanChoice').selectedIndex;remember();
  ex=structuredClone(ex);ex.notes=ex.bars.flat();ex.id=Date.now()+Math.random();
  setRhythmPitches(ex,$('part').selectedIndex,k,prefs.spanChoice);reviewing=false;showRhythm();
}
function showRhythm(){
  const sing=ex.combined,meters=[...new Set(ex.meters)];
  $('customBars').hidden=+$('signature').value!==meterPresets.length;
  $('plain').setAttribute('aria-pressed',String(!sing));$('pitched').setAttribute('aria-pressed',String(sing));
  for(const id of ['spanLabel','partLabel','keyLabel','harmLabel','namesLabel','reference'])$(id).hidden=!sing;
  if(!sing&&stream)micOff();
  document.querySelector('.mic').hidden=!sing;
  $('go').textContent=sing?'▶　开始视唱':'▶　开始打拍';
  $('pass').textContent=sing?'唱准了 ✓':'完成 ✓';
  $('tag').textContent=(reviewing?'错题复习　·　':'')+'04   /   节奏训练';
  $('title').textContent=rhythmKinds[ex.type];
  $('desc').textContent=sing?'听主和弦、起音和一小节预备拍后视唱。可同时按 F 或 J 敲出每个音的起点。':'预备一小节后，按 F、J 或点击敲击区。每个音只敲一次，休止符留空。';
  const meterText=meters.length===1?meters[0]:ex.meters.join(' → ');
  $('key').textContent=meterText+(sing?'　·　'+keyName(ex.k)+'　'+$('part').selectedOptions[0].text.slice(0,3):'　·　四小节');
  const grouping=meters.filter(m=>m.endsWith('/8')).map(m=>m+' 按 '+meterGroups[m].join('+')+' 分组').join('，');
  $('grouping').textContent=(grouping?grouping+'。':'')+(beatQuarters(ex)===1.5?'速度以附点四分音符为一拍。':meters.length>1?'换拍时八分音符时长不变。':'速度以四分音符为单位。');
  $('hint').hidden=true;$('show').textContent='查看提示';
  $('hint').textContent=rhythmTips[ex.type]+' 节拍器高音提示小节起点，低音提示后续拍组。'+(grouping?' '+grouping+'。':'');
  $('status').textContent='可先听示范，再独立练习。切换训练方式会保留本题节奏。';
  tempo();resetMeter();render();
}
function drawRhythm(el){
  const vf=Vex.Flow,sing=ex.combined,part=ex.part;
  const clef=sing?(part===3?'bass':'treble'):'percussion',names=sing&&$('names').checked;
  const width=el.clientWidth||700,cols=width<550?1:2;
  const minW=Math.max(...ex.bars.map((b,j)=>b.length*(names?28:22)+(j%cols?36:100)+(sing&&j%cols===0?Math.abs(b[0].k-4)*10:0)));
  const w=Math.max(minW*cols,width),rh=sing?(names?166:148):116;
  const h=rh*4/cols+10;
  const renderer=new vf.Renderer(el,vf.Renderer.Backends.SVG);
  renderer.resize(w,h);const ctx=renderer.getContext();ctx.setFillStyle('#2b2236');ctx.setStrokeStyle('#2b2236');
  let idx=0;
  ex.bars.forEach((bar,j)=>{
    const first=j%cols===0,m=ex.meters[j],[num,den]=m.split('/').map(Number);
    const stave=new vf.Stave(5+j%cols*(w-10)/cols,Math.floor(j/cols)*rh+(sing?18:6),(w-10)/cols);
    if(first){
      stave.addClef(clef,'default',sing&&part===2?'8vb':undefined);
      if(sing)stave.addKeySignature(keys[ex.k]);
    }
    if(!j||m!==ex.meters[j-1]||first)stave.addTimeSignature(m);
    if(j===3)stave.setEndBarType(vf.Barline.type.END);
    stave.setContext(ctx).draw();
    const glyphs=bar.map(n=>{
      const key=n.rest||!sing?(clef==='bass'?'d/3':'b/4'):letter[mod(n.x,7)].toLowerCase()+'/'+(Math.floor(n.x/7)+(part===2?1:0));
      const dur=({3:'16',4:'8',6:'8',9:'8d',12:'q',18:'qd'})[n.units];
      const g=new vf.StaveNote({clef:clef==='percussion'?'treble':clef,keys:[key],duration:dur+(n.rest?'r':''),auto_stem:sing,stem_direction:1});
      if(dur.endsWith('d'))vf.Dot.buildAndAttach([g]);
      if(names&&!n.rest)g.addModifier(new vf.Annotation(syll[n.deg]).setFont('Arial',12).setVerticalJustification(vf.Annotation.VerticalJustify.BOTTOM),0);
      drawn.push({g,idx:idx++});return g;
    });
    const beams=[],tuples=[];
    for(let i=0;i<bar.length;){
      const n=bar[i];
      if(n.rest||n.units>=12){i++;continue}
      let end=i+1;
      while(end<bar.length&&!bar[end].rest&&bar[end].units<12&&bar[end].triplet===n.triplet&&bar[end].group===n.group)end++;
      const group=glyphs.slice(i,end);
      if(group.length>1)beams.push(new vf.Beam(group,sing));
      if(n.triplet)tuples.push(new vf.Tuplet(group,{num_notes:3,notes_occupied:2,bracketed:false,ratioed:false,location:1}));
      i=end;
    }
    const voice=new vf.Voice({num_beats:num,beat_value:den}).addTickables(glyphs);
    new vf.Formatter().joinVoices([voice]).formatToStave([voice],stave);
    voice.draw(ctx,stave);beams.forEach(b=>b.setContext(ctx).draw());tuples.forEach(t=>t.setContext(ctx).draw());
  });
  const svg=el.querySelector('svg');svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.style.height='auto';
  for(const {g} of drawn){
    const halo=document.createElementNS(svg.namespaceURI,'rect');
    Object.entries({x:g.getAbsoluteX()-4,y:g.getYs()[0]-14,width:21,height:28,rx:6,fill:'#e0c2fc',opacity:0}).forEach(([k,v])=>halo.setAttribute(k,v));
    svg.insertBefore(halo,svg.firstChild);g.halo=halo;
  }
  light(active);paintResult();
}

function endTapping(){
  tapRun=null;$('tap').disabled=true;$('tap').classList.remove('flash');
}
function clearTapResult(){trace=null;$('tapResult').textContent=''}
function audioPosition(){
  const ts=audio.getOutputTimestamp?.();
  return ts&&ts.contextTime>0?ts.contextTime+(performance.now()-ts.performanceTime)/1000:audio.currentTime-(audio.outputLatency||0);
}
// A soft, short drum stroke below the metronome, on the selected output.
function playTap(ctx,destination){
  const t=ctx.currentTime,head=ctx.createOscillator(),gain=ctx.createGain();
  head.frequency.setValueAtTime(345,t);
  head.frequency.exponentialRampToValueAtTime(158,t+.042);
  gain.gain.setValueAtTime(0,t);
  gain.gain.linearRampToValueAtTime(.061,t+.002);
  gain.gain.exponentialRampToValueAtTime(.0001,t+.092);
  head.connect(gain);gain.connect(destination);
  head.start(t);head.stop(t+.095);
}
function tapNow(e){
  if(!tapRun||tapRun.taps.length>300)return;
  const now=audioPosition()-(performance.now()-e.timeStamp)/1000;
  const offset=(now-tapRun.origin)*1000;
  if($('drum').checked)playTap(audio,bus);
  if(offset< -190||offset>tapRun.end+130)return;
  tapRun.taps.push(offset);
  $('tap').classList.add('flash');timers.push(setTimeout(()=>$('tap').classList.remove('flash'),70));
}
function paintResult(){
  let i=0;
  drawn.forEach(({g},index)=>{
    if(!trace||ex.notes[index].rest)return;
    const mark=trace.marks[i++],color=({'早':'#ffd58e','晚':'#c4d9ff','漏':'#ffac9c','准':'#abe1bb'})[mark];
    g.halo.setAttribute('fill',color);g.halo.setAttribute('opacity',.86);
    const label=document.createElementNS(g.halo.namespaceURI,'title');
    label.textContent=mark==='漏'?'漏敲':mark+'　'+Math.round(trace.offsets[i-1])+' ms';
    g.halo.append(label);
  });
}
function finishTaps(){
  const {targets,taps}=tapRun;
  if(!taps.length){
    $('tapResult').textContent='未收到敲击。按 F 或 J 可记录节奏，麦克风仅用于音准。';return;
  }
  trace=gradeTaps(targets,taps);
  paintResult();
  const count=key=>trace.marks.filter(m=>m===key).length;
  const measured=trace.offsets.filter(x=>x!==null);
  const deviation=measured.length?'　平均偏差 '+Math.round(measured.reduce((a,b)=>a+Math.abs(b),0)/measured.length)+' ms':'';
  $('tapResult').textContent='击准 '+trace.hit+' / '+targets.length+'　橙色抢拍 '+count('早')+'　蓝色拖拍 '+count('晚')+'　红色漏拍 '+count('漏')+'　多敲 '+trace.extra+deviation;
  if(!ex.combined)mark(trace.hit===targets.length&&!trace.extra);
}
function playRhythm(which){
  const run=which==='go',ref=which==='ref',sing=ex.combined;
  const unit=60/+$('speed').value/beatQuarters(ex),first=ex.notes.find(n=>!n.rest);
  const countIn=run?ex.pulses.filter(p=>p.bar===0):[],prep=run&&sing?2:0;
  const start=audio.currentTime+.12,lead=run?ex.bars[1][0].start:0,origin=start+(lead+prep)*unit;
  const event=(m,sec,dur,amp=.17,shape='triangle')=>tone(m,sec,dur,amp,shape);
  const at=(time,fn)=>timers.push(setTimeout(fn,Math.max(0,1000*(time-audio.currentTime+(audio.outputLatency||0)))));
  results=ex.notes.map(()=>[]);
  clearTapResult();drawn.forEach(({g})=>{g.halo.setAttribute('fill','#e0c2fc');g.halo.replaceChildren()});
  if(ref){
    event(first.m,start,unit*1.8);$('status').textContent='听起音';light(ex.notes.indexOf(first));
  }else{
    if(prep){
      let root=first.m;
      while(mod(root-note(ex.k,letter.indexOf(keys[ex.k][0])).m,12)!==0)root--;
      [0,4,7].forEach(d=>event(root+d,start,unit*.9,.085));
      event(first.m,start+unit,unit*.93);
      $('status').textContent='主和弦';at(start+unit,()=>$('status').textContent='起音');
    }
    const click=(p,t)=>event(p.group?83:90,t,.055,.08,'sine');
    countIn.forEach((p,i)=>{
      const t=start+(prep+p.start)*unit;
      click(p,t);at(t,()=>$('status').textContent='预备　'+(i+1)+' / '+countIn.length+'　·　'+ex.meters[0]);
    });
    if(run){
      tapRun={origin,targets:ex.notes.filter(n=>!n.rest).map(n=>n.start*unit*1000),taps:[],end:ex.beats*unit*1000};
      $('tap').disabled=false;
    }
    ex.pulses.forEach(p=>{
      const t=origin+p.start*unit;
      if($('beat').checked)click(p,t);
      at(t,()=>$('status').textContent=(run?sing?'请唱':'请敲':'示范')+'　·　第 '+(p.bar+1)+' 小节　'+ex.meters[p.bar]+'　·　第 '+(p.group+1)+' / '+meterGroups[ex.meters[p.bar]].length+' 组');
    });
    ex.notes.forEach((n,i)=>{
      const t=origin+n.start*unit,len=n.dur*unit;
      if(!n.rest){
        if(!run)event(sing?n.m:73,t,sing?len*.9:Math.min(.115,len*.7),.19);
        if(sing&&$('harm').checked)n.harmony.forEach(m=>event(m,t,len*.92,.055,'sine'));
      }
      at(t,()=>{light(i);singing=run&&sing&&!n.rest;goal=singing?n.m:null});
    })
  }
  const end=ref?start+unit*2:origin+ex.beats*unit;
  at(end,()=>{singing=false;goal=null;light(-1)});
  at(end+(run ? .14 : .01),()=>{
    isPlaying=false;tick();save('today',daily);
    if(run){
      finishTaps();endTapping();
      if(sing&&stream)report(false);
    }
    $('status').textContent=ref?'起音结束。':run?'练习结束。可以听示范或用同一条节奏继续练习。':'示范结束。';
  });
}


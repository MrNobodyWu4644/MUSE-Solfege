'use strict';
const Book=(()=>{
  const host=location.hostname==='muse-solfege.example'&&window.chrome?.webview;
  const layout=()=>document.querySelector('.layout');
  let db,records=[],current=null,music=null,pending,engine=false,busy=false,editing,removeConfirm=false,prevSettings;
  let connected=false,installing=false;
  let visible=new Set();
  const pageSize=()=>Math.min(32,Math.max(1,Math.floor(+$('pageBars').value)||8));
  function staves(){
    const lead=music.tracks[+$('voiceScore').value];
    const other=music.tracks.filter(t=>t!==lead&&(!t.piano||(!t.lane&&t.group!==lead.group)));
    const list=$('staveList');list.replaceChildren();$('showStaves').hidden=!other.length;
    const toggle=(ts,on)=>{
      for(const t of ts)on?visible.add(t.name):visible.delete(t.name);
      staves();remember();render();
    };
    for(const t of other){
      const label=node('label','','inline'),box=node('input','');box.type='checkbox';
      box.checked=visible.has(t.name);box.onchange=()=>toggle([t],box.checked);
      label.append(box,document.createTextNode(t.piano?t.staveName:t.name));list.append(label);
    }
    for(const id of ['showChoir','showPiano']){
      const ts=other.filter(t=>t.piano===(id==='showPiano')),el=$(id);
      const count=ts.filter(t=>visible.has(t.name)).length;
      el.disabled=!ts.length;el.checked=count>0&&count===ts.length;
      el.indeterminate=!!count&&!el.checked;el.onchange=()=>toggle(ts,el.checked);
      el.parentElement.title=ts.length?'仅改变同屏显示，不影响伴唱':'此谱未找到可单独显示的对应谱表';
    }
    ex.staves=[lead,...other.filter(t=>visible.has(t.name))];
  }
  const fields=['voiceScore','octaveScore','fromBar','toBar','speed','beat','harm','names','repeatBars','pianoMode'];
  const now=()=>Object.fromEntries(fields.map(k=>[k,$(k).type==='checkbox'?$(k).checked:$(k).value]));
  function restore(settings){
    for(const k of fields)if(settings?.[k]!=null)$(k)[$(k).type==='checkbox'?'checked':'value']=settings[k];
  }
  function storage(action,arg){
    if(!db)db=new Promise((resolve,reject)=>{
      const req=indexedDB.open('muse-local-scores',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('scores',{keyPath:'id'});
      req.onerror=()=>reject(Error('无法打开本地曲谱库，请检查存储权限。'));
      req.onsuccess=()=>resolve(req.result);
    });
    return db.then(conn=>new Promise((resolve,reject)=>{
      const tx=conn.transaction('scores',action.startsWith('get')?'readonly':'readwrite');
      const req=tx.objectStore('scores')[action](arg);
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(Error('曲谱保存失败，请检查剩余磁盘空间。'));
    }));
  }
  function message(text,bad=false){
    $('importInfo').textContent=text;$('importInfo').classList.toggle('warn',bad);
  }
  const warn=e=>message(e.message,true);
  const node=(tag,text,cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n};
  function list(){
    const q=$('findScore').value.toLowerCase().trim();
    $('books').replaceChildren();
    $('bookCount').textContent='已保存　'+records.length;
    for(const r of records){
      if(!(r.title+' '+r.author).toLowerCase().includes(q))continue;
      const row=node('div','','bookRow'),start=node('button','','song'),info=node('span',''),manage=node('button','管理','manage');
      const subtitle=[r.author,r.voices+' 声部',r.count+' 小节',r.source,r.pdf?'请核对识别结果':''].filter(Boolean).join('　·　');
      info.append(node('b',r.title),node('small',subtitle));
      start.append(node('span','♫','noteIcon'),info,node('span','练唱　›','arrow'));
      start.onclick=async()=>{try{const file=await storage('get',r.id);open(file,Score.parse(file.xml))}catch(e){warn(e)}};
      manage.onclick=()=>edit(r);
      row.append(start,manage);$('books').append(row);
    }
    if(!$('books').childElementCount)$('books').append(node('p',q?'没有匹配的曲谱。':'还没收藏曲谱。导入后会自动保存在这里，也可以先试唱四声部示例。','empty'));
  }
  async function refresh(){
    const keys=await storage('getAllKeys');
    const rows=await Promise.all(keys.map(async id=>{
      const {xml,...meta}=await storage('get',id);return meta;
    }));
    records=rows.sort((a,b)=>b.added-a.added);list();
  }
  function edit(r){
    editing=r;removeConfirm=false;$('bookName').value=r.title;
    $('removeScore').textContent='移出曲谱库';$('bookNotice').textContent='修改库内名称不会改变原文件。';
    $('editScore').showModal();
  }
  function engineStatus(){
    $('pdfInfo').textContent=!host?'PDF 识别请使用桌面版拾谱.exe。':engine?'本地识谱已就绪。PDF 请使用清晰的印刷五线谱，识别后请对照原谱。':'首次识别 PDF 需要下载 Audiveris，约 81 MB。';
    $('installOmr').hidden=!host||!connected||engine||installing;
    if(host&&!connected)$('pdfInfo').textContent='正在检查本地识谱组件…';
  }
  function download(stage,bytes,total){
    const running=stage==='connect'||stage==='progress';
    installing=stage!=='ready'&&stage!=='error';
    $('omrDownload').hidden=stage==='error';
    $('cancelDownload').hidden=!running;
    $('cancelDownload').disabled=false;
    $('downloadStage').textContent=({connect:'正在连接 GitHub…',progress:'正在下载 Audiveris',verify:'下载完成，正在校验…',extract:'校验通过，正在解压…',ready:'本地识谱已就绪'})[stage];
    const bar=$('downloadBar');
    if(stage==='connect'){bar.removeAttribute('value');$('downloadSize').textContent=''}
    if(stage==='progress'&&total>0){
      bar.value=100*bytes/total;
      const mb=n=>(n/1048576).toFixed(1);
      $('downloadSize').textContent=mb(bytes)+' / '+mb(total)+' MB　'+Math.floor(bar.value)+'%';
    }
    if(!running){bar.value=100;$('downloadSize').textContent='100%'}
    engineStatus();
    if(installing)$('pdfInfo').textContent='请保持窗口打开，完成后即可离线导入 PDF。';
  }
  function convert(file){
    if(!engine)throw Error(!host?'请在拾谱.exe 中导入 PDF。':!connected?'请关闭旧窗口，重新打开新版拾谱.exe。':installing?'请等待识谱组件就绪。':'请先下载识谱组件，再导入 PDF。');
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onerror=()=>reject(Error('读取 PDF 失败。'));
      reader.onload=()=>{
        pending={resolve,reject};$('cancelOmr').hidden=false;
        try{host.postMessage('omr:pdf:'+reader.result.split(',')[1])}
        catch(e){pending=null;$('cancelOmr').hidden=true;reject(e)}
      };
      reader.readAsDataURL(file);
    });
  }
  async function storeScore(bytes,file,pdf){
    let xml=await Score.unpack(bytes);
    if(pdf)xml=xml.replace(/<source>[^<]*<\/source>|<miscellaneous-field name="source-file">[^<]*<\/miscellaneous-field>/g,'');
    xml=xml.replace(/^(<\?xml\s[^?]*encoding\s*=\s*['"])[^'"]+/i,'$1UTF-8');
    const data=Score.parse(xml);
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(xml));
    const id=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    const exists=await storage('get',id);
    const rec=exists||{id,title:(data.title||file.replace(/\.[^.]+$/,'')).slice(0,120),source:pdf?'PDF 识别':'MusicXML',pdf,
      author:data.author.slice(0,100),count:data.bars.length,voices:data.tracks.filter(t=>!t.piano).length||data.tracks.length,xml,added:Date.now()};
    if(!exists)await storage('put',rec);
    return {rec,data,duplicate:!!exists};
  }
  async function importFiles(files){
    if(!files.length||busy)return;
    busy=true;$('importScore').disabled=$('installOmr').disabled=true;
    if(!installing)$('omrDownload').hidden=true;
    const ok=[],errors=[];
    try{
      for(const file of files){
        try{
          const pdf=/\.pdf$/i.test(file.name);
          if(!/\.(pdf|musicxml|mxl|xml)$/i.test(file.name))throw Error('请选择 MusicXML、XML、MXL 或 PDF。');
          if(file.size>(pdf?50:24)*1024*1024)throw Error('文件过大，请分段导入。');
          message((pdf?'正在本机识别 PDF，可能需要几分钟　':'正在读取　')+file.name);
          const chunks=pdf?await convert(file):[new Uint8Array(await file.arrayBuffer())];
          for(let i=0;i<chunks.length;i++){
            const name=chunks.length>1?file.name.replace(/\.pdf$/i,' · '+(i+1)+'.pdf'):file.name;
            ok.push(await storeScore(chunks[i],name,pdf));
          }
        }catch(e){errors.push(file.name+'　'+e.message)}
      }
      $('findScore').value='';await refresh();
      const duplicates=ok.filter(x=>x.duplicate).length;
      message(['新增 '+(ok.length-duplicates)+' 首',duplicates?'库中已有 '+duplicates+' 首':'',...errors].filter(Boolean).join('　/　'),!!errors.length);
      if(ok.length===1&&!errors.length&&mode===5&&!current)open(ok[0].rec,ok[0].data);
    }catch(e){warn(e)}finally{busy=false;$('importScore').disabled=$('installOmr').disabled=false}
  }
  function configure(on){
    exitFocus();
    document.body.classList.toggle('bookMode',on);
    $('library').hidden=true;layout().hidden=false;document.querySelector('footer').hidden=on;
    $('checksScore').hidden=$('turnPage').hidden=true;
    $('bookSettings').hidden=$('bookBack').hidden=$('bookNav').hidden=!on;
    $('new').hidden=$('marks').parentElement.hidden=on;
    if(!on&&prevSettings){
      restore(prevSettings);prevSettings=null;current=music=null;
      $('typeLabel').hidden=false;$('harm').disabled=false;
    }
    if(on&&!prevSettings)prevSettings=now();
  }
  function settings(){
    for(const id of ['keyLabel','partLabel','typeLabel','dirLabel','bridge','hint'])$(id).hidden=true;
    for(const id of ['harmLabel','namesLabel','listen','reference','score'])$(id).hidden=false;
    $('go').textContent='▶　开始视唱';
  }
  function top(){document.querySelector('main').scrollTop=0;window.scrollTo(0,0)}
  function home(){
    exitFocus();
    stop();current=music=null;$('library').hidden=false;layout().hidden=true;
    refresh().catch(warn);top();
  }
  function assign(){
    const list=$('instrumentList');list.replaceChildren();
    const groups=music.tracks.filter(t=>!t.lane);
    $('assignKeys').hidden=groups.length<2;
    for(const part of groups){
      const row=node('label','','inline'),el=node('input','');
      el.type='checkbox';el.checked=part.piano;
      el.disabled=!part.piano&&groups.filter(t=>!t.piano).length===1;
      row.append(el,document.createTextNode(part.staveName));list.append(row);
      el.onchange=()=>{
        const had=music.tracks.some(t=>t.piano);
        for(const t of music.tracks)if(t.group===part.group)t.piano=el.checked;
        if(!had&&el.checked)$('pianoMode').value='full';
        remember();open(current,music,true);
      };
    }
  }
  function open(rec,data,adjusting=false){
    if(mode!==5)return;
    stop();current=rec;music=data;
    $('library').hidden=true;layout().hidden=false;
    const saved=read('score-'+rec.id)||{};
    if(saved.keyboard)for(const t of data.tracks)t.piano=saved.keyboard.includes(t.group);
    const singers=data.tracks.filter(t=>!t.piano),keyboard=data.tracks.some(t=>t.piano);
    const choices=singers.length?singers:data.tracks;
    if(!adjusting)$('assignKeys').open=false;
    assign();
    if(rec.id!=='sample'&&rec.voices!==choices.length){
      rec.voices=choices.length;storage('put',rec).catch(warn);
    }
    $('title').textContent=rec.title;$('tag').textContent='05　/　'+rec.source+'　·　'+choices.length+' 声部'+(keyboard&&singers.length?' ＋ 钢琴':'');
    $('desc').textContent=[rec.pdf?'PDF 自动识别，请核对声部、调号和音符。':'',data.warning,
      '听起音和预备拍后唱所选声部。勾选伴唱可听谱中其他声部。'].filter(Boolean).join('　');
    const checks=$('checksScore');
    checks.hidden=!data.issues.length;checks.open=false;
    $('checksTitle').textContent='建议核对 '+data.issues.length+' 个小节';
    $('checksList').replaceChildren(...data.issues.map(({bar,reason})=>{
      const btn=node('button','第 '+(bar+1)+' 小节 · '+reason);
      btn.onclick=()=>{checks.open=false;range(bar+1,bar+pageSize());$('bookNav').scrollIntoView({block:'center'})};
      return btn;
    }));
    $('voiceScore').replaceChildren(...choices.map(t=>new Option(t.name,data.tracks.indexOf(t))));
    $('pianoMode').options[0].disabled=!keyboard||!singers.length;
    $('fromBar').max=$('toBar').max=data.bars.length;
    $('pageBars').value=saved.size||8;
    visible=new Set(saved.visible||[]);
    const defaults={...prevSettings,voiceScore:String(data.tracks.indexOf(choices[0])),fromBar:1,toBar:Math.min(data.bars.length,pageSize()),octaveScore:0,repeatBars:false,pianoMode:keyboard&&singers.length?'full':'off'};
    if(!saved.size&&saved.toBar-saved.fromBar===3)saved.toBar=Number(saved.fromBar)+7;
    restore({...defaults,...saved});
    if($('voiceScore').selectedIndex<0)$('voiceScore').selectedIndex=0;
    if($('pianoMode').value==='full'&&$('pianoMode').options[0].disabled)$('pianoMode').value='off';
    $('harm').disabled=choices.length===1;
    if($('harm').disabled)$('harm').checked=false;
    resizeSheet(false);setRange();if(!adjusting)top();
  }
  function remember(){
    if(current)save('score-'+current.id,{...now(),size:pageSize(),visible:[...visible],
      keyboard:music.tracks.filter(t=>t.piano&&!t.lane).map(t=>t.group)});
  }
  function setRange(changed){
    stop();resetMeter();
    const total=music.bars.length,clamp=v=>Math.min(total,Math.max(1,Math.floor(v)||1));
    let a=clamp($('fromBar').value),b=clamp($('toBar').value);
    if(a>b){if(changed==='toBar')a=b;else b=a}
    $('fromBar').value=a;$('toBar').value=b;
    $('prevBars').disabled=a===1;$('nextBars').disabled=b===total;
    $('pageInfo').textContent='第 '+a+' – '+b+' 小节　/　共 '+total+' 小节';
    const track=music.tracks[+$('voiceScore').value],oct=+$('octaveScore').value;
    $('pianoHint').textContent=$('pianoMode').value==='root'?
      (music.changes.length?'按谱中和弦标记弹根音。':'根据'+(music.tracks.some(t=>t.piano)?'钢琴':'现有声部')+'音符估算根音，请听辨核对。'):
      $('pianoMode').options[0].disabled?'未检测到独立钢琴谱，可选估算根音。':'伴奏与谱表显示、其他声部伴唱分开控制。';
    const notes=track.notes.filter(n=>n.bar>=a-1&&n.bar<b).map((n,i)=>({...n,index:i,m:n.rest?null:n.m+oct}));
    ex={mode:5,music,track,notes,pivot:0,begin:a-1,end:b,page:a-1,id:'book:'+current.id+':'+a+':'+b+':'+$('voiceScore').value};
    $('status').textContent=notes.some(n=>!n.rest)?'可先听示范，再跟随谱面视唱。':'这一段所选声部休止，可切换声部或选择其他小节。';
    ex.size=pageSize();staves();remember();tempo();render();
  }
  function range(a,b){$('fromBar').value=a;$('toBar').value=b;setRange()}
  const defaultsSize={scoreWidth:74,scoreHeight:68,scoreZoom:120};
  function resizeSheet(repaint=true){
    const width=+$('scoreWidth').value,height=+$('scoreHeight').value;
    const area=layout(),room=area.clientWidth;
    area.classList.toggle('underScore',room*(1-width/100)<275);
    area.style.setProperty('--sheet-width',width+'%');
    area.style.setProperty('--sheet-height',height+'dvh');
    $('widthValue').textContent=width+'%';
    $('heightValue').textContent=height+'%';
    $('zoomValue').textContent=$('scoreZoom').value+'%';
    if(repaint!==false&&mode===5&&current)render();
  }
  function exitFocus(){
    document.body.classList.remove('scoreFocus');
    $('focusScore').textContent='放大看谱';
    $('focusScore').setAttribute('aria-pressed','false');
    $('scoreWidth').disabled=$('scoreHeight').disabled=false;
    if($('sizePanel').matches(':popover-open'))$('sizePanel').hidePopover();
  }
  function initSize(){
    const ids=Object.keys(defaultsSize);
    let request;
    const refresh=()=>{
      save('sheetSize',Object.fromEntries(ids.map(k=>[k,+$(k).value])));
      cancelAnimationFrame(request);request=requestAnimationFrame(resizeSheet);
    };
    const saved=read('sheetSize');
    for(const k of ids){
      $(k).value=saved?.[k]??defaultsSize[k];
      $(k).oninput=refresh;
    }
    $('sizeReset').onclick=()=>{for(const k of ids)$(k).value=defaultsSize[k];refresh()};
    $('focusScore').onclick=()=>{
      if(document.body.classList.contains('scoreFocus'))exitFocus();
      else{
        document.body.classList.add('scoreFocus');
        $('focusScore').textContent='退出放大';
        $('focusScore').setAttribute('aria-pressed','true');
        $('scoreWidth').disabled=$('scoreHeight').disabled=true;
      }
      resizeSheet();
    };
    window.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&document.body.classList.contains('scoreFocus')&&!$('sizePanel').matches(':popover-open'))$('focusScore').click();
    });
    window.addEventListener('resize',()=>{if(mode===5&&current)resizeSheet()});
    resizeSheet();
  }
  function init(){
    initSize();
    if(host){
      host.addEventListener('message',({data:s})=>{
        if(typeof s!=='string'||!s.startsWith('omr:'))return;
        connected=true;
        if(s.startsWith('omr:progress:')||s==='omr:verify'||s==='omr:extract'){
          const [,stage,bytes,total]=s.split(':');download(stage,+bytes,+total);return;
        }
        if(s==='omr:ready'||s==='omr:missing'){
          engine=s==='omr:ready';engineStatus();
          if(installing&&engine){download('ready');message('请点击「导入曲谱」选择 PDF。')}
        }else if(pending){
          const p=pending;pending=null;$('cancelOmr').hidden=true;
          if(s.startsWith('omr:error:'))p.reject(Error(s.slice(10)));
          else try{p.resolve(s.slice(9).split(',').map(b64=>Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0))))}catch(e){p.reject(e)}
        }else if(s.startsWith('omr:error:')){download('error');$('installOmr').disabled=false;message(s.slice(10),true)}
      });
      host.postMessage('omr:check');
      setTimeout(()=>{if(!connected)$('pdfInfo').textContent='当前窗口未连接识谱组件，请退出旧窗口并重新打开 2.6 版拾谱.exe。'},3500);
    }
    engineStatus();
    $('installOmr').onclick=()=>{message('');download('connect');host.postMessage('omr:install')};
    $('cancelDownload').onclick=()=>{$('cancelDownload').disabled=true;host.postMessage('omr:cancel')};
    $('cancelOmr').onclick=()=>host.postMessage('omr:cancel');
    $('fileScore').onchange=e=>{const files=[...e.target.files];e.target.value='';importFiles(files)};
    $('importScore').onclick=()=>$('fileScore').click();
    $('dropScore').ondragover=e=>{e.preventDefault();$('dropScore').classList.add('over')};
    $('dropScore').ondragleave=()=>$('dropScore').classList.remove('over');
    $('library').ondragover=e=>e.preventDefault();
    $('library').ondrop=e=>{e.preventDefault();$('dropScore').classList.remove('over');if(!$('localArea').hidden)importFiles([...e.dataTransfer.files])};
    $('findScore').oninput=list;
    $('sample').onclick=()=>{const xml=Score.sample();open({id:'sample',source:'示例',title:'晚风',xml},Score.parse(xml))};
    $('shelf').onclick=home;
    $('exportScore').onclick=()=>{
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([current.xml],{type:'application/octet-stream'}));
      a.download=current.title.replace(/[\\/:*?"<>|]/g,'_')+'.musicxml';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    };
    $('cancelEdit').onclick=()=>$('editScore').close();
    $('editScore').querySelector('form').onsubmit=async e=>{
      e.preventDefault();const title=$('bookName').value.trim();if(!title)return;
      try{const rec=await storage('get',editing.id);rec.title=title;await storage('put',rec);await refresh();$('editScore').close()}
      catch(e){$('bookNotice').textContent=e.message}
    };
    $('removeScore').onclick=async()=>{
      if(!removeConfirm){removeConfirm=true;$('removeScore').textContent='确认移除';$('bookNotice').textContent='将删除库内副本。原文件不受影响，PDF 识别结果请先导出备份。';return}
      try{await storage('delete',editing.id);save('score-'+editing.id,null);await refresh();$('editScore').close();message('已移除库内副本。')}
      catch(e){$('bookNotice').textContent=e.message}
    };
    for(const k of fields.slice(0,4))$(k).onchange=()=>setRange(k);
    $('repeatBars').onchange=remember;
    $('pianoMode').onchange=()=>setRange();
    $('prevBars').onclick=()=>range(Math.max(1,2*ex.begin-ex.end+1),ex.begin);
    $('nextBars').onclick=()=>range(ex.end+1,2*ex.end-ex.begin);
    $('pageBars').onchange=()=>{
      const size=pageSize();$('pageBars').value=size;
      if(ex.end-ex.begin===ex.size||size>ex.end-ex.begin)range(ex.begin+1,ex.begin+size);
      else setRange();
    };
    $('fourBars').onclick=()=>range(ex.page+1,Math.min(ex.end,ex.page+ex.size));
    $('allBars').onclick=()=>range(1,music.bars.length);
    for(const id of ['pagePrev','pageNext'])$(id).onclick=()=>{
      stop();ex.page+=id==='pagePrev'?-ex.size:ex.size;render();
    };
  }
  async function downloadScore(xml,title){
    if(typeof xml!=='string'||typeof title!=='string')throw Error('云端谱面数据不完整。');
    const {rec,duplicate}=await storeScore(new TextEncoder().encode(xml),title+'.musicxml',false);
    if(!duplicate){
      rec.title=title.slice(0,120);rec.source='云端曲谱';await storage('put',rec);
    }
    $('findScore').value='';
    await refresh();
    return {rec,duplicate};
  }
  return {downloadScore,localList:()=>records.map(({id,title})=>({id,title})),localScore:id=>storage('get',id),
    init,configure,settings,home,remember,opened:()=>!!current,render:()=>{if(current)Sheet.draw()},play:which=>Sheet.play(which)};
})();

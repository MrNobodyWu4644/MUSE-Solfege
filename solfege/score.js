'use strict';
const Score=(()=>{
  const cap=24*1024*1024, eps=.0001;
  function requireOk(ok,msg='乐谱数据不完整或格式不支持。'){if(!ok)throw Error(msg)}
  function decode(bytes){
    const bom=bytes[0]===255?'utf-16le':bytes[0]===254?'utf-16be':null;
    const enc=/encoding\s*=\s*['"]([\w.-]+)/i.exec(new TextDecoder().decode(bytes.subarray(0,160)))?.[1];
    return new TextDecoder(bom||enc||'utf-8').decode(bytes);
  }
  function doc(xml){
    requireOk(xml.length<=cap&&!/<!ENTITY/i.test(xml),'文件过大或包含不支持的实体声明。');
    let d=new DOMParser().parseFromString(xml,'application/xml');
    requireOk(!d.querySelector('parsererror'),'XML 解析失败，请检查文件是否完整。');
    return d.documentElement;
  }
  // Read the MusicXML rootfile without extracting arbitrary archive paths to disk.
  async function unpack(bytes){
    requireOk(bytes.length<=cap,'请将曲谱拆分到 24 MB 以内。');
    if(bytes[0]!==80||bytes[1]!==75)return decode(bytes);
    const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=p=>dv.getUint16(p,true),u32=p=>dv.getUint32(p,true);
    let end=bytes.length-22;
    while(end>=0&&u32(end)!==0x06054b50)end--;
    requireOk(end>=0&&u16(end+10)<4096,'MXL 压缩文件损坏或过大。');
    const entries=new Map();
    for(let i=0,p=u32(end+16);i<u16(end+10);i++){
      requireOk(u32(p)===0x02014b50);
      const name=new TextDecoder().decode(bytes.subarray(p+46,p+46+u16(p+28)));
      entries.set(name,p);
      p+=46+u16(p+28)+u16(p+30)+u16(p+32);
    }
    async function entry(name){
      const p=entries.get(name);
      requireOk(p!=null,'MXL 中未找到主乐谱。');
      const loc=u32(p+42),start=loc+30+u16(loc+26)+u16(loc+28),len=u32(p+24);
      requireOk(len<=cap&&u32(loc)===0x04034b50&&!(u16(p+8)&1),'压缩乐谱过大或已加密。');
      const raw=bytes.subarray(start,start+u32(p+20));
      if(!u16(p+10))return decode(raw);
      requireOk(u16(p+10)===8,'MXL 压缩方式不受支持。');
      const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),dest=new Uint8Array(len);
      let offset=0;
      for(;;){
        const {value,done}=await reader.read();if(done)break;
        if(offset+value.length>len){reader.cancel();throw Error('压缩文件长度异常。')}
        dest.set(value,offset);offset+=value.length;
      }
      requireOk(offset===len);return decode(dest);
    }
    const manifest='META-INF/container.xml';
    const root=entries.has(manifest)?doc(await entry(manifest)).querySelector('rootfile')?.getAttribute('full-path'):null;
    return entry(root||[...entries.keys()].find(n=>!n.startsWith('META-INF/')&&/\.(musicxml|xml)$/i.test(n)));
  }
  const txt=(el,sel,def='')=>el.querySelector(sel)?.textContent.trim()||def;
  const num=(el,sel,def=0)=>{const n=Number(txt(el,sel,def));return Number.isFinite(n)?n:def};
  const code=(p,s,v)=>JSON.stringify([p,s,v]);
  const sign=n=>['𝄫','♭','','♯','𝄪'][n+2]||'';
  const keyAcc=(letter,f)=>(f>0?'FCGDAEB':'BEADGCF').slice(0,Math.abs(f)).includes(letter)?Math.sign(f):0;
  // MusicXML can encode divisi as independent timelines or simultaneous chord heads.
  // A change of stem alone is not evidence of a second singer.
  function section(label){
    const s=label.normalize('NFKC').toUpperCase().replace(/SOPRANO|女高音?/g,'S').replace(/ALTO|女低音?/g,'A')
      .replace(/TENOR|男高音?/g,'T').replace(/BASS|男低音?/g,'B').replace(/[\s.·,，、&+\/\-]/g,'');
    const pair=/^([SATB])(?:1|I)([SATB])?(?:2|II)$/.exec(s);
    if(pair)return [pair[1]+'1',(pair[2]||pair[1])+'2'];
    if(/^[SATB]{2}$/.test(s)&&s[0]!==s[1])return [...s];
    if(/^[SATB]$/.test(s))return [s+'1',s+'2'];
    return null;
  }
  function connections(notes,issue){
    const open=new Map();
    for(let i=0;i<notes.length;i++){
      const n=notes[i],a=notes[i-1];
      if(n.rest)continue;
      if(n.tieIn||a?.tieOut){
        if(a&&!a.rest&&a.m===n.m&&Math.abs(a.start+a.dur-n.start)<eps){
          n.tieIn=a.tieOut=true;
        }else{
          if(n.tieIn){n.tieIn=false;issue(n.bar,'延音线缺少同音起点')}
          if(a?.tieOut){a.tieOut=false;issue(a.bar,'延音线缺少同音终点')}
        }
      }
      for(const x of n.slurs.filter(x=>x.end)){
        const first=open.get(x.id);
        if(first){
          (first.arcs??=[]).push({end:n.bar,at:n.t,side:first.sides[x.id]||x.side});
          open.delete(x.id);
        }else issue(n.bar,'连音线缺少起点');
      }
      for(const x of n.slurs.filter(x=>!x.end)){
        if(open.has(x.id))issue(open.get(x.id).bar,'连音线缺少终点');
        open.set(x.id,n);(n.sides??={})[x.id]=x.side;
      }
    }
    for(const n of open.values())issue(n.bar,'连音线缺少终点');
    for(let i=0;i<notes.length;i++)if(notes[i].tieOut&&!notes[i+1]?.tieIn){
      notes[i].tieOut=false;issue(notes[i].bar,'延音线缺少终点');
    }
  }
  function parse(xml){
    const root=doc(xml),timewise=root.localName==='score-timewise';
    requireOk(timewise||root.localName==='score-partwise','这个 XML 不是 MusicXML 乐谱。请从制谱软件导出 MusicXML。');
    const issues=new Map(),sections=new Map();
    const issue=(j,reason)=>{if(!issues.has(j))issues.set(j,new Set());issues.get(j).add(reason)};
    const labels=new Map(),pianos=new Set(),parts=new Map(),groups=new Map(),bars=[],warnings=new Set();
    for(const part of root.querySelectorAll('part-list > score-part')){
      labels.set(part.id,txt(part,'part-name')||txt(part,'instrument-name'));
      sections.set(part.id,section(txt(part,'part-abbreviation'))||section(labels.get(part.id)));
      const label=[txt(part,'part-name'),txt(part,'part-abbreviation'),txt(part,'instrument-name')].join(' ');
      if(/piano|pianoforte|klavier|钢琴|鋼琴|ピアノ|\b(pno|pian|pf|kbd)\b/i.test(label))pianos.add(part.id);
    }
    if(timewise){
      Array.from(root.children).filter(x=>x.localName==='measure').forEach((m,i)=>{
        for(const p of m.children)if(p.localName==='part'){
          if(!parts.has(p.id))parts.set(p.id,[]);
          parts.get(p.id)[i]=p;
        }
      });
    }else{
      for(const p of root.children)if(p.localName==='part')
        parts.set(p.id||String(parts.size),Array.from(p.children).filter(x=>x.localName==='measure'));
    }
    if(root.querySelector('repeat,ending,segno,coda'))warnings.add('按书写顺序练习，未展开反复和跳转');
    if(root.querySelector('grace'))warnings.add('略去装饰音');
    let total=0;
    const harmony=[];
    for(const [part,measures] of parts){
      let div=1,transpose=0,fifths=null,meter=null;
      const clefs=new Map();
      measures.forEach((measure,j)=>{
        requireOk(j<5000,'请分段导入超长乐谱。');
        const source=timewise?measure.parentNode:measure;
        const b=bars[j]??={length:0,implicit:source.getAttribute('implicit')==='yes',label:source.getAttribute('number')||String(j+1)};
        let cursor=0,last=0,previousId,previousGroup;
        for(const el of measure.children){
          const tag=el.localName;
          if(tag==='harmony'){
            const step=txt(el,'root-step'),kind=txt(el,'kind');
            if((step&&letter.includes(step))||kind==='none')
              harmony.push({bar:j,t:Math.max(0,cursor+num(el,'offset')/div),root:kind==='none'?null:mod(natural[letter.indexOf(step)]+num(el,'root-alter')+transpose,12)});
          }
          if(tag==='attributes'){
            div=num(el,'divisions',div);requireOk(div>0);
            if(el.querySelector('transpose'))transpose=num(el,'transpose chromatic')+12*num(el,'transpose octave-change');
            if(el.querySelector('key fifths'))fifths=Math.max(-7,Math.min(7,Math.round(num(el,'key fifths'))));
            if(el.querySelector('time beats')){
              const beats=txt(el,'time beats').split('+').reduce((a,s)=>a+Number(s),0),val=num(el,'time beat-type');
              if(Number.isInteger(beats)&&beats>0&&beats<=64&&[1,2,4,8,16,32].includes(val))meter={beats,val};
            }
            for(const c of el.querySelectorAll('clef')){
              const symbol=txt(c,'sign');
              clefs.set(c.getAttribute('number')||'1',{clef:symbol==='F'?'bass':symbol==='C'?(num(c,'line')===4?'tenor':'alto'):'treble',oct:num(c,'clef-octave-change')});
            }
          }
          if(!['note','forward','backup'].includes(tag)||el.querySelector('grace'))continue;
          const duration=num(el,'duration')/div;
          requireOk(duration>=0&&duration<=128,'音符时值异常，请检查谱面。');
          if(tag==='backup'){cursor=Math.max(0,cursor-duration);continue}
          const chord=el.querySelector('chord');
          if(!chord){last=cursor;cursor+=duration}
          b.length=Math.max(b.length,last+duration,cursor);
          requireOk(b.length<=256,'小节长度超出范围。');
          if(tag==='forward'||!duration)continue;
          requireOk(++total<=120000,'谱面过长，请分段导入。');
          const staff=txt(el,'staff',chord?previousGroup?.staff||'1':'1');
          const voice=txt(el,'voice',chord?previousGroup?.voice||'1':'1'),id=code(part,staff,voice);
          const {clef,oct}=clefs.get(staff)||{clef:'treble',oct:0};
          const step=txt(el,'pitch step'),idx=letter.indexOf(step),o=num(el,'pitch octave',4),alter=Math.round(num(el,'pitch alter'));
          const rest=!step||idx<0||!!el.querySelector('rest');
          const m=12*(o+1)+natural[idx]+alter+transpose;
          if(!rest&&(!Number.isFinite(m)||m<0||m>127))continue;
          if(rest&&(el.getAttribute('print-object')==='no'||el.getAttribute('print-spacing')==='no'))continue;
          let g=chord&&id===previousId?previousGroup:null;
          if(!g){
            for(let layer=0;;layer++){
              requireOk(layer<32,'同时发声数过多。');
              const key=layer?code(part,staff,[voice,layer]):id;
              if(!groups.has(key))groups.set(key,{part,staff,voice:layer?voice+'.'+(layer+1):voice,events:[],name:labels.get(part)||('声部 '+(groups.size+1))});
              g=groups.get(key);
              if(g.bar!==j){g.bar=j;g.intervals=[]}
              // Only a genuine overlap after backup creates another timeline.
              const overlap=g.intervals.filter(a=>a.t+eps<last+duration&&last+eps<a.t+a.dur);
              if(!overlap.length)break;
              if(rest&&overlap.some(a=>!a.rest)){g=null;break}
              if(!rest&&overlap.every(a=>a.rest)){
                overlap.forEach(a=>a.hidden=true);break;
              }
            }
          }
          if(!g)continue;
          previousId=id;previousGroup=g;
          const n={bar:j,t:last,dur:duration,clef,oct,step,o,alter,m:rest?null:m,rest,
            name:rest?'休止':step+sign(alter)+o,lyric:txt(el,'lyric text').slice(0,32),type:txt(el,'type'),
            dots:el.querySelectorAll('dot').length,actual:num(el,'actual-notes'),normal:num(el,'normal-notes'),
            slurs:Array.from(el.querySelectorAll('notations slur')).filter(s=>['start','stop'].includes(s.getAttribute('type')))
              .map(s=>({id:s.getAttribute('number')||'1',end:s.getAttribute('type')==='stop',side:s.getAttribute('placement')})),
            tieIn:!!el.querySelector('tie[type="stop"],tied[type="stop"],tied[type="continue"]'),
            tieOut:!!el.querySelector('tie[type="start"],tied[type="start"],tied[type="continue"]')};
          const prev=g.events.at(-1);
          if(chord&&prev&&prev[0].bar===j&&Math.abs(prev[0].t-last)<eps)prev.push(n);
          else {g.events.push([n]);g.intervals.push(n)}
        }
        if(meter)b.meter??=meter;
        if(fifths!=null)b.fifths??=fifths;
      });
    }
    let time=0;
    for(const b of bars){
      b.meter??={beats:4,val:4};b.fifths??=0;
      const {beats,val}=b.meter;
      const expected=beats*4/val;
      if(b.length>expected+eps)issue(bars.indexOf(b),'时值超过拍号');
      if(b.length&&b.length<expected-eps&&b!==bars[0]&&b!==bars.at(-1)&&!b.implicit)issue(bars.indexOf(b),'小节时值不足');
      b.length=b.length||expected;b.start=time;time+=b.length;
    }
    const tracks=[];
    const all=[...groups.values()].filter(g=>g.events.some(c=>c.some(n=>!n.rest)));
    for(const g of all){
      const same=all.filter(a=>a.part===g.part);
      const staff=new Set(same.map(a=>a.staff)).size>1?' · 谱表 '+g.staff:'';
      const voice=same.filter(a=>a.staff===g.staff).length>1?' · 声部 '+g.voice:'';
      g.events=g.events.filter(c=>!c[0].hidden);
      const count=g.events.reduce((k,c)=>Math.max(k,c.length),1);
      requireOk(count<=32,'同时发声数过多。');
      g.events.sort((a,b)=>a[0].bar-b[0].bar||a[0].t-b[0].t);
      g.events.forEach(c=>c.sort((a,b)=>b.m-a.m));
      const peers=same.filter(a=>a.staff===g.staff).sort((a,b)=>a.voice.localeCompare(b.voice,'en',{numeric:true}));
      const sectionNames=sections.get(g.part);
      const pair=sectionNames&&peers.length*count===2&&!pianos.has(g.part)&&!staff&&peers.every(x=>x===g||x.events.every(c=>c.length===1));
      for(let lane=0;lane<count;lane++){
        const name=pair?sectionNames[peers.indexOf(g)+lane]:g.name+staff+voice+(count>1?' · '+(lane===0?'上声部':lane===count-1?'下声部':'中声部 '+lane):'');
        const notes=g.events.map(c=>{
          const n=c[Math.min(lane,c.length-1)],b=bars[n.bar],f=b.fifths;
          const sol=sign(n.alter-keyAcc(n.step,f))+syll[mod(letter.indexOf(n.step)-4*f,7)];
          return {...n,start:b.start+n.t,sol};
        });
        if(!lane&&peers.length===1&&!pianos.has(g.part)){
          for(const [i,n] of notes.entries()){
            if(notes[i+1]?.bar!==n.bar&&n.t+n.dur<bars[n.bar].length-eps)
              issue(n.bar,'声部比同小节其他声部短');
          }
        }
        connections(notes,issue);
        const piano=pianos.has(g.part);
        const staveName=pair&&peers.length===2?name:g.name+(staff?(piano?(g.staff==='1'?' 右手':' 左手'):staff):'')+voice;
        if(lane===0)notes.forEach((n,i)=>{n.chord=g.events[i].filter(a=>!a.rest).slice().reverse()});
        tracks.push({name,notes,piano,staveName,group:code(g.part,g.staff,g.voice),lane});
      }
    }
    requireOk(tracks.length,'未找到有音高的声部。请检查乐谱或换用清晰的五线谱。');
    // For four unnamed vocal staves, give score-order suggestions without overwriting named parts.
    const choir=tracks.filter(t=>!t.piano);
    if(choir.length===4&&choir.every(t=>/^Voice$/i.test(t.name))&&new Set(choir.map(t=>t.group)).size===4){
      choir.forEach((t,i)=>{t.name=t.staveName=['女高音 S','女低音 A','男高音 T','男低音 B'][i]+'（推测）'});
      warnings.add('按谱表顺序推测 SATB，请核对');
    }
    const names=new Set();
    tracks.forEach((t,i)=>{if(names.has(t.name))t.name+=' · '+(i+1);names.add(t.name)});
    const changes=harmony.filter(h=>bars[h.bar]).map(h=>({...h,start:bars[h.bar].start+h.t})).sort((a,b)=>a.start-b.start);
    return {title:txt(root,'work-title')||txt(root,'movement-title'),author:txt(root,'creator[type="composer"]'),bars,tracks,changes,issues:[...issues].sort((a,b)=>a[0]-b[0]).map(([bar,reasons])=>({bar,reason:[...reasons].join('、')})),warning:[...warnings].join('，')};
  }
  function sample(){
    const voices=['女高音 S','女低音 A','男高音 T','男低音 B'];
    const music=['EFGA GFED EFGA GFED FGAE DCDE GFED C','CCEC EDCB CCEC EDCB CDCC BABC EDCB G','GAGA GBGG GAGA GBGG ABAG GFGG GBGG E','CFCF CGCG CFCF CGCG FGFC GFGC CGCG C'].map(x=>x.replaceAll(' ',''));
    const chords={C:['C3','G3','C4','E4'],F:['F2','A3','C4','F4'],G:['G2','G3','B3','D4']};
    const accompaniment=Array.from({length:8},(_,j)=>{
      const attrs='<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>';
      const stave=s=>Array.from({length:j===7?1:4},(_,i)=>{
        const root=music[3][j*4+i],chord=chords[root];
        return (s===1?'<harmony><root><root-step>'+root+'</root-step></root><kind>major</kind></harmony>':'')+
          (s===2?chord.slice(0,1):chord.slice(1)).map(([step,oct],l)=>'<note>'+(l?'<chord/>':'')+'<pitch><step>'+step+'</step><octave>'+oct+'</octave></pitch><duration>'+(j===7?4:1)+'</duration><voice>'+s+'</voice><type>'+(j===7?'whole':'quarter')+'</type><staff>'+s+'</staff></note>').join('');
      }).join('');
      return '<measure number="'+(j+1)+'">'+(j?'':attrs)+stave(1)+'<backup><duration>4</duration></backup>'+stave(2)+'</measure>';
    }).join('');
    const steps=(i,j)=>music[i][j];
    return '<score-partwise version="4.0"><work><work-title>晚风</work-title></work><part-list>'+
      voices.map((v,i)=>'<score-part id="P'+i+'"><part-name>'+v+'</part-name></score-part>').join('')+'<score-part id="K"><part-name>钢琴</part-name></score-part></part-list>'+
      voices.map((v,i)=>'<part id="P'+i+'">'+Array.from({length:8},(_,j)=>{
        const bass=i===3,sign=bass?'<sign>F</sign><line>4</line>':'<sign>G</sign><line>2</line>';
        const attr='<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef>'+sign+(i===2?'<clef-octave-change>-1</clef-octave-change>':'')+'</clef></attributes>';
        return '<measure number="'+(j+1)+'">'+(j?'':attr)+Array.from({length:j===7?1:4},(_,k)=>{
          const letter=steps(i,j*4+k),oct=i===0?(j===7?5:4):i===1?('BG'.includes(letter)?3:4):i===2?(letter==='C'?4:3):letter==='G'?2:3;
          return '<note><pitch><step>'+letter+'</step><octave>'+oct+'</octave></pitch><duration>'+(j===7?4:1)+'</duration><type>'+(j===7?'whole':'quarter')+'</type></note>';
        }).join('')+'</measure>';
      }).join('')+'</part>').join('')+'<part id="K">'+accompaniment+'</part></score-partwise>';
  }
  return {parse,unpack,sample,keyAcc};
})();

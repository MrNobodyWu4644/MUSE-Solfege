'use strict';
const Sheet=(()=>{
  const durations={whole:'w',half:'h',quarter:'q',eighth:'8','16th':'16','32nd':'32','64th':'64','128th':'128'};
  const guess=d=>{
    for(let i=0;i<=7;i++)for(let dots=0;dots<=2;dots++)
      if(Math.abs(d-4/2**i*(2-1/2**dots))<.001)return [Object.values(durations)[i],dots];
    return [d>=2?'h':d>=1?'q':d>=.5?'8':'16',0];
  };
  const signature=f=>keys[f+4]||'Cb';
  const pulse=({beats,val})=>4/val*(beats>=6&&beats%3===0&&val===8?3:1);
  function measureItems(events,b){
    const items=[];let cursor=0;
    function fill(until){
      let gap=until-cursor;
      if(gap<.001)return;
      for(let i=0;i<24&&gap>.001;i++){
        const dur=[4,3,2,1.5,1,.75,.5,.375,.25,.125,.0625].find(v=>v<=gap+.001)||gap;
        items.push({rest:true,spacer:true,t:until-gap,dur});gap-=dur;
      }
    }
    for(const n of events){fill(n.t);items.push(n);cursor=n.t+n.dur}
    fill(b.length);return items;
  }
  // Anchor each curve in score time, clipping it at system and page boundaries.
  function drawSlurs(svg,parts,anchors,page,limit,cols,margin,w,rh,gap){
    const xy=(n)=>n.bar+':'+n.t;
    parts.forEach((part,k)=>{
      const map=anchors[k];
      for(const n of part.notes)for(const a of n.arcs||[]){
        if(a.end<page||n.bar>=limit)continue;
        const from=map.get(xy(n)),to=map.get(a.end+':'+a.at);
        const first=Math.floor((Math.max(page,n.bar)-page)/cols),last=Math.floor((Math.min(limit-1,a.end)-page)/cols);
        const side=a.side==='below'?1:a.side==='above'?-1:(from||to)?.getStemDirection()===1?1:-1;
        const head=g=>side>0?Math.max(...g.getYs()):Math.min(...g.getYs());
        for(let row=first;row<=last;row++){
          const f=row===first&&from,t=row===last&&to;
          const x1=f?f.getAbsoluteX()+6:margin+4,x2=t?t.getAbsoluteX()+5:margin+(w-margin-6)*Math.min(cols,limit-page-row*cols)/cols-3;
          if(x2<=x1+1)continue;
          const y=row*rh+8+k*gap+60+side*29;
          const y1=f?head(f)+side*11:y,y2=t?head(t)+side*11:y;
          const dx=(x2-x1)*.29,bend=Math.min(27,9+dx*.15)*side;
          const c1=y1+bend,c2=y2+bend;
          const arc=document.createElementNS(svg.namespaceURI,'path');
          arc.setAttribute('class','music-slur');arc.setAttribute('fill','#39274e');
          arc.setAttribute('d',['M',x1,y1,'C',x1+dx,c1,x2-dx,c2,x2,y2,
            'C',x2-dx,c2+side*2.1,x1+dx,c1+side*2.1,x1,y1,'Z'].join(' '));
          svg.append(arc);
        }
      }
    });
  }
  function draw(){
    const el=$('score'),vf=Vex.Flow;
    const oldSvg=el.querySelector('svg');
    const oldScale=oldSvg&&oldSvg.getBoundingClientRect().width/oldSvg.viewBox.baseVal.width;
    const oldBar=oldScale&&ex.renderPage===ex.page?el.scrollTop/(oldScale*ex.lineHeight)*ex.columns:0;
    el.replaceChildren();drawn=[];
    const {music,track,notes,page,end,staves,size}=ex,rows=[];
    const multi=staves.length>1,limit=Math.min(page+size,end);
    const layers=staves.map(t=>{
      const source=t===track?notes:t.notes,byBar=new Map();
      for(const n of source)if(n.bar>=page&&n.bar<limit){
        if(!byBar.has(n.bar))byBar.set(n.bar,[]);
        byBar.get(n.bar).push(n);
      }
      return {t,byBar,last:t.notes.find(n=>n.bar>=page)||t.notes.at(-1)};
    });
    for(let j=page;j<limit;j++){
      const b=music.bars[j];
      rows.push({j,b,lines:layers.map(layer=>{
        const events=layer.byBar.get(j)||[];
        const first=events[0]||layer.last;layer.last=first;
        return {first,items:measureItems(events,b),part:layer.t};
      })});
    }
    const zoom=+$('scoreZoom').value/100;
    const show=$('names').checked,margin=multi?89:6,width=(el.clientWidth||680)/zoom;
    const maxEvents=Math.max(...rows.flatMap(r=>r.lines.map(l=>l.items.length)));
    const overhead=margin+94+Math.max(...rows.map(r=>Math.abs(r.b.fifths)))*11;
    const minBar=48+maxEvents*(show?30:26);
    const cols=Math.min(rows.length,Math.max(1,Math.floor((width-overhead)/Math.max(minBar,multi?228:199))),4);
    const w=Math.max(width,overhead+cols*minBar);
    const gap=multi?128:139,rh=gap*staves.length+(multi?20:0),h=rh*Math.ceil(rows.length/cols)+12,sw=(w-margin-6)/cols;
    const renderer=new vf.Renderer(el,vf.Renderer.Backends.SVG);renderer.resize(w,h);
    const ctx=renderer.getContext();ctx.setFillStyle('#2b2236');ctx.setStrokeStyle('#2b2236');
    $('key').textContent=track.name+'　·　第 '+(page+1)+' – '+limit+' 小节';
    $('turnPage').hidden=end-ex.begin<=size;
    $('pagePrev').disabled=page<=ex.begin;$('pageNext').disabled=limit===end;
    const previous=[],anchors=staves.map(()=>new Map());
    try{
      rows.forEach(({b,lines,j},r)=>{
        const {beats,val}=b.meter,pr=rows[r-1],col=r%cols,sys=Math.floor(r/cols);
        const x=margin+col*sw,y0=sys*rh+8;
        const parts=lines.map(({first,items,part},idx)=>{
          const y=y0+idx*gap,clef=first.clef,prev=pr?.lines[idx].first;
          const stave=new vf.Stave(x,y,sw);
          if(!col||prev.clef!==clef||prev.oct!==first.oct)stave.addClef(clef,'default',first.oct===-1?'8vb':first.oct===1?'8va':undefined);
          if(!col||pr.b.fifths!==b.fifths)stave.addKeySignature(signature(b.fifths),pr&&pr.b.fifths!==b.fifths?signature(pr.b.fifths):undefined);
          if(!r||pr.b.meter.beats!==beats||pr.b.meter.val!==val)stave.addTimeSignature(beats+'/'+val);
          if(j===music.bars.length-1)stave.setEndBarType(vf.Barline.type.END);
          stave.setContext(ctx).draw();
          if(!idx){ctx.setFont('Arial',12);ctx.fillText(String(j+1),x+4,y+19)}
          if(multi&&!col){
            const title=part.piano&&idx?part.staveName:part.name;
            ctx.setFont('Microsoft YaHei UI',12,idx?'normal':'bold');
            const rowText=title.replace(/ · 谱表 /g,' S').replace(/ · 声部 /g,' V').replace(' · ',' ');
            let line='',off=0;
            for(const ch of rowText){
              if(ctx.measureText(line+ch).width>margin-16){ctx.fillText(line,3,y+55+off);line='';off+=16}
              if(off>32)break;line+=ch;
            }
            if(line)ctx.fillText(line,3,y+55+off);
          }
          const acc=new Map();
          const glyphs=items.map(n=>{
            const [code,dots]=durations[n.type]?[durations[n.type],Math.min(2,n.dots||0)]:guess(n.dur);
            if(n.spacer){
              const ghost=new vf.GhostNote({duration:code+'d'.repeat(dots)});
              ghost.setStave(stave);
              const unit=960;ghost.setDuration(new vf.Fraction(Math.max(1,Math.round(n.dur*unit)),unit*4));
              return ghost;
            }
            const heads=idx&&part.piano&&n.chord?.length?n.chord:[n];
            const keys=heads.map(a=>a.rest?({bass:'d/3',treble:'b/4',alto:'c/4',tenor:'a/3'})[clef]:a.step.toLowerCase()+'/'+(a.o-a.oct));
            const g=new vf.StaveNote({clef,keys,duration:code+'d'.repeat(dots)+(n.rest?'r':''),auto_stem:true});
            g.setStave(stave);
            if(multi&&!idx)g.setStyle({fillStyle:'#65368f',strokeStyle:'#65368f'});
            for(let d=0;d<dots;d++)vf.Dot.buildAndAttach([g]);
            if(!n.rest){
              heads.forEach((a,k)=>{
                if((acc.get(keys[k])??Score.keyAcc(a.step,b.fifths))!==a.alter){
                  g.addModifier(new vf.Accidental(['bb','b','n','#','##'][a.alter+2]||'n'),k);
                  acc.set(keys[k],a.alter);
                }
              });
              const text=show&&!idx?n.sol:n.lyric;
              if(text)g.addModifier(new vf.Annotation(text).setFont('Microsoft YaHei UI',12).setVerticalJustification(vf.Annotation.VerticalJustify.BOTTOM),0);
            }
            if(!idx&&n.index!=null)drawn.push({g,bookIndex:n.index});
            return g;
          });
          const tuples=[];
          for(let i=0;i<items.length;i++){
            const n=items[i];
            if(n.actual>1&&n.actual<=12&&n.normal&&i+n.actual<=items.length&&items.slice(i,i+n.actual).every(a=>a.actual===n.actual)){
              tuples.push(new vf.Tuplet(glyphs.slice(i,i+n.actual),{num_notes:n.actual,notes_occupied:n.normal,ratioed:false,bracketed:true}));
              i+=n.actual-1;
            }
          }
          const beams=vf.Beam.generateBeams(glyphs,{groups:[new vf.Fraction(val===8&&beats%3===0?3:1,val)]});
          const voice=new vf.Voice({num_beats:beats,beat_value:val}).setStrict(false).addTickables(glyphs);
          voice.setStave(stave);
          return {voice,stave,items,glyphs,beams,tuples};
        });
        const fmt=new vf.Formatter(),startX=Math.max(...parts.map(p=>p.stave.getNoteStartX()));
        for(const {voice,stave} of parts){stave.setNoteStartX(startX);fmt.joinVoices([voice])}
        fmt.format(parts.map(p=>p.voice),Math.max(30,parts[0].stave.getNoteEndX()-startX-15));
        parts.forEach(({voice,stave,items,glyphs,beams,tuples},idx)=>{
          voice.draw(ctx,stave);for(const obj of [...beams,...tuples])obj.setContext(ctx).draw();
          const tie=(a,z)=>new vf.StaveTie({first_note:a,last_note:z,first_indices:[0],last_indices:[0]}).setContext(ctx).draw();
          items.forEach((n,i)=>{
            const g=glyphs[i];
            if(!n.rest)anchors[idx].set(n.bar+':'+n.t,g);
            if(n.tieIn)tie(previous[idx]?.row===sys?previous[idx].g:null,g);
            if(n.tieOut&&(i===items.length-1&&(col===cols-1||r===rows.length-1)))tie(g,null);
            previous[idx]=n.tieOut?{g,row:sys}:null;
          });
        });
      });
      const svg=el.querySelector('svg');svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.style.height='auto';
      svg.style.width='100%';svg.style.display='block';
      drawSlurs(svg,staves,anchors,page,limit,cols,margin,w,rh,gap);
      ex.lineHeight=rh;ex.columns=cols;ex.renderPage=page;
      el.scrollLeft=0;
      el.scrollTop=oldBar/cols*rh*svg.getBoundingClientRect().width/w;
      for(const {g} of drawn){
        const rect=document.createElementNS(svg.namespaceURI,'rect');
        Object.entries({x:g.getAbsoluteX()-5,y:g.getYs()[0]-15,width:23,height:30,rx:6,fill:'#e0c2fc',opacity:0}).forEach(([k,v])=>rect.setAttribute(k,v));
        svg.insertBefore(rect,svg.firstChild);g.halo=rect;
      }
      light(active);
      if(isPlaying&&notes[active])follow(notes[active].bar);
    }catch(e){
      console.warn('谱面排版失败',e);
      drawn=[];el.replaceChildren();
      el.textContent='这段乐谱暂时无法排版。音名参考　'+rows.map(r=>r.lines[0].items.map(n=>n.spacer?'':n.rest?'休':n.name).join(' ')).join(' | ');
    }
  }
  function follow(j){
    const el=$('score'),svg=el.querySelector('svg');
    if(!svg)return;
    const line=Math.floor((j-ex.page)/ex.columns);
    const h=ex.lineHeight*svg.getBoundingClientRect().width/svg.viewBox.baseVal.width;
    if(line*h<el.scrollTop-1||line*h+Math.min(h,el.clientHeight)>el.scrollTop+el.clientHeight+1)
      el.scrollTop=line*h;
  }
  // Prefer the composer's harmony symbols. Estimate from simultaneous pitches only in their absence.
  function estimateRoot(midi){
    const bass=mod(Math.min(...midi),12),pcs=[...new Set(midi.map(m=>mod(m,12)))];
    if(pcs.length<2)return bass;
    let best=-Infinity,pick=bass;
    for(const root of pcs){
      const intervals=pcs.map(pc=>mod(pc-root,12));
      const third=intervals.includes(3)||intervals.includes(4);
      const fifth=intervals.includes(7)||intervals.includes(6)&&intervals.includes(3);
      const seventh=intervals.includes(10)||intervals.includes(11);
      const score=3*third+3*fifth+2*(third&&fifth)+seventh+(root===bass?1.25:0);
      if(score>best){best=score;pick=root}
    }
    return pick;
  }
  function roots(music,begin,end){
    const {tracks,bars,changes}=music;
    const keyboard=tracks.some(t=>t.piano);
    const source=tracks.filter(t=>t.piano===keyboard).flatMap(t=>t.notes.filter(n=>!n.rest&&n.bar>=begin&&n.bar<end)).sort((a,b)=>a.start-b.start);
    let ci=0,ni=0,chord,activeNotes=[];
    const out=[];
    for(let j=begin;j<end;j++){
      const b=bars[j],finish=b.start+b.length;
      for(let t=b.start;t<finish-.0001;){
        while(ci<changes.length&&changes[ci].start<=t+.0001)chord=changes[ci++];
        const next=Math.min(finish,t+pulse(b.meter),changes[ci]?.start??Infinity);
        while(ni<source.length&&source[ni].start<next-.0001)activeNotes.push(source[ni++]);
        activeNotes=activeNotes.filter(n=>n.start+n.dur>t+.0001);
        const root=chord?chord.root:activeNotes.length?estimateRoot(activeNotes.map(n=>n.m)):null;
        if(root!=null){
          const last=out.at(-1);
          if(last&&last.bar===j&&last.root===root&&Math.abs(last.start+last.dur-t)<.0001)last.dur+=next-t;
          else out.push({bar:j,start:t,dur:next-t,root,m:43+mod(root-7,12)});
        }
        t=next;
      }
    }
    return out;
  }
  function piano(m,t,len,vol){
    const f=440*2**((m-69)/12);
    for(const [partial,amp,decay] of [[1,1,1.45],[2,.41,.68],[3,.17,.32],[4,.08,.14]]){
      if(partial*f>=audio.sampleRate/2)continue;
      const o=audio.createOscillator(),g=audio.createGain(),gain=g.gain;
      o.frequency.value=partial*f*(1+.00009*(partial*partial-1));
      const hold=Math.min(len,decay*4);
      gain.setValueAtTime(0,t);gain.linearRampToValueAtTime(vol*amp,t+.004);
      gain.exponentialRampToValueAtTime(vol*amp*Math.exp(-hold/decay),t+hold);
      gain.linearRampToValueAtTime(0,t+hold+.06);
      o.connect(g);g.connect(bus);o.start(t);o.stop(t+hold+.07);
    }
  }
  function play(which){
    const {music,track,notes,begin,end}=ex,run=which==='go',ref=which==='ref',first=notes.find(n=>!n.rest);
    const bars=music.bars,unit=60/+$('speed').value,base=bars[begin].start,t0=audio.currentTime+.1,v=version;
    const prep=bars[begin].meter,step=pulse(prep),barLen=prep.beats*4/prep.val;
    const start=t0+(run?(barLen+1.5)*unit:0);
    const duration=(bars[end-1].start+bars[end-1].length-base)*unit;
    const sounds=[],events=[];
    const ui=(t,fn)=>events.push({t,fn});
    const add=(m,t,len,vol=.16,kind='triangle')=>sounds.push({m,t,len:Math.max(.026,len),vol,kind});
    ex.page=begin;draw();results=notes.map(()=>[]);
    if(!first&&ref){stop();$('status').textContent='本段休止，没有起音。';return}
    if(run||ref){
      if(first)add(first.m,t0,unit*1.2);
      $('status').textContent=first?'听起音　'+first.name:'所选声部本段休止';
    }
    if(run)for(let i=0;i<Math.round(barLen/step);i++){
      const t=start+(i*step-barLen)*unit;
      add(i?83:89,t,.05,.065,'sine');
      ui(t,()=>$('status').textContent='预备　'+(i+1)+' / '+Math.round(barLen/step));
    }
    if(!ref){
      for(let j=begin;j<end;j++){
        const b=bars[j],t=start+(b.start-base)*unit;
        ui(t,()=>{
          const page=begin+Math.floor((j-begin)/ex.size)*ex.size;
          if(page!==ex.page){ex.page=page;draw()}
          follow(j);
          $('status').textContent=(run?'请唱':'示范')+'　·　第 '+(j+1)+' 小节　·　'+b.meter.beats+'/'+b.meter.val;
        });
        if($('beat').checked)for(let i=0;i<b.length-.001;i+=pulse(b.meter))add(i?83:89,t+i*unit,.045,.052,'sine');
      }
      for(const n of notes){
        const t=start+(n.start-base)*unit;
        ui(t,()=>{light(n.index);singing=run&&!n.rest;goal=singing?n.m:null});
        if(!notes[n.index+1]||notes[n.index+1].start-n.start-n.dur>.001)
          ui(t+n.dur*unit,()=>{singing=false;goal=null;light(-1)});
      }
      const seen=new Set(),volume=.095/Math.sqrt(music.tracks.filter(t=>!t.piano).length||1);
      const accompaniment=$('pianoMode').value;
      if(accompaniment==='root')for(const n of roots(music,begin,end))
        add(n.m,start+(n.start-base)*unit,n.dur*unit*.94,.085,'piano');
      for(const part of music.tracks){
        const solo=part===track,keys=part.piano&&!solo;
        if(solo?run:keys?accompaniment!=='full':!$('harm').checked)continue;
        let last;
        for(const n of solo?notes:part.notes){
          if(n.bar<begin||n.bar>=end||n.rest)continue;
          const t=start+(n.start-base)*unit;
          if(n.tieIn&&last?.m===n.m&&Math.abs(last.until-t)<.001){
            last.until=t+n.dur*unit;last.len=(last.until-last.t)*.97;continue;
          }
          const key=(keys?'p':'v')+n.start+'-'+n.m;
          if(!solo&&seen.has(key))continue;
          seen.add(key);add(n.m,t,n.dur*unit*.94,keys?.042:solo?.165:volume,keys?'piano':solo?'triangle':'sine');
          last=sounds.at(-1);last.until=t+n.dur*unit;
        }
      }
    }
    const finish=ref?t0+1.5*unit:start+duration;
    sounds.sort((a,b)=>a.t-b.t);events.sort((a,b)=>a.t-b.t);
    let si=0,ei=0;
    // Schedule short windows so a long score does not create thousands of live oscillators.
    function pump(){
      if(version!==v)return;
      const now=audioPosition();
      while(si<sounds.length&&sounds[si].t<audio.currentTime+.33){
        const {m,t,len,vol,kind}=sounds[si++];if(t+len>=now){
          if(kind==='piano')piano(m,t,len,vol);else tone(m,t,len,vol,kind);
        }
      }
      while(ei<events.length&&events[ei].t<=now)events[ei++].fn();
      if(now<finish){timers[0]=setTimeout(pump,18);return}
      light(-1);goal=null;singing=isPlaying=false;tick();save('today',daily);
      if(run&&first){mark(true);if(stream)report(false)}
      $('status').textContent=ref?'起音结束。':run?'练唱结束，可听示范核对。':'示范结束。';
      if(!ref&&$('repeatBars').checked)timers[0]=setTimeout(()=>$('go').disabled||window.play(which),300);
    }
    pump();
  }
  return {draw,play,roots};
})();

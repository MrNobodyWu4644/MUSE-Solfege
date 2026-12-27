const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 try{
 const p=await browser.newPage({viewport:{width:1240,height:920}}),errors=[];
 p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
 await p.goto(pathToFileURL(path.resolve(process.argv[2]||'solfege/index.html')).href);
 p.setDefaultTimeout(5000);
 const shot=n=>p.screenshot({path:'work/ear-test/'+n+'.png'});
 const open=async()=>{await p.evaluate(()=>document.body.classList.add('desktop'));await p.click('body.atHome [data-entry="5"],body:not(.atHome) #tabs button[data-mode="5"]')};
 const file=(name,xml)=>p.setInputFiles('#fileScore',{name,mimeType:'application/xml',buffer:Buffer.from(xml)});
 await open();await p.click('#sample');await p.selectOption('#voiceScore','2');await p.check('#names');
 console.log('sample',await p.evaluate(()=>[ex.music.tracks.map(t=>t.name),drawn.length,ex.notes.length,$('status').innerText]));
 await shot('book');assert(await p.evaluate(()=>drawn.length===29&&$('voiceScore').options.length===4&&ex.size===8));
 await p.check('#showPiano');await p.check('#showChoir');await shot('parts');
 assert(await p.evaluate(()=>ex.staves.length===6&&drawn.length===29));
 assert.deepEqual(await p.evaluate(()=>Sheet.roots(ex.music,0,1).map(n=>n.root)),[0,5,0,5]);
 assert.deepEqual(await p.evaluate(()=>Sheet.roots({...ex.music,changes:[]},0,1).map(n=>n.root)),[0,5,0,5]);
 await p.uncheck('#harm');
 await p.evaluate(async()=>{
  await sound();const make=audio.createOscillator.bind(audio);
  audio.createOscillator=()=>{window.oscCount++;return make()};
 });
 const totals=[];
 for(const setting of ['full','root','off']){
   await p.selectOption('#pianoMode',setting);await p.evaluate(()=>window.oscCount=0);
   await p.click('#listen');await p.waitForFunction(()=>isPlaying&&oscCount>0);await p.waitForTimeout(80);
   totals.push(await p.evaluate(()=>oscCount));await p.click('#halt');
 }
 console.log('oscillators with full, root, off',totals);
 assert(totals[0]>totals[1]&&totals[1]>totals[2]);
 await p.click('#assignKeys summary');await p.locator('#instrumentList input').last().uncheck();assert.equal(await p.locator('#voiceScore option').count(),5);
 await p.locator('#instrumentList input').last().check();assert.equal(await p.locator('#voiceScore option').count(),4);
 await p.click('#assignKeys summary');
 await p.click('#shelf');
 const xml=await p.evaluate(()=>Score.sample());
 const n=(step,v,marks='')=>'<note>'+marks+'<pitch><step>'+step+'</step><octave>4</octave></pitch><duration>1</duration><voice>'+v+'</voice><type>quarter</type></note>';
 const attrs='<attributes><divisions>1</divisions><time><beats>2</beats><beat-type>4</beat-type></time></attributes>';
 const test='<score-partwise><part-list><score-part id="a"><part-name>合唱</part-name></score-part></part-list><part id="a"><measure number="1">'+attrs+n('C',1)+n('E',1,'<chord/>')+n('D',1)+'<backup><duration>2</duration></backup>'+n('G',2)+'<note><rest/><duration>1</duration><voice>2</voice></note></measure></part></score-partwise>';
 await file('合唱.xml',test);
 await p.waitForSelector('#voiceScore:visible');
 assert.deepEqual(await p.evaluate(()=>ex.music.tracks.map(t=>t.notes.map(n=>[n.m,n.start]))),[[[64,0],[62,1]],[[60,0],[62,1]],[[67,0],[null,1]]]);
 await p.selectOption('#voiceScore','2');
 await p.evaluate(()=>{$('speed').value=120;$('speed').dispatchEvent(new Event('input'));$('harm').checked=true;window.listTone=[];const f=tone;tone=(...a)=>{listTone.push(a[0]);f(...a)}});
 await p.click('#go');await p.waitForFunction(()=>isPlaying);await p.waitForFunction(()=>!isPlaying);
 const tones=await p.evaluate(()=>listTone);console.log('accompaniment',tones);
 assert.equal(tones.filter(m=>m===67).length,1);assert(tones.includes(64)&&tones.includes(60));
 await p.click('#shelf');
 await file('四声部.musicxml',xml);await p.waitForSelector('#voiceScore:visible');await p.selectOption('#voiceScore','3');
 await p.fill('#pageBars','4');await p.press('#pageBars','Tab');await p.click('#nextBars');await p.click('#shelf');
 await file('重复.musicxml',xml);await p.waitForSelector('#voiceScore:visible');assert.equal(await p.inputValue('#fromBar'),'5');
 await p.reload();await open();await p.waitForSelector('.song');assert.equal(await p.locator('.song').count(),2);
 await shot('library');await p.fill('#findScore','晚风');await p.click('.song');await p.waitForSelector('#voiceScore:visible');assert.equal(await p.inputValue('#voiceScore'),'3');assert.equal(await p.inputValue('#fromBar'),'5');
 await p.click('#allBars');assert.equal(await p.inputValue('#toBar'),'8');
 await p.click('#shelf');await p.click('.manage');await p.fill('#bookName','改名');await p.click('#saveBook');await p.waitForSelector('#editScore',{state:'hidden'});await p.fill('#findScore','改名');await p.click('.manage');await p.click('#removeScore');await p.click('#removeScore');await p.waitForSelector('text=已移除库内副本。');
 await file('invalid.xml','<foo/>');await p.waitForSelector('#importInfo.warn');console.log(await p.innerText('#importInfo'));
 if(process.argv[3]){
  await p.setInputFiles('#fileScore',process.argv[3]);await p.waitForSelector('#voiceScore:visible');
  console.log('PDF converted',await p.evaluate(()=>[ex.music.bars.length,ex.music.tracks[0].notes.length,drawn.length]));await shot('pdf-xml');
  assert(await p.evaluate(()=>ex.music.bars.length===12&&drawn.length>8));
  await p.fill('#pageBars','10');await p.press('#pageBars','Tab');assert.equal(await p.evaluate(()=>drawn.length),40);
  await p.click('#allBars');await p.click('#pageNext');assert.equal(await p.evaluate(()=>drawn.length),8);
  await p.click('#pagePrev');assert.equal(await p.evaluate(()=>drawn.length),40);
 }
 await p.click('#tabs button:first-child');assert(await p.isVisible('#typeLabel'));assert(await p.evaluate(()=>mode===0&&drawn.length===2));
 await p.click('body.atHome [data-entry="4"],body:not(.atHome) #tabs button[data-mode="4"]');
 await p.evaluate(()=>{window.hits=0;const f=playTap;playTap=(...args)=>{hits++;f(...args)}});
 await p.click('#go');await p.waitForFunction(()=>!!tapRun);
 await p.keyboard.press('f');await p.keyboard.press('j');await p.click('#tap');assert.equal(await p.evaluate(()=>hits),3);
 await p.uncheck('#drum');await p.keyboard.press('f');assert.equal(await p.evaluate(()=>hits),3);
 const drum=await p.evaluate(async()=>{const ctx=new OfflineAudioContext(1,9600,48000);playTap(ctx,ctx.destination);const arr=(await ctx.startRendering()).getChannelData(0);return [Math.max(...arr),Math.max(...arr.slice(4600))]});
 console.log('drum',drum);assert(drum[0]>.04&&drum[0]<.08&&drum[1]===0);
 await p.click('#halt');await p.reload();await p.click('body.atHome [data-entry="4"],body:not(.atHome) #tabs button[data-mode="4"]');assert(!(await p.isChecked('#drum')));
 assert.deepEqual(errors,[]);console.log('PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});


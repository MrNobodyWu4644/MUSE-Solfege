const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const p=await browser.newPage(),errors=[];
 p.setDefaultTimeout(4500);
 p.on('pageerror',err=>errors.push(err.message));
 const url=pathToFileURL(path.resolve(process.argv[2]||'solfege/index.html')).href;
 await p.goto(url);
 await p.evaluate(()=>{
   save('prefs',{mode:3});
   save('today',{date:dateKey(),miss:[{mode:3}],done:[],seconds:0});
 });
 await p.reload();
 assert.deepEqual(await p.evaluate(()=>[mode,daily.miss.length,document.querySelectorAll('#tabs button').length]),[0,0,6]);
 const library=()=>p.click('[data-mode="5"]');
 await library();await p.click('#cloudTab');
 assert(await p.isVisible('#notLinked')&&!await p.isVisible('#choirPass'));
 await p.click('#localTab');
 const score=await p.evaluate(()=>Score.sample());
 const xml='<score-partwise><part-list><score-part id="P"><part-name>Tenor I / II</part-name></score-part></part-list><part id="P">'+
 '<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>'+
 '<note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>half</type><notations><slur number="1" type="start"/></notations></note>'+
 '<note print-object="no"><rest/><duration>2</duration><voice>1</voice></note>'+
 '<backup><duration>4</duration></backup><note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><voice>2</voice><tie type="start"/></note></measure>'+
 '<measure number="2"><note><pitch><step>A</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><notations><slur number="1" type="stop"/></notations></note>'+
 '<forward><duration>2</duration></forward><backup><duration>4</duration></backup>'+
 '<note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><voice>2</voice><notations><tied type="stop"/></notations></note>'+
 '<note><rest/><duration>2</duration><voice>2</voice></note></measure></part></score-partwise>';
 await p.setInputFiles('#fileScore',{name:'分声部.xml',mimeType:'application/xml',buffer:Buffer.from(xml)});
 await p.waitForSelector('#voiceScore:visible');
 assert.deepEqual(await p.evaluate(()=>ex.music.tracks.map(t=>[t.name,t.notes.map(n=>n.m)])),[['T1',[67,69]],['T2',[60,60,null]]]);
 assert(await p.evaluate(()=>ex.music.tracks[1].notes[1].tieIn&&ex.music.tracks[0].notes[0].arcs.length===1));
 assert(await p.evaluate(()=>!!$('score').querySelector('.music-slur')&&drawn.length===2&&!!$('score').querySelector('svg')));
 await p.fill('#pageBars','1');await p.press('#pageBars','Tab');await p.click('#allBars');
 assert(await p.isVisible('.music-slur'));await p.click('#pageNext');assert(await p.isVisible('.music-slur'));
 await p.selectOption('#voiceScore','1');await p.click('#allBars');assert(await p.isVisible('#score svg'));
 const parts=await p.evaluate(data=>{
   const alt=data.replaceAll('Tenor I / II','A1A2').replaceAll(/<voice>\d<\/voice>/g,'');
   const y=Score.parse(alt);
   const chord=alt.slice(0,alt.indexOf('<note>'))+['E','G'].map((s,i)=>'<note>'+(i?'<chord/>':'')+'<pitch><step>'+s+'</step><octave>4</octave></pitch><duration>2</duration></note>').join('')+'</measure></part></score-partwise>';
   return [y.tracks.map(t=>t.name),Score.parse(chord).tracks.map(t=>[t.name,t.notes[0].m])];
 },xml);
 assert.deepEqual(parts,[['A1','A2'],[['A1',67],['A2',64]]]);
 // Simulated service. No network, credentials or private scores.
 await p.route('**/choir-config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.choirConfig={url:'https://mock.supabase.co',publishableKey:'sb_publishable_demo'}"}));
 let role='none',uploads=0;
 await p.route('https://mock.supabase.co/**',async r=>{
   const req=r.request(),route=new URL(req.url()).pathname;
   const json=value=>r.fulfill({json:value,headers:{'Access-Control-Allow-Origin':'*'}});
   if(route.endsWith('/token'))return json({access_token:'test'});
   if(route.endsWith('/logout'))return json({});
   if(route.endsWith('/choir_members'))return json(role==='none'?[]:[{role}]);
   if(req.method()==='POST'){
     assert.equal(role,'admin');uploads++;
     assert.deepEqual(Object.keys(req.postDataJSON()).sort(),['id','title','xml']);return json({});
   }
   return json(req.url().includes('select=xml')?[{xml:score}]:[{title:'示例',id:'abc',created_at:'2026-01-01'}]);
 });
 await p.reload();await library();await p.click('#cloudTab');
 const login=async()=>{await p.fill('#choirEmail','qa@example.org');await p.fill('#choirPass','test');await p.click('#signIn button')};
 await login();await p.waitForSelector('text=该账号不在团员名单中，请联系管理员。');
 role='member';await login();await p.waitForSelector('.cloudRow');assert(!await p.isVisible('#publishScore'));
 await p.click('.cloudRow button');await p.waitForSelector('text=已下载');
 await p.click('#localTab');assert.equal(await p.locator('.song').count(),2);
 await p.click('#cloudTab');await p.click('#leaveChoir');role='admin';await login();await p.waitForSelector('#publishScore');
 await p.selectOption('#localChoice',{index:1});await p.click('#publishScore button');await p.click('#stopShare');assert.equal(uploads,0);
 await p.click('#publishScore button');await p.click('#yesShare');await p.waitForSelector('text=/已发布《/');assert.equal(uploads,1);
 assert.deepEqual(errors,[]);console.log('PASS · polyphony, slurs, ties, hidden rests, old preferences, simulated member and admin flows');
 }finally{await browser.close()}
})()

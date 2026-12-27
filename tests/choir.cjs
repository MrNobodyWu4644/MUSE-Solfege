const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const p=await browser.newPage(),errors=[];
 p.setDefaultTimeout(4500);
 p.on('pageerror',err=>errors.push(err.message));
 const entry=path.resolve(process.argv[2]||'solfege/index.html');
 const url=process.argv.includes('--web')?'https://muse-solfege.example/index.html':pathToFileURL(entry).href;
 if(url.startsWith('https:')){
   await p.route('https://muse-solfege.example/**',route=>{
     const file=new URL(route.request().url()).pathname.slice(1);
     if(!/^(vendor\/)?[A-Za-z0-9_.-]+$/.test(file))return route.abort();
     return route.fulfill({path:path.join(path.dirname(entry),file)});
   });
 }

 await p.route("**/choir-config.js",r=>r.fulfill({contentType:"text/javascript",body:"window.choirConfig={url:\u0027https://mock.supabase.co\u0027,publishableKey:\u0027sb_publishable_demo\u0027}"}));
 await p.goto(url);
 await p.evaluate(()=>{
   save('prefs',{mode:3});
   save('today',{date:dateKey(),miss:[{mode:3}],done:[],seconds:0});
 });
 await p.reload();
 assert.deepEqual(await p.evaluate(()=>[mode,daily.miss.length,document.querySelectorAll('#tabs button').length]),[0,0,6]);
 const library=()=>p.click('body.atHome [data-entry="5"],body:not(.atHome) [data-mode="5"]');
 await library();await p.click('#cloudTab');
 assert(await p.isVisible('#toLogin')&&!await p.isVisible('#choirPass'));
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
 let role='none',uploads=0,refreshes=0;
 const roster=[{student_id:'000000001',full_name:'示例指挥',role:'admin',registered:true,active:true}];
 await p.route('https://mock.supabase.co/**',async r=>{
   const req=r.request(),route=new URL(req.url()).pathname;
   const json=value=>r.fulfill({json:value,headers:{'Access-Control-Allow-Origin':'*'}});
   if(route.endsWith('/token')||route.endsWith('/signup')){
     const body=req.postDataJSON();
     if(body.refresh_token)refreshes++;
     else assert.equal(body.email,'000000001@shu.edu.cn');
     if(route.endsWith('/signup'))assert.equal(body.data.activation_code,'0123456789ABCDEF0123');
     return json({access_token:'test',refresh_token:'testRefresh',expires_in:3600});
   }
   if(route.endsWith('/logout'))return json({});
   if(route.endsWith('/my_choir_profile'))return json(role==='none'?null:{...roster[0],role,valid_until:new Date(Date.now()+14*86400000).toISOString()});
   if(route.endsWith('/choir_manage')){
     assert.equal(role,'admin');
     const {action,target,member_name}=req.postDataJSON();
     if(action==='members')return json(roster);
     if(action==='add'){roster.push({student_id:target,full_name:member_name,role:'member',active:true,registered:false});return json({ok:true,code:'1234567890ABCDEF0123'})}
     if(action==='suspend'){roster[1].active=false;return json({ok:true})}
     if(action==='scores')return json([{id:'abc',title:'示例',created_at:'2026-01-01',withdrawn:false}]);
   }
   if(req.method()==='POST'){
     assert.equal(role,'admin');uploads++;
     assert.deepEqual(Object.keys(req.postDataJSON()).sort(),['id','title','xml']);return json({});
   }
   return json(req.url().includes('select=xml')?[{xml:score}]:[{title:'示例',id:'abc',created_at:'2026-01-01'}]);
 });
 await p.reload();await library();await p.click('#cloudTab');await p.click('#toLogin');
 const login=async()=>{await p.fill('#studentId','000000001');await p.fill('#choirPass','test-demo-secret');await p.click('#submitAuth')};
 await login();await p.waitForSelector('#accountStatus:text-matches("登录已失效")');
 role='member';await p.click('#createMode');await p.fill('#initialCode','0123456789abcdef0123');await p.fill('#repeatPass','test-demo-secret');
 if(process.env.MUSE_PREVIEW)await p.screenshot({path:'work/review25/login.png'});
 await login();await p.waitForSelector('#profile');assert(!await p.isVisible('#openAdmin'));
 await p.click('#accountClose');await p.waitForSelector('.cloudRow');assert(!await p.isVisible('#publishScore'));
 await p.click('.cloudRow button');await p.waitForSelector('text=已下载');
 await p.click('#localTab');assert.equal(await p.locator('.song').count(),2);
 await p.reload();await p.click('#myAccount');assert(await p.isVisible('#signIn'));
 role='admin';await p.check('#rememberMe');await login();await p.waitForSelector('#openAdmin');
 const saved=await p.evaluate(()=>{const k=Object.keys(localStorage).find(x=>x.startsWith('muse.choir.'));const v=JSON.parse(localStorage[k]);v.expires=0;localStorage[k]=JSON.stringify(v);return v});
 assert(!JSON.stringify(saved).includes('test-demo-secret'));assert(Math.abs(saved.until-Date.now()-14*86400000)<90000);
 await p.reload();await p.waitForSelector('#signedDot');assert.equal(refreshes,1);
 await p.click('#myAccount');await p.click('#openAdmin');
 const f=p.frameLocator('#adminFrame');
 await f.locator('#add').waitFor();
 if(process.env.MUSE_PREVIEW)await p.screenshot({path:'work/review25/admin.png'});
 await f.locator('#add').click();await f.locator('#number').fill('000000002');await f.locator('#fullName').fill('示例团员');await f.locator('#apply').click();await f.locator('#done').click();
 await f.getByText('停用',{exact:true}).filter({visible:true}).click();await f.locator('#apply').click();await f.locator('.badge').filter({hasText:'已停用'}).waitFor();
 await f.locator('#scores').click();await f.locator('#scoresList button').waitFor();
 await f.locator('#file').setInputFiles({name:'demo.musicxml',mimeType:'application/xml',buffer:Buffer.from(score)});
 await f.locator('#edit[open]').waitFor();assert.equal(await f.locator('#fullName').inputValue(),'晚风');
 await f.locator('#cancel').click();assert.equal(uploads,0);await f.locator('#back').click();
 await p.waitForSelector('#adminWindow',{state:'hidden'});
 await library();await p.click('#cloudTab');await p.waitForSelector('#publishScore');
 await p.selectOption('#localChoice',{index:1});await p.click('#publishScore button');await p.click('#stopShare');assert.equal(uploads,0);
 await p.click('#publishScore button');await p.click('#yesShare');await p.waitForSelector('text=/已发布《/');assert.equal(uploads,1);
 await p.evaluate(()=>{const k=Object.keys(localStorage).find(x=>x.startsWith('muse.choir.'));const v=JSON.parse(localStorage[k]);v.until=Date.now()-1;localStorage[k]=JSON.stringify(v)});
 await p.reload();await p.click('#myAccount');assert(await p.isVisible('#signIn'));
 assert.deepEqual(errors,[]);console.log('PASS · polyphony, slurs, ties, hidden rests, old preferences, simulated member and admin flows');
 }finally{await browser.close()}
})()

const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true});
 try{
 const p=await b.newPage({viewport:{width:1260,height:920}}),errors=[];
 p.on('pageerror',err=>{errors.push(err);console.log(err.stack)});
 await p.goto(pathToFileURL(path.resolve(process.argv[2]||'solfege/index.html')).href);
 p.setDefaultTimeout(3500);await p.evaluate(()=>document.body.classList.add('desktop'));
 await p.click('body.atHome [data-entry="6"],body:not(.atHome) #tabs button[data-mode="6"]');assert.equal(await p.locator('#lessonIndex button').count(),20);
 for(let i=0;i<20;i++){
   await p.locator('#lessonIndex button').nth(i).click();
   assert(await p.evaluate(()=>!!$('exampleScore').querySelector('svg')?.querySelector('rect')));
   await p.click('#hearExample');await p.waitForFunction(()=>isPlaying);
   await p.click('#hearExample');assert(await p.evaluate(()=>!isPlaying));
   for(let n=0;n<3;n++){
     await p.locator('#answers button').nth(n).click();if(await p.locator('#answers .correct').count())break;
   }
   assert.equal(await p.locator('#answers .correct').count(),1);
   if([6,16].includes(i))await p.screenshot({path:'work/ear-test/lesson'+i+'.png'});
 }
 await p.fill('#lessonSearch','转调');assert(await p.locator('#lessonIndex button').count()>=1);
 await p.reload();await p.click('body.atHome [data-entry="6"],body:not(.atHome) #tabs button[data-mode="6"]');assert.equal(await p.inputValue('#lessonSearch'),'');
 console.log(await p.innerText('#learnCount'),await p.innerText('#lessonTitle'));
 await p.locator('#lessonIndex button').nth(16).click();await p.click('#trainLesson');
 assert(await p.evaluate(()=>mode===2&&ex.type===1&&drawn.length>2));
 await p.click('body.atHome [data-entry="6"],body:not(.atHome) #tabs button[data-mode="6"]');await p.locator('#lessonIndex button').nth(6).click();await p.click('#trainLesson');
 assert(await p.evaluate(()=>mode===4&&ex.type===0&&!ex.combined));
 assert.deepEqual(errors,[]);console.log('PASS');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

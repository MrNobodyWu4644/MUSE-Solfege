const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true});
try{
 const p=await b.newPage({viewport:{width:1200,height:850}});p.on('pageerror',e=>console.log(e.stack));p.setDefaultTimeout(3500);
 await p.goto(require('url').pathToFileURL(require('path').resolve(process.argv[2]||'solfege/index.html')).href);
 const show=async()=>{await p.evaluate(()=>document.body.classList.add('desktop'));await p.click('body.atHome [data-entry="5"],body:not(.atHome) #tabs button[data-mode="5"]');await p.click('#sample')};
 const check=async()=>{const s=await p.evaluate(()=>{const el=$('score'),svg=el.querySelector('svg');return [el.clientWidth,el.clientHeight,el.scrollWidth,ex.columns,drawn.length,svg.clientWidth,svg.clientWidth/svg.viewBox.baseVal.width]});console.log(s);assert.equal(s[0],s[2]);assert.equal(s[4],29);return s};
 await show();await p.check('#showChoir');await p.check('#showPiano');
 const start=await check();await p.screenshot({path:'work/ear-test/normal.png'});
 await p.click('#focusScore');const big=await check();assert(big[0]>start[0]&&big[1]>start[1]);await p.screenshot({path:'work/ear-test/focus.png'});
 await p.keyboard.press('Escape');await p.click('#sizeToggle');
 for(const [id,v] of [['scoreWidth',94],['scoreHeight',79],['scoreZoom',150]])await p.locator('#'+id).evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))},v);
 await p.click('#sizePanel .primary');const large=await check();assert(large[0]>start[0]&&large[1]>start[1]&&large[6]>1.45);
 await p.reload();await show();assert.equal(await p.inputValue('#scoreWidth'),'94');await p.check('#showChoir');
 await p.click('#listen');await p.waitForFunction(()=>isPlaying);await p.click('#focusScore');await p.waitForFunction(()=>active>=0);
 for(const width of [1920,1050,740]){await p.setViewportSize({width,height:800});await p.waitForTimeout(150);await check()}
 await p.click('#halt');await p.click('#focusScore');await p.click('#sizeToggle');await p.click('#sizeReset');await p.click('#sizePanel .primary');await check();
 await p.click('#shelf');await p.click('#tabs button:first-child');assert(await p.evaluate(()=>mode===0&&drawn.length===2));
}finally{await b.close()}
})()

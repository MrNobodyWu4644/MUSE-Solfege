const {chromium}=require("playwright");
(async()=>{const b=await chromium.launch({channel:"msedge",headless:true});try{let p=await b.newPage();await p.goto(require('url').pathToFileURL(require("path").resolve('solfege/index.html')).href);await p.evaluate(()=>{
document.body.innerHTML='<div id="sheet"></div>';const v=Vex.Flow,r=new v.Renderer(document.querySelector('#sheet'),v.Renderer.Backends.SVG);r.resize(720,800);const c=r.getContext();
for(let i=0;i<12;i++){let s=new v.Stave(14+i%3*230,20+Math.floor(i/3)*158,230);if(i%3===0)s.addClef('treble');if(!i)s.addTimeSignature('4/4');s.setContext(c).draw();v.Formatter.FormatAndDraw(c,s,[0,1,2,3].map(j=>new v.StaveNote({keys:['e/4','g/4','a/4','b/4','c/5','d/5'].slice((i+j)%6,(i+j)%6+1),duration:'q',auto_stem:true})))}
});await p.pdf({path:'work/test.pdf',format:'A4',margin:{top:'20mm',left:'10mm'}})}finally{await b.close()}})()

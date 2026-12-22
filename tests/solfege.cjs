const fs=require('fs'),assert=require('node:assert/strict');
eval(fs.readFileSync('solfege/music.js','utf8')+`
let total=0,worst=[0,0,0],example=[];
for(let p=0;p<4;p++)for(let k=-1;k<=10;k++){
 for(let t=2;t<=13;t++)for(let dir=1;dir<=2;dir++){
   let [a,b]=makeExercise(0,p,k,t,dir).notes;
   assert.equal(b.m-a.m,(dir===1?1:-1)*(t-1))
 }
 for(let mode=1;mode<=2;mode++)for(let i=0;i<300;i++){
   let e=makeExercise(mode,p,k,i%(mode+1),0);
   assert.equal(e.beats,16);assert.equal(e.notes.at(-1).deg,0);
   if(mode===2)assert.equal(e.notes[e.pivot].start,8);
   for(let j=0;j<e.notes.length;j++){
     const n=e.notes[j],a=e.notes[j-1];
     assert(n.m>=ranges[p][0]&&n.m<=ranges[p][1]);
     assert(n.harmony.every(m=>Number.isFinite(m)&&m!==n.m));
     let idx=mode===1?e.type:2;
     if(j&&Math.abs(a.m-n.m)>worst[idx]){worst[idx]=Math.abs(a.m-n.m);example[idx]=e.notes.map(n=>n.name).join(' ')}
   }
   total++
 }
}
console.log(total,worst,example);
assert(worst[0]<=4&&worst[1]<=7&&worst[2]<=7);
let error=0;
for(let sr of [44100,48000])for(let m=40;m<=77;m+=.25){
 let f=440*2**((m-69)/12),wave=Float32Array.from({length:4096},(_,i)=>{
 const x=2*Math.PI*f*i/sr;return .25*Math.sin(x)+.18*Math.sin(2*x)+.1*Math.sin(3*x)
 });
 const value=detect(wave,sr);error=Math.max(error,Math.abs(m-value)*100)
}
assert.equal(detect(new Float32Array(4096),48000),null);
console.log('max pitch error (cents)',error);assert(error<2);
`)

'use strict';
const mod=(n,b)=>((n%b)+b)%b, pick=a=>a[Math.floor(Math.random()*a.length)];
// Keep C at index 4 for previously saved exercises. Include one key on each side for modulations.
const keys=Object.fromEntries(['Gb','Db','Ab','Eb','Bb','F','C','G','D','A','E','B','F#','C#'].map((name,i)=>[i-2,name]));
const syll=['do','re','mi','fa','sol','la','si'];
const intervals=['同度','小二度','大二度','小三度','大三度','纯四度','三全音','纯五度','小六度','大六度','小七度','大七度','纯八度'];
const sizes=[1,2,3,4,5,6,7,8,9,10,11,12], ranges=[[60,77],[55,72],[48,65],[40,58]];
const letter='CDEFGAB', natural=[0,2,4,5,7,9,11];
function note(k,x,dur=1){
  const idx=mod(x,7),oct=Math.floor(x/7),name=letter[idx],f=k-4;
  const acc=(f>0?'FCGDAEB':'BEADGCF').slice(0,Math.abs(f)).includes(name)?Math.sign(f):0;
  return {x,k,dur,m:12*(oct+1)+natural[idx]+acc,deg:mod(idx-letter.indexOf(keys[k][0]),7),name:name+(['♭','','♯'][acc+1])+oct};
}
function chord(n,part){
  // Two supporting pitches, on thirds or fifths of a diatonic triad.
  const group=[[0,2,4],[4,6,1],[0,2,4],[3,5,0],[0,2,4],[3,5,0],[4,6,1]][n.deg];
  let [a,b]=group.filter(x=>x!==n.deg).map(x=>note(n.k,n.x-mod(n.deg-x,7)).m).sort((x,y)=>y-x);
  if(part===3){a+=12;b+=12}
  else if(part!==0)b+=12;
  return [a,b];
}
function makeExercise(mode,part,k,type,dir){
  let [lo,hi]=ranges[part], pool=[];
  for(let x=14;x<42;x++){const n=note(k,x);if(n.m>=lo&&n.m<=hi)pool.push(n)}
  let bars=[],cut=-1;
  if(mode===0||mode===3){
    let span=type===0?pick([1,2,3,4,5]):type===1?pick(sizes):sizes[type-2],sign=dir===0?pick([-1,1]):dir===1?1:-1;
    let pairs=pool.flatMap(a=>pool.filter(b=>b.m-a.m===span*sign).map(b=>[a,b]));
    let [a,b]=pick(pairs);a.dur=b.dur=2;
    bars=[[a,b]];cut=1;
  }else{
    const shift=mode===2?(type===0?pick([-1,1]):type===1?1:-1):0;
    if(shift)cut=2;
    const slots=[],limit=mode===1&&!type?4:7;
    for(let j=0;j<4;j++){
      const key=k+(j>=2?shift:0);
      let pattern=pick(type===0&&!shift?[[1,1,1,1],[2,1,1],[1,1,2]]:[[1,.5,.5,2],[.5,.5,1,1,1],[1,1,2],[1,1,1,1]]);
      if(j===3)pattern=[1,1,2];
      for(let p=0;p<pattern.length;p++){
        let opts=[];
        for(let x=14;x<42;x++){let n=note(key,x,pattern[p]);if(n.m>=lo&&n.m<=hi)opts.push(n)}
        if(j===3&&p===2)opts=opts.filter(a=>a.deg===0);
        else if(j===3&&p===1)opts=opts.filter(a=>[6,1].includes(a.deg));
        else if(j===2&&p===0&&shift)opts=opts.filter(a=>[0,2,4,6].includes(a.deg));
        else if(j===0&&p===0)opts=opts.filter(a=>[0,2,4].includes(a.deg));
        else if(j===1&&p===pattern.length-1)opts=opts.filter(a=>[0,2,4].includes(a.deg));
        slots.push({j,opts});
      }
      bars.push([]);
    }
    // Work backwards from the final tonic so even the cadence stays singable.
    const fits=(a,b)=>a.m!==b.m&&Math.abs(a.m-b.m)<=limit;
    for(let i=slots.length-2;i>=0;i--)
      slots[i].opts=slots[i].opts.filter(a=>slots[i+1].opts.some(b=>fits(a,b)));
    let prev;
    for(const {j,opts} of slots){
      const choices=prev?opts.filter(n=>fits(prev,n)):opts;
      prev=pick(choices);bars[j].push(prev);
    }
  }
  const notes=bars.flat(),pivot=cut===2?bars[0].length+bars[1].length:cut;
  let t=0;
  for(const n of notes){n.start=t;t+=n.dur;n.harmony=chord(n,part)}
  return {mode,part,k,type,dir,bars,notes,pivot,beats:t,id:Date.now()+Math.random()};
}
function leap(a,b){
  let d=b.m-a.m,span=Math.abs(d),steps=Math.abs(b.x-a.x);
  let label=intervals[span]||span+' 个半音';
  if(span===6)label=steps===3?'增四度':'减五度';
  if(span===1&&steps===0)label='增一度';
  if(span===3&&steps===1)label='增二度';
  if(span===4&&steps===3)label='减四度';
  if(span===5&&steps===2)label='增三度';
  if(span===7&&steps===5)label='减六度';
  return d===0?'保持原音':(d>0?'上行':'下行')+label;
}
// Normalized autocorrelation, first strong local maximum avoids octave-down errors.
function detect(samples,sr){
  let energy=0;for(const x of samples)energy+=x*x;
  if(energy/samples.length<0.000025)return null;
  const max=Math.min(Math.floor(sr/70),samples.length>>1),len=samples.length-max;
  let best=0,at=0,prev=0,before=0;
  for(let lag=Math.floor(sr/900);lag<=max;lag++){
    let xy=0,xx=0,yy=0;
    for(let i=0;i<len;i+=2){const x=samples[i],y=samples[i+lag];xy+=x*y;xx+=x*x;yy+=y*y}
    const v=2*xy/(xx+yy||1);
    if(prev>before&&prev>=v&&prev>best+.045){
      best=prev;at=lag-1+.5*(before-v)/(before-2*prev+v);
      if(best>.97)break;
    }
    before=prev;prev=v;
  }
  return best>.78?69+12*Math.log2(sr/(440*at)):null;
}


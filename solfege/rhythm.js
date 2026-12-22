'use strict';
// Twelve integer units per quarter: a sixteenth is 3, an eighth-note triplet is 4.
const meterGroups={
  '2/4':[2,2],'3/4':[2,2,2],'4/4':[2,2,2,2],
  '6/8':[3,3],'9/8':[3,3,3],'5/8':[2,3],'7/8':[2,2,3]
};
const meterPresets=[
  ...['4/4','3/4','2/4','6/8','9/8','5/8','7/8'].map(m=>Array(4).fill(m)),
  ['2/4','3/4','2/4','3/4'],['3/4','6/8','3/4','6/8'],['4/4','3/4','2/4','4/4'],
  ['5/8','7/8','5/8','7/8']
];
const rhythmKinds=['三连音与八分音符','基础均分','十六分音符','附点节奏','切分节奏','休止与弱起','综合练习'];
const rhythmTips=[
  '数字 3 下的三个音平分一个四分音符。先念「哒哒哒」，再换成均匀的两个八分音符，保持总时长不变。',
  '先把每组的第一音敲稳，再补入中间的八分音符。',
  '把四分音符分成四格，先慢数四格，再按谱面合并成前八后十六或前十六后八。',
  '附点把原时值延长一半。附点八分接十六分时，长短按 3 比 1 分配。',
  '短、长、短的中间音跨过重音位置。保持长音，重拍经过时不要多敲一下。',
  '看到休止符仍在心里数拍，等下一个音出现再敲。第一小节也可能从弱位进入。',
  '先找出每小节的强拍，再看每拍分为几份。遇到休止符，心里继续数。'
];
// Negative lengths are rests. A group containing 4,4,4 is explicitly engraved as a tuplet.
const cells=[
  {2:[[4,4,4]],3:[[4,4,4,6],[6,4,4,4]]},
  {2:[[12],[6,6]],3:[[6,6,6],[12,6],[6,12],[18]]},
  {2:[[6,3,3],[3,3,6],[3,3,3,3]],3:[[6,6,3,3],[3,3,6,6],[12,3,3]]},
  {2:[[9,3],[3,9]],3:[[9,3,6],[6,9,3]]},
  {2:[[3,6,3]],3:[[3,6,3,6],[6,3,6,3]]},
  {2:[[-6,6],[6,-6],[-3,3,6]],3:[[-6,6,6],[6,-6,6],[-6,12]]}
];
function rhythmLayout(meters,type){
  let cursor=0;
  const pulses=[],bars=[];
  for(const [j,meter] of meters.entries()){
    const groups=meterGroups[meter],bar=[];
    const focus=type===6?pick([0,2,3,4,5]):type;
    const spot=focus===5&&j===0?0:Math.floor(Math.random()*groups.length);
    for(let i=0;i<groups.length;i++){
      let count=groups[i],k=i===spot?focus:1;
      if(i!==spot&&type===6&&Math.random()<.35)k=pick([0,2,3,4,5]);
      // Across two quarter beats the standard syncopation is eighth, quarter, eighth.
      const across=focus===4&&groups[i]===2&&groups[i+1]===2&&(i===spot||i+1===spot);
      const patterns=cells[k][count];
      const seq=across?[6,12,6]:pick(type===5&&!j&&!i?patterns.filter(seq=>seq[0]<0):patterns);
      pulses.push({start:cursor/12,bar:j,group:i,size:count});
      if(across)pulses.push({start:cursor/12+1,bar:j,group:i+1,size:2});
      for(const value of seq){
        const units=Math.abs(value);
        bar.push({start:cursor/12,dur:units/12,units,bar:j,group:i,rest:value<0,triplet:units===4});
        cursor+=units;
      }
      if(across)i++;
    }
    bars.push(bar);
  }
  return {bars,pulses,beats:cursor/12}
}
function setRhythmPitches(e,part,k,wide){
  const [lo,hi]=ranges[part],pool=[];
  for(let x=14;x<42;x++){const n=note(k,x);if(n.m>=lo&&n.m<=hi)pool.push(n)}
  const voiced=e.notes.filter(n=>!n.rest);
  let next=null;
  for(let i=voiced.length-1;i>=0;i--){
    const n=voiced[i],max=wide?7:4;
    let choices=pool.filter(p=>!next?p.deg===0:
      p.m!==next.m&&Math.abs(next.m-p.m)<=max&&(i!==voiced.length-2||Math.abs(p.x-next.x)===1));
    if(i===0&&choices.some(p=>[0,2,4].includes(p.deg)))choices=choices.filter(p=>[0,2,4].includes(p.deg));
    next=pick(choices);
    Object.assign(n,note(k,next.x,n.dur));
    n.harmony=chord(n,part);
  }
  for(const n of e.notes)if(n.rest)Object.assign(n,note(k,pool[0].x,n.dur),{harmony:[]});
  e.k=k;e.part=part;e.wide=wide;
}
function makeRhythm(meters,type,part,k,wide,combined){
  const layout=rhythmLayout(meters,type);
  const e={...layout,meters:[...meters],mode:4,type,dir:0,pivot:-1,combined,id:Date.now()+Math.random(),notes:layout.bars.flat()};
  setRhythmPitches(e,part,k,wide);
  return e;
}
function beatQuarters(e){
  return e.meters.every(m=>m==='6/8'||m==='9/8')?1.5:1;
}
// Align taps to onsets in order. Skipping a tap or a note must not shift all later matches.
function gradeTaps(times,taps){
  const windowAt=i=>Math.min(105,.34*Math.min(times[i]-(times[i-1]??-Infinity),(times[i+1]??Infinity)-times[i]));
  const n=times.length,m=taps.length,dp=Array.from({length:n+1},()=>new Float64Array(m+1));
  const path=Array.from({length:n+1},()=>new Uint8Array(m+1));
  for(let i=1;i<=n;i++)dp[i][0]=i;
  for(let j=1;j<=m;j++)dp[0][j]=j;
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
    const skip=dp[i-1][j]+1,extra=dp[i][j-1]+1;
    const offset=Math.abs(taps[j-1]-times[i-1]),w=windowAt(i-1);
    const match=offset<=w*1.9?dp[i-1][j-1]+offset/w:Infinity;
    dp[i][j]=Math.min(match,skip,extra);
    path[i][j]=match<=Math.min(skip,extra)?1:skip<=extra?2:3;
  }
  const offsets=Array(n).fill(null);
  let i=n,j=m,extra=0;
  while(i||j){
    if(!i||path[i][j]===3){j--;extra++}
    else if(!j||path[i][j]===2)i--;
    else{offsets[i-1]=taps[j-1]-times[i-1];i--;j--}
  }
  const marks=offsets.map((v,i)=>v===null?'漏':Math.abs(v)<=windowAt(i)?'准':v<0?'早':'晚');
  return {offsets,marks,extra,hit:marks.filter(c=>c==='准').length};
}

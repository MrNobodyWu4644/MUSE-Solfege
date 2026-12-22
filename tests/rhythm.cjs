const fs=require('node:fs'),assert=require('node:assert/strict');
eval(['music','rhythm'].map(n=>fs.readFileSync('solfege/'+n+'.js','utf8')).join('\n')+`
let cases=0;
for(let part=0;part<4;part++)for(let k=-1;k<=10;k++)
 for(let type=0;type<rhythmKinds.length;type++)for(const meters of [...meterPresets,['7/8','2/4','9/8','3/4']]){
  const e=makeRhythm(meters,type,part,k,cases%2,true);
  let t=0;
  for(const [i,bar] of e.bars.entries()){
    const [num,den]=meters[i].split('/').map(Number);
    const pulses=e.pulses.filter(p=>p.bar===i);
    assert.equal(pulses[0].start,t/12);
    assert.deepEqual(pulses.map(p=>p.size),meterGroups[meters[i]]);
    assert.equal(bar.reduce((s,n)=>s+n.units,0),48*num/den);
    assert.equal(bar.filter(n=>n.triplet).length%3,0);
    if(type===0)assert.equal(bar.filter(n=>n.triplet).length,3);
    if(type===2)assert(bar.some(n=>n.units===3));
    if(type===3)assert(bar.some(n=>n.units===9));
    if(type===5)assert(bar.some(n=>n.rest));
    for(const n of bar){
      assert.equal(n.start,t/12);
      assert(n.m>=ranges[part][0]&&n.m<=ranges[part][1]);
      t+=n.units;
    }
  }
  assert.equal(e.beats,t/12);
  const voice=e.notes.filter(n=>!n.rest);
  assert.equal(voice.at(-1).deg,0);
  assert(voice.slice(1).every((n,i)=>Math.abs(n.m-voice[i].m)<=(e.wide?7:4)));
  if(type===5)assert(e.notes[0].rest);
  const targets=voice.map(n=>n.start*500/beatQuarters(e));
  assert.equal(gradeTaps(targets,targets).hit,targets.length);
  assert.equal(gradeTaps(targets,targets.slice(1)).hit,targets.length-1);
  cases++;
}
const g=gradeTaps([0,500,1000,1500,2000],[0,360,1150,2010,2020]);
assert.deepEqual(g.marks,['准','早','晚','漏','准']);assert.equal(g.extra,1);
assert.equal(beatQuarters({meters:meterPresets[8]}),1);
assert.equal(beatQuarters({meters:meterPresets[3]}),1.5);
console.log('Rhythm cases passed:',cases);
`);

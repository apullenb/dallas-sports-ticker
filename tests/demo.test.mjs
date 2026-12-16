import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../lib/config.mjs';
import {companionDefaults,validatePrefs,generateCompanion,demoScenes,interval} from '../lib/companion-engine.mjs';
import {estimateFrameAmps} from '../lib/power-budget.mjs';
import {mapPixel} from '../lib/render.mjs';
const store={connections:{}};
const deps={loadScores(){throw Error('Demo must not query live scores');},fetchMatchup(){throw Error('Demo must not query fantasy accounts');},loadLogos:async()=>({})};
const prefs={...companionDefaults,demoMode:true};
test('old preferences remain live, demo flag is validated, speed and connections survive toggling',()=>{
 const {demoMode,...old}=companionDefaults;
 assert.equal(validatePrefs(old,store).demoMode,false);
 assert.throws(()=>validatePrefs({...old,demoMode:'true'},store));
 const conn={id:'a',sport:'football',name:'League team',provider:'ESPN',leagueName:'League'};
 const saved=validatePrefs({...prefs,speed:36,fantasy:{football:{id:'a'}}},{connections:{a:conn}});
 assert.equal(saved.demoMode,true);assert.equal(interval(saved),6);assert.equal(saved.fantasy.football.id,'a');
 assert.deepEqual(validatePrefs({...saved,demoMode:false},{connections:{a:conn}}).fantasy,saved.fantasy);
});
test('five demo views in order, same 12,288-byte protocol, no provider requirement, wrap and power limit',async()=>{
 let liveCalls=0;const localDeps={...deps,loadScores(){liveCalls++;throw Error('unexpected');},fetchMatchup(){liveCalls++;throw Error('unexpected');}};
 const seen=new Set();
 for(const rotation of ['cw','ccw']){
  for(let i=0;i<5;i++){
   const result=await generateCompanion(prefs,store,{...defaults,rotation},i,localDeps);
   assert.equal(result.scene,['Basketball','Football','Baseball','Fantasy football','Fantasy baseball'][i]);
   assert.equal(result.sport,['NBA','NFL','MLB','NFL','MLB'][i]);assert.equal(result.page,i);assert.equal(result.pages,5);assert.equal(result.demoMode,true);
   assert.equal(result.bytes.length,12288);assert(result.bytes.some(x=>x));assert(estimateFrameAmps(result.bytes)<=1.87);assert.equal(result.rows.length,5);assert.equal(result.rows.filter(r=>r.score==='NOW').length,1);
   if(rotation==='cw')seen.add(Buffer.from(result.bytes).toString('base64'));
  }
 }
 assert.equal(seen.size,5);assert.equal(liveCalls,0);
 const first=await generateCompanion(prefs,store,defaults,0,localDeps),wrapped=await generateCompanion(prefs,store,defaults,5,localDeps);
 assert.deepEqual(first.bytes,wrapped.bytes);
});
test('logo loading failure does not prevent showing demo cards',async()=>{
 const result=await generateCompanion(prefs,store,defaults,1,{...deps,loadLogos(){throw Error('offline');}});
 assert.equal(result.scene,'Football');assert.equal(result.bytes.length,12288);
});
test('disabling demo returns to live provider path',async()=>{
 let calls=0;
 const result=await generateCompanion({...prefs,demoMode:false},store,defaults,0,{...deps,loadScores:async()=>{calls++;return [];}});
 assert.equal(calls,3);assert.equal(result.demoMode,undefined);assert.equal(result.pages,1);
});

test('all three demo league dashboards retain their ball icon, league title and smaller DEMO below it',async()=>{
 const icons=[];
 for(let page=0;page<3;page++){
  const r=await generateCompanion(prefs,store,defaults,page,deps),v=new DataView(r.bytes.buffer);
  const lit=(p,x,y)=>{const [a,b]=mapPixel(p,x,y,r.rotation);return v.getUint16(2*(b*192+a),true)!==0;};
  const band=(p,y0,y1,w=32)=>Array.from({length:(y1-y0+1)*w},(_,i)=>lit(p,i%w,y0+Math.floor(i/w)));
  const icon=band(0,0,14);assert(icon.filter(Boolean).length>40);
  icons.push(icon.join(''));
  assert(band(0,16,22).some(Boolean),'league name must be present');
  assert(!band(0,23,23).some(Boolean),'league and demo label should be separated');
  assert(band(0,24,28).some(Boolean),'five-row demo label');
  assert(!band(0,29,29).some(Boolean),'demo label must end before the divider');
  assert(band(0,30,30).every(Boolean));
 }
 assert.equal(new Set(icons).size,3);
});

test('fantasy demo has tall score glyphs, a wide-screen split, projections and week/lead context',async()=>{
 for(const page of [3,4]){
  const r=await generateCompanion(prefs,store,defaults,page,deps),v=new DataView(r.bytes.buffer);
  const lit=(p,x,y)=>{const [a,b]=mapPixel(p,x,y,r.rotation);return v.getUint16(2*(b*192+a),true)!==0;};
  for(const cell of [0,1]){
   for(let y=8;y<20;y++)assert(Array.from({length:32},(_,x)=>lit(1,cell*32+x,y)).some(Boolean),'current score fills twelve rows');
   for(let y=19;y<31;y++)assert(Array.from({length:32},(_,x)=>lit(2,cell*32+x,y)).some(Boolean),'projected score fills twelve rows');
  }
  assert(Array.from({length:64},(_,x)=>lit(1,x,21)).every(Boolean),'firmware expands the two score cells');
  assert(!Array.from({length:64},(_,x)=>lit(1,x,7)).some(Boolean),'space between names and score');
  for(const [start,end] of [[29,33],[38,44],[48,52],[56,62]])assert(Array.from({length:32*(end-start+1)},(_,i)=>lit(0,i%32,start+Math.floor(i/32))).some(Boolean),'fantasy demo, week and lead labels');
 }
});

test('connected fantasy matchups use the clearer score layout and handle missing or long scores',async()=>{
 const conn={id:'f',sport:'football',name:'Long fantasy team name',provider:'ESPN',leagueName:'League'};
 const live={...companionDefaults,featured:false,teams:[],fantasy:{football:{id:'f'}}};
 for(const matchup of [
  {name:'Long fantasy team name',opponent:'Another fantasy team',points:'129.48',against:'112.69',status:'WK 14'},
  {name:'Long fantasy team name',opponent:'Unavailable',points:'—',against:'—',status:'OFFLINE'},
  {name:'Team',opponent:'Other',points:'10000',against:'-12.5',status:'WK 14'}
 ]){
  const r=await generateCompanion(live,{connections:{f:conn}},defaults,0,{...deps,loadScores:async()=>[],fetchMatchup:async()=>matchup});
  assert.equal(r.bytes.length,12288);assert(estimateFrameAmps(r.bytes)<=1.87);assert.equal(r.demoMode,undefined);
 }
});

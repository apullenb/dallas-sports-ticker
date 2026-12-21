import {test} from 'node:test';
import assert from 'node:assert/strict';
import {companionDefaults,generateCompanion,validatePrefs,plan,dallasMatchups} from '../lib/companion-engine.mjs';
import {demoScores} from '../lib/sports.mjs';
import {defaults} from '../lib/config.mjs';
import {mapPixel} from '../lib/render.mjs';
const leagues=['NBA','NFL','MLB'],games=leagues.flatMap(demoScores);
const empty={connections:{}},basePrefs={...companionDefaults,sportFilter:'all',brightness:55};
const deps={loadScores:async sport=>demoScores(sport),loadLogos:async()=>({})};
function panel(bytes,p,rotation){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=p===0?32:64,h=p===0?64:32;
 return Array.from({length:w*h},(_,i)=>{const [a,b]=mapPixel(p,i%w,Math.floor(i/w),rotation);return v.getUint16(2*(b*192+a),true);});
}
test('sport filter fetches only the chosen sport and all sports includes each league',async()=>{
 for(const filter of [...leagues,'all']){
  const fetched=[];
  const r=await generateCompanion({...basePrefs,sportFilter:filter},empty,defaults,0,{...deps,loadScores:async sport=>{fetched.push(sport);return demoScores(sport);}});
  assert.deepEqual(fetched,filter==='all'?leagues:[filter]);
  assert(r.rows.length>0);
  assert(r.rows.every(row=>filter==='all'||row.detail.startsWith(filter+' ·')));
  assert.equal(r.bytes.length,12288);
 }
});
test('pinned Dallas keeps all three matchups on the lower panel while every selected game rotates above',async()=>{
 const prefs={...basePrefs,sportFilter:'NFL',pinDallas:true};
 const fetched=[],frames=[];
 for(let page=0;page<5;page++){
  const r=await generateCompanion(prefs,empty,defaults,page,{...deps,loadScores:async sport=>{fetched.push(sport);return demoScores(sport);}});
  assert.equal(r.pages,4);assert.equal(r.page,page%4);assert(r.rows.every(row=>row.detail.startsWith('NFL ·')));
  frames.push(panel(r.bytes,2,r.rotation));
  for(const y of [2,13,24])assert(frames.at(-1).slice(y*64,(y+6)*64).some(Boolean));
 }
 assert.deepEqual([...new Set(fetched)],leagues);
 assert(frames.every(f=>f.every((v,i)=>v===frames[0][i])));
 assert.deepEqual(dallasMatchups(games).map(x=>x.game?.away.abbr),['DAL','DAL','TEX']);
 const off=await generateCompanion({...prefs,pinDallas:false},empty,defaults,0,deps);
 assert.notDeepEqual(panel(off.bytes,2,off.rotation),frames[0]);
});
test('Dallas pinned view stays populated when games are unavailable and respects demo rotation',async()=>{
 const none=await generateCompanion({...basePrefs,pinDallas:true},empty,defaults,0,{...deps,loadScores:async()=>[]});
 assert(panel(none.bytes,2,none.rotation).some(Boolean));
 let first;
 for(let page=0;page<5;page++){
  const r=await generateCompanion({...basePrefs,demoMode:true,pinDallas:true},empty,defaults,page,deps);
  assert.equal(r.pages,5);
  const bottom=panel(r.bytes,2,r.rotation);
  if(!first)first=bottom;else assert.deepEqual(bottom,first);
 }
});
test('fantasy display can be disabled without forgetting the connection, and pinning reserves the side panel',async()=>{
 const connection={id:'x',sport:'football',provider:'ESPN',name:'Texas',leagueName:'League'},store={connections:{x:connection}};
 const prefs={...basePrefs,sportFilter:'NBA',fantasy:{football:{id:'x'}},pinFantasy:true,pinDallas:true};
 const f={sport:'football',name:'Texas',opponent:'Kings',points:'112.4',against:'98.6',status:'WK 14',provider:'ESPN'};
 let calls=0;const mocked={...deps,fetchMatchup:async()=>{calls++;return f;}};
 const hidden=await generateCompanion({...prefs,showFantasy:false},store,defaults,0,mocked);
 assert.equal(calls,0);assert(!hidden.rows.some(row=>row.detail.includes('Fantasy')));
 assert.equal(validatePrefs({...prefs,showFantasy:false},store).fantasy.football.id,'x');
 const active={...prefs,showFantasy:true};
 let side;
 for(let page=0;page<3;page++){
  const r=await generateCompanion(active,store,defaults,page,mocked);
  assert(r.rows.some(row=>row.detail.includes('Fantasy football')));
  const pixels=panel(r.bytes,0,r.rotation);
  if(!side)side=pixels;else assert.deepEqual(pixels,side);
 }
 assert.equal(calls,3);
 assert.notDeepEqual(side,panel(hidden.bytes,0,hidden.rotation));
});
test('brightness changes frame pixels and settings validate; old preferences stay valid',async()=>{
 const bright=await generateCompanion({...basePrefs,demoMode:true,brightness:60},empty,defaults,1,deps);
 const dim=await generateCompanion({...basePrefs,demoMode:true,brightness:35},empty,defaults,1,deps);
 const sum=bytes=>{const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let total=0;for(let i=0;i<bytes.length;i+=2){const p=v.getUint16(i,true);total+=(p>>11)+(p>>5&63)+(p&31);}return total;};
 assert(sum(dim.bytes)<sum(bright.bytes));
 assert.throws(()=>validatePrefs({...basePrefs,brightness:100},empty));
 assert.throws(()=>validatePrefs({...basePrefs,sportFilter:'NHL'},empty));
 assert.throws(()=>validatePrefs({...basePrefs,pinDallas:'true'},empty));
 assert.equal(validatePrefs(companionDefaults,empty).brightness,undefined);
});

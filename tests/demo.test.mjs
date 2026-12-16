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

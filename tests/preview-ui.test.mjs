import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {generateDemo,companionDefaults} from '../lib/companion-engine.mjs';
import {defaults} from '../lib/config.mjs';

const markup=JSON.parse(readFileSync(new URL('../app/page.jsx',import.meta.url),'utf8').match(/const markup=(.*);\nexport default/)[1]);
const script=readFileSync(new URL('../public/game-night.js',import.meta.url),'utf8');
test('preview contains only panel controls, rendered screens, publish, and necessary status feedback',()=>{
 const preview=markup.match(/<section class="card preview"[\s\S]*?<\/section>/)[0];
 assert.equal((markup.match(/id="publish"/g)||[]).length,1);
 assert(preview.indexOf('id="publish"')>preview.indexOf('id="bottom"'));
 assert(preview.indexOf('id="status"')>preview.indexOf('id="publish"'));
 assert.match(preview,/id="status" role="status" hidden/);
 assert.match(preview,/id="pause"/);
 assert.match(markup,/<h2>Display settings<\/h2>/);
 for(const id of ['sport-all','sport-NBA','sport-NFL','sport-MLB','pinDallas','showFantasy','pinFantasy','speed','brightness'])assert(markup.includes('id="'+id+'"'));
 assert.doesNotMatch(markup,/<details[^>]*>|id="teamSearch"/);
 assert.doesNotMatch(markup,/id="(?:draft|queue|layoutInfo|viewSaved|download|published)"|class="legend"|In the rotation|See it on your three panels|Publish to run the demo/);
});
test('preview, draft controls, pause and PIN-protected publish continue to work with removed elements',async()=>{
 const nodes=new Map();
 const fakeNode=()=>({value:'',textContent:'',hidden:false,checked:false,disabled:false,open:false,dataset:{},classList:{toggle(){}},replaceChildren(){},append(){},setAttribute(){},addEventListener(){},focus(){},showModal(){this.open=true;},close(){this.open=false;},getContext(){return {fillRect(){},beginPath(){},arc(){},fill(){}};}});
 for(const match of markup.matchAll(/id="([^"]+)"/g))nodes.set(match[1],fakeNode());
 nodes.get('status').hidden=true;
 const el=id=>{assert(nodes.has(id),'Unexpected reference to removed element: '+id);return nodes.get(id);};
 let published={...companionDefaults,demoMode:true},unlocked=false,requests=[];
 const frame=await generateDemo(defaults,0,{loadLogos:async()=>({})});
 const quietTimers=[];
 const context={document:{getElementById:el,createElement:fakeNode},localStorage:{getItem(){return null;},setItem(){}},matchMedia:()=>({matches:false}),structuredClone,URLSearchParams,location:{search:''},atob,Uint8Array,DataView,Date,Math,Array,JSON,Promise,Error,console,setInterval:fn=>quietTimers.push(fn),fetch:async(url,options)=>{
  const body=JSON.parse(options.body);requests.push(body);
  let status=200,obj;
  if(body.action==='league-hints')obj={leagueHints:{}};
  else if(body.action==='state')obj={published,connections:{}};
  else if(body.action==='preview')obj={...frame,scene:body.config.demoMode?'Basketball':undefined,demoMode:body.config.demoMode,bytes:Buffer.from(frame.bytes).toString('base64')};
  else if(body.action==='publish'){
   if(!unlocked){status=401;obj={error:'Enter PIN'};}
   else {published=body.config;obj={config:published,preview:false};}
  }else if(body.action==='unlock'){unlocked=true;obj={ok:true};}
  else throw Error('Unexpected action');
  return {ok:status===200,status,json:async()=>obj};
 }};
 vm.runInNewContext(script,context);
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 await settle();await settle();
 assert.match(el('previewMode').textContent,/DEMO · Basketball/);
 assert(el('status').hidden);
 el('pause').onclick();assert.equal(el('pause').textContent,'Resume');
 el('sport-NFL').onclick();
 el('pinDallas').onchange({target:{checked:true}});
 el('pinFantasy').onchange({target:{checked:true}});
 el('brightness').oninput({target:{value:'35'}});assert.equal(el('brightnessValue').textContent,'35%');
 el('brightness').onchange({target:{value:'35'}});
 el('speed').onchange({target:{value:'36'}});await settle();
 const publishing=el('publish').onclick();await settle();
 assert(el('auth').open);
 el('pin').value='1234';
 await el('pinForm').onsubmit({preventDefault(){}});
 await publishing;
 assert.match(el('status').textContent,/Demo published/);
 assert(!el('status').hidden);
 assert(requests.some(r=>r.action==='publish'&&r.config.demoMode&&r.config.sportFilter==='NFL'&&r.config.pinDallas&&r.config.pinFantasy&&r.config.brightness===35&&r.config.speed===36));
 el('demoMode').onchange({target:{checked:false}});await settle();await settle();
 assert.equal(el('previewMode').textContent,'Live preview');
 assert(el('status').hidden);
 el('showFantasy').onchange({target:{checked:false}});await settle();
 assert(el('pinFantasy').disabled);
 assert(requests.some(r=>r.action==='preview'&&r.config.showFantasy===false));
});

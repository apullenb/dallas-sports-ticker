import {makeCanvas,featured,mapPixel,WIDTH,verticalDashboard,emptyScoreboard,sportIcon} from './render.mjs';
import {limitFrame} from './power-budget.mjs';
import {loadScores,demoScores} from './sports.mjs';
import {loadLogos} from './logos.mjs';
import {fetchMatchup} from './companion-providers.mjs';
import {yahooAccess} from './companion-yahoo.mjs';
export const companionDefaults={teams:['NBA:DAL','NFL:DAL','MLB:TEX'],featured:true,fantasy:{},priority:'auto',speed:23,demoMode:false};
const WHITE=0xffffff,GREEN=0x73f7c8,BLUE=0x85b9ff,AMBER=0xffca48,DIM=0x30425c;
export const interval=c=>({14:20,23:12,36:6}[c.speed]||12);
export function validatePrefs(v,store){if(!v||typeof v!=='object'||!Array.isArray(v.teams)||v.teams.length>92||v.teams.some(t=>typeof t!=='string'||!/^(NBA|NFL|MLB):[A-Z0-9]{2,4}$/.test(t))||typeof v.featured!=='boolean'||!['auto','scores','fantasy'].includes(v.priority)||![14,23,36].includes(v.speed)||(v.demoMode!==undefined&&typeof v.demoMode!=='boolean'))throw Error('Invalid ticker settings.');const fantasy={};for(const k of ['football','baseball'])if(v.fantasy?.[k]){const c=store.connections?.[v.fantasy[k].id];if(!c||c.sport!==k)throw Error('Reconnect your fantasy '+k+' team.');fantasy[k]={id:c.id,provider:c.provider,name:c.name,leagueName:c.leagueName};}return {teams:[...new Set(v.teams)],featured:v.featured,fantasy,priority:v.priority,speed:v.speed,demoMode:v.demoMode===true};}
const aliases={NBA:{GS:'GSW',SA:'SAS',NO:'NOP',NY:'NYK',WSH:'WAS',UTAH:'UTA',BRK:'BKN'},NFL:{JAC:'JAX',LA:'LAR',WAS:'WSH'},MLB:{OAK:'ATH',WSN:'WSH',CHW:'CWS'}};
function code(s,t){return aliases[s]?.[t.abbr]||t.abbr;}
export function plan(games,fantasy,c,page=0){const favorites=new Set(c.teams),isFav=g=>[g.away,g.home].some(t=>favorites.has(g.sport+':'+code(g.sport,t)));const order={in:0,pre:1,post:2};const selected=games.filter(g=>isFav(g)||c.featured).sort((a,b)=>Number(isFav(b))-Number(isFav(a))||(order[a.state]??3)-(order[b.state]??3)||String(a.date).localeCompare(String(b.date))||String(a.id).localeCompare(String(b.id)));
 const gameRows=selected.map(g=>({kind:'game',id:g.sport+':'+g.id,g,title:g.away.abbr+' vs '+g.home.abbr,detail:g.sport+' · '+g.status,score:g.state==='pre'?'':g.away.score+'–'+g.home.score,favorite:isFav(g)}));
 const fRows=fantasy.map(f=>({kind:'fantasy',id:'fantasy:'+f.sport,f,title:f.name+' vs '+f.opponent,detail:'Fantasy '+f.sport+' · '+f.provider+' · '+f.status,score:f.points+'–'+f.against}));
 const rows=[...gameRows,...fRows];const preferred=gameRows.find(r=>r.favorite&&r.g.state==='in')||gameRows.find(r=>r.favorite)||gameRows[0];const pin=c.priority==='fantasy'?fRows[0]:c.priority==='scores'?preferred:null;
 let pairs=[];if(pin){const rest=rows.filter(r=>r.id!==pin.id);pairs=rest.length?rest.map(r=>[pin,r]):[[pin,null]];}else{const mix=[...gameRows.filter(r=>r.favorite&&r.g.state==='in'),...fRows,...gameRows.filter(r=>!(r.favorite&&r.g.state==='in'))];for(let i=0;i<mix.length;i+=2)pairs.push([mix[i],mix[i+1]||null]);}
 if(!pairs.length)pairs=[[null,null]];const n=((page%pairs.length)+pairs.length)%pairs.length;const sidePool=c.priority==='scores'?(preferred?[preferred]:[]):c.priority==='fantasy'?fRows:fRows.length?fRows:gameRows;
 return {rows,pair:pairs[n],side:sidePool.length?sidePool[n%sidePool.length]:null,page:n,pages:pairs.length};
}
const fit=(s,n)=>String(s||'').toUpperCase().replace(/[^A-Z0-9 .:/+-]/g,' ').slice(0,n);
const abbr=s=>{const words=String(s||'').trim().split(/\s+/).filter(Boolean);return fit(words.length>1?words.map(w=>w[0]).join(''):words[0],4)||'TEAM';};
function center(c,p,y,s,col=WHITE,large=false){s=fit(s,large?(p===0?5:10):(p===0?8:16));if(!s)return;if(large)c.large(p,Math.floor(((p===0?32:64)-(s.length*6-1))/2),y,s,col);else c.center(p,y,s,col);}
// Fit names and scores in the native 32px-wide team cells. The existing
// Pico stretches these two cells apart on the shared middle display when
// row 21 is a continuous rule, so the scores remain distinct and legible.
function teamLabel(name,fallback){
 const cleaned=fit(name,150).trim(),words=cleaned.split(/ +/).filter(Boolean);
 if(cleaned.length<=5&&cleaned)return cleaned;
 const usable=words.find(w=>w.length>=3&&w.length<=5);
 return usable||abbr(name)||fallback;
}
function fantasyScore(value){
 if(value==='—'||value==null||!String(value).trim()||!Number.isFinite(Number(value)))return '-';
 const n=Number(value),raw=String(value);
 if(raw.length<=5&&/^-?\d+(\.\d+)?$/.test(raw))return raw;
 for(const decimals of [1,0]){const v=n.toFixed(decimals);if(v.length<=5)return v;}
 for(const scale of [[1000000,'M'],[1000,'K']]){if(Math.abs(n)>=scale[0]){const v=(n/scale[0]).toFixed(1)+scale[1];if(v.length<=5)return v;}}
 return '-';
}
function cellCenter(c,p,cell,y,s,col=WHITE,sy=1){s=fit(s,5);c.large(p,cell*32+Math.floor((32-(s.length*6-1))/2),y,s,col,1,sy);}
// Large, bold scoreboard digits (up to 6x12px). A narrow decimal point
// leaves room for four digits, so fantasy scores do not need a tiny font.
const SEGMENTS={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg'};
function scoreCell(c,p,cell,y,value,col){
 const s=fantasyScore(value);
 if(!/^[0-9.-]+$/.test(s)){cellCenter(c,p,cell,y+2,s,col);return;}
 const widthOf=(ch,w)=>ch==='.'?2:ch==='-'?4:ch==='1'?4:w;
 let w=6,span=[...s].reduce((sum,ch)=>sum+widthOf(ch,w)+1,0)-1;
 if(span>30){w=5;span=[...s].reduce((sum,ch)=>sum+widthOf(ch,w)+1,0)-1;}
 let x=cell*32+Math.floor((32-span)/2);
 for(const ch of s){
  const n=widthOf(ch,w);
  const rect=(dx,dy,ww,hh)=>{for(let j=0;j<hh;j++)for(let i=0;i<ww;i++)c.pixel(p,x+dx+i,y+dy+j,col);};
  if(ch==='.')rect(0,10,2,2);
  else if(ch==='-')rect(0,5,n,2);
  else if(ch==='1'){rect(1,0,2,12);rect(0,1,1,2);rect(0,10,n,2);}
  else{
   const seg=SEGMENTS[ch];
   if(seg.includes('a'))rect(1,0,n-2,2);
   if(seg.includes('b'))rect(n-2,2,2,3);
   if(seg.includes('c'))rect(n-2,7,2,3);
   if(seg.includes('d'))rect(1,10,n-2,2);
   if(seg.includes('e'))rect(0,7,2,3);
   if(seg.includes('f'))rect(0,2,2,3);
   if(seg.includes('g'))rect(1,5,n-2,2);
   // Connect corners rather than leaving diagonal-only joints.
   if(seg.includes('a')&&seg.includes('f'))rect(0,1,1,1);
   if(seg.includes('a')&&seg.includes('b'))rect(n-1,1,1,1);
   if(seg.includes('g')&&seg.includes('f'))rect(0,5,1,1);
   if(seg.includes('g')&&seg.includes('b'))rect(n-1,5,1,1);
   if(seg.includes('g')&&seg.includes('e'))rect(0,6,1,1);
   if(seg.includes('g')&&seg.includes('c'))rect(n-1,6,1,1);
   if(seg.includes('d')&&seg.includes('e'))rect(0,10,1,1);
   if(seg.includes('d')&&seg.includes('c'))rect(n-1,10,1,1);
  }
  x+=n+1;
 }
}
function scoreColors(a,b){const valid=[a,b].every(v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v)));return valid?[Number(a)>Number(b)?GREEN:WHITE,Number(b)>Number(a)?GREEN:WHITE]:[WHITE,WHITE];}
function fantasyPanel(c,p,f){
 const names=[teamLabel(f.name,'YOU'),teamLabel(f.opponent,'OPP')],scores=[f.points,f.against],colors=scoreColors(...scores);
 for(let i=0;i<2;i++){cellCenter(c,p,i,0,names[i],WHITE);scoreCell(c,p,i,8,scores[i],colors[i]);}
 c.line(p,21,WHITE);
 center(c,p,24,f.provider==='Demo'?'LIVE PTS':f.sport==='football'?'FANTASY FB':'FANTASY BB',WHITE,true);
}
function projectionPanel(c,p,f){
 center(c,p,0,'PROJECTED',WHITE,true);
 const colors=scoreColors(f.projected,f.opponentProjected);
 for(let i=0;i<2;i++){
  cellCenter(c,p,i,9,i?'OPP':'YOU',WHITE);
  scoreCell(c,p,i,19,i?f.opponentProjected:f.projected,colors[i]);
 }
}
function fantasySide(c,f){
 const demo=f.provider==='Demo',sport=f.sport==='football'?'NFL':'MLB';
 sportIcon(c,sport);
 center(c,0,15,'FANTASY',WHITE);
 center(c,0,21,sport,WHITE,true);
 if(demo)center(c,0,29,'DEMO',AMBER);
 c.line(0,35,BLUE);
 const week=String(f.status||'').match(/\b(?:WK|WEEK|W)\s*(\d{1,2})\b/i);
 if(week)center(c,0,38,'WK '+week[1],WHITE,true);
 else center(c,0,38,fit(f.status,8),AMBER);
 const a=Number(f.points),b=Number(f.against);
 if(f.points==='—'||f.against==='—'||!Number.isFinite(a)||!Number.isFinite(b)){
  center(c,0,49,'NO SCORE',AMBER);
  return;
 }
 const diff=Math.round(Math.abs(a-b)*100)/100;
 center(c,0,48,a>b?'LEADING':a<b?'TRAILING':'TIED',a<b?AMBER:GREEN);
 center(c,0,56,fantasyScore(diff),a<b?AMBER:GREEN,true);
}
export const demoScenes=[
 {sport:'NBA',title:'Basketball',detail:'Sample NBA scores'},
 {sport:'NFL',title:'Football',detail:'Sample NFL scores'},
 {sport:'MLB',title:'Baseball',detail:'Sample MLB scores'},
 {sport:'NFL',fantasy:'football',title:'Fantasy football',detail:'Sample fantasy matchup'},
 {sport:'MLB',fantasy:'baseball',title:'Fantasy baseball',detail:'Sample fantasy matchup'}
];
const demoFantasy={
 football:{sport:'football',provider:'Demo',name:'Texas',opponent:'Kings',points:'112.4',against:'98.6',status:'WK 14',projected:'137.8',opponentProjected:'126.2'},
 baseball:{sport:'baseball',provider:'Demo',name:'Aces',opponent:'Bats',points:'68.5',against:'54.0',status:'WK 12',projected:'84.0',opponentProjected:'71.5'}
};
export async function generateDemo(base,page=0,deps={}){
 const pages=demoScenes.length,i=((page%pages)+pages)%pages,scene=demoScenes[i];
 const cfg={...base,sport:scene.sport,brightness:Math.min(60,base.brightness),logos:base.logos!==false},canvas=makeCanvas(cfg);
 if(scene.fantasy){
  const f=demoFantasy[scene.fantasy];
  fantasySide(canvas,f);
  fantasyPanel(canvas,1,f);
  projectionPanel(canvas,2,f);
 }else{
  const games=demoScores(scene.sport);
  // Static sample score data; team crests can use the existing CDN-backed logo loader.
  // Failed or unavailable image requests fall back to the existing team monograms.
  if(scene.sport!=='NBA')for(const g of games)for(const t of [g.away,g.home])t.logo='https://a.espncdn.com/i/teamlogos/'+scene.sport.toLowerCase()+'/500/'+t.abbr.toLowerCase()+'.png';
  const selected=games.slice(0,2);
  verticalDashboard(canvas,{sorted:games,live:games.filter(g=>g.state==='in')},scene.sport,{demo:true});
  const assets=await Promise.resolve().then(()=>(deps.loadLogos||loadLogos)(selected,cfg.logos)).catch(()=>({}));
  for(let i=0;i<2;i++)featured(canvas,i+1,selected[i],cfg,assets);
 }
 limitFrame(canvas.bytes);
 return {bytes:canvas.bytes,page:i,pages,rotation:cfg.rotation,sport:scene.sport,demoMode:true,scene:scene.title,rows:demoScenes.map((r,n)=>({title:r.title,detail:r.detail,score:n===i?'NOW':''})),warnings:[]};
}
export async function generateCompanion(prefs,store,base,page=0,deps={}){const c=validatePrefs(prefs,store);if(c.demoMode)return generateDemo(base,page,deps);const warnings=[],sports=c.featured?['NBA','NFL','MLB']:[...new Set(c.teams.map(t=>t.split(':')[0]))];const groups=await Promise.all(sports.map(async s=>{try{return (await (deps.loadScores||loadScores)(s)).map(g=>({...g,sport:s}));}catch{warnings.push(s+' scores unavailable');return [];}}));
 let accessPromise;const fantasy=await Promise.all(Object.keys(c.fantasy).map(async sport=>{const saved=store.connections[c.fantasy[sport].id];const conn=saved.provider==='ESPN'&&store.espnAccount?{...saved,...store.espnAccount}:saved;try{if(conn.provider==='Yahoo'&&!accessPromise)accessPromise=(deps.yahooAccess||yahooAccess)(store);const f=await (deps.fetchMatchup||fetchMatchup)(conn,{yahooAccess:conn.provider==='Yahoo'?await accessPromise:undefined});return {...f,sport,provider:conn.provider};}catch{warnings.push(conn.provider+' '+sport+' unavailable; reconnect if needed');return {sport,provider:conn.provider,name:conn.name,opponent:'Unavailable',points:'—',against:'—',status:'OFFLINE'};}}));
 const p=plan(groups.flat(),fantasy,c,page),cfg={...base,brightness:Math.min(60,base.brightness),sport:'NBA',logos:base.logos!==false},canvas=makeCanvas(cfg);
 // Reuse the finished sport dashboard, including the original ball icons, type and count rows.
 // Fantasy-specific screen content appears only for a connected fantasy matchup.
 const focusedGame=p.side?.kind==='game'?p.side:p.pair.find(r=>r?.kind==='game');
 if(p.side?.kind==='fantasy')fantasySide(canvas,p.side.f);
 else {const sport=focusedGame?.g.sport||base.sport||'NBA',sorted=p.rows.filter(r=>r.kind==='game'&&r.g.sport===sport).map(r=>r.g);verticalDashboard(canvas,{sorted,live:sorted.filter(g=>g.state==='in')},sport);}
 const games=p.pair.filter(r=>r?.kind==='game').map(r=>r.g);const logos=await (deps.loadLogos||loadLogos)(games,cfg.logos).catch(()=>({}));for(let i=0;i<2;i++){const r=p.pair[i],panel=i+1;if(!r){emptyScoreboard(canvas,panel);continue;}if(r.kind==='fantasy'){fantasyPanel(canvas,panel,r.f);continue;}const source=makeCanvas({...cfg,sport:r.g.sport});featured(source,panel,r.g,{...cfg,sport:r.g.sport},logos);const v=new DataView(canvas.bytes.buffer),o=new DataView(source.bytes.buffer);for(let y=0;y<32;y++)for(let x=0;x<64;x++){const [a,b]=mapPixel(panel,x,y,cfg.rotation),k=2*(b*WIDTH+a);v.setUint16(k,o.getUint16(k,true),true);}}
 limitFrame(canvas.bytes);return {bytes:canvas.bytes,page:p.page,pages:p.pages,rotation:cfg.rotation,rows:p.rows.map(({title,detail,score})=>({title,detail,score})),warnings};}

import {makeCanvas,featured,mapPixel,WIDTH,verticalDashboard,emptyScoreboard,sportIcon} from './render.mjs';
import {limitFrame} from './power-budget.mjs';
import {FONT,FONT5} from './font.mjs';
import {loadScores,demoScores} from './sports.mjs';
import {loadLogos} from './logos.mjs';
import {fetchMatchup} from './companion-providers.mjs';
import {yahooAccess} from './companion-yahoo.mjs';
export const LEAGUES=['NBA','NFL','MLB'];
export const companionDefaults={teams:['NBA:DAL','NFL:DAL','MLB:TEX'],featured:true,fantasy:{},priority:'auto',speed:23,demoMode:false,pinDallas:false,pinFantasy:false};
const WHITE=0xffffff,GREEN=0x30ed50,BLUE=0x85b9ff,AMBER=0xffca48,DIM=0x30425c;
export const interval=c=>({14:20,23:12,36:6}[c.speed]||12);
export function validatePrefs(v,store){
 if(!v||typeof v!=='object'||!Array.isArray(v.teams)||v.teams.length>92||v.teams.some(t=>typeof t!=='string'||!/^(NBA|NFL|MLB):[A-Z0-9]{2,4}$/.test(t))||typeof v.featured!=='boolean'||!['auto','scores','fantasy'].includes(v.priority)||![14,23,36].includes(v.speed))throw Error('Invalid ticker settings.');
 for(const key of ['demoMode','pinDallas','pinFantasy','showFantasy'])if(v[key]!==undefined&&typeof v[key]!=='boolean')throw Error('Invalid ticker settings.');
 if(v.sportFilter!==undefined&&!['all',...LEAGUES].includes(v.sportFilter))throw Error('Invalid sport selection.');
 if(v.brightness!==undefined&&(!Number.isInteger(v.brightness)||v.brightness<30||v.brightness>60))throw Error('Brightness must be 30–60%.');
 const fantasy={};for(const k of ['football','baseball'])if(v.fantasy?.[k]){const c=store.connections?.[v.fantasy[k].id];if(!c||c.sport!==k)throw Error('Reconnect your fantasy '+k+' team.');fantasy[k]={id:c.id,provider:c.provider,name:c.name,leagueName:c.leagueName};}
 return {teams:[...new Set(v.teams)],featured:v.featured,fantasy,priority:v.priority,speed:v.speed,demoMode:v.demoMode===true,pinDallas:v.pinDallas===true,pinFantasy:v.pinFantasy===true,showFantasy:v.showFantasy!==false,...(v.sportFilter!==undefined?{sportFilter:v.sportFilter}:{}),...(v.brightness!==undefined?{brightness:v.brightness}:{})};
}
const aliases={NBA:{GS:'GSW',SA:'SAS',NO:'NOP',NY:'NYK',WSH:'WAS',UTAH:'UTA',BRK:'BKN'},NFL:{JAC:'JAX',LA:'LAR',WAS:'WSH'},MLB:{OAK:'ATH',WSN:'WSH',CHW:'CWS'}};
function code(s,t){return aliases[s]?.[t.abbr]||t.abbr;}
export function plan(games,fantasy,c,page=0){
 const favorites=new Set(c.teams),isFav=g=>[g.away,g.home].some(t=>favorites.has(g.sport+':'+code(g.sport,t))),order={in:0,pre:1,post:2};
 const selected=games.filter(g=>c.sportFilter?(c.sportFilter==='all'||g.sport===c.sportFilter):(isFav(g)||c.featured)).sort((a,b)=>Number(isFav(b))-Number(isFav(a))||(order[a.state]??3)-(order[b.state]??3)||String(a.date).localeCompare(String(b.date))||String(a.id).localeCompare(String(b.id)));
 const gameRows=selected.map(g=>({kind:'game',id:g.sport+':'+g.id,g,title:g.away.abbr+' vs '+g.home.abbr,detail:g.sport+' · '+g.status,score:g.state==='pre'?'':g.away.score+'–'+g.home.score,favorite:isFav(g)}));
 const fRows=(c.showFantasy===false?[]:fantasy).map(f=>({kind:'fantasy',id:'fantasy:'+f.sport,f,title:f.name+' vs '+f.opponent,detail:'Fantasy '+f.sport+' · '+f.provider+' · '+f.status,score:f.points+'–'+f.against}));
 const rows=[...gameRows,...fRows],preferred=gameRows.find(r=>r.favorite&&r.g.state==='in')||gameRows.find(r=>r.favorite)||gameRows[0];
 const mix=[...gameRows.filter(r=>r.favorite&&r.g.state==='in'),...fRows,...gameRows.filter(r=>!(r.favorite&&r.g.state==='in'))];
 // The lower panel is reserved for Dallas when pinned. The wide panel
 // independently cycles every selected matchup without dropping alternate games.
 let pairs=[];
 const legacyPin=!c.sportFilter&&!c.pinDallas&&!c.pinFantasy?(c.priority==='fantasy'?fRows[0]:c.priority==='scores'?preferred:null):null;
 if(c.pinDallas)pairs=mix.map(r=>[r,null]);
 else if(legacyPin){const rest=rows.filter(r=>r.id!==legacyPin.id);pairs=rest.length?rest.map(r=>[legacyPin,r]):[[legacyPin,null]];}
 else for(let i=0;i<mix.length;i+=2)pairs.push([mix[i],mix[i+1]||null]);
 if(!pairs.length)pairs=[[null,null]];
 const n=((page%pairs.length)+pairs.length)%pairs.length,pair=pairs[n];
 const sidePool=c.pinFantasy&&fRows.length?fRows:c.sportFilter?(pair.filter(Boolean).slice(0,1)):c.priority==='scores'?(preferred?[preferred]:[]):c.priority==='fantasy'?fRows:fRows.length?fRows:gameRows;
 return {rows,pair,side:sidePool.length?sidePool[n%sidePool.length]:null,page:n,pages:pairs.length};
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
// Reuse the proven five-column scoreboard glyphs, stretching only the
// vertical stems to ten rows. The old thick segment font crowded the
// team names and illuminated far more pixels on the four-panel board.
function scoreCell(c,p,cell,y,value,col){
 const s=fantasyScore(value);
 const glyphs=[...s].map(ch=>{
  if(ch==='.')return {rows:[0,0,0,0,0,0,3],width:2};
  const rows=FONT5[ch]||FONT5['?'];
  let first=0,last=4;
  while(first<last&&rows.every(r=>!(r&(16>>first))))first++;
  while(last>first&&rows.every(r=>!(r&(16>>last))))last--;
  return {rows:rows.map(r=>(r>>(4-last))&((1<<(last-first+1))-1)),width:last-first+1};
 });
 const span=glyphs.reduce((n,g)=>n+g.width+1,0)-1;
 let x=cell*32+Math.floor((32-span)/2);
 for(const glyph of glyphs){
  let yy=y;
  for(let j=0;j<7;j++){
   const repeats=[1,2,1,2,1,2,1][j];
   for(let dy=0;dy<repeats;dy++)for(let k=0;k<glyph.width;k++)
    if(glyph.rows[j]&(1<<(glyph.width-1-k)))c.pixel(p,x+k,yy+dy,col);
   yy+=repeats;
  }
  x+=glyph.width+1;
 }
}
function scoreColors(a,b){const valid=[a,b].every(v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v)));return valid?[Number(a)>Number(b)?GREEN:WHITE,Number(b)>Number(a)?GREEN:WHITE]:[WHITE,WHITE];}
function fantasyPanel(c,p,f){
 const names=[teamLabel(f.name,'YOU'),teamLabel(f.opponent,'OPP')],scores=[f.points,f.against],colors=scoreColors(...scores);
 for(let i=0;i<2;i++){cellCenter(c,p,i,1,names[i],WHITE);scoreCell(c,p,i,10,scores[i],colors[i]);}
 c.line(p,21,WHITE);
 center(c,p,24,f.provider==='Demo'?'LIVE PTS':f.sport==='football'?'FANTASY FB':'FANTASY BB',WHITE,true);
}
function projectionPanel(c,p,f){
 center(c,p,1,'PROJECTED',WHITE,true);
 const colors=scoreColors(f.projected,f.opponentProjected);
 for(let i=0;i<2;i++){
  cellCenter(c,p,i,10,i?'OPP':'YOU',WHITE);
  scoreCell(c,p,i,20,i?f.opponentProjected:f.projected,colors[i]);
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
 center(c,0,47,a>b?'LEAD':a<b?'TRAIL':'TIED',a<b?AMBER:GREEN,true);
 center(c,0,56,fantasyScore(diff),a<b?AMBER:GREEN,true);
}
// One row per Dallas team; all three stay visible on the 64×32 lower panel.
// Each row shows Dallas first, opponent second, and today's score or start time.
export const dallasTeams=[
 {sport:'NBA',code:'DAL',label:'MAVS',color:0x77bfff},
 {sport:'NFL',code:'DAL',label:'COWB',color:0xc1dcff},
 {sport:'MLB',code:'TEX',label:'TEX',color:0xff6262}
];
export function dallasMatchups(games){
 const order={in:0,pre:1,post:2};
 return dallasTeams.map(t=>({team:t,game:games.filter(g=>g.sport===t.sport&&[g.away,g.home].some(x=>code(g.sport,x)===t.code)).sort((a,b)=>(order[a.state]??3)-(order[b.state]??3)||String(a.date).localeCompare(String(b.date)))[0]||null}));
}
function compact7(c,p,x,y,s,col=WHITE){s=fit(s,15);for(let n=0;n<s.length;n++){const glyph=FONT[s[n]]||FONT['?'];let yy=y;for(let j=0;j<5;j++){const repeats=[1,2,1,2,1][j];for(let dy=0;dy<repeats;dy++)for(let k=0;k<3;k++)if(glyph[j]&(4>>k))c.pixel(p,x+4*n+k,yy+dy,col);yy+=repeats;}}}
function dallasPanel(c,games,failed=new Set()){
 dallasMatchups(games).forEach(({team:t,game:g},i)=>{
  const y=1+i*11;
  compact7(c,2,1,y,t.label,t.color);
  if(!g)compact7(c,2,23,y,failed.has(t.sport)?'OFFLINE':'NO GAME',0xb4c9e4);
  else {
   const mine=code(g.sport,g.away)===t.code?g.away:g.home,opp=mine===g.away?g.home:g.away;
   const score=x=>/^\d{1,3}$/.test(x.score)?x.score:'-';
   compact7(c,2,20,y,fit(opp.abbr,3),WHITE);
   const value=g.state==='pre'?fit(g.status,7):score(mine)+'-'+score(opp);
   // Green: live, amber: upcoming, white: completed.
   const col=g.state==='in'?GREEN:g.state==='pre'?AMBER:WHITE;
   compact7(c,2,63-(value.length*4-1),y,value,col);
  }
  if(i<2)for(let x=1;x<63;x++)c.pixel(2,x,y+9,0x8295aa);
 });
}
function pinnedFantasySide(c,f,demo=false){
 const sport=f.sport==='football'?'NFL':'MLB';
 center(c,0,1,'FANTASY',WHITE);
 center(c,0,8,sport,WHITE,true);
 const week=String(f.status||'').match(/\b(?:WK|WEEK|W)\s*(\d{1,2})\b/i);
 center(c,0,17,demo?'DEMO':week?'WK '+week[1]:fit(f.status,8),AMBER);
 c.line(0,24,BLUE);
 const colors=scoreColors(f.points,f.against);
 center(c,0,27,teamLabel(f.name,'YOU'),WHITE);
 center(c,0,34,fantasyScore(f.points),colors[0],true);
 c.line(0,43,DIM);
 center(c,0,46,teamLabel(f.opponent,'OPP'),WHITE);
 center(c,0,54,fantasyScore(f.against),colors[1],true);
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
export async function generateDemo(base,page=0,deps={},options={}){
 const pages=demoScenes.length,i=((page%pages)+pages)%pages,scene=demoScenes[i];
 const cfg={...base,sport:scene.sport,brightness:Math.min(60,base.brightness),logos:base.logos!==false},canvas=makeCanvas(cfg);
 if(scene.fantasy){
  const f=demoFantasy[scene.fantasy];
  if(options.pinFantasy)pinnedFantasySide(canvas,f,true);else fantasySide(canvas,f);
  fantasyPanel(canvas,1,f);
  if(!options.pinDallas)projectionPanel(canvas,2,f);
 }else{
  const games=demoScores(scene.sport);
  // Static sample score data; team crests can use the existing CDN-backed logo loader.
  // Failed or unavailable image requests fall back to the existing team monograms.
  if(scene.sport!=='NBA')for(const g of games)for(const t of [g.away,g.home])t.logo='https://a.espncdn.com/i/teamlogos/'+scene.sport.toLowerCase()+'/500/'+t.abbr.toLowerCase()+'.png';
  const selected=games.slice(0,2);
  if(options.pinFantasy)pinnedFantasySide(canvas,demoFantasy[i%2?'baseball':'football'],true);else verticalDashboard(canvas,{sorted:games,live:games.filter(g=>g.state==='in')},scene.sport,{demo:true});
  const assets=await Promise.resolve().then(()=>(deps.loadLogos||loadLogos)(selected,cfg.logos)).catch(()=>({}));
  for(let j=0;j<(options.pinDallas?1:2);j++)featured(canvas,j+1,selected[j],cfg,assets);
 }
 if(options.pinDallas)dallasPanel(canvas,LEAGUES.flatMap(demoScores));
 limitFrame(canvas.bytes);
 return {bytes:canvas.bytes,page:i,pages,rotation:cfg.rotation,sport:scene.sport,demoMode:true,scene:scene.title,rows:demoScenes.map((r,n)=>({title:r.title,detail:r.detail,score:n===i?'NOW':''})),warnings:[]};
}
export async function generateCompanion(prefs,store,base,page=0,deps={}){
 const c=validatePrefs(prefs,store),displayBase={...base,brightness:c.brightness??base.brightness};
 if(c.demoMode)return generateDemo(displayBase,page,deps,c);
 const warnings=[],failed=new Set();
 const selectedSports=c.sportFilter?(c.sportFilter==='all'?LEAGUES:[c.sportFilter]):c.featured?LEAGUES:[...new Set(c.teams.map(t=>t.split(':')[0]))];
 const sports=c.pinDallas?LEAGUES:selectedSports;
 const groups=await Promise.all(sports.map(async sport=>{try{return (await (deps.loadScores||loadScores)(sport)).map(g=>({...g,sport}));}catch{failed.add(sport);warnings.push(sport+' scores unavailable');return [];}}));
 let accessPromise;
 const fantasy=await Promise.all((c.showFantasy?Object.keys(c.fantasy):[]).map(async sport=>{const saved=store.connections[c.fantasy[sport].id],conn=saved.provider==='ESPN'&&store.espnAccount?{...saved,...store.espnAccount}:saved;try{if(conn.provider==='Yahoo'&&!accessPromise)accessPromise=(deps.yahooAccess||yahooAccess)(store);const f=await (deps.fetchMatchup||fetchMatchup)(conn,{yahooAccess:conn.provider==='Yahoo'?await accessPromise:undefined});return {...f,sport,provider:conn.provider};}catch{warnings.push(conn.provider+' '+sport+' unavailable; reconnect if needed');return {sport,provider:conn.provider,name:conn.name,opponent:'Unavailable',points:'—',against:'—',status:'OFFLINE'};}}));
 const allGames=groups.flat(),p=plan(allGames,fantasy,c,page),cfg={...displayBase,brightness:Math.min(60,displayBase.brightness),sport:'NBA',logos:base.logos!==false},canvas=makeCanvas(cfg);
 const focusedGame=p.side?.kind==='game'?p.side:p.pair.find(r=>r?.kind==='game');
 if(p.side?.kind==='fantasy'){if(c.pinFantasy)pinnedFantasySide(canvas,p.side.f);else fantasySide(canvas,p.side.f);}
 else {const sport=focusedGame?.g.sport||(c.sportFilter&&c.sportFilter!=='all'?c.sportFilter:base.sport)||'NBA',sorted=p.rows.filter(r=>r.kind==='game'&&r.g.sport===sport).map(r=>r.g);verticalDashboard(canvas,{sorted,live:sorted.filter(g=>g.state==='in')},sport);}
 const games=p.pair.filter(r=>r?.kind==='game').map(r=>r.g);
 const logos=await (deps.loadLogos||loadLogos)(games,cfg.logos).catch(()=>({}));
 for(let i=0;i<2;i++){
  const r=p.pair[i],panel=i+1;
  if(panel===2&&c.pinDallas){dallasPanel(canvas,allGames,failed);continue;}
  if(!r){emptyScoreboard(canvas,panel);continue;}
  if(r.kind==='fantasy'){fantasyPanel(canvas,panel,r.f);continue;}
  const source=makeCanvas({...cfg,sport:r.g.sport});featured(source,panel,r.g,{...cfg,sport:r.g.sport},logos);
  const v=new DataView(canvas.bytes.buffer),o=new DataView(source.bytes.buffer);for(let y=0;y<32;y++)for(let x=0;x<64;x++){const [a,b]=mapPixel(panel,x,y,cfg.rotation),k=2*(b*WIDTH+a);v.setUint16(k,o.getUint16(k,true),true);}
 }
 limitFrame(canvas.bytes);
 return {bytes:canvas.bytes,page:p.page,pages:p.pages,rotation:cfg.rotation,sport:focusedGame?.g.sport||(c.sportFilter&&c.sportFilter!=='all'?c.sportFilter:base.sport),rows:p.rows.map(({title,detail,score})=>({title,detail,score})),warnings};
}

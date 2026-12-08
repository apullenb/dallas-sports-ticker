import {makeCanvas,featured,mapPixel,WIDTH,verticalDashboard,emptyScoreboard} from './render.mjs';
import {limitFrame} from './power-budget.mjs';
import {loadScores} from './sports.mjs';
import {loadLogos} from './logos.mjs';
import {fetchMatchup} from './companion-providers.mjs';
import {yahooAccess} from './companion-yahoo.mjs';
export const companionDefaults={teams:['NBA:DAL','NFL:DAL','MLB:TEX'],featured:true,fantasy:{},priority:'auto',speed:23};
const WHITE=0xffffff,GREEN=0x73f7c8,BLUE=0x85b9ff,AMBER=0xffca48,DIM=0x30425c;
export const interval=c=>({14:20,23:12,36:6}[c.speed]||12);
export function validatePrefs(v,store){if(!v||typeof v!=='object'||!Array.isArray(v.teams)||v.teams.length>92||v.teams.some(t=>typeof t!=='string'||!/^(NBA|NFL|MLB):[A-Z0-9]{2,4}$/.test(t))||typeof v.featured!=='boolean'||!['auto','scores','fantasy'].includes(v.priority)||![14,23,36].includes(v.speed))throw Error('Invalid ticker settings.');const fantasy={};for(const k of ['football','baseball'])if(v.fantasy?.[k]){const c=store.connections?.[v.fantasy[k].id];if(!c||c.sport!==k)throw Error('Reconnect your fantasy '+k+' team.');fantasy[k]={id:c.id,provider:c.provider,name:c.name,leagueName:c.leagueName};}return {teams:[...new Set(v.teams)],featured:v.featured,fantasy,priority:v.priority,speed:v.speed};}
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
function fantasyPanel(c,p,f){center(c,p,1,f.sport==='football'?'FANTASY FB':'FANTASY BB',BLUE);c.line(p,8,DIM);c.text(p,2,11,abbr(f.name),WHITE);c.text(p,34,11,abbr(f.opponent),WHITE);const a=fit(f.points==='—'?'-':f.points,6),b=fit(f.against==='—'?'-':f.against,6);c.text(p,2,19,a,GREEN);c.text(p,34,19,b,WHITE);center(c,p,26,f.status,BLUE);}
function sidePanel(c,r){if(!r){center(c,0,5,'GAME',BLUE,true);center(c,0,14,'NIGHT',WHITE,true);c.line(0,24,DIM);center(c,0,31,'NO GAME',AMBER);return;}
 const fantasy=r.kind==='fantasy',a=fantasy?r.f.name:r.g.away.abbr,b=fantasy?r.f.opponent:r.g.home.abbr,x=fantasy?r.f.points:r.g.away.score,y=fantasy?r.f.against:r.g.home.score;center(c,0,2,fantasy?(r.f.sport==='football'?'FANT FB':'FANT BB'):r.g.sport,BLUE);c.line(0,10,DIM);center(c,0,13,abbr(a),WHITE);center(c,0,20,x==='—'?'-':x,GREEN,String(x).length<=5);c.line(0,30,DIM);center(c,0,34,abbr(b),WHITE);center(c,0,41,y==='—'?'-':y,WHITE,String(y).length<=5);c.line(0,51,DIM);center(c,0,55,fantasy?r.f.status:r.g.status,AMBER);}
export async function generateCompanion(prefs,store,base,page=0,deps={}){const c=validatePrefs(prefs,store),warnings=[],sports=c.featured?['NBA','NFL','MLB']:[...new Set(c.teams.map(t=>t.split(':')[0]))];const groups=await Promise.all(sports.map(async s=>{try{return (await (deps.loadScores||loadScores)(s)).map(g=>({...g,sport:s}));}catch{warnings.push(s+' scores unavailable');return [];}}));
 let accessPromise;const fantasy=await Promise.all(Object.keys(c.fantasy).map(async sport=>{const conn=store.connections[c.fantasy[sport].id];try{if(conn.provider==='Yahoo'&&!accessPromise)accessPromise=(deps.yahooAccess||yahooAccess)(store);const f=await (deps.fetchMatchup||fetchMatchup)(conn,{yahooAccess:conn.provider==='Yahoo'?await accessPromise:undefined});return {...f,sport,provider:conn.provider};}catch{warnings.push(conn.provider+' '+sport+' unavailable; reconnect if needed');return {sport,provider:conn.provider,name:conn.name,opponent:'Unavailable',points:'—',against:'—',status:'OFFLINE'};}}));
 const p=plan(groups.flat(),fantasy,c,page),cfg={...base,brightness:Math.min(60,base.brightness),sport:'NBA',logos:base.logos!==false},canvas=makeCanvas(cfg);
 // Reuse the finished sport dashboard, including the original ball icons, type and count rows.
 // Fantasy-specific screen content appears only for a connected fantasy matchup.
 const focusedGame=p.side?.kind==='game'?p.side:p.pair.find(r=>r?.kind==='game');
 if(p.side?.kind==='fantasy')sidePanel(canvas,p.side);
 else {const sport=focusedGame?.g.sport||base.sport||'NBA',sorted=p.rows.filter(r=>r.kind==='game'&&r.g.sport===sport).map(r=>r.g);verticalDashboard(canvas,{sorted,live:sorted.filter(g=>g.state==='in')},sport);}
 const games=p.pair.filter(r=>r?.kind==='game').map(r=>r.g);const logos=await (deps.loadLogos||loadLogos)(games,cfg.logos).catch(()=>({}));for(let i=0;i<2;i++){const r=p.pair[i],panel=i+1;if(!r){emptyScoreboard(canvas,panel);continue;}if(r.kind==='fantasy'){fantasyPanel(canvas,panel,r.f);continue;}const source=makeCanvas({...cfg,sport:r.g.sport});featured(source,panel,r.g,{...cfg,sport:r.g.sport},logos);const v=new DataView(canvas.bytes.buffer),o=new DataView(source.bytes.buffer);for(let y=0;y<32;y++)for(let x=0;x<64;x++){const [a,b]=mapPixel(panel,x,y,cfg.rotation),k=2*(b*WIDTH+a);v.setUint16(k,o.getUint16(k,true),true);}}
 limitFrame(canvas.bytes);return {bytes:canvas.bytes,page:p.page,pages:p.pages,rotation:cfg.rotation,rows:p.rows.map(({title,detail,score})=>({title,detail,score})),warnings};}

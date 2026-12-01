export const paths={NBA:'basketball/nba',NFL:'football/nfl',MLB:'baseball/mlb'};
export const favorites={NBA:'DAL',NFL:'DAL',MLB:'TEX'};
const tz='America/Chicago';
export function dayKey(date=new Date()){const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(x=>[x.type,x.value]));return p.year+p.month+p.day;}
const timeFmt=new Intl.DateTimeFormat('en-US',{timeZone:tz,hour:'numeric',minute:'2-digit',hour12:true});
const dateFmt=new Intl.DateTimeFormat('en-US',{timeZone:tz,weekday:'short'});
function team(t){const a=t.team||{};return {id:String(a.id||a.abbreviation||''),abbr:String(a.abbreviation||'???').toUpperCase().slice(0,3),score:/^\d{1,3}$/.test(String(t.score))?String(t.score):'-',color:String(a.color||'ffffff'),logo:a.logoDark||a.logo||null};}
export function normalize(raw,sport,date=new Date()){
 if(!Array.isArray(raw?.events))throw Error('Invalid ESPN scoreboard');
 const day=dayKey(date), map=new Map();
 for(const e of raw.events){const c=e.competitions?.[0],s=c?.status||e.status; if(!c||!s?.type||!e.date||!Number.isFinite(Date.parse(e.date)))continue;const d=new Date(e.date);if(dayKey(d)!==day)continue;
 const away=c.competitors?.find(t=>t.homeAway==='away'),home=c.competitors?.find(t=>t.homeAway==='home');if(!away||!home||!e.id)continue;
 const state=s.type.completed?'post':s.type.state;if(!['pre','in','post'].includes(state))continue;
 const period=Number(s.period)||0,clock=String(s.displayClock||'').slice(0,8),detail=String(s.type.shortDetail||s.type.description||'').toUpperCase();
 let status;if(state==='pre')status=timeFmt.format(d).replace(' ','');else if(state==='post')status=detail.includes('FINAL')?detail.replace('FINAL/','F/').slice(0,15):detail.slice(0,15)||'FINAL';else if(sport==='MLB'){const m=detail.match(/\b(TOP|BOT(?:TOM)?|MID(?:DLE)?|END)\s*(\d+)/);status=m?`${m[1].startsWith('BOT')?'BOT':m[1].slice(0,3)} ${m[2]}`:detail.slice(0,15)||`INN ${period}`;}else if(/HALF|BREAK|END OF|DELAY|SUSPEND/.test(detail))status=detail.slice(0,15);else status=`${period>4?'OT'+(period-4):'Q'+period} ${clock}`.trim();
 map.set(String(e.id),{id:String(e.id),sport,state,away:team(away),home:team(home),date:e.date,status,period,clock,detail});
 }
 return [...map.values()];
}
export function prioritize(games,sport,favoriteOnly=false){const fav=favorites[sport],isFav=g=>g.away.abbr===fav||g.home.abbr===fav;return games.filter(g=>!favoriteOnly||isFav(g)).sort((a,b)=>Number(isFav(b))-Number(isFav(a))||Date.parse(a.date)-Date.parse(b.date)||a.id.localeCompare(b.id));}
export async function loadScores(sport,date=new Date(),fetcher=fetch){if(!paths[sport])throw Error('Unknown sport');const url=`https://site.api.espn.com/apis/site/v2/sports/${paths[sport]}/scoreboard?dates=${dayKey(date)}&limit=100`;const r=await fetcher(url,{next:{revalidate:60},signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error(`ESPN ${r.status}`);return normalize(await r.json(),sport,date);}
export function demoScores(sport){const sets={NBA:[['DAL',108,'LAL',104,'Q4 2:17','in'],['BOS',96,'NYK',91,'Q3 4:32','in'],['DEN',121,'PHX',116,'Q4 1:09','in'],['MIA',98,'MIL',97,'FINAL','post'],['OKC',null,'HOU',null,'8:30PM','pre'],['SAC',null,'GSW',null,'9:00PM','pre']],NFL:[['DAL',24,'PHI',21,'Q4 4:32','in'],['KC',17,'BUF',14,'Q3 2:11','in'],['GB',28,'CHI',10,'FINAL','post'],['SF',null,'SEA',null,'7:20PM','pre']],MLB:[['TEX',5,'HOU',3,'BOT 7','in'],['NYY',4,'BOS',2,'TOP 6','in'],['LAD',5,'SD',2,'FINAL','post'],['ATL',null,'PHI',null,'7:05PM','pre']]};const colors={DAL:'448fff',LAL:'ffc43d',BOS:'33dd8b',NYK:'ff7434',TEX:'ff4559',HOU:'ff8437',PHI:'38ce9a',KC:'ff4747',BUF:'4e8bff',DEN:'ffc951',PHX:'b48cff',MIA:'ff5060',MIL:'70c479'};return sets[sport].map(([a,as,h,hs,status,state],i)=>({id:`demo-${i}`,sport,state,status,date:new Date(i*1000).toISOString(),away:{id:a,abbr:a,score:as===null?'-':String(as),color:colors[a]||'d6e5ff'},home:{id:h,abbr:h,score:hs===null?'-':String(hs),color:colors[h]||'d6e5ff'}}));}

import {admin,pinAttempt,safeOrigin,readStore,writeStore,publicConnection,publicConnections,candidate,verifyCandidate,makeId,isPreview,empty} from '../../../lib/companion-store.mjs';
import {discoverESPN,discoverSleeper,discoverYahoo,fetchMatchup} from '../../../lib/companion-providers.mjs';
import {yahooStart,yahooAccess} from '../../../lib/companion-yahoo.mjs';
import {validatePrefs,generateCompanion} from '../../../lib/companion-engine.mjs';
import {getConfig,defaults} from '../../../lib/config.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const json=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...headers}});
function leagueHints(){const leagueId=process.env.ESPN_FOOTBALL_LEAGUE_ID;if(!leagueId)return {};return {football:{leagueId,leagueName:process.env.ESPN_FOOTBALL_LEAGUE_NAME||'Your football league',teamName:process.env.ESPN_FOOTBALL_TEAM_NAME||''}};}
async function discoverPersonalESPN(body,s){
 const hint=leagueHints()[body.sport],identity=String(body.identity||'').trim()||hint?.leagueId;
 if(!identity)throw Error('Enter your ESPN league ID number.');
 const input={sport:body.sport,season:body.season,identity};
 const supplied=Boolean(body.swid||body.espns2);
 if(supplied){if(typeof body.swid!=='string'||typeof body.espns2!=='string'||!body.swid.trim()||!body.espns2.trim())throw Error('Paste both ESPN values before continuing.');input.swid=body.swid.trim();input.espns2=body.espns2.trim();}
 else {const old=s.espnAccount||Object.values(s.connections).find(c=>c.provider==='ESPN'&&c.swid&&c.espns2);if(old){input.swid=old.swid;input.espns2=old.espns2;}else if(process.env.ESPN_SWID&&process.env.ESPN_S2){input.swid=process.env.ESPN_SWID;input.espns2=process.env.ESPN_S2;}}
 let teams;
 try{teams=await discoverESPN(input);}catch(e){if(e.code==='PROVIDER_AUTH'){const err=Error('Connect your private ESPN league.');err.code='ESPN_PRIVATE';throw err;}throw e;}
 const wanted=hint?.teamName?.trim().toLowerCase();if(wanted){for(const t of teams)if(String(t.name).toLowerCase().includes(wanted))t.preferred=true;teams.sort((a,b)=>Number(b.preferred)-Number(a.preferred));}
 return teams;
}
export async function POST(req){if(!safeOrigin(req))return json({error:'Invalid request origin.'},403);let body;try{body=await req.json();}catch{return json({error:'Invalid request.'},400);}const {action}=body||{};
 if(action==='unlock'){const result=pinAttempt(req,body.pin);if(result.limited)return json({error:'Too many attempts. Try again in 15 minutes.'},429);return result.session?json({ok:true},200,{'Set-Cookie':result.session}):json({error:'Incorrect PIN.'},401);}
 if(action==='league-hints')return json({leagueHints:leagueHints()});
 const authorized=admin(req);if(!authorized&&action!=='preview')return json({error:'Enter your PIN to continue.'},401);
 try{const s=authorized?await readStore():empty();
 if(action==='state')return json({published:s.published,connections:publicConnections(s),leagueHints:leagueHints(),preview:isPreview()});
 if(action==='preview'){const prefs=body.config||{};if(!authorized&&prefs.demoMode!==true&&prefs.showFantasy!==false&&Object.keys(prefs.fantasy||{}).length)return json({error:'Enter your PIN to view fantasy data.'},401);const base=await getConfig().catch(()=>defaults),p=Number(body.page||0);if(!Number.isSafeInteger(p)||p<0||p>1000000)throw Error('Invalid page.');const out=await generateCompanion(!authorized&&(prefs.demoMode===true||prefs.showFantasy===false)?{...prefs,fantasy:{}}:prefs,s,base,p);return json({...out,bytes:Buffer.from(out.bytes).toString('base64')});}
 if(action==='yahoo-start'){if(!['football','baseball'].includes(body.sport))throw Error('Invalid sport.');if(s.yahoo){try{await yahooAccess(s);return json({authorized:true});}catch{}}const r=yahooStart(body.sport);return json({url:r.url},200,{'Set-Cookie':r.cookie});}
 if(action==='discover'){const {provider,sport}=body;if(!['football','baseball'].includes(sport))throw Error('Invalid sport.');const teams=provider==='ESPN'?await discoverPersonalESPN(body,s):provider==='Sleeper'?await discoverSleeper(body):provider==='Yahoo'?await discoverYahoo(sport,await yahooAccess(s)):[];return json({teams:teams.map(c=>({name:c.leagueName+' · '+c.name,ticket:candidate(c),preferred:Boolean(c.preferred)}))});}
 if(action==='connect'){const c=verifyCandidate(body.selection?.ticket,body.sport);await fetchMatchup(c,{yahooAccess:c.provider==='Yahoo'?await yahooAccess(s):undefined});if(c.provider==='ESPN'&&c.swid&&c.espns2)s.espnAccount={swid:c.swid,espns2:c.espns2};c.id=makeId();s.connections[c.id]=c;s.draftConnections[c.sport]=c.id;await writeStore(s);return json({connection:publicConnection(c)});}
 if(action==='remove'){if(!['football','baseball'].includes(body.sport))throw Error('Invalid sport.');delete s.draftConnections[body.sport];await writeStore(s);return json({ok:true});}
 if(action==='publish'){const config=validatePrefs(body.config,s);s.published=config;const keep=new Set([...Object.values(s.draftConnections),...Object.values(config.fantasy).map(x=>x.id)]);for(const id of Object.keys(s.connections))if(!keep.has(id))delete s.connections[id];await writeStore(s);return json({config,preview:isPreview()});}
 return json({error:'Unknown action.'},400);
 }catch(e){return json({error:String(e?.message||'Companion request failed.').slice(0,250),code:e?.code||undefined},400);}
}

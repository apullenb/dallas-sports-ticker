import {createHash,createHmac,randomBytes,createCipheriv,createDecipheriv,timingSafeEqual} from 'node:crypto';
const env=()=>process.env.ADMIN_TOKEN;
const key=()=>{if(!env())throw Error('Administrator authentication is not configured.');return createHash('sha256').update('dgn:v2:'+env()).digest();};
export const isPreview=()=>process.env.VERCEL_ENV!=='production';
const path=()=>isPreview()?'companion-preview-v2.json':'companion-v2.json';
export const empty=()=>({connections:{},draftConnections:{},published:null,yahoo:null,espnAccount:null});
export function seal(data){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv);const body=Buffer.concat([cipher.update(JSON.stringify(data),'utf8'),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64url');}
export function unseal(s){const bytes=Buffer.from(String(s||''),'base64url');if(bytes.length<29||bytes.length>1000000)throw Error('Invalid encrypted data.');const decipher=createDecipheriv('aes-256-gcm',key(),bytes.subarray(0,12));decipher.setAuthTag(bytes.subarray(12,28));return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]).toString('utf8'));}
export function same(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&timingSafeEqual(x,y);}
export function cookie(req,name){return (req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||'';}
const pin=()=>process.env.DGN_ACCESS_PIN||'';
const pinSignature=exp=>createHmac('sha256',key()).update('pin-v1:'+pin()+':'+exp).digest('base64url');
export function admin(req){if(!env()||!/^\d{4}$/.test(pin()))return false;try{const [exp,sig]=cookie(req,'dgn_pin').split('.');return Number(exp)>Date.now()&&same(sig,pinSignature(exp));}catch{return false;}}
function sessionCookie(){if(!env())return null;const exp=String(Date.now()+90*86400000);return 'dgn_pin='+exp+'.'+pinSignature(exp)+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=7776000'+(process.env.NODE_ENV==='production'?'; Secure':'');}
export function unlock(value){return env()&&/^\d{4}$/.test(pin())&&typeof value==='string'&&/^\d{4}$/.test(value)&&same(value,pin())?sessionCookie():null;}
const failures=new Map();
export function pinAttempt(req,value){const ip=(req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-forwarded-for')||'unknown').split(',')[0].trim();const now=Date.now();for(const [k,v] of failures)if(now>=v.until)failures.delete(k);const prev=failures.get(ip)||{count:0,until:now+15*60000};if(prev.count>=5)return {limited:true};const session=unlock(value);if(session){failures.delete(ip);return {session};}prev.count++;failures.set(ip,prev);return {};}
export function safeOrigin(req){const origin=req.headers.get('origin');return !origin||origin===new URL(req.url).origin;}
export async function readStore(sdk){if(!process.env.BLOB_READ_WRITE_TOKEN)return empty();const {get}=sdk||await import('@vercel/blob');const r=await get(path(),{access:'private',useCache:false});if(!r)return empty();if(r.statusCode!==200||!r.stream)throw Error('Companion storage unavailable.');return {...empty(),...unseal(await new Response(r.stream).text())};}
export async function writeStore(s,sdk){if(!process.env.BLOB_READ_WRITE_TOKEN)throw Error('Private storage is not configured for this deployment.');const {put}=sdk||await import('@vercel/blob');await put(path(),seal(s),{access:'private',addRandomSuffix:false,allowOverwrite:true,contentType:'text/plain',cacheControlMaxAge:60});}
export function publicConnection(c){return {id:c.id,provider:c.provider,name:c.name,leagueName:c.leagueName};}
export function publicConnections(s){return Object.fromEntries(Object.entries(s.draftConnections||{}).filter(([,id])=>s.connections[id]).map(([k,id])=>[k,publicConnection(s.connections[id])]));}
export const candidate=c=>seal({type:'candidate',expires:Date.now()+15*60000,c});
export function verifyCandidate(ticket,sport){const v=unseal(ticket);if(v.type!=='candidate'||v.expires<Date.now()||v.c.sport!==sport)throw Error('Team selection expired. Find your team again.');return v.c;}
export const makeId=()=>randomBytes(12).toString('hex');

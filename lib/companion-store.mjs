import {createHash,createHmac,randomBytes,createCipheriv,createDecipheriv,timingSafeEqual} from 'node:crypto';
const env=()=>process.env.ADMIN_TOKEN;
const key=()=>{if(!env())throw Error('Administrator authentication is not configured.');return createHash('sha256').update('dgn:v2:'+env()).digest();};
export const isPreview=()=>process.env.VERCEL_ENV!=='production';
const path=()=>isPreview()?'companion-preview-v2.json':'companion-v2.json';
export const empty=()=>({connections:{},draftConnections:{},published:null,yahoo:null});
export function seal(data){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv);const body=Buffer.concat([cipher.update(JSON.stringify(data),'utf8'),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64url');}
export function unseal(s){const bytes=Buffer.from(String(s||''),'base64url');if(bytes.length<29||bytes.length>1000000)throw Error('Invalid encrypted data.');const decipher=createDecipheriv('aes-256-gcm',key(),bytes.subarray(0,12));decipher.setAuthTag(bytes.subarray(12,28));return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]).toString('utf8'));}
export function same(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&timingSafeEqual(x,y);}
export function cookie(req,name){return (req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||'';}
export function admin(req){if(!env())return process.env.NODE_ENV!=='production';try{const [exp,sig]=cookie(req,'dgn_admin').split('.');return Number(exp)>Date.now()&&same(sig,createHmac('sha256',key()).update(exp).digest('base64url'));}catch{return false;}}
function sessionCookie(){if(!env())return null;const exp=String(Date.now()+30*86400000),sig=createHmac('sha256',key()).update(exp).digest('base64url');return 'dgn_admin='+exp+'.'+sig+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000'+(process.env.NODE_ENV==='production'?'; Secure':'');}
export function unlock(password){return env()&&same(password,env())?sessionCookie():null;}
export function pair(code){const expected=process.env.DGN_PAIRING_SHA256;if(!env()||!expected||typeof code!=='string'||code.length>128||code.length<32)return null;const digest=createHash('sha256').update(code).digest('hex');return same(digest,expected)?sessionCookie():null;}
export function safeOrigin(req){const origin=req.headers.get('origin');return !origin||origin===new URL(req.url).origin;}
export async function readStore(sdk){if(!process.env.BLOB_READ_WRITE_TOKEN)return empty();const {get}=sdk||await import('@vercel/blob');const r=await get(path(),{access:'private',useCache:false});if(!r)return empty();if(r.statusCode!==200||!r.stream)throw Error('Companion storage unavailable.');return {...empty(),...unseal(await new Response(r.stream).text())};}
export async function writeStore(s,sdk){if(!process.env.BLOB_READ_WRITE_TOKEN)throw Error('Private storage is not configured for this deployment.');const {put}=sdk||await import('@vercel/blob');await put(path(),seal(s),{access:'private',addRandomSuffix:false,allowOverwrite:true,contentType:'text/plain',cacheControlMaxAge:60});}
export function publicConnection(c){return {id:c.id,provider:c.provider,name:c.name,leagueName:c.leagueName};}
export function publicConnections(s){return Object.fromEntries(Object.entries(s.draftConnections||{}).filter(([,id])=>s.connections[id]).map(([k,id])=>[k,publicConnection(s.connections[id])]));}
export const candidate=c=>seal({type:'candidate',expires:Date.now()+15*60000,c});
export function verifyCandidate(ticket,sport){const v=unseal(ticket);if(v.type!=='candidate'||v.expires<Date.now()||v.c.sport!==sport)throw Error('Team selection expired. Find your team again.');return v.c;}
export const makeId=()=>randomBytes(12).toString('hex');

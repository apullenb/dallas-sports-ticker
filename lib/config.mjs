import defaultValues from './defaults.json' with {type:'json'};
import {createHash,timingSafeEqual} from 'node:crypto';
export const defaults=defaultValues;
export const sports=['NBA','NFL','MLB'];
export const layouts=['split','live','featured'];
export function validateConfig(v={}) {
 if(!v || typeof v!=='object' || Array.isArray(v)) throw Error('Invalid config');
 const c={...defaults,...v};
 if(!sports.includes(c.sport)||!layouts.includes(c.layout)||!['cw','ccw'].includes(c.rotation)||!Number.isInteger(c.brightness)||c.brightness<10||c.brightness>100||!Number.isInteger(c.rotationSeconds)||c.rotationSeconds<5||c.rotationSeconds>60||typeof c.logos!=='boolean'||typeof c.favoriteOnly!=='boolean') throw Error('Invalid config values');
 return Object.fromEntries(Object.keys(defaults).map(k=>[k,c[k]]));
}
export const revision=c=>createHash('sha256').update(JSON.stringify(c)).digest('hex').slice(0,16);
export const canPersist=()=>Boolean(process.env.UPSTASH_REDIS_REST_URL&&process.env.UPSTASH_REDIS_REST_TOKEN);
async function redis(cmd){const r=await fetch(process.env.UPSTASH_REDIS_REST_URL,{method:'POST',headers:{Authorization:`Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify(cmd),cache:'no-store',signal:AbortSignal.timeout(5000)}); if(!r.ok)throw Error('Settings store unavailable');const j=await r.json();if(j.error)throw Error('Settings store failed');return j.result;}
export async function getConfig(){const raw=canPersist()?await redis(['GET','dallas-ticker:config:v1']):null;return validateConfig(raw?JSON.parse(raw):defaults);}
export async function saveConfig(c){c=validateConfig(c);if(!canPersist())throw Error('Configure Redis or edit defaults.json and redeploy');await redis(['SET','dallas-ticker:config:v1',JSON.stringify(c)]);return c;}
export function authorized(req,kind){const token=process.env[kind+'_TOKEN'];if(!token)return process.env.NODE_ENV!=='production';const actual=req.headers.get('authorization')||'';const a=Buffer.from(actual),b=Buffer.from('Bearer '+token);return a.length===b.length&&timingSafeEqual(a,b);}
export function effectiveConfig(c,query){let sport=c.sport, favoriteOnly=c.favoriteOnly;if(query.get('rev')===revision(c)){if(sports.includes(query.get('sport')))sport=query.get('sport');if(['0','1'].includes(query.get('fav')))favoriteOnly=query.get('fav')==='1';}return {...c,sport,favoriteOnly};}

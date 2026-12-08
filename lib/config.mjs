import defaultValues from './defaults.json' with {type:'json'};
import {createHash,timingSafeEqual} from 'node:crypto';
export const defaults=defaultValues;
export const sports=['NBA','NFL','MLB'];
export const layouts=['split','live','featured'];
export function validateConfig(v={}) {
 if(!v || typeof v!=='object' || Array.isArray(v)) throw Error('Invalid config');
 const c={...defaults,...v};
 if(!sports.includes(c.sport)||!layouts.includes(c.layout)||!['cw','ccw'].includes(c.rotation)||!Number.isInteger(c.brightness)||c.brightness<10||c.brightness>100||!Number.isInteger(c.rotationSeconds)||c.rotationSeconds<5||c.rotationSeconds>60||typeof c.showcase!=='boolean'||typeof c.logos!=='boolean'||typeof c.favoriteOnly!=='boolean') throw Error('Invalid config values');
 return Object.fromEntries(Object.keys(defaults).map(k=>[k,c[k]]));
}
export const revision=c=>createHash('sha256').update(JSON.stringify(c)).digest('hex').slice(0,16);
export const canPersist=()=>Boolean(process.env.BLOB_READ_WRITE_TOKEN);
export const SETTINGS_PATH='settings.json';
export async function getConfig(sdk){
 if(!canPersist())return validateConfig(defaults);
 const {get}=sdk||await import('@vercel/blob');
 const result=await get(SETTINGS_PATH,{access:'private',useCache:false});
 if(!result)return validateConfig(defaults);
 if(result.statusCode!==200||!result.stream)throw Error('Settings read failed');
 return validateConfig(await new Response(result.stream).json());
}
export async function saveConfig(c,sdk){
 c=validateConfig(c);
 if(!canPersist())throw Error('Private settings storage is not configured');
 const {put}=sdk||await import('@vercel/blob');
 await put(SETTINGS_PATH,JSON.stringify(c),{access:'private',addRandomSuffix:false,allowOverwrite:true,contentType:'application/json',cacheControlMaxAge:60});
 return c;
}
export function authorized(req,kind){const token=process.env[kind+'_TOKEN'];if(!token)return process.env.NODE_ENV!=='production';const actual=req.headers.get('authorization')||'';const a=Buffer.from(actual),b=Buffer.from('Bearer '+token);return a.length===b.length&&timingSafeEqual(a,b);}
export function effectiveConfig(c,query){let sport=c.sport, favoriteOnly=c.favoriteOnly;if(query.get('control')==='physical'&&query.get('rev')===revision(c)){if(sports.includes(query.get('sport')))sport=query.get('sport');if(['0','1'].includes(query.get('fav')))favoriteOnly=query.get('fav')==='1';}return {...c,sport,favoriteOnly};}

import {frameHandler} from '../../../lib/service.mjs';
import {authorized,getConfig,revision} from '../../../lib/config.mjs';
import {readStore} from '../../../lib/companion-store.mjs';
import {generateCompanion,interval} from '../../../lib/companion-engine.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req){if(!authorized(req,'DEVICE'))return frameHandler(req);try{const s=await readStore();if(!s.published)return frameHandler(req);const base=await getConfig(),c=s.published,q=new URL(req.url).searchParams,rev=revision(c),p=q.get('rev')===rev?Number(q.get('page')||0):0;if(!Number.isSafeInteger(p)||p<0||p>1000000)return Response.json({error:'Invalid page'},{status:400});const r=await generateCompanion(c,s,base,p);return new Response(r.bytes,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(r.bytes.length),'Cache-Control':'no-store','X-Ticker-Protocol':'1','X-Ticker-Sport':base.sport,'X-Ticker-Favorite':'0','X-Ticker-Revision':rev,'X-Ticker-Page':String(r.page),'X-Ticker-Pages':String(r.pages),'X-Ticker-Rotation':String(interval(c))}});}catch{return Response.json({error:'Companion feed unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});}}

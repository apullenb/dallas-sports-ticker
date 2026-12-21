import {frameHandler,generate} from '../../../lib/service.mjs';
import {authorized,getConfig,revision} from '../../../lib/config.mjs';
import {readStore} from '../../../lib/companion-store.mjs';
import {generateCompanion,interval} from '../../../lib/companion-engine.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
function physicalSelection(base,q,rev){
 const selected=q.get('rev')===rev&&['NBA','NFL','MLB'].includes(q.get('sport'));
 const sport=selected?q.get('sport'):base.sport,favoriteOnly=selected&&q.get('fav')==='1';
 return {sport,favoriteOnly,override:selected&&(sport!==base.sport||favoriteOnly)};
}
export async function GET(req){
 if(!authorized(req,'DEVICE'))return frameHandler(req);
 let s;try{s=await readStore();}catch{return frameHandler(req);}
 if(!s.published)return frameHandler(req);
 try{
  const base=await getConfig(),c=s.published,q=new URL(req.url).searchParams,rev=revision({config:c,base}),p=q.get('rev')===rev?Number(q.get('page')||0):0;
  if(!Number.isSafeInteger(p)||p<0||p>1000000)return Response.json({error:'Invalid page'},{status:400});
  const companionControls=c.demoMode||c.sportFilter||c.pinDallas||c.pinFantasy;
  const selected=companionControls?{sport:base.sport,favoriteOnly:false,override:false}:physicalSelection(base,q,rev);
  const r=selected.override?await generate({...base,sport:selected.sport,favoriteOnly:selected.favoriteOnly,showcase:false},p,false):await generateCompanion(c,s,base,p);
  return new Response(r.bytes,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(r.bytes.length),'Cache-Control':'no-store','X-Ticker-Protocol':'1','X-Ticker-Sport':r.sport||selected.sport,'X-Ticker-Favorite':selected.favoriteOnly?'1':'0','X-Ticker-Revision':rev,'X-Ticker-Page':String(r.page),'X-Ticker-Pages':String(r.pages),'X-Ticker-Rotation':String(interval(c))}});
 }catch{if(s.published.demoMode||s.published.sportFilter||s.published.pinDallas||s.published.pinFantasy)return Response.json({error:'Ticker frame unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});return frameHandler(req);}
}

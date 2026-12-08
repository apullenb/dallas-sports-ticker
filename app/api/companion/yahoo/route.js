import {admin,readStore} from '../../../../lib/companion-store.mjs';
import {yahooCallback} from '../../../../lib/companion-yahoo.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req){let result='error',sport='football';try{if(!admin(req))throw Error('Unlock required');sport=await yahooCallback(req,await readStore());result='ok';}catch{}const url=new URL('/',req.url);url.searchParams.set('yahoo',result);url.searchParams.set('sport',sport);return new Response(null,{status:303,headers:{Location:url.href,'Set-Cookie':'dgn_yahoo_state=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0','Cache-Control':'no-store'}});}

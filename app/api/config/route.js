import {configHandler} from '../../../lib/service.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
function serverRequest(request){
 const headers=new Headers(request.headers);
 if(process.env.ADMIN_TOKEN)headers.set('Authorization','Bearer '+process.env.ADMIN_TOKEN);
 return new Request(request,{headers});
}
export async function GET(request){return configHandler(serverRequest(request));}
export async function PUT(request){return configHandler(serverRequest(request));}

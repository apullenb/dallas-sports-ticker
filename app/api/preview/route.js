import {previewHandler} from '../../../lib/service.mjs';
export const runtime='nodejs';
function serverRequest(request){
 const headers=new Headers(request.headers);
 if(process.env.ADMIN_TOKEN)headers.set('Authorization','Bearer '+process.env.ADMIN_TOKEN);
 return new Request(request,{headers});
}
export async function POST(request){return previewHandler(serverRequest(request));}

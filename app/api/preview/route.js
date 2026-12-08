import {previewHandler} from '../../../lib/service.mjs';
export const runtime='nodejs';
function serverRequest(request){
 const headers=new Headers(request.headers);
 if(process.env.ADMIN_TOKEN)headers.set('Authorization','Bearer '+process.env.ADMIN_TOKEN);
 return {method:request.method,url:request.url,headers,json:()=>request.json()};
}
export async function POST(request){return previewHandler(serverRequest(request));}

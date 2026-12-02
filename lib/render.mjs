import {FONT,FONT5} from './font.mjs';
import {prioritize} from './sports.mjs';
export const WIDTH=192, HEIGHT=32, BYTES=WIDTH*HEIGHT*2;
export const panels=[[32,64],[64,32],[64,32]];
const WHITE=0xffffff, BLUE=0x4f9fff,GREEN=0x45df87,AMBER=0xffca48,RED=0xff5260,DIM=0x7292b8;
export function mapPixel(p,x,y,rotation='cw'){const [w,h]=panels[p]||[];if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=w||y<0||y>=h)throw Error('Pixel out of bounds');return p===0?(rotation==='cw'?[y,31-x]:[63-y,x]):[p*64+x,y];}
export const rgb565=(c,brightness=100)=>{const f=brightness/100,r=Math.round((c>>16&255)*f),g=Math.round((c>>8&255)*f),b=Math.round((c&255)*f);return ((r>>3)<<11)|((g>>2)<<5)|(b>>3);};
export function decode565(v){return [Math.round((v>>11&31)*255/31),Math.round((v>>5&63)*255/63),Math.round((v&31)*255/31)];}
export function makeCanvas(config){const bytes=new Uint8Array(BYTES),view=new DataView(bytes.buffer);function pixel(p,x,y,c){const [a,b]=mapPixel(p,x,y,config.rotation);view.setUint16(2*(b*WIDTH+a),rgb565(c,config.brightness),true);}function text(p,x,y,s,c=WHITE,scale=1){s=String(s).toUpperCase();const w=(s.length*4-1)*scale;if(x<0||y<0||x+w>panels[p][0]||y+5*scale>panels[p][1])throw Error(`Text overflow ${p}:${x},${y} ${s}`);for(let n=0;n<s.length;n++)for(let j=0;j<5;j++)for(let k=0;k<3;k++)if((FONT[s[n]]||FONT['?'])[j]&(4>>k))for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++)pixel(p,x+(n*4+k)*scale+dx,y+j*scale+dy,c);}
 function center(p,y,s,c=WHITE,scale=1){s=String(s);text(p,Math.floor((panels[p][0]-(s.length*4-1)*scale)/2),y,s,c,scale);}
 function line(p,y,c=DIM){for(let x=0;x<panels[p][0];x++)pixel(p,x,y,c);}
 function logo(p,x,y,t,size,assets){const data=assets[`${t.logo}|${size}`];if(data?.length===size*size*3){for(let j=0;j<size;j++)for(let i=0;i<size;i++){const k=3*(j*size+i);pixel(p,x+i,y+j,(data[k]<<16)|(data[k+1]<<8)|data[k+2]);}}else {const col=teamColor(t);for(let j=0;j<size;j++)for(let i=0;i<size;i++)if(j===0||j===size-1||i===0||i===size-1)pixel(p,x+i,y+j,col);text(p,x+Math.floor((size-3)/2),y+Math.floor((size-5)/2),t.abbr[0]||'?',col);}}
 function large(p,x,y,s,c=WHITE,sx=1,sy=1){s=String(s).toUpperCase();const w=(s.length*6-1)*sx;if(x<0||y<0||x+w>panels[p][0]||y+7*sy>panels[p][1])throw Error('Large text overflow: '+s);for(let n=0;n<s.length;n++)for(let j=0;j<7;j++)for(let k=0;k<5;k++)if((FONT5[s[n]]||FONT5['?'])[j]&(16>>k))for(let dy=0;dy<sy;dy++)for(let dx=0;dx<sx;dx++)pixel(p,x+(n*6+k)*sx+dx,y+j*sy+dy,c);}
 return {bytes,pixel,text,center,line,logo,large};}
function teamColor(t){const c=/^[\da-f]{6}$/i.test(t.color)?parseInt(t.color,16):WHITE;return Math.max(c>>16&255,c>>8&255,c&255)<135?WHITE:c;}
function fit(s,n){return String(s).toUpperCase().slice(0,n);}
function icon(c,sport){for(let y=0;y<13;y++)for(let x=0;x<13;x++){const a=x-6,b=y-6;if(sport==='NFL'){if((a+b)**2/64+(a-b)**2/23<=1)c.pixel(0,x+9,y+1,Math.abs(a-b)<=1&&Math.abs(a+b)<6?WHITE:0xc97b43);}else if(a*a+b*b<=36){const seam=sport==='NBA'?a===0||b===0||Math.abs(a)===Math.round(3-Math.abs(b)/3):Math.abs(a)===Math.round(3-Math.abs(b)/3);c.pixel(0,x+9,y+1,sport==='NBA'?(seam?0x38201a:0xff963c):(seam?RED:WHITE));}}}
const score=t=>/^\d{1,3}$/.test(t.score)?t.score:'-';
function statusColor(g){return g.state==='in'?GREEN:g.state==='post'?DIM:AMBER;}
// Compact two-game layout: larger logos at the outer edges; centered text
// and status, with consistent white text instead of low-contrast team colors.
function compact(c,p,y,g,config,assets){
 const a=g.away,h=g.home;
 if(config.logos){c.logo(p,0,y+1,a,14,assets);c.logo(p,50,y+1,h,14,assets);}
 const ax=config.logos?15:2,hx=config.logos?38:49;
 c.text(p,ax,y,fit(a.abbr,3),WHITE);
 c.text(p,hx,y,fit(h.abbr,3),WHITE);
 c.text(p,ax,y+6,score(a).padStart(3),WHITE);
 c.text(p,hx,y+6,score(h).padStart(3),WHITE);
 const s=fit(g.status,8);
 c.center(p,y+11,s,statusColor(g));
}
// One game per 64x32 screen: 16x16 logos and true 5x7 score digits.
function featured(c,p,g,config,assets){
 const a=g.away,h=g.home;
 if(config.logos){c.logo(p,0,0,a,14,assets);c.logo(p,50,0,h,14,assets);}
 c.large(p,15,4,fit(a.abbr,3),WHITE);
 c.large(p,32,4,fit(h.abbr,3),WHITE);
 const as=score(a),hs=score(h);
 c.large(p,Math.floor((30-(as.length*6-1))/2),17,as,WHITE);
 c.large(p,34+Math.floor((30-(hs.length*6-1))/2),17,hs,WHITE);
 c.line(p,25,BLUE);
 c.center(p,27,fit(g.status,15),statusColor(g));
}
export function selectGames(games,config,page=0){const sorted=prioritize(games,config.sport,config.favoriteOnly);const live=sorted.filter(g=>g.state==='in'),other=sorted.filter(g=>g.state!=='in');let top,bottom,pages;
 if(config.layout==='split'){top=live;bottom=other;pages=Math.max(1,Math.ceil(top.length/2),Math.ceil(bottom.length/2));}else if(config.layout==='featured'){top=sorted;bottom=sorted.filter(g=>g.id!==sorted[0]?.id);pages=Math.max(1,bottom.length);}else{top=live.length?live:sorted;bottom=top;pages=Math.max(1,Math.ceil(top.length/4));}
 const i=((page%pages)+pages)%pages;const slice=(a,n)=>a.slice(n,n+2);const cycle=(a,n)=>slice(a,2*(n%Math.max(1,Math.ceil(a.length/2))));return {sorted,live,other,pages,page:i,top:config.layout==='featured'?top.slice(0,1):config.layout==='live'?slice(top,i*4):cycle(top,i),bottom:config.layout==='featured'?bottom.slice(i,i+1):config.layout==='live'?slice(bottom,i*4+2):cycle(bottom,i)};}
export function render(games,config,{page=0,assets={},demo=false}={}){const c=makeCanvas(config),s=selectGames(games,config,page);icon(c,config.sport);c.center(0,15,config.sport,BLUE,2);c.line(0,26,BLUE);c.text(0,0,28,`LIVE ${s.live.length}`.slice(0,8),GREEN);c.text(0,0,35,`FIN ${s.sorted.filter(g=>g.state==='post').length}`.slice(0,8),WHITE);c.text(0,0,42,`NEXT ${s.sorted.filter(g=>g.state==='pre').length}`.slice(0,8),AMBER);c.line(0,48,BLUE);c.center(0,50,config.layout==='featured'&&s.top[0]?fit(s.top[0].status,8):`${s.page+1}/${s.pages}`,WHITE);c.center(0,57,demo?'DEMO':config.favoriteOnly?'FAV ONLY':'ONLINE',DIM);
 for(const [p,rows] of [[1,s.top],[2,s.bottom]]){if(!rows.length){c.center(p,9,p===1&&config.layout==='split'?'NO LIVE':'NO GAMES',DIM);c.center(p,17,'TODAY',DIM);continue;}if(config.layout==='featured'||rows.length===1){featured(c,p,rows[0],config,assets);continue;}rows.forEach((g,i)=>compact(c,p,i*16,g,config,assets));if(rows.length===2)c.line(p,15,BLUE);}
 return {bytes:c.bytes,page:s.page,pages:s.pages,counts:{live:s.live.length,final:s.sorted.filter(g=>g.state==='post').length,next:s.sorted.filter(g=>g.state==='pre').length},visible:[...s.top,...s.bottom]};}

import {limitFrame} from './power-budget.mjs';
import {FONT,FONT5} from './font.mjs';
import {prioritize} from './sports.mjs';
import {getTeamLogo} from './nba-assets.mjs';
export const WIDTH=192, HEIGHT=32, BYTES=WIDTH*HEIGHT*2;
export const panels=[[32,64],[64,32],[64,32]];
const WHITE=0xffffff, BLUE=0x4f9fff,GREEN=0x45df87,AMBER=0xffca48,RED=0xff5260,DIM=0x7292b8;
export function mapPixel(p,x,y,rotation='cw'){const [w,h]=panels[p]||[];if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=w||y<0||y>=h)throw Error('Pixel out of bounds');return p===0?(rotation==='cw'?[191-y,x]:[128+y,31-x]):p===2?[127-x,31-y]:[x,y];}
export const rgb565=(c,brightness=100)=>{const f=brightness/100,r=Math.round((c>>16&255)*f),g=Math.round((c>>8&255)*f),b=Math.round((c&255)*f);return ((r>>3)<<11)|((g>>2)<<5)|(b>>3);};
export function decode565(v){return [Math.round((v>>11&31)*255/31),Math.round((v>>5&63)*255/63),Math.round((v&31)*255/31)];}

// Four-bit PWM per channel. Keep source hue and relative brightness;
// apply a gentle common gain to dark chromatic pixels, not independent hue shifts.
export function ledLogo565(r,g,b,brightness=100){
 const max=Math.max(r,g,b),min=Math.min(r,g,b);
 if(max<10)return 0;
 const saturation=(max-min)/max;
 const gain=saturation>0.2?Math.min(1.65,Math.max(1,95/max)):1;
 const level=v=>Math.min(15,Math.round(Math.min(255,v*gain)*brightness/100*15/255));
 const rr=level(r),gg=level(g),bb=level(b);
 return (Math.round(rr*31/15)<<11)|(Math.round(gg*63/15)<<5)|Math.round(bb*31/15);
}
export function makeCanvas(config){const bytes=new Uint8Array(BYTES),view=new DataView(bytes.buffer);function pixel(p,x,y,c){const [a,b]=mapPixel(p,x,y,config.rotation);view.setUint16(2*(b*WIDTH+a),rgb565(c,config.brightness),true);}function text(p,x,y,s,c=WHITE,scale=1){s=String(s).toUpperCase();const w=(s.length*4-1)*scale;if(x<0||y<0||x+w>panels[p][0]||y+5*scale>panels[p][1])throw Error(`Text overflow ${p}:${x},${y} ${s}`);for(let n=0;n<s.length;n++)for(let j=0;j<5;j++)for(let k=0;k<3;k++)if((FONT[s[n]]||FONT['?'])[j]&(4>>k))for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++)pixel(p,x+(n*4+k)*scale+dx,y+j*scale+dy,c);}
 function center(p,y,s,c=WHITE,scale=1){s=String(s);text(p,Math.floor((panels[p][0]-(s.length*4-1)*scale)/2),y,s,c,scale);}
 function line(p,y,c=DIM){for(let x=0;x<panels[p][0];x++)pixel(p,x,y,c);}
 function logo(p,x,y,t,size,assets){const data=config.sport==='NBA' ? getTeamLogo(t) : assets[`${t.logo}|${size}`];if(data?.length===size*size*3){for(let j=0;j<size;j++)for(let i=0;i<size;i++){const k=3*(j*size+i);const [a,b]=mapPixel(p,x+i,y+j,config.rotation);view.setUint16(2*(b*WIDTH+a),ledLogo565(data[k],data[k+1],data[k+2],config.brightness),true);}}else {const col=teamColor(t);const s=String(t.abbr||'?').slice(0,3);if(size>=17)large(p,x+Math.floor((size-(s.length*6-1))/2),y+Math.floor((size-7)/2),s,col);else text(p,x+Math.floor((size-3)/2),y+Math.floor((size-5)/2),s[0],col);}}
 function large(p,x,y,s,c=WHITE,sx=1,sy=1){s=String(s).toUpperCase();const w=(s.length*6-1)*sx;if(x<0||y<0||x+w>panels[p][0]||y+7*sy>panels[p][1])throw Error('Large text overflow: '+s);for(let n=0;n<s.length;n++)for(let j=0;j<7;j++)for(let k=0;k<5;k++)if((FONT5[s[n]]||FONT5['?'])[j]&(16>>k))for(let dy=0;dy<sy;dy++)for(let dx=0;dx<sx;dx++)pixel(p,x+(n*6+k)*sx+dx,y+j*sy+dy,c);}
 return {bytes,pixel,text,center,line,logo,large};}
function teamColor(t){const c=/^[\da-f]{6}$/i.test(t.color)?parseInt(t.color,16):WHITE;return Math.max(c>>16&255,c>>8&255,c&255)<135?WHITE:c;}
function fit(s,n){return String(s).toUpperCase().slice(0,n);}
function icon(c,sport){for(let y=0;y<13;y++)for(let x=0;x<13;x++){const a=x-6,b=y-6;if(sport==='NFL'){if((a+b)**2/64+(a-b)**2/23<=1)c.pixel(0,x+9,y+1,Math.abs(a-b)<=1&&Math.abs(a+b)<6?WHITE:0xc97b43);}else if(a*a+b*b<=36){const seam=sport==='NBA'?a===0||b===0||Math.abs(a)===Math.round(3-Math.abs(b)/3):Math.abs(a)===Math.round(3-Math.abs(b)/3);c.pixel(0,x+9,y+1,sport==='NBA'?(seam?0x38201a:0xff963c):(seam?RED:WHITE));}}}
const score=t=>/^\d{1,3}$/.test(t.score)?t.score:'-';
function statusColor(g){return g.state==='in'?GREEN:g.state==='post'?DIM:AMBER;}
// A fixed grid with a two-pixel outside margin and a six-pixel center gutter.
export function statusLines(status){
 const s=String(status||'').toUpperCase().trim();
 if(/HALF/.test(s))return ['HALF'];
 if(/FINAL/.test(s))return ['FINAL',...(/\/OT/.test(s)?['OT']:/\/\d+/.test(s)?[s.match(/\/\d+/)[0]]:[])];
 if(/^\d{1,2}:\d{2}\s*[AP]M$/.test(s))return [s.slice(0,-2).trim(),s.slice(-2)];
 const words=s.split(/\s+/).filter(Boolean),lines=[];
 const short={OVERTIME:'OT',DELAYED:'DELAY',SUSPENDED:'SUSP',POSTPONED:'PPD',CANCELED:'CNCL',CANCELLED:'CNCL',MIDDLE:'MID',BOTTOM:'BOT',QUARTER:'QTR',PERIOD:'PER',BREAK:'BREAK',UPCOMING:'NEXT'};
 for(const w of words){const token=short[w]||(w.length<=5?w:null);if(!token)continue;const last=lines.at(-1);if(last&&last.length+1+token.length<=5)lines[lines.length-1]=last+' '+token;else lines.push(token);}
 return lines.length?lines.slice(0,2):['INFO'];
}
function featured(c,p,g,config,assets){
 const teams=[g.away,g.home];
 for(let i=0;i<2;i++){
  const t=teams[i];
  if(config.logos){const size=config.sport==='NBA'?12:20;c.logo(p,(i?42:2)+Math.floor((20-size)/2),1+Math.floor((20-size)/2),t,size,assets);}
  const label=fit(t.abbr,3),s=g.state==='pre'?'-':score(t);
  // label and score share the bottom baseline but have a guaranteed two-pixel gap.
  const x=i?35:2;
  c.text(p,x,24,label,WHITE);
  const w=s.length*5-1;
  for(let n=0;n<s.length;n++)for(let row=0;row<7;row++)for(let col=0;col<4;col++){
   const glyph=FONT5[s[n]]||FONT5['?'];
   // Keep both outer stems and merge the two central source columns.
   const mask=[16,12,2,1][col];
   if(glyph[row]&mask)c.pixel(p,x+27-w+n*5+col,23+row,WHITE);
  }
 }
 const lines=statusLines(g.status);
 const y=lines.length===1?8:5;
 lines.forEach((s,i)=>c.center(p,y+i*7,s,statusColor(g)));
}
export function selectGames(games,config,page=0){
 const sorted=prioritize(games,config.sport,config.favoriteOnly);
 const live=sorted.filter(g=>g.state==='in'),other=sorted.filter(g=>g.state!=='in');
 // All modes use one matchup per panel. Page through every eligible game, including odd counts.
 let top,bottom,pages;
 if(config.layout==='split'){top=live.length?live:other;bottom=live.length?other:[];pages=Math.max(1,top.length,bottom.length);}
 else {top=config.layout==='live'&&live.length?live:sorted;bottom=top;pages=Math.max(1,Math.ceil(top.length/2));}
 const i=((page%pages)+pages)%pages;
 if(config.layout==='split')return {sorted,live,other,pages,page:i,top:top.length?[top[i%top.length]]:[],bottom:bottom.length?[bottom[i%bottom.length]]:top.length?[top[(i+1)%top.length]]:[]};
 return {sorted,live,other,pages,page:i,top:top.slice(i*2,i*2+1),bottom:bottom.slice(i*2+1,i*2+2)};
}
export function render(games,config,{page=0,assets={},demo=false}={}){config={...config,brightness:Math.min(60,config.brightness)};const c=makeCanvas(config),s=selectGames(games,config,page);icon(c,config.sport);c.center(0,15,config.sport,BLUE,2);c.line(0,26,BLUE);c.text(0,1,28,`LIVE ${s.live.length}`.slice(0,8),GREEN);c.text(0,1,35,`FIN ${s.sorted.filter(g=>g.state==='post').length}`.slice(0,7),WHITE);c.text(0,1,42,`NEXT ${s.sorted.filter(g=>g.state==='pre').length}`.slice(0,7),AMBER);c.line(0,48,BLUE);c.center(0,50,`TOTAL ${s.sorted.length}`.slice(0,8),WHITE);c.center(0,57,s.sorted.length?`${s.page+1}/${s.pages}`:'NO GAMES',DIM);
 for(const [p,rows] of [[1,s.top],[2,s.bottom]]){if(!rows.length){const header=p===1?'LIVE GAMES':'FINAL / NEXT';c.center(p,2,header,p===1?GREEN:BLUE);c.line(p,9,p===1?GREEN:BLUE);c.center(p,14,'NO GAMES',WHITE);c.center(p,23,'TODAY',DIM);continue;}featured(c,p,rows[0],config,assets);}
 limitFrame(c.bytes);return {bytes:c.bytes,page:s.page,pages:s.pages,counts:{live:s.live.length,final:s.sorted.filter(g=>g.state==='post').length,next:s.sorted.filter(g=>g.state==='pre').length},visible:[...s.top,...s.bottom]};}

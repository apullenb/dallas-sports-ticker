import {limitFrame} from './power-budget.mjs';
import {FONT,FONT5} from './font.mjs';
import {prioritize} from './sports.mjs';
import {getTeamLogo} from './nba-assets.mjs';
export const WIDTH=192, HEIGHT=32, BYTES=WIDTH*HEIGHT*2;
export const panels=[[32,64],[64,32],[64,32]];
const WHITE=0xffffff, BLUE=0x4f9fff,GREEN=0x45df87,AMBER=0xffca48,RED=0xff5260,DIM=0x7292b8;
export function mapPixel(p,x,y,rotation='cw'){const [w,h]=panels[p]||[];if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=w||y<0||y>=h)throw Error('Pixel out of bounds');if(p===0||p===2){x=w-1-x;y=h-1-y;}return p===0?(rotation==='cw'?[191-y,x]:[128+y,31-x]):p===1?[64+x,y]:[63-x,31-y];}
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
// P2.5 panels use red/blue/green channel order; the P4 uses RGB.
export function panelColor565(p,v){if(p===0)return v;return (v&0xf800)|(Math.round((v&31)*63/31)<<5)|Math.round(((v>>5)&63)*31/63);}
export function makeCanvas(config){const bytes=new Uint8Array(BYTES),view=new DataView(bytes.buffer);function pixel(p,x,y,c){const [a,b]=mapPixel(p,x,y,config.rotation);view.setUint16(2*(b*WIDTH+a),panelColor565(p,rgb565(c,config.brightness)),true);}function text(p,x,y,s,c=WHITE,scale=1){s=String(s).toUpperCase();const w=(s.length*4-1)*scale;if(x<0||y<0||x+w>panels[p][0]||y+5*scale>panels[p][1])throw Error(`Text overflow ${p}:${x},${y} ${s}`);for(let n=0;n<s.length;n++)for(let j=0;j<5;j++)for(let k=0;k<3;k++)if((FONT[s[n]]||FONT['?'])[j]&(4>>k))for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++)pixel(p,x+(n*4+k)*scale+dx,y+j*scale+dy,c);}
 function center(p,y,s,c=WHITE,scale=1){s=String(s);text(p,Math.floor((panels[p][0]-(s.length*4-1)*scale)/2),y,s,c,scale);}
 function line(p,y,c=DIM){for(let x=0;x<panels[p][0];x++)pixel(p,x,y,c);}
 function logo(p,x,y,t,size,assets){const data=config.sport==='NBA' ? getTeamLogo(t,size) : assets[`${t.logo}|${size}`];if(data?.length===size*size*3){for(let j=0;j<size;j++)for(let i=0;i<size;i++){const k=3*(j*size+i);const [a,b]=mapPixel(p,x+i,y+j,config.rotation);view.setUint16(2*(b*WIDTH+a),panelColor565(p,ledLogo565(data[k],data[k+1],data[k+2],config.brightness)),true);}}else {const col=teamColor(t);const s=String(t.abbr||'?').slice(0,3);if(size>=17)large(p,x+Math.floor((size-(s.length*6-1))/2),y+Math.floor((size-7)/2),s,col);else text(p,x+Math.floor((size-3)/2),y+Math.floor((size-5)/2),s[0],col);}}
 function large(p,x,y,s,c=WHITE,sx=1,sy=1){s=String(s).toUpperCase();const w=(s.length*6-1)*sx;if(x<0||y<0||x+w>panels[p][0]||y+7*sy>panels[p][1])throw Error('Large text overflow: '+s);for(let n=0;n<s.length;n++)for(let j=0;j<7;j++)for(let k=0;k<5;k++)if((FONT5[s[n]]||FONT5['?'])[j]&(16>>k))for(let dy=0;dy<sy;dy++)for(let dx=0;dx<sx;dx++)pixel(p,x+(n*6+k)*sx+dx,y+j*sy+dy,c);}
 return {bytes,pixel,text,center,line,logo,large};}
function teamColor(t){const c=/^[\da-f]{6}$/i.test(t.color)?parseInt(t.color,16):WHITE;return Math.max(c>>16&255,c>>8&255,c&255)<135?WHITE:c;}
function fit(s,n){return String(s).toUpperCase().slice(0,n);}
export function sportIcon(c,sport){
 if(sport==='NFL'){
  const football=["........BBBBBBBB........",".....BBBWBBBBBBWBBB.....","...BBBBWBBBBBBBBWBBBB...","..BBBBWBBBBBBBBBBWBBBB..",".BBBBWBBBBWBWBWBBBWBBBB.","BBBBBWBBBWWWWWWWBBWBBBBB",".BBBBWBBBBWBWBWBBBWBBBB.","..BBBBWBBBBBBBBBBWBBBB..","...BBBBWBBBBBBBBWBBBB...",".....BBBWBBBBBBWBBB.....","........BBBBBBBB........"];
  for(let y=0;y<football.length;y++)for(let x=0;x<24;x++){const p=football[y][x];if(p!=='.')c.pixel(0,x+4,y+2,p==='W'?WHITE:0xff903d);}
  return;
 }

 if(sport==='NBA'){
  const ball=[".....OOOOO.....","...OOOOKOOOO...","..OOKOOKOOKOO..",".OOKOOOKOOOKOO.","OOKOOOOKOOOOKOO","OOKOOOOKOOOOKOO","OKOOOOOKOOOOOKO","KKKKKKKKKKKKKKK","OKOOOOOKOOOOOKO","OOKOOOOKOOOOKOO","OOKOOOOKOOOOKOO",".OOKOOOKOOOKOO.","..OOKOOKOOKOO..","...OOOOKOOOO...",".....OOOOO....."];
  for(let y=0;y<15;y++)for(let x=0;x<15;x++)if(ball[y][x]==='O')c.pixel(0,x+8,y,0xff981f);
  return;
 }
 for(let y=0;y<13;y++)for(let x=0;x<13;x++){const a=x-6,b=y-6;if(sport==='NFL'){if((a+b)**2/64+(a-b)**2/23<=1)c.pixel(0,x+9,y+1,Math.abs(a-b)<=1&&Math.abs(a+b)<6?WHITE:0xc97b43);}else if(a*a+b*b<=36){const seam=sport==='NBA'?a===0||b===0||Math.abs(a)===Math.round(3-Math.abs(b)/3):Math.abs(a)===Math.round(3-Math.abs(b)/3);c.pixel(0,x+9,y+1,sport==='NBA'?(seam?0x38201a:0xff963c):(seam?RED:WHITE));}}
}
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
function bigCenter(c,p,y,s,col=WHITE,sx=1,sy=1){s=String(s);c.large(p,Math.floor((panels[p][0]-(s.length*6-1)*sx)/2),y,s,col,sx,sy);}
function gameStatus(g){
 const s=String(g.status||'').toUpperCase().trim();
 if(g.state==='pre')return s.replace(/(\d)([AP]M)$/,'$1 $2').slice(0,10)||'NEXT';
 if(g.state==='post')return /(?:OT|OVERTIME)/.test(s)?'FINAL OT':'FINAL';
 if(/HALF/.test(s))return 'HALFTIME';
 if(/END OF/.test(s))return s.replace('END OF ','END ').slice(0,10);
 return s.slice(0,10)||'LIVE';
}
// Seven-row scores, bottom-right aligned within each 32-pixel team cell.
const SCORE3={'0':[7,5,5,5,5,5,7],'1':[1,3,1,1,1,1,3],'2':[7,1,1,7,4,4,7],'3':[7,1,1,7,1,1,7],'4':[5,5,5,7,1,1,1],'5':[7,4,4,7,1,1,7],'6':[7,4,4,7,5,5,7],'7':[7,1,1,2,2,4,4],'8':[7,5,5,7,5,5,7],'9':[7,5,5,7,1,1,7],'-':[0,0,0,7,0,0,0]};
const SCORE4={'0':[6,9,9,9,9,9,6],'1':[4,12,4,4,4,4,14],'2':[6,9,1,2,4,8,15],'3':[14,1,1,6,1,1,14],'4':[2,6,10,10,15,2,2],'5':[15,8,8,14,1,1,14],'6':[6,8,8,14,9,9,6],'7':[15,1,2,2,4,4,4],'8':[6,9,9,6,9,9,6],'9':[6,9,9,7,1,1,6],'-':[0,0,0,15,0,0,0]};
function scoreGlyphs(value){return [...value].map(ch=>value.length>=3?{rows:SCORE3[ch],w:ch==='1'?2:3}:{rows:SCORE4[ch],w:4});}
function scoreWidth(glyphs){return glyphs.reduce((n,g)=>n+g.w+1,0)-1;}
function scoreLayout(value){const glyphs=scoreGlyphs(value),w=scoreWidth(glyphs),right=w<=8?29:30,x=right-w+1;return {glyphs,x,right,size:Math.min(20,x-2),bottom:19};}
function drawScore(c,p,x,y,glyphs){for(const {rows,w} of glyphs){for(let j=0;j<7;j++)for(let k=0;k<w;k++)if(rows[j]&(1<<(w-1-k)))c.pixel(p,x+k,y+j,WHITE);x+=w+1;}}
export function featured(c,p,g,config,assets){
 // Keep 20px crests whenever possible, preserving the same approved artwork.
 // Wide three-digit scores use an 18/19px resample to reserve a two-pixel gutter.
 for(let i=0;i<2;i++){
  const t=i?g.home:g.away,x=i*32,value=g.state==='pre'?'-':score(t);
  const a=scoreLayout(value);
  if(config.logos)c.logo(p,x,a.bottom-a.size+1,t,a.size,assets);
  else c.large(p,x+1,13,fit(t.abbr,3),teamColor(t));
  drawScore(c,p,x+a.x,a.bottom-6,a.glyphs);
 }
 c.line(p,21,WHITE);
 bigCenter(c,p,24,gameStatus(g),g.state==='pre'?AMBER:WHITE);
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
// Native 32x64 dashboard: compact sport icon and title, three aligned status rows.
// Narrow seven-row glyphs keep diagonal strokes legible at the native 32px width.
const STATUS_FONT={L:[8,8,8,8,8,8,15],I:[7,2,2,2,2,2,7],V:[9,9,9,9,9,6,6],E:[15,8,8,14,8,8,15],F:[15,8,8,14,8,8,8],N:[9,13,13,11,11,9,9],A:[6,9,9,15,9,9,9],X:[9,9,6,6,6,9,9],T:[15,6,6,6,6,6,6]};
function statusLabel(c,label,x,y,col){
 for(const ch of label){const w=ch==='I'?3:4;const glyph=STATUS_FONT[ch];for(let j=0;j<7;j++)for(let k=0;k<w;k++)if(glyph[j]&(1<<(w-1-k)))c.pixel(0,x+k,y+j,col);x+=w+1;}
}
export function verticalDashboard(c,s,sport,{demo=false}={}){
 const accent=sport==='NBA'?0xe7a05b:sport==='NFL'?0x77a9de:0xd97b82;
 sportIcon(c,sport);bigCenter(c,0,16,sport,WHITE);
 if(demo)c.center(0,24,'DEMO',AMBER);
 c.line(0,demo?30:25,accent);
 // Coordinated teal, cool blue and warm gold; no brightness increase.
 const counts=[['LIVE',s.live.length,0x38bcab],['FINAL',s.sorted.filter(g=>g.state==='post').length,0xb4c9e4],['NEXT',s.sorted.filter(g=>g.state==='pre').length,0xe6b365]];
 counts.forEach(([label,n,col],i)=>{
  const y=demo?32+i*11:27+i*12,number=String(n).slice(0,3);
  // Clean left margin; no vertical status accent bars.
  if(number.length===1){statusLabel(c,label,2,y+1,col);c.large(0,26,y+1,number,WHITE);}
  else {const short=label==='FINAL'?'FIN':label;statusLabel(c,short,2,y+1,col);c.text(0,32-(number.length*4-1),y+2,number,WHITE);}
  if(i<2)for(let x=2;x<31;x++)c.pixel(0,x,y+(demo?9:10),0x293a4e);
 });
}
export function emptyScoreboard(c,p){
 bigCenter(c,p,1,p===1?'LIVE':'NEXT',p===1?GREEN:AMBER);c.line(p,10,BLUE);bigCenter(c,p,14,'NO',WHITE,2,1);bigCenter(c,p,24,'GAMES',WHITE);
}
export function render(games,config,{page=0,assets={},demo=false}={}){config={...config,brightness:Math.min(60,config.brightness)};const c=makeCanvas(config),s=selectGames(games,config,page);verticalDashboard(c,s,config.sport);
 for(const [p,rows] of [[1,s.top],[2,s.bottom]]){if(!rows.length){emptyScoreboard(c,p);continue;}featured(c,p,rows[0],config,assets);}
 limitFrame(c.bytes);return {bytes:c.bytes,page:s.page,pages:s.pages,counts:{live:s.live.length,final:s.sorted.filter(g=>g.state==='post').length,next:s.sorted.filter(g=>g.state==='pre').length},visible:[...s.top,...s.bottom]};}


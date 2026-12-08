import {makeCanvas,panels} from './render.mjs';
import {limitFrame} from './power-budget.mjs';
import {demoScores} from './sports.mjs';
import {render} from './render.mjs';
export const sampleFantasy={week:14,team:'MY TEAM',opponent:'OPPONENT',points:112.4,opponentPoints:98.6,projected:137.8,opponentProjected:126.2,record:'8-5',rank:3,playing:2,remaining:2,players:[{name:'SAMPLE QB',pos:'QB',points:24.8,detail:'248 YD / 2 TD'},{name:'SAMPLE WR',pos:'WR',points:21.6,detail:'6 REC / 96 YD / 1 TD'},{name:'SAMPLE RB',pos:'RB',points:18.4,detail:'84 YD / 1 TD'},{name:'SAMPLE TE',pos:'TE',points:12.2,detail:'4 REC / 82 YD'}],sample:true};
const W=0xffffff,G=0x45df87,A=0xffca48,B=0x4f9fff,R=0xff5260;
const num=n=>Number.isFinite(n)?n.toFixed(1):'--';
function centered(c,p,y,s,col=W){s=String(s).toUpperCase().slice(0,Math.floor((panels[p][0]+1)/6));c.large(p,Math.floor((panels[p][0]-(s.length*6-1))/2),y,s,col);}
function row(c,p,y,label,value,col=W){label=String(label).slice(0,4);value=String(value).slice(0,6);c.large(p,1,y,label,W);c.large(p,63-(value.length*6-1),y,value,col);}
export function fantasyFrame(config,f=sampleFantasy,page=0){
 const c=makeCanvas({...config,brightness:Math.min(60,config.brightness)}),delta=f.points-f.opponentPoints;
 const pages=2+Math.ceil(f.players.length/2),i=((page%pages)+pages)%pages;
 centered(c,0,1,'FANT',B);centered(c,0,10,'WK '+f.week,A);c.line(0,18,B);
 centered(c,0,21,f.sample?'DEMO':'LIVE',f.sample?A:G);centered(c,0,32,'RANK',W);centered(c,0,41,String(f.rank??'--'),G);centered(c,0,55,f.record??'--',W);
 if(i===0){centered(c,1,0,'MATCHUP',B);c.line(1,8,B);row(c,1,11,'YOU',num(f.points),G);row(c,1,23,'OPP',num(f.opponentPoints));centered(c,2,1,delta>=0?'LEAD':'BEHIND',delta>=0?G:R);centered(c,2,12,num(Math.abs(delta)),delta>=0?G:R);centered(c,2,23,'PTS',W);}
 else if(i===1){centered(c,1,0,'PROJECTED',B);c.line(1,8,B);row(c,1,11,'YOU',num(f.projected),G);row(c,1,23,'OPP',num(f.opponentProjected));centered(c,2,0,'PLAYERS',B);c.line(2,8,B);row(c,2,11,'LIVE',String(f.playing),G);row(c,2,23,'LEFT',String(f.remaining),A);}
 else {for(let p=1;p<=2;p++){const player=f.players[(i-2)*2+p-1];if(!player){centered(c,p,12,'NO PLAYER',A);continue;}centered(c,p,0,player.name.slice(0,10),B);c.line(p,8,B);row(c,p,11,player.pos,num(player.points),G);c.center(p,24,player.detail.slice(0,16),W);}}
 limitFrame(c.bytes);return {bytes:c.bytes,page:i,pages,counts:{live:0,final:0,next:0},visible:[],fantasy:f,scene:'fantasy',logoCount:0};
}
export function demoShowcase(config,page=0){
 const c={...config,sport:'NFL',layout:'live',favoriteOnly:false};
 const games=demoScores('NFL'),base=render(games,c,{page:0,demo:true}),fp=fantasyFrame(c),pages=base.pages+fp.pages,i=((page%pages)+pages)%pages;
 const frame=i<base.pages?{...render(games,c,{page:i,demo:true}),scene:'nfl'}:fantasyFrame(c,sampleFantasy,i-base.pages);
 return {...frame,page:i,pages,demo:true};
}

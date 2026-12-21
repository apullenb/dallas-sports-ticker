"use strict";
const $=id=>document.getElementById(id),sports={football:"Football",baseball:"Baseball"},sportChoices=["all","NBA","NFL","MLB"];
const defaults={teams:["NBA:DAL","NFL:DAL","MLB:TEX"],featured:true,fantasy:{},priority:"auto",speed:23,demoMode:false,sportFilter:"all",pinDallas:false,showFantasy:true,pinFantasy:false,brightness:55};
function normalize(v={},connections=v.fantasy||{}){
 const legacySports=[...new Set((v.teams||[]).map(t=>t.split(":")[0]))];
 const sportFilter=sportChoices.includes(v.sportFilter)?v.sportFilter:v.featured===false&&legacySports.length===1?legacySports[0]:"all";
 return {...defaults,...v,sportFilter,featured:true,priority:"auto",fantasy:connections,brightness:Number.isInteger(v.brightness)?Math.max(30,Math.min(60,v.brightness)):defaults.brightness};
}
let config=structuredClone(defaults),saved=null,viewingSaved=false,paused=matchMedia("(prefers-reduced-motion: reduce)").matches,activeSport,choices=[],page=0,pages=1,seq=0,connected=false,authNext=null;
try{const draft=JSON.parse(localStorage.getItem("dgn-draft-v2")||"null");if(draft&&Array.isArray(draft.teams))config=normalize(draft,{});}catch{}
async function api(action,data={}){const r=await fetch("/api/companion",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...data}),credentials:"same-origin"});const j=await r.json().catch(()=>({error:"Server returned "+r.status}));if(!r.ok){const e=Error(j.error||"Request failed");e.status=r.status;e.code=j.code;throw e;}return j;}
function status(s,error=false,source="action"){const el=$("status");el.textContent=s;el.hidden=!s;el.classList.toggle("error",error);el.dataset.source=source;}
function previewStatus(s,error=false){const el=$("status");if(!s&&!el.hidden&&el.dataset.source==="action"&&!error)return;status(s,error,"preview");}
async function withAuth(task){try{return await task();}catch(e){if(e.status!==401)throw e;return new Promise((resolve,reject)=>{if(authNext){reject(Error("PIN entry is already open."));return;}authNext={task,resolve,reject};$("pin").value="";$("pinError").textContent="";$("auth").showModal();$("pin").focus();});}}
$("pinForm").onsubmit=async e=>{e.preventDefault();$("pinSubmit").disabled=true;try{await api("unlock",{pin:$("pin").value});$("pin").value="";$("auth").close();const next=authNext;authNext=null;const current={...config};await loadState();config=normalize({...current},config.fantasy);renderControls();if(next){try{next.resolve(await next.task());}catch(e){next.reject(e);}}}catch(e){$("pinError").textContent=e.message;}finally{$("pinSubmit").disabled=false;}};
function cancelPIN(){if(authNext)authNext.reject(Error("Cancelled."));authNext=null;$("pin").value="";if($("auth").open)$("auth").close();}
$("authCancel").onclick=cancelPIN;$("auth").addEventListener("cancel",e=>{e.preventDefault();cancelPIN();});
function persist(){try{const {fantasy,...rest}=config;localStorage.setItem("dgn-draft-v2",JSON.stringify(rest));}catch{}}
function update(){viewingSaved=false;page=0;last=Date.now();status("");persist();renderControls();refresh();}
function fantasyRows(){$("fantasy").replaceChildren();for(const [sport,label] of Object.entries(sports)){const row=document.createElement("div");row.className="fantasyRow";const title=document.createElement("div");title.textContent=label;const c=config.fantasy[sport];if(c){const sm=document.createElement("small");sm.textContent=c.provider+" · "+c.name;title.append(sm);}const actions=document.createElement("div"),b=document.createElement("button");b.className="secondary";b.textContent=c?"Change":"Connect";b.onclick=()=>openFantasy(sport);actions.append(b);if(c){const x=document.createElement("button");x.className="link";x.textContent="Remove";x.onclick=async()=>{try{await withAuth(()=>api("remove",{sport}));delete config.fantasy[sport];update();}catch(e){status(e.message,true);}};actions.append(x);}row.append(title,actions);$("fantasy").append(row);}}
function renderControls(){
 $("demoMode").checked=config.demoMode===true;
 for(const sport of sportChoices)$("sport-"+sport).setAttribute("aria-pressed",String(config.sportFilter===sport));
 $("pinDallas").checked=config.pinDallas===true;
 $("showFantasy").checked=config.showFantasy!==false;
 $("pinFantasy").checked=config.pinFantasy===true;
 $("pinFantasy").disabled=!config.showFantasy&&!config.demoMode;
 $("speed").value=config.speed;
 $("brightness").value=config.brightness;
 $("brightnessValue").textContent=config.brightness+"%";
 fantasyRows();
}
let leagueHints={};
api("league-hints").then(j=>{leagueHints=j.leagueHints||{};if($("connect").open)applyLeagueHint();}).catch(()=>{});
function applyLeagueHint(){
 const p=$("provider").value,h=leagueHints[activeSport];$("leagueHint").textContent=p==="ESPN"&&h?h.leagueName+" · "+h.teamName:"";
 if(p==="ESPN"&&h&&!$("identity").value)$("identity").value=h.leagueId;

}
function openFantasy(sport){activeSport=sport;choices=[];$("connectTitle").textContent="Connect fantasy "+sport;$("provider").replaceChildren(...(sport==="football"?["ESPN","Yahoo","Sleeper"]:["ESPN","Yahoo"]).map(p=>new Option(p)));$("identity").value="";$("season").value=new Date().getFullYear();$("connectionError").textContent="";providerHint();$("connect").showModal();}
function clearESPN(){$("swid").value="";$("espns2").value="";$("credentials").hidden=true;}
function resetChoices(){choices=[];$("espnPrivateOption").hidden=$("provider").value!=="ESPN";$("teamChoice").hidden=true;$("discover").hidden=false;$("connectTeam").hidden=true;}
function providerHint(){const p=$("provider").value;resetChoices();clearESPN();$("privateToggle").textContent="Private league? Connect ESPN";$("espnPrivateOption").hidden=p!=="ESPN";$("identityField").hidden=p==="Yahoo";$("seasonField").hidden=true;$("identityLabel").textContent=p==="Sleeper"?"Sleeper username":"ESPN league ID";$("identity").inputMode=p==="ESPN"?"numeric":"text";$("identity").placeholder=p==="Sleeper"?"Your username":"Enter league ID number";$("discover").textContent=p==="Yahoo"?"Sign in with Yahoo":"Find my team";$("providerHint").textContent=p==="ESPN"?(activeSport==="football"?"Your football league is prefilled. You can change the league ID.":"Enter your fantasy baseball league ID.") :p==="Sleeper"?"Enter your username.":"Sign in and choose your team.";$("connectionError").textContent="";applyLeagueHint();}
$("provider").onchange=()=>{$("identity").value="";providerHint();};
$("identity").oninput=()=>{resetChoices();$("connectionError").textContent="";};
$("cancel").onclick=()=>{clearESPN();$("connect").close();};$("connect").addEventListener("cancel",clearESPN);
$("privateToggle").onclick=()=>{$("credentials").hidden=!$("credentials").hidden;$("privateToggle").textContent=$("credentials").hidden?"Private league? Connect ESPN":"Hide ESPN setup";resetChoices();};
async function discover(){const p=$("provider").value;$("connectionError").textContent="";$("discover").disabled=true;try{
 if(p==="Yahoo"){await withAuth(async()=>{const r=await api("yahoo-start",{sport:activeSport});if(r.authorized){const j=await api("discover",{provider:p,sport:activeSport});showChoices(j.teams);}else location.href=r.url;});return;}
 const j=await withAuth(()=>api("discover",{provider:p,sport:activeSport,identity:$("identity").value,season:Number($("season").value),...(!$("credentials").hidden&&p==="ESPN"?{swid:$("swid").value.trim(),espns2:$("espns2").value.trim()}: {})}));if(j)showChoices(j.teams);
 }catch(e){if(p==="ESPN"&&e.code==="ESPN_PRIVATE"){$("credentials").hidden=false;$("privateToggle").textContent="Hide ESPN setup";$("connectionError").textContent="ESPN requires a connection for this league. Follow the steps above, then try again.";}else $("connectionError").textContent=e.message;}finally{$("discover").disabled=false;}}
function showChoices(list){choices=list;$("league").replaceChildren(...list.map((t,i)=>new Option(t.name,i)));$("teamChoice").hidden=!list.length;if(!list.length){$("connectionError").textContent="No eligible teams found.";return;}const preferred=list.findIndex(t=>t.preferred);$("league").value=String(Math.max(0,preferred));clearESPN();$("espnPrivateOption").hidden=true;$("discover").hidden=true;$("connectTeam").hidden=false;$("connectionError").textContent="";}
$("discover").onclick=discover;
$("fantasyForm").onsubmit=async e=>{e.preventDefault();if(!choices.length){await discover();return;}const t=choices[Number($("league").value)];if(!t)return;$("connectTeam").disabled=true;try{const j=await withAuth(()=>api("connect",{sport:activeSport,selection:t}));if(!j)return;config.fantasy[activeSport]=j.connection;config.showFantasy=true;clearESPN();$("connect").close();update();}catch(e){$("connectionError").textContent=e.message;}finally{$("connectTeam").disabled=false;}};
const canvases=[$("side"),$("front"),$("bottom")];
function draw(base64,rotation){
 const raw=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));if(raw.length!==12288)throw Error("Invalid display frame");const v=new DataView(raw.buffer);
 const read=(p,x,y)=>{const [u,z]=p===0?(rotation==="cw"?[128+y,31-x]:[191-y,x]):p===1?[64+x,y]:[x,y];return v.getUint16(2*(z*192+u),true);};
 const rowColor=y=>{const color=read(1,0,y);if(!color)return 0;for(let x=1;x<64;x++)if(read(1,x,y)!==color)return 0;return color;};
 const line=rowColor(21),solid=Array.from({length:32},(_,y)=>rowColor(y));
 let duplicate=true;for(let y=0;y<32&&duplicate;y++)for(let x=0;x<64;x++)if(read(1,x,y)!==read(2,x,y)){duplicate=false;break;}
 function wide(x,y){if(line){if(y<21){if(x>=16&&x<48)return read(1,x-16,y);if(x>=80&&x<112)return read(1,x-48,y);return 0;}if(y===21)return line;}else if(solid[y])return solid[y];return x>=32&&x<96?read(1,x-32,y):0;}
 const font={N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],M:[17,27,21,21,17,17,17],R:[30,17,17,30,20,18,17],E:[31,16,16,30,16,16,31],G:[14,17,16,23,17,17,14],A:[14,17,17,31,17,17,17],S:[15,16,16,14,1,1,30]," ":[0,0,0,0,0,0,0]};
 function lower(x,y){if(!duplicate)return read(2,x,y);for(const [top,label] of [[6,"NO MORE"],[18,"GAMES"]]){const dx=x-Math.floor((64-(label.length*6-1))/2),dy=y-top;if(dx>=0&&dx<label.length*6&&dy>=0&&dy<7&&dx%6<5&&font[label[Math.floor(dx/6)]][dy]&(16>>(dx%6)))return 0x630c;}return 0;}
 for(let p=0;p<3;p++){const canvas=canvases[p],w=[32,128,64][p],h=p===0?64:32,unit=5;
  if(canvas.width!==w*unit||canvas.height!==h*unit){canvas.width=w*unit;canvas.height=h*unit;}
  const ctx=canvas.getContext("2d");ctx.fillStyle="#070b12";ctx.fillRect(0,0,w*unit,h*unit);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let pixel=p===0?read(0,x,y):p===1?wide(x,y):lower(x,y);if(p!==0)pixel=(pixel&0xf800)|(Math.round((pixel&31)*63/31)<<5)|Math.round(((pixel>>5)&63)*31/63);const [r,g,bl]=[Math.round((pixel>>11&31)*255/31),Math.round((pixel>>5&63)*255/63),Math.round((pixel&31)*255/31)].map(n=>Math.min(3,Math.floor(n/64))*85);ctx.fillStyle=r||g||bl?`rgb(${r},${g},${bl})`:"#202630";ctx.beginPath();ctx.arc(x*unit+2.5,y*unit+2.5,r||g||bl?1.95:1.05,0,Math.PI*2);ctx.fill();}
 }
}
async function refresh(){const id=++seq,prefs=viewingSaved&&saved?saved:config;try{const j=await api("preview",{config:prefs,page});if(id!==seq)return;pages=j.pages;page=j.page;draw(j.bytes,j.rotation);$("previewMode").textContent=j.demoMode?"DEMO · "+j.scene+" ("+(j.page+1)+"/"+j.pages+")":"Live preview";previewStatus(j.warnings?.join(" · ")||"");}catch(e){if(id===seq)previewStatus(e.message,true);}}
async function loadState(){try{const j=await api("state");connected=true;saved=j.published||null;leagueHints=j.leagueHints||{};if($("connect").open)applyLeagueHint();config=normalize(j.draft||saved||config,j.connections||{});renderControls();await refresh();}catch(e){if(e.status!==401)status(e.message,true);}}
for(const sport of sportChoices)$("sport-"+sport).onclick=()=>{config.sportFilter=sport;update();};
$("demoMode").onchange=e=>{config.demoMode=e.target.checked;update();};
$("pinDallas").onchange=e=>{config.pinDallas=e.target.checked;update();};
$("showFantasy").onchange=e=>{config.showFantasy=e.target.checked;update();};
$("pinFantasy").onchange=e=>{config.pinFantasy=e.target.checked;update();};
$("speed").onchange=e=>{config.speed=Number(e.target.value);update();};
$("brightness").oninput=e=>{$("brightnessValue").textContent=e.target.value+"%";};
$("brightness").onchange=e=>{config.brightness=Number(e.target.value);update();};
$("pause").onclick=()=>{paused=!paused;$("pause").textContent=paused?"Resume":"Pause";};$("pause").textContent=paused?"Resume":"Pause";
$("publish").onclick=async()=>{try{await withAuth(async()=>{const j=await api("publish",{config});saved=j.config;config=normalize(j.config,config.fantasy);viewingSaved=true;page=0;last=Date.now();renderControls();await refresh();status(j.preview?"Saved to isolated preview. Your live ticker is unchanged.":j.config.demoMode?"Demo published to your ticker.":"Live settings published to your ticker.");});}catch(e){status(e.message,true);}};
let last=Date.now();setInterval(()=>{const prefs=viewingSaved&&saved?saved:config,seconds={14:20,23:12,36:6}[prefs.speed]||12;if(!paused&&Date.now()-last>=seconds*1000){last=Date.now();page=(page+1)%Math.max(1,pages);refresh();}},1000);setInterval(refresh,60000);
async function initialize(){renderControls();await loadState();await refresh();}
initialize().then(async()=>{const q=new URLSearchParams(location.search);if(q.has("yahoo")){history.replaceState(null,"",location.pathname);openFantasy(q.get("sport")==="baseball"?"baseball":"football");$("provider").value="Yahoo";providerHint();if(q.get("yahoo")==="ok")discover();else $("connectionError").textContent="Yahoo sign-in could not be completed.";}});

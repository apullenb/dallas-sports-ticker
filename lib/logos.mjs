
// Classify a whole logo into stable hue families. Black remains negative space.
// Use the actual source hue, not independently rounded RGB channels.
const LED_COLORS=[[255,0,0],[255,128,0],[255,255,0],[128,255,0],[0,255,0],[0,255,128],[0,255,255],[0,128,255],[0,0,255],[128,0,255],[255,0,255],[255,0,128],[255,255,255]];
function family(r,g,b){
 const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
 if(hi<22)return -1;
 if(d/hi<0.18)return hi>=105?12:-1;
 let h=hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d;
 h=(h*60+360)%360;
 return Math.round(h/30)%12;
}
const distance=(a,b)=>{if(a===b)return 0;if(a===12||b===12)return 7;const d=Math.abs(a-b);return Math.min(d,12-d);};
export function simplifyLogo(rgba){
 const n=rgba.length/4,classes=new Int8Array(n),counts=new Array(13).fill(0);
 classes.fill(-1);
 for(let i=0;i<n;i++){
  const k=i*4;if(rgba[k+3]<112)continue;
  const c=family(rgba[k],rgba[k+1],rgba[k+2]);
  classes[i]=c;if(c>=0)counts[c]++;
 }
 // Merge neighboring shades so slight anti-aliasing cannot win over a real team hue.
 const rank=counts.map((count,c)=>({c,count,weight:count+(c<12?(counts[(c+11)%12]+counts[(c+1)%12])*0.35:0)})).filter(v=>v.count>0).sort((a,b)=>b.weight-a.weight);
 const primary=rank.find(v=>v.c!==12)||rank[0];
 const result=new Uint8Array(n*3);
 if(!primary)return result;
 const total=counts.reduce((a,b)=>a+b,0);
 const accent=rank.find(v=>v.c!==primary.c&&distance(v.c,primary.c)>=2&&v.count>=Math.max(2,total*0.035));
 for(let i=0;i<n;i++){
  const c=classes[i];if(c<0)continue;
  const chosen=accent&&distance(c,accent.c)<distance(c,primary.c)?accent.c:primary.c;
  // Preserve dark interior strokes even when their hue resembles the main fill.
  const k=i*4,hi=Math.max(rgba[k],rgba[k+1],rgba[k+2]),lo=Math.min(rgba[k],rgba[k+1],rgba[k+2]);
  if(hi<65&&hi-lo<35)continue;
  result.set(LED_COLORS[chosen],i*3);
 }
 return result;
}
// Only the ESPN CDN is accepted. Never fetch arbitrary user-provided URLs.
export function allowedLogo(url){try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='a.espncdn.com'&&!u.port&&!u.username&&!u.password&&u.pathname.startsWith('/i/teamlogos/')&&u.pathname.endsWith('.png');}catch{return false;}}
export async function loadLogos(games,enabled,fetcher=fetch,decoder){const out={};if(!enabled)return out;const urls=[...new Set(games.flatMap(g=>[g.away.logo,g.home.logo]).filter(allowedLogo))];if(!urls.length)return out;
 const decode=decoder|| (await import('sharp')).default;
 await Promise.all(urls.map(async url=>{try{const r=await fetcher(url,{next:{revalidate:86400},redirect:'error',signal:AbortSignal.timeout(5000)});if(!r.ok)return;const b=Buffer.from(await r.arrayBuffer());if(b.length>2_000_000)return;for(const size of [8,12,14,16,18,20]){const rgba=await decode(b,{limitInputPixels:2_000_000}).trim({background:'#00000000',threshold:10}).resize(size,size,{fit:'contain',background:'#00000000',kernel:'lanczos3'}).toColourspace('srgb').ensureAlpha().raw().toBuffer();if(rgba.length!==size*size*4)continue;const pixels=simplifyLogo(rgba);if(pixels.length===size*size*3)out[`${url}|${size}`]=pixels;}}catch{/* fallback monogram */}}));return out;}

// Preserve original RGB and internal detail now that the panel supports 4-bit PWM.
export function simplifyLogo(rgba){
 const out=new Uint8Array(rgba.length/4*3);
 for(let i=0;i<rgba.length/4;i++){
  const k=i*4,a=rgba[k+3];
  if(a<100)continue;
  // Suppress very faint edge pixels, but retain the source color of opaque pixels.
  const gain=Math.min(1,a/180);
  for(let c=0;c<3;c++)out[i*3+c]=Math.round(rgba[k+c]*gain);
 }
 return out;
}
// Only the ESPN CDN is accepted. Never fetch arbitrary user-provided URLs.
export function allowedLogo(url){try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='a.espncdn.com'&&!u.port&&!u.username&&!u.password&&u.pathname.startsWith('/i/teamlogos/')&&u.pathname.endsWith('.png');}catch{return false;}}
export async function loadLogos(games,enabled,fetcher=fetch,decoder){const out={};if(!enabled)return out;const urls=[...new Set(games.filter(g=>g.sport!=='NBA').flatMap(g=>[g.away.logo,g.home.logo]).filter(allowedLogo))];if(!urls.length)return out;
 const decode=decoder|| (await import('sharp')).default;
 await Promise.all(urls.map(async url=>{try{const r=await fetcher(url,{next:{revalidate:86400},redirect:'error',signal:AbortSignal.timeout(5000)});if(!r.ok)return;const b=Buffer.from(await r.arrayBuffer());if(b.length>2_000_000)return;for(const size of [8,12,14,16,18,19,20]){const rgba=await decode(b,{limitInputPixels:2_000_000}).trim({background:'#00000000',threshold:10}).resize(size,size,{fit:'contain',background:'#00000000',kernel:'lanczos3'}).toColourspace('srgb').ensureAlpha().raw().toBuffer();if(rgba.length!==size*size*4)continue;const pixels=simplifyLogo(rgba);if(pixels.length===size*size*3)out[`${url}|${size}`]=pixels;}}catch{/* fallback monogram */}}));return out;}

// Estimated operating budget only; not a hardware current limit.
export const LED_BUDGET_AMPS=1.87;
export const PANEL_AMPS=[2.5,2.5,4];
// Bound quantization for supported PWM depths 2 through 6 by using the
// largest possible rounded-up duty fraction at each depth.
function duty(v,max){let d=0;for(let bits=2;bits<=6;bits++){const levels=(1<<bits)-1;d=Math.max(d,Math.ceil(v*levels/max)/levels);}return d;}
export function estimateFrameAmps(bytes){
 if(bytes.length!==12288)throw Error('Invalid frame size');
 let amps=0;const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 for(let i=0;i<6144;i++){const v=view.getUint16(i*2,true);amps+=PANEL_AMPS[Math.floor((i%192)/64)]*(duty(v>>11,31)+duty((v>>5)&63,63)+duty(v&31,31))/(3*2048);}
 return amps;
}
export function limitFrame(bytes){
 const original=estimateFrameAmps(bytes);if(original<=LED_BUDGET_AMPS)return 1;
 const src=bytes.slice(),s=new DataView(src.buffer,src.byteOffset,src.byteLength),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 function scale(f){for(let i=0;i<6144;i++){const v=s.getUint16(i*2,true);d.setUint16(i*2,(Math.floor((v>>11)*f)<<11)|(Math.floor(((v>>5)&63)*f)<<5)|Math.floor((v&31)*f),true);}}
 let lo=0,hi=1;for(let j=0;j<12;j++){const m=(lo+hi)/2;scale(m);if(estimateFrameAmps(bytes)<=LED_BUDGET_AMPS)lo=m;else hi=m;}scale(lo);return lo;
}

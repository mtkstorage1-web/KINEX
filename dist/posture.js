const clamp=x=>Math.min(1,Math.max(0,x))
const avg=(p,j)=>(p[j].y+p[j+1].y)/2
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)

// Estimate the vertical fraction lost from a relaxed stance. World landmarks
// are hip-centred, so a change in camera-space chest height matters too.
export function posture(){
 let base,last=-Infinity,depth=0
 function reset(){base=null;last=-Infinity;depth=0}
 function read(w,b,time){
  if(time<=last)return depth
  if(time-last>1300)reset()
  const dt=Math.min(100,time-last)
  last=time
  const visible=i=>b[i]?.visibility>.46
  if(![11,12].every(visible))return depth
  const chest=avg(b,11)
  const torso=avg(b,23)-chest
  const full=[23,24,25,26,27,28].every(visible)
  const feet=avg(b,27)
  const size=full?feet-chest:Math.max(.2,torso)*2.55
  if(!base)base={chest,size:Math.max(.28,size),feet:full?feet:null}
  if(full&&base.feet===null){base.feet=feet;base.size=Math.max(.28,feet-base.chest)}
  const drop=clamp(((chest-base.chest)/base.size-.025)/.29)
  let goal=drop
  if(full){
   // Use the straighter support leg so raising one knee isn't a squat.
   const support=Math.max(...[0,1].map(i=>{
    const hip=w[23+i],knee=w[25+i],ank=w[27+i]
    return (ank.y-hip.y)/Math.max(.1,length(hip,knee)+length(knee,ank))
   }))
   const bend=clamp((.92-support)/.39)
   const stillFeet=Math.abs(feet-base.feet)<base.size*.09
   goal=stillFeet ? .62*drop+.38*bend:bend
   if(support>.95&&drop<.1&&size>.28){
    base.chest+=.025*(chest-base.chest)
    base.feet+=.025*(feet-base.feet)
    base.size+=.025*(size-base.size)
   }
  }
  depth+=(goal-depth)*(1-Math.exp(-dt/(goal>depth?65:48)))
  return depth
 }
 return {read,reset}
}

// Bend the two fixed-length leg segments toward a forward knee pole.
// The ankle stays at its stance offset as the pelvis moves down and back.
export function crouch(p,amount){
 const a=clamp(amount)
 if(!a)return p
 for(const i of [0,1]){
  const hip=p[23+i],ank=p[27+i],knee=p[25+i]
  const original={...knee}
  const dz=ank.z-hip.z-.14*a,dy=.79-.32*a
  const dx=ank.x-hip.x
  const r=Math.hypot(dy,dz),d=Math.hypot(dx,r)
  const along=(.433**2-.42**2+d*d)/(2*d),pole=Math.sqrt(Math.max(0,.433**2-along**2))
  knee.x=hip.x+dx*along/d
  knee.y=hip.y+dy*along/d+dz*pole/r
  knee.z=hip.z+dz*along/d-dy*pole/r
  // Ease from the authored idle pose into the leg solver near standing.
  const weight=Math.min(1,a*6)
  for(const axis of ['x','y','z'])knee[axis]=original[axis]+(knee[axis]-original[axis])*weight
  ank.y=hip.y+dy;ank.z=hip.z+dz
  for(const j of [29,31]){
   const f=p[j+i];f.y=ank.y+.04;f.z=ank.z+(j===29?.045:-.16)
  }
 }
 for(let i=0;i<23;i++){
  p[i].z-=a*(i<11?.20:.135)
  p[i].y+=a*.055
 }
 return p
}

import {poseFor,blend} from './drills.js'

// Durations in milliseconds. Coordinates use the same hip-centered axes as drills.js.
// These are authored animation targets, independent of the camera measurements.
export const moves={
 guard:['Guard',550],jab:['Jab',390],cross:['Cross',470],hook:['Hook',520],
 upper:['Uppercut',530],elbow:['Elbow',510],knee:['Knee',650],
 teep:['Teep',750],round:['Round kick',820]
}
function stance(){
 const p=poseFor('guard')
 for(let i=0;i<2;i++){
  const d=i?-1:1
  p[25+i]={x:d*.18,y:.37,z:-.1-d*.17,visibility:1}
  p[27+i]={x:d*.23,y:.79,z:.045-d*.22,visibility:1}
 }
 return p
}
function keyframe(move,i,impact){
 const p=stance(),d=i?-1:1
 const put=(j,x,y,z)=>{p[j+i]={x:d*x,y,z,visibility:1}}
 const arm=(e,w)=>{put(13,...e);put(15,...w)}
 const leg=(k,a)=>{put(25,...k);put(27,...a)}
 const kick=['knee','teep','round'].includes(move)
 const twist=impact?({jab:.23,cross:.56,hook:.68,elbow:.72,upper:.44,round:.69}[move]||0):-.14
 for(let k=0;k<2;k++){
  const r=k?-1:1
  p[11+k].x=.20*r*Math.cos(twist)
  p[11+k].z=-.20*r*d*Math.sin(twist)
  p[23+k].z=-.11*r*d*Math.sin(twist*.65)
  if(kick)p[11+k].z+=.09
  if(move==='guard'){
   p[13+k].y=-.44;p[15+k].y=-.74;p[15+k].x=.105*r
  }
 }
 if(move==='jab'||move==='cross'){
  if(impact)arm([.14,-.59,-.38],[.09,-.65,-.66])
 }else if(move==='hook')arm(...(impact?[[.27,-.6,-.4],[-.04,-.62,-.44]]:[[.45,-.5,-.09],[.34,-.6,-.29]]))
 else if(move==='upper')arm(...(impact?[[.18,-.48,-.37],[.10,-.76,-.41]]:[[.29,-.23,-.02],[.18,-.33,-.22]]))
 else if(move==='elbow')arm(...(impact?[[.06,-.63,-.39],[-.12,-.64,-.19]]:[[.46,-.58,-.06],[.25,-.67,-.18]]))
 else if(kick){
  leg([move==='round'?.35:.14,.11,-.37],[.18,.46,-.29])
  if(impact){
   if(move==='teep')leg([.14,.016,-.39],[.13,.015,-.81])
   if(move==='knee')leg([.13,-.21,-.35],[.13,.12,-.08])
   if(move==='round')leg([.29,-.09,-.38],[-.04,-.19,-.7])
   arm([.43,-.36,.16],[.55,-.15,.27])
  }
 }
 return p
}
export function clip(move,side=0){
 const rest=stance(),load=keyframe(move,side,false),strike=keyframe(move,side,true)
 const frames=[[0,rest],[.22,load],[.46,strike],[.56,strike],[.77,load],[1,rest]]
 return t=>{
  t=Math.max(0,Math.min(1,t))
  const j=frames.findIndex(([at],i)=>i>0&&at>=t)
  const [a,p]=frames[j-1],[b,q]=frames[j],x=(t-a)/(b-a)
  return blend(p,q,x*x*(3-2*x))
 }
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
export function detector(){
 let last=0,cool=0,armed=false,previous=[],pending=null
 function reset(){last=0;cool=0;armed=false;previous=[];pending=null}
 function read(w,b,time,lead=0){
  if(w?.length!==33||b?.length!==33)return null
  if(time-last>350)reset()
  if(time<=last)return null
  last=time
  const visible=j=>b[j].visibility>.46
  if(![11,12,23,24].every(visible)){reset();return null}
  const scale=(dist(w[11],w[23])+dist(w[12],w[24]))/1.04
  if(!(scale>.45&&scale<2))return null
  const obs=[0,1].map(i=>{
   const s=w[11+i],e=w[13+i],h=w[15+i],hip=w[23+i],k=w[25+i],a=w[27+i]
   const d=i?-1:1
   return {arm:[13,15].every(j=>visible(j+i)),leg:[25,27].every(j=>visible(j+i)),
    depth:(s.z-h.z)/scale,height:(s.y-h.y)/scale,out:d*(e.x-s.x)/scale,
    elbow:(s.y-e.y)/scale,forward:(s.z-e.z)/scale,across:d*(e.x-h.x)/scale,
    reach:dist(s,h)/scale,knee:(k.y-hip.y)/scale,lift:(a.y-hip.y)/scale,
    extension:dist(hip,a)/scale,spread:Math.abs(k.x-hip.x)/scale}
  })
  const high=obs.every(o=>o.arm&&o.height>.14&&o.reach<.48)
  const neutral=obs.every(o=>o.arm&&o.depth<.36&&o.elbow<-.04&&o.out<.16&&(!o.leg||o.knee>.22))
  if(time>=cool&&neutral&&!high&&!pending)armed=true
  previous=previous.filter(x=>time-x.t<420)
  previous.push({t:time,obs})
  function fire(name,side){
   cool=time+230;armed=false;pending=null;previous=[]
   return {name,side}
  }
  if(!armed)return null
  for(const i of [0,1]){
   const o=obs[i]
   if(o.leg&&o.knee<.21&&(!obs[1-i].leg||obs[1-i].knee-o.knee>.12)){
    if(o.lift<.27&&o.extension>.58){
     const wide=previous.some(x=>x.obs[i].spread>.20)
     return fire(wide?'round':'teep',i)
    }
    if(o.knee<-.025&&!pending)pending={time,side:i}
   }
  }
  if(pending)return time-pending.time>=155?fire('knee',pending.side):null
  if(high)return fire('guard',lead)
  for(const i of [0,1]){
   const o=obs[i]
   if(!o.arm)continue
   if(o.depth>.40&&o.reach>.46&&o.height>-.18)return fire(i===lead?'jab':'cross',i)
   if(o.forward>.215&&o.elbow>.025&&o.depth<o.forward-.055)return fire('elbow',i)
   if(o.elbow>-.055&&o.across>.18&&o.depth>o.forward-.045&&o.depth>.285&&o.reach<.53)return fire('hook',i)
   if(o.height>.115&&o.depth>.20&&previous.some(x=>x.obs[i].arm&&x.obs[i].height<-.09))return fire('upper',i)
  }
  return null
 }
 return {read,reset}
}

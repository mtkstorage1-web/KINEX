// MediaPipe world coordinates are hip-centred metres. For perpendicular
// cameras, profile X measures front-camera depth (negative toward camera).
export function fuse(front,body,sample,time,direction){
 const fallback={world:front,body,used:0}
 if(!sample||Math.abs(time-sample.time)>220||sample.world?.length!==33)return fallback
 const {world,points}=sample
 const sign=Number(direction)||sample.sign
 if(!sign)return fallback
 const pose=front.slice(),confidence=body.slice()
 let used=0
 for(let i=0;i<33;i++){
  const p=world[i],v=points[i].visibility
  if(!(v>.45)||!Number.isFinite(p.x)||!Number.isFinite(p.y))continue
  const f=front[i],weak=body[i].visibility<=.46
  const weight=Math.min(.9,(v-.45)*2)
  if(weak&&v>.65){
   // Recover a hidden limb from the profile, including its lateral axis.
   if(!Number.isFinite(p.z))continue
   pose[i]={...f,x:-sign*p.z,y:p.y,z:sign*p.x}
   confidence[i]={...body[i],visibility:v}
  }else if(!weak){
   pose[i]={...f,z:f.z*(1-weight)+sign*p.x*weight}
  }else continue
  used++
 }
 return {world:pose,body:confidence,used}
}

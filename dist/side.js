import {scanner} from './scan.js?v=23'
import {bounded} from './startup.js'
import {people,autoTarget} from './focus.js?v=21'
const edges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[29,31],[27,31],[28,30],[30,32],[28,32],[0,7],[0,8],[7,11],[8,12]]
const visible=p=>p&&p.visibility>=.38
export function candidates(sets,ratio){
 // A profile can hide the far shoulder and hip. Use the near joint as the center when necessary.
 const adjusted=sets.map(b=>{
 if(b.length!==33)return []
 const a=b.slice()
 for(const i of [11,23]){
 const near=b[i].visibility>b[i+1].visibility?b[i]:b[i+1]
 if(near.visibility>.5)for(const j of [i,i+1])if(b[j].visibility<.48)a[j]=near
 }
 return a
 })
 return people(adjusted,ratio).map(p=>({...p,b:sets[p.id]}))
}
export function joint(b,ratio,indices){
 let best=.38,value='—'
 for(const offset of [0,1]){
 const pts=indices.map(i=>b[i+offset]),score=Math.min(...pts.map(p=>p.visibility))
 if(score<best)continue
 const [a,m,c]=pts,x=(a.x-m.x)*ratio,y=a.y-m.y,u=(c.x-m.x)*ratio,v=c.y-m.y
 if(Math.min(Math.hypot(x,y),Math.hypot(u,v))<.025)continue
 best=score;value=Math.round(Math.atan2(Math.abs(x*v-y*u),x*u+y*v)*180/Math.PI)+'°'
 }
 return value
}
const handEdges=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]]
const handTips=new Set([4,8,12,16,20])
async function detector(){
 const level=document.getElementById('quality')?.value||'full'
 const [{FilesetResolver,PoseLandmarker},modelAssetBuffer]=await Promise.all([
  import('./vision_bundle.mjs'),
  fetch('./pose_landmarker_'+level+'.task',{cache:'force-cache',signal:AbortSignal.timeout(120000)}).then(async r=>{
   if(!r.ok)throw Error('pose_landmarker_'+level+' download failed ('+r.status+')')
   return new Uint8Array(await r.arrayBuffer())
  })
 ])
 const files=await FilesetResolver.forVisionTasks('./wasm')
 return PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer},runningMode:'VIDEO',numPoses:1})
}
async function handDetector(){
 const [{FilesetResolver,HandLandmarker},modelAssetBuffer]=await Promise.all([
  import('./vision_bundle.mjs'),
  fetch('./hand_landmarker.task',{cache:'force-cache',signal:AbortSignal.timeout(120000)}).then(async r=>{
   if(!r.ok)throw Error('hand_landmarker download failed ('+r.status+')')
   return new Uint8Array(await r.arrayBuffer())
  })
 ])
 const files=await FilesetResolver.forVisionTasks('./wasm')
 return HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetBuffer},runningMode:'VIDEO',numHands:2})
}
export function sideTracking(video,load=detector){
 const $=id=>document.getElementById(id),canvas=$('sideBones'),ctx=canvas.getContext('2d'),target=autoTarget(),status=$('sideStatus'),metrics=$('sideJoints')
 const input=document.createElement('canvas'),paint=input.getContext('2d')
 let previous=null,sample=null,sign=0,generation=0,model,handModel,hands=[],raf,choice,stamp=0,last=-1
 function clear(){
 ctx.clearRect(0,0,canvas.width,canvas.height);metrics.textContent=''
 }
 function reset(message){
 previous=null;sample=null;sign=0;hands=[];clear();choice=null;target.clear();status.textContent=message
 }
 function stop(){
 generation++;busy=false;cancelAnimationFrame(raf);model?.close();model=null;handModel?.close();handModel=null;stamp=0;last=-1;reset('Side camera off')
 }
 function draw(){
 clear()
 const w=canvas.width,h=canvas.height,s=Math.max(12,w/48)
 if(choice){
 const b=choice.b
 if(canvas.getClientRects&&!canvas.getClientRects().length){
 status.textContent='Side tracking active'
 return
 }
 ctx.lineWidth=Math.max(1.5,s*.14);ctx.lineCap='round';ctx.strokeStyle='#63ffdb';ctx.shadowBlur=0
 for(const [i,j] of edges){
 const a=b[i],z=b[j];if(!visible(a)||!visible(z))continue
 ctx.beginPath();ctx.moveTo(a.x*w,a.y*h);ctx.lineTo(z.x*w,z.y*h);ctx.stroke()
 }
 for(const i of new Set(edges.flat())){
  const p=b[i];if(!visible(p))continue
  ctx.fillStyle='#ffffff'
  ctx.beginPath();ctx.arc(p.x*w,p.y*h,Math.max(2,s*.14),0,Math.PI*2);ctx.fill()
 }
 for(const hnd of hands){
  ctx.lineWidth=Math.max(1.2,s*.11);ctx.strokeStyle='#63ffdb'
  for(const [i,j] of handEdges){
   const a=hnd[i],z=hnd[j];if(!a||!z)continue
   ctx.beginPath();ctx.moveTo(a.x*w,a.y*h);ctx.lineTo(z.x*w,z.y*h);ctx.stroke()
  }
  for(let i=0;i<hnd.length;i++){
   const p=hnd[i];if(!p)continue
   ctx.fillStyle=handTips.has(i)?'#ff744d':'#a8fff0'
   ctx.beginPath();ctx.arc(p.x*w,p.y*h,Math.max(1.8,handTips.has(i)?s*.18:s*.1),0,Math.PI*2);ctx.fill()
  }
 }
 metrics.textContent='2D · Elbow '+joint(b,w/h,[11,13,15])+'   Knee '+joint(b,w/h,[23,25,27])+(hands.length?'   Hands '+hands.length:'')
 status.textContent='Side tracking active'
 return
 }
 }
 let busy=false
 async function frame(t){
 if(!model)return
 raf=requestAnimationFrame(frame)
 if(stamp&&t-stamp>1600){stamp=0;reset('Side feed paused. Check the camera.')}
 if(busy||video.readyState<2||!video.videoWidth||!video.videoHeight||video.currentTime===last||t-stamp<40||video.srcObject?.getVideoTracks()[0]?.muted)return
 stamp=t;last=video.currentTime
 const n=generation;busy=true
 try{
 const scale=Math.min(1,640/Math.max(video.videoWidth,video.videoHeight))
 const w=Math.round(video.videoWidth*scale),h=Math.round(video.videoHeight*scale)
 if(input.width!==w||input.height!==h){input.width=canvas.width=w;input.height=canvas.height=h;reset('Looking for side person…')}
 paint.drawImage(video,0,0,w,h)
 let result=model.detectForVideo(input,t)
 if(result.then)result=await result
 if(n!==generation)return
 let handRes=null
 if(handModel){
  try{
   handRes=handModel.detectForVideo(input,t)
   if(handRes?.then)handRes=await handRes
  }catch{}
 }
 if(n!==generation)return
 hands=handRes?.landmarks||[]
 previous=sample;sample=null
 choice=target.update(candidates(result.landmarks,w/h),t)
 if(!choice){clear();status.textContent='Looking for side person…';return}
 const points=choice.b,world=result.worldLandmarks?.[choice.id]
 const ear=points[7].visibility>points[8].visibility?points[7]:points[8]
 if(!sign&&visible(ear)&&visible(points[0])&&Math.abs(ear.x-points[0].x)*w/h>.012)
 sign=Math.sign(ear.x-points[0].x)
 sample={points,world,hands,time:t,sign}
 draw()
 }catch(e){if(n!==generation)return;stop();status.textContent='Side tracking stopped. Restart the side camera. '+e.message}finally{if(n===generation)busy=false}
 }
 async function start(){
 stop();const n=generation;status.textContent='Loading side pose & hand tracking…'
 try{
 const engine=await bounded(load===detector?()=>scanner(false,load):load,'Side tracking')
 if(n!==generation){engine.close();return}
 model=engine;raf=requestAnimationFrame(frame)
 if(load===detector){
  bounded(()=>scanner(true,handDetector),'Side hand tracking').then(h=>{
   if(n!==generation){h.close();return}
   handModel=h
  }).catch(()=>{})
 }
 }catch(e){if(n===generation)status.textContent='Side tracking unavailable. Restart the side camera. '+e.message}
 }
 return {start,stop,reset,snapshot:time=>{
 if(!sample||video.paused||video.srcObject?.getVideoTracks()[0]?.muted)return null
 return previous&&Math.abs(time-previous.time)<Math.abs(time-sample.time)?previous:sample
 }}
}

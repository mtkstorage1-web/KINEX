import {scanner} from './scan.js'
import {bounded} from './startup.js'
import {people,follow,recoveryMs} from './focus.js?v=19'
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
async function detector(){
 const {FilesetResolver,PoseLandmarker}=await import('./vision_bundle.mjs')
 const files=await FilesetResolver.forVisionTasks('./wasm')
 return PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'./pose_landmarker_lite.task'},runningMode:'VIDEO',numPoses:2})
}
export function sideTracking(video,load=detector){
 const $=id=>document.getElementById(id),canvas=$('sideBones'),ctx=canvas.getContext('2d'),bar=$('sidePeople'),ok=$('sideConfirm'),status=$('sideStatus'),metrics=$('sideJoints')
 const input=document.createElement('canvas'),paint=input.getContext('2d')
 let previous=null,sample=null,sign=0,generation=0,model,raf,choice,locked=false,list=[],stamp=0,last=-1,missing=null
 function clear(){
 ctx.clearRect(0,0,canvas.width,canvas.height);metrics.textContent=''
 }
 function reset(message){
 previous=null;sample=null;sign=0;clear();choice=null;locked=false;missing=null;list=[];bar.replaceChildren();ok.disabled=true;ok.textContent='Confirm side person';status.textContent=message
 }
 function stop(){
 generation++;busy=false;manual=false;cancelAnimationFrame(raf);model?.close();model=null;stamp=0;last=-1;reset('Side camera off')
 }
 function draw(){
 clear()
 const w=canvas.width,h=canvas.height,s=Math.max(18,w/32)
 if(locked&&choice){
 const b=choice.b
 if(canvas.getClientRects&&!canvas.getClientRects().length){
 status.textContent='Side tracking active'
 return
 }
 ctx.lineWidth=s*.18;ctx.lineCap='round';ctx.strokeStyle='#63ffdb';ctx.shadowBlur=0;ctx.shadowColor='#001b22'
 for(const [i,j] of edges){
 const a=b[i],z=b[j];if(!visible(a)||!visible(z))continue
 ctx.beginPath();ctx.moveTo(a.x*w,a.y*h);ctx.lineTo(z.x*w,z.y*h);ctx.stroke()
 }
 ctx.fillStyle='#fff'
 for(const i of new Set(edges.flat())){let p=b[i];if(visible(p)){ctx.beginPath();ctx.arc(p.x*w,p.y*h,s*.15,0,Math.PI*2);ctx.fill()}}
 ctx.shadowBlur=0
 metrics.textContent='2D · Elbow '+joint(b,w/h,[11,13,15])+'   Knee '+joint(b,w/h,[23,25,27])
 status.textContent='Side tracking active'
 return
 }
 if(bar.children.length!==list.length){
 bar.replaceChildren()
 list.forEach((_,i)=>{let b=document.createElement('button');b.textContent='Person '+(i+1);b.onclick=()=>{choice=list[i];draw()};bar.append(b)})
 }
 list.forEach((p,i)=>{
 const x=p.left*w,y=p.top*h
 ctx.strokeStyle=ctx.fillStyle=p===choice?'#68ffcf':'#fff';ctx.lineWidth=3
 ctx.strokeRect(x,y,(p.right-p.left)*w,(p.bottom-p.top)*h);ctx.fillRect(x,y,s,s)
 ctx.fillStyle='#082628';ctx.font='bold '+s*.75+'px Arial';ctx.fillText(i+1,x+s*.22,y+s*.8)
 bar.children[i].setAttribute('aria-pressed',String(p===choice))
 })
 status.textContent=choice?'Check the highlighted person.':list.length?'Choose the same person as the main camera.':'Step into the side view with your torso visible.'
 ok.disabled=!choice
 }
 ok.onclick=()=>{
 if(locked){manual=true;reset('Select a side person again.');return}
 if(!choice||performance.now()-stamp>1200)return
 manual=false;locked=true;bar.replaceChildren();ok.textContent='Change side person';draw()
 }
 canvas.onclick=e=>{
 if(locked)return
 const r=canvas.getBoundingClientRect(),z=Math.min(r.width/canvas.width,r.height/canvas.height)
 const x=(e.clientX-r.left-r.width/2)/(canvas.width*z)+.5,y=(e.clientY-r.top-r.height/2)/(canvas.height*z)+.5
 choice=list.filter(p=>x>=p.left&&x<=p.right&&y>=p.top&&y<=p.bottom).sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0];draw()
 }
 let manual=false,busy=false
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
 if(input.width!==w||input.height!==h){input.width=canvas.width=w;input.height=canvas.height=h;reset('Choose side person')}
 paint.drawImage(video,0,0,w,h)
 let result=model.detectForVideo(input,t)
 if(result.then)result=await result
 if(n!==generation)return
 previous=sample;sample=null
 list=candidates(result.landmarks,w/h).sort((a,b)=>a.x-b.x)
 if(!manual&&list.length===1){
 choice=list[0];missing=null
 if(!locked){locked=true;bar.replaceChildren();ok.disabled=false;ok.textContent='Change side person'}
 }
 if(choice){
 const next=follow(choice,list)
 if(locked&&(!next||missing!==null&&t-missing>recoveryMs)){
 missing??=t;clear();status.textContent='Reacquiring side person…'
 if(list.length>1||t-missing>recoveryMs)reset('Looking for side person…')
 return
 }
 choice=next;missing=null
 if(locked&&choice){
 const points=choice.b,world=result.worldLandmarks?.[choice.id]
 const ear=points[7].visibility>points[8].visibility?points[7]:points[8]
 if(!sign&&visible(ear)&&visible(points[0])&&Math.abs(ear.x-points[0].x)*w/h>.012)
 sign=Math.sign(ear.x-points[0].x)
 sample={points,world,time:t,sign}
 }
 }
 draw()
 }catch(e){if(n!==generation)return;stop();status.textContent='Side tracking stopped. Restart the side camera. '+e.message}finally{if(n===generation)busy=false}
 }
 async function start(){
 stop();const n=generation;status.textContent='Loading side pose tracking…'
 try{
 const engine=await bounded(load===detector?()=>scanner(false,load):load,'Side tracking')
 if(n!==generation){engine.close();return}
 model=engine;raf=requestAnimationFrame(frame)
 }catch(e){if(n===generation)status.textContent='Side tracking unavailable. Restart the side camera. '+e.message}
 }
 return {start,stop,reset,snapshot:time=>{
 if(!locked||!sample||video.paused||video.srcObject?.getVideoTracks()[0]?.muted)return null
 return previous&&Math.abs(time-previous.time)<Math.abs(time-sample.time)?previous:sample
 }}
}

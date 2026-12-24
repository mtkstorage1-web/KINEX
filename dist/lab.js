import {boxing} from './boxing.js?v=24'
import {trainer} from './patterns.js'
const learn=trainer()
import {scanner} from './scan.js?v=23'
import {bounded} from './startup.js?v=17'
import {fuse} from './fusion.js?v=21'
import {dashboard} from './devices.js'
import {rigControls} from './rig.js?v=23'
import {selection} from './focus.js?v=21'
import {cameraPicker} from './cameras.js'
import {motion,advance,plus} from './throw.js'
import {sports} from './sports.js?v=9'
let game
const $=s=>document.querySelector(s),el=s=>$('#'+s),v=el('raw'),framed=el('framed'),a=el('view'),c=a.getContext('2d'),dialog=$('dialog'),mint='#83f6d6',orange='#ff7146'
let live=false,stream,pose,hand,loading,body=[],hands=[],W,H,X,Y,sx,sy,stamp=0,last=-1,fps=0,trial=0,m=0,origin,session,logs=[],nextSample,trail=[],hist=[],armed=false,count=0,tgt,start,wait,neutral,grab,box,low,high,prev,velocity,steady,dx,dy,roll,progress,notice=0,imu={},angle0,scale0
const modes=['Body','Hands','Reach','Reaction','Balance','Grab']
const tips=['Bend both elbows below 80° and extend past 145° to count a curl.','Point to trace a path. Spread two fingers to measure their angle or pinch to check the gap.','Move either index fingertip into the ring. Pull back before the next reach.','Keep your hands visible. Touch the target with your index finger as soon as it appears.','Face forward. Hold your hips steady for one second to set center, then stay inside the band.','Pinch to pick up. Swing toward the ring and open your fingers mid-swing to throw. Release slowly to place.']
const icons=['M12 7v8m-8-6 8 2 8-2M7 22l5-7 5 7M10 4a2 2 0 1 0 4 0a2 2 0 1 0-4 0','M7 14V5a1.5 1.5 0 0 1 3 0v7-9a1.5 1.5 0 0 1 3 0v9-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8q0 6-6 6h-2q-3 0-5-4l-3-5q0-3 4 1','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0','M10 2h4m-2 0v3m0 4v5l3 1M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0','M2 17h20M9 21l3-4 3 4M12 3v10M5 9h14','M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10']
function icon(path){return '<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>'}
for(let [id,d] of Object.entries({go:'M2 5h14v14H2ZM16 10l6-4v12l-6-4',mirror:'M12 2v20M8 6 2 18h6ZM16 6l6 12h-6Z',bones:icons[0],feed:'M2 5h20v14H2ZM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',settings:'M3 7h5m4 0h9M3 17h10m4 0h4M8 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0'}))el(id).insertAdjacentHTML('afterbegin',icon(d))
modes.push('Canvas')
icons.push('M4 16 16 4l4 4L8 20H4ZM13 7l4 4')
tips.push('Start the camera and pinch thumb and index finger to make a mark. Release to move. You can also drag with a mouse or touch.')
let tool='pointer',color=mint,brush=6,rubber=48,ops=[],future=[],stroke=null,pressed=false,mouse=null,hover=null,handPos=null,down=false,until=0,dirty=true
const ink=document.createElement('canvas'),ctx=ink.getContext('2d')
let rig,rigLoad,pose3=[],digits=[],pov=false,upperBody=false,avatarStamp=-1,az=0,pitch=0,dragCam
modes.push('Avatar')
tips.push('Your camera drives the 3D character. Raise an arm, bend your knees or open your hand to see it move.')
icons.push('M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M7 5l9 5')
modes.push('Sports')
tips.push('')
icons.push('M6 3h12v5a6 6 0 1 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 2v7m-5 0h10')
const coach=sports(()=>live,()=>el('go').click(),()=>on('mirror'))
const ring=boxing()
modes.push('Boxing')
tips.push('Shadowbox with room around you. Start with hands near your cheeks, then return to guard between moves. No contact needed.')
icons.push('M5 15 3 9l2-5 5-2 8 2 3 6-3 5v6H6v-6ZM6 15h12M9 3v6')
modes.forEach((n,i)=>{let b=document.createElement('button');b.innerHTML=icon(icons[i])+n;b.onclick=()=>{m=i;reset()};$('nav').append(b)})
function reset(all=false){
document.body.classList.toggle('boxing',m===9)
ring.reset()
rig?.setBoxing(m===9)
if(m===9)loadAvatar()
document.body.classList.toggle('training',m===8)
if(m===8){if(framed.parentElement!==el('sportCam'))el('sportCam').append(framed);framed.style.visibility='visible'}else{if(framed.parentElement!==el('stage'))el('stage').insertBefore(framed,a);framed.style.visibility=el('feed').getAttribute('aria-pressed')==='true'?'visible':'hidden'}
coach.activate(m===8)

document.body.classList.toggle('avatar',m===7)
el('feed').title=m===7?'Camera inset':'Video'
el('feed').querySelector('span').textContent=el('feed').title
avatarStamp=-1;rig?.clear()
if(m===7){report(false,false,0);if(live)loadAvatar()}
game={cool:0,flight:null,launch:null,path:[],throws:0,power:0,acc:0};
document.body.classList.toggle('inkMode',m===6);stroke=null;pressed=down=false;handPos=mouse=hover=null;dirty=true;c.clearRect(0,0,a.width,a.height);origin=performance.now();if(all){logs=[];session=origin}
nextSample=origin;trail=[];hist=[];low=Infinity;high=-Infinity;count=steady=notice=progress=0;armed=grab=false;angle0=neutral=prev=tgt=velocity=start=undefined;box=[.32,.48];roll=.5;scale0=1;wait=origin+1500
el('heading').textContent=modes[m]+' metrics';el('tip').textContent=tips[m];el('msg').textContent='';el('metrics').innerHTML='';el('summary').textContent='Waiting for tracking data';[...$('nav').children].forEach((b,i)=>b.className=modes.indexOf(b.textContent.trim())===m?'sel':'');if(!live&&!stream)idle()}
for(const index of [7,8,9])$('nav').prepend([...$('nav').children].find(button=>button.textContent===modes[index]))
reset(true)
el('reset').onclick=()=>reset(true)
const on=id=>el(id).getAttribute('aria-pressed')==='true'
const focus=selection(framed,()=>on('mirror'),paused=>{
 coach.pause(paused)
 if(!paused)return
 body=[];pose3=[];hands=[];digits=[];rig?.clear();trail=[];grab=false;neutral=prev=undefined;lift();handPos=null;game.flight=null;game.path=[]
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
})
for(let id of ['mirror','bones','feed'])el(id).onclick=()=>el(id).setAttribute('aria-pressed',!on(id))
el('settings').onclick=()=>dialog.showModal();el('closeBtn').onclick=()=>dialog.close()
el('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await el('stage').requestFullscreen()}catch{el('err').textContent='Fullscreen is unavailable in this browser.'}}
let handLoad,handError=false
const quality=el('quality')
try{
 const saved=localStorage.getItem('kinex.quality')
 if(['lite','full','heavy'].includes(saved))quality.value=saved
}catch{}
function loadPose(level){
 return bounded(()=>scanner(false,()=>detector(false,level),level),'Body tracking').then(engine=>{engine.level=level;return engine})
}
quality.onchange=async()=>{
 const level=quality.value,note=el('qualityNote'),old=pose
 quality.disabled=true
 note.textContent='Loading '+level+'…'
 try{
 const engine=await loadPose(level)
 pose=engine;loading=Promise.resolve(engine)
 // Let a scan already running on the previous worker finish.
 function releaseOld(){if(scanning)setTimeout(releaseOld,10);else old?.close()}
 if(old)releaseOld()
 try{localStorage.setItem('kinex.quality',level)}catch{}
 note.textContent='Front: '+level+' · Side: full'
 }catch(e){quality.value=old?.level||'full';note.textContent='Could not switch trackers. '+e.message}
 finally{quality.disabled=false}
}
async function detector(hands,level='full'){
 const model=hands?'hand_landmarker':'pose_landmarker_'+level
 const [{files,HandLandmarker,PoseLandmarker},modelAssetBuffer]=await Promise.all([
 import('./vision_bundle.mjs').then(async({FilesetResolver,HandLandmarker,PoseLandmarker})=>{
 const files=await FilesetResolver.forVisionTasks('./wasm')
 if(!hands&&!document.getElementById('wasmPreload')){
 const link=document.createElement('link')
 Object.assign(link,{id:'wasmPreload',rel:'preload',as:'fetch',crossOrigin:'anonymous',href:files.wasmBinaryPath})
 document.head.append(link)
 }
 return {files,HandLandmarker,PoseLandmarker}
 }),
 fetch('./'+model+'.task',{cache:'force-cache',signal:AbortSignal.timeout(120000)}).then(async response=>{
 if(!response.ok)throw Error(model+' download failed ('+response.status+')')
 return new Uint8Array(await response.arrayBuffer())
 })
 ])
 const config={baseOptions:{modelAssetBuffer},runningMode:'VIDEO'}
 if(!hands&&stream)el('status').textContent='Starting tracking engine…'
 return hands?HandLandmarker.createFromOptions(files,{...config,numHands:2}):
 PoseLandmarker.createFromOptions(files,{...config,numPoses:1})
}
function startHands(){
 if(hand||handLoad)return
 handError=false
 handLoad=bounded(()=>scanner(true,()=>detector(true)),'Hand tracking').then(value=>{hand=value})
 .catch(e=>{handError=true;console.warn(e)})
 .finally(()=>{handLoad=null})
}
function beginTracking(){
 el('stats').textContent='FINDING PERSON'
 el('status').textContent='Step into view · Single-person tracking is automatic'
 focus.clear();handFrame=null
 startHands()
}
function idle(title='Connect your camera',help='Allow camera access to see yourself and track movement.'){
el('gate').hidden=false;el('start').textContent='Enable camera';el('promptText').textContent=title;el('help').textContent=help;el('label').textContent='Start camera'
el('mode').textContent='OFFLINE';el('stats').textContent='CAMERA OFF';el('status').textContent='Camera off · No recording'
el('time').textContent='00:00';el('chartName').textContent='Movement';el('plot').getContext('2d').clearRect(0,0,560,170);el('summary').textContent=logs.length?'Session stopped. Export before starting again.':'Your measurements will appear here when tracking starts.';el('exportBtn').disabled=!logs.length
el('metrics').innerHTML='<div><small>Body</small><b>—</b></div><div><small>Hands</small><b>—</b></div>'}
const scope=dashboard()
const hardware=rigControls(()=>stream,data=>{imu=data;scope(data)},connect)
function stop(){trial++;hardware.stopSide();el('frontFeed').srcObject=null;focus.clear();coach.pause(false);live=false;stream?.getTracks().forEach(t=>t.stop());stream=null;picker.show();pose3=[];digits=[];v.srcObject=null;body=[];hands=[];last=-1;fps=0;c.clearRect(0,0,a.width,a.height);el('stage').classList.remove('live','expanded');if(document.fullscreenElement)document.exitFullscreen();reset();idle()}
window.addEventListener('pagehide',stop)
el('full').onclick=async()=>{let e=el('stage');if(e.classList.contains('expanded')){e.classList.remove('expanded');return}try{if(document.fullscreenElement)await document.exitFullscreen();else await e.requestFullscreen()}catch{e.classList.add('expanded')}}
el('start').onclick=()=>el('go').click()
const release=s=>s?.getTracks().forEach(t=>t.stop())
const picker=cameraPicker({current:()=>stream,connect,release})
function ended(s){
 if(stream===s){stop();el('err').textContent='Camera disconnected. Reconnect it and choose Setup → Refresh.'}
}
async function connect(dev){
 if(hardware.isSide(dev))throw Error('Stop the side view before using that camera as the main camera.')
 const old=stream,id=++trial
 el('err').textContent=''
 if(!old){el('label').textContent=el('start').textContent='Cancel';el('promptText').textContent='Opening camera…';el('help').textContent='Choose Allow in your browser’s camera prompt.';el('status').textContent='Waiting for camera permission…'}
 let s,started=false
 try{
 if(!navigator.mediaDevices?.getUserMedia)throw Error('Open KINEX in a secure browser tab.')
 s=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30},...(dev?{deviceId:{exact:dev}}:{facingMode:'user'})},audio:false})
 if(id!==trial){release(s);throw Error('Connection cancelled.')}
 const tr=s.getVideoTracks()[0]
 if(dev&&tr.getSettings?.().deviceId&&tr.getSettings().deviceId!==dev)throw Error('The browser selected a different camera. Refresh and try again.')
 v.srcObject=s;v.muted=true;await v.play()
 if(id!==trial||tr.readyState==='ended')throw Error('Camera disconnected while opening.')
 if(old)hardware.stopSide()
 stream=s;started=true;el('frontFeed').srcObject=s;hardware.refresh();tr.onended=()=>ended(s);picker.watch(s)
 release(old)
 body=[];hands=[];digits=[];pose3=[];stamp=0;last=-1;fps=0;neutral=undefined;trail=[];handPos=null;grab=false;rig?.clear()
 el('gate').hidden=true;el('stage').classList.add('live');el('label').textContent='Stop camera';el('mode').textContent='LIVE';el('stats').textContent='LOADING BODY';el('status').textContent='Downloading body model…'
 el('feed').setAttribute('aria-pressed','true');framed.style.visibility='visible'
 if(old&&live){beginTracking();return}
 if(!loading){
 quality.disabled=true
 loading=loadPose(quality.value).catch(e=>{loading=null;throw e}).finally(()=>{quality.disabled=false})
 }
 pose=await loading;if(id!==trial)return
 live=true;reset(true);beginTracking()
 }catch(e){
 if(!started)release(s)
 if(id!==trial)throw Error('Connection cancelled.')
 if(started&&v.readyState>=2){document.body.classList.remove('avatar');el('stats').textContent='VIDEO ONLY';el('status').textContent='Camera on · Tracking unavailable';el('err').textContent='Tracking could not load. Stop and restart the camera to retry. '+e.message;return}
 let reason=({NotAllowedError:'Allow camera access in browser settings.',NotReadableError:'Close other camera apps. If necessary, stop the current camera before switching.',NotFoundError:'Camera not found. Connect your iPhone and refresh the list.',OverconstrainedError:'Selected camera unavailable. Refresh and select it again.'})[e.name]||e.message
 if(old&&old.getVideoTracks()[0].readyState==='live'){
 v.srcObject=old;await v.play().catch(()=>{});picker.watch(old)
 }else{stop();idle('Camera unavailable',reason)}
 el('err').textContent=reason
 throw Error(reason)
 }
}
el('go').onclick=async()=>{
 if(stream||el('label').textContent==='Cancel'){stop();return}
 try{await connect(el('cam').value)}catch{}
}
idle()
navigator.permissions?.query({name:'camera'}).then(r=>{if(location.hash!=='#devices'&&r.state==='granted'&&!trial&&document.visibilityState==='visible')el('go').click()}).catch(()=>{})
const fingers=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]],limbs=[[11,12,24,23,11,13,15],[12,14,16],[23,25,27,29,31,27],[24,26,28,30,32,28]]
function line(ps,color,w=2){if(ps.some(p=>!p))return;c.beginPath();for(let p of ps)c.lineTo(p[0],p[1]);c.lineWidth=w;c.strokeStyle=color;c.stroke()}
function dot([x,y],r,color,ring=0){c.beginPath();c.arc(x,y,r,0,7);if(ring){c.strokeStyle=color;c.lineWidth=ring;c.stroke()}else{c.fillStyle=color;c.fill()}}
function tag([x,y],s,color=mint){c.font='bold 13px monospace';let w=c.measureText(s).width+20;x=Math.max(w/2+2,Math.min(W-w/2-2,x));y=Math.min(H-16,Math.max(16,y));c.fillStyle='#0b1d20e8';c.beginPath();c.roundRect(x-w/2,y-14,w,28,7);c.fill();c.textAlign='center';c.fillStyle=color;c.fillText(s,x,y+5)}
const D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),A=(a,b,d)=>a&&b&&d?Math.round(Math.acos(Math.max(-1,Math.min(1,((a[0]-b[0])*(d[0]-b[0])+(a[1]-b[1])*(d[1]-b[1]))/(D(a,b)*D(d,b)||1))))*180/Math.PI):null
function draw(ps,links,color,r){if(!on('bones'))return
let seen=new Set;for(let chain of links)for(let i=1;i<chain.length;i++){let u=ps[chain[i-1]],b=ps[chain[i]];if(u&&b){line([u,b],'#08262c77',4);line([u,b],color,1.8);seen.add(u);seen.add(b)}}for(let p of seen){dot(p,r+1,'#112828');dot(p,r,color);dot(p,1.5,'white')}}
function cube([x,y],r,b){let p=[];for(let z of [-1,1])for(let u of [-1,1])for(let v of [-1,1]){let X=u*Math.cos(b)+z*Math.sin(b),Z=z*Math.cos(b)-u*Math.sin(b);p.push([x+X*r,y+(v*.84+Z*.47)*r])}
for(let i=0;i<8;i++)for(let j of [1,2,4])if(!(i&j))line([p[i],p[i+j]],grab?orange:mint,2.5);p.forEach(v=>dot(v,3,'white'))}
function track(B,hs,t){
let M=[],msg='',summary='',num,unit='',chart='',deg=n=>n==null?'—':n+'°',dt=Math.min(.12,(t-(prev?.t||t))/1000)
let f=hs.map(h=>({h,p:h[8],ratio:D(h[4],h[8])/Math.max(1,D(h[0],h[9]))})).sort((a,b)=>(b.p[0]-a.p[0])*Number(el('side').value))
if(m!==1&&m!==5)draw(B,limbs,mint,5)
if(m!==4)for(let h of hs){draw(h,fingers,mint,m===1?3:2);if(on('bones'))for(let j of [4,8,12,16,20])dot(h[j],m===1?5:3,orange)}
let p=f[0]?.p
if(m===0){
if(on('bones'))for(let [i,name] of [[11,'Shoulders'],[23,'Hips']]){
let a=B[i],b=B[i+1];if(!a||!b)continue
let x=(a[0]+b[0])/2,y=(a[1]+b[1])/2
let tilt=Math.round(Math.atan2(Math.abs(a[1]-b[1]),Math.abs(a[0]-b[0]))*180/Math.PI)
c.setLineDash([4,5]);line([[x-70,y],[x+70,y]],'#ffffff99',1);c.setLineDash([])
if(W>480)tag([x,y+(i===11?-20:20)],name+' '+tilt+'°')
}
let [L,R]=[0,1].map(i=>A(B[11+i],B[13+i],B[15+i]))
if(L!=null&&R!=null){num=Math.round((L+R)/2);low=Math.min(low,num);high=Math.max(high,num);if(Math.max(L,R)<80)armed=true;if(armed&&Math.min(L,R)>145){count++;armed=false}
if(on('bones'))for(let i of [0,1]){let [x,y]=B[13+i];dot([x,y],11,orange,2);tag([x,y+35],deg(i?R:L),'#ffab86')}
}else {msg='Keep both arms visible';armed=false}
chart='Mean elbow angle';M=['Left elbow',deg(L),'Right elbow',deg(R),'Difference',num==null?'—':deg(Math.abs(L-R)),'Curl reps',count]
summary=high<0?'Show both shoulders, elbows and wrists.':'Mean angle range '+low+'° – '+high+'°. '+(armed?'Extend both arms to finish.':'Bend both elbows to begin.')
}else if(m===1){
let h=f[0]?.h,r=f[0]?.ratio;num=h?Math.round(D(h[4],h[8])):undefined;chart='Pinch gap · px'
if(h){line([h[4],p],orange,2);tag([p[0],p[1]-31],num+' px');if(r<.31&&!armed){count++;armed=true}if(r>.5)armed=false
let gap=A(h[8],h[0],h[12]);M=['Pinch gap',num+' px','Finger spread',deg(gap),'Index joint',deg(A(h[5],h[6],h[7])),'Pinches',count]
if(!live||stamp===t){velocity=prev?.measured?Math.round(D(p,prev.measured)/Math.max(.001,(t-prev.measuredAt)/1000)):0}

if(trail.length>5){let total=trail.slice(1).reduce((s,u,i)=>s+D(u,trail[i]),0);if(total>12)msg='Path efficiency '+Math.round(100*D(trail[0],trail.at(-1))/total)+'%'}
summary=(armed?'Pinched':'Open pinch')+' · Index speed '+(velocity||0)+' px/s. Distances use screen pixels.';if(gap>18)line([h[8],h[12]],mint)
}else {msg='Show a hand to the camera';summary='Bring a hand closer to the lens.';armed=false}
}else if(m===4){
let hip=B[23]&&B[24]?(B[23][0]+B[24][0])/2:null
chart='Hip offset · % width'
if(hip!=null){if(neutral==null)neutral=hip
if(t-origin<1000)neutral=.9*neutral+.1*hip
num=Math.round(1000*(hip-neutral)/W)/10;let ok=Math.abs(num)<=4
c.fillStyle='#65ffcf24';c.fillRect(neutral-.04*W,0,.08*W,H);line([[neutral,0],[neutral,H]],mint,1);dot([hip,(B[23][1]+B[24][1])/2],10,ok?mint:orange)
if(t-origin>1000&&ok)steady+=dt;msg=t-origin<1000?'Setting center…':ok?'Centered':num>0?'Right of center':'Left of center'
}else msg='Keep both hips visible'
M=['Offset',num==null?'—':num+'%','In band',steady.toFixed(1)+' s','Band','±4%','Center',neutral==null?'—':'Set'];summary='Tracks side-to-side hip movement in the image. Reset to set a new center.'
}else{
let sz=Math.min(sx,sy),r=Math.max(20,sz*.064),points=f.map(u=>u.p);chart='Time per hit · ms'

if(m===5){
const g=game, dest=[X+sx*.74,Y+sy*.54],pad=r*1.2*scale0
const bounds=[[X+pad,X+sx-pad],[Y+pad,Y+sy-pad]]
const clamp=p=>p.map((n,i)=>Math.max(bounds[i][0],Math.min(bounds[i][1],n)))
let pos=clamp([X+box[0]*sx,Y+box[1]*sy])
function hit(){count++;notice=t;g.flight=null;g.path=[];pos=[X+sx*.32,Y+sy*.48];g.cool=t+380}
dot(dest,r*1.6,'#ff784027');dot(dest,r*1.6,orange,3);dot(dest,r*.34,orange,2)
if(g.flight){
 g.flight.p=pos
 let result=advance(g.flight,dt,bounds,sz*2.65,dest,r*1.6)
 pos=g.flight.p;roll+=g.flight.v[0]*dt*4/sz
 g.path.push(pos);if(g.path.length>14)g.path.shift()
 if(result==='hit')hit()
 if(result==='rest'){g.flight=null;g.path=[]}
}
if(stamp===t){
 for(let u of f)u.palm=[0,1].map(i=>(u.h[0][i]+u.h[5][i]+u.h[9][i]+u.h[17][i])/4)
 if(!grab&&t>g.cool){
 let u=f.find(u=>D(u.p,pos)<r*1.9*scale0&&u.ratio<.34)
 if(u){grab=true;g.flight=null;g.path=[];g.samples=[];g.last=u.palm;g.hold=t;g.suppress=0;g.extra=0
 let wrist=[15,16].filter(n=>B[n]&&D(B[n],u.h[0])<sz*.13).sort((a,b)=>D(B[a],u.h[0])-D(B[b],u.h[0]))[0]
 g.glove=wrist===15?'left_hand':wrist===16?'right_hand':null}
 }
 if(grab){
 let u=f.slice().sort((a,b)=>D(a.palm,g.last)-D(b.palm,g.last))[0]
 if(!u||D(u.palm,g.last)>sz*.4||t-g.hold>230){
 if(t-g.hold>145){grab=false;g.cool=t+100;angle0=null;g.launch=null}
 }else{
 g.last=u.palm;g.hold=t
 g.samples.push({p:u.palm,t});g.samples=g.samples.filter(s=>t-s.t<300)
 let node=imu[g.glove]
 g.extra=Math.max(g.extra*.67,node?.impulse||0)
 let state=motion(g.samples,sz,g.extra)
 if(u.ratio<.55){
 pos=clamp(u.p)
 let other=f.find(z=>z!==u&&z.ratio<.32)
 if(other){let d=D(u.p,other.p);angle0??=Math.max(d,1)/scale0;scale0=Math.max(.5,Math.min(1.7,d/angle0));roll=Math.atan2(other.p[1]-u.p[1],other.p[0]-u.p[0]);g.suppress=t+220}else angle0=null
 if(state.power)g.launch={...state,t}
 }else{
 grab=false;angle0=null;g.cool=t+175
 let shot=state.power?state:g.launch&&t-g.launch.t<85?g.launch:null
 if(D(pos,dest)<r*1.6)hit()
 else if(shot&&t>g.suppress){
 g.flight={p:pos,v:shot.v};g.throws++;g.power=shot.power;g.acc=shot.acc;g.assist=g.extra>.1
 }
 g.launch=null
 }
 }}
}
if(grab&&t-g.hold>250){grab=false;g.launch=null;angle0=null}
box=[(pos[0]-X)/sx,(pos[1]-Y)/sy]
g.path.forEach((q,i)=>dot(q,1+i*.27,'rgba(131,246,214,'+(i+1)/19+')'))
if(grab&&g.launch&&t-g.launch.t<85&&t>g.suppress){
 for(let j=1;j<=7;j++){let h=j*.032,q=plus(pos,g.launch.v,h);q[1]+=1.325*sz*h*h;if(q[0]>X&&q[0]<X+sx&&q[1]>Y&&q[1]<Y+sy)dot(q,3,'white')}
}
cube(pos,r*.81*scale0,roll)
msg=grab?'Flick and release to throw':g.flight?'In flight':'Pinch the cube to pick it up'
let current=grab?(g.launch&&t-g.launch.t<85?g.launch.power:0):g.power
num=Math.round(current*100);chart='Throw power · %'
M=['Targets hit',count,'Throws',g.throws,'Power',num+'%','Grip',grab?'Held':g.flight?'Flying':'Free']
summary=g.throws?'Last throw · '+Math.round(g.acc)+' px/s² acceleration'+(g.assist?' · Glove assisted':' · Camera estimate'):'Throw through the ring or place the cube inside. Two pinches resize and rotate it.'
}else{
if(!tgt&&t>=wait&&(live?f.length:true)){let choices=Array.from({length:8},()=>[.19+.62*Math.random(),.25+.47*Math.random()]);tgt=choices.find(([x,y])=>points.every(p=>D(p,[X+x*sx,Y+y*sy])>r*2))||choices[0];start=t}
if(tgt){let center=[X+tgt[0]*sx,Y+tgt[1]*sy];dot(center,r,'#ff714646');dot(center,r,orange,3);dot(center,5,'white')
if(points.some(p=>D(center,p)<r)){velocity=Math.round(t-start);low=Math.min(low,velocity);count++;notice=t;tgt=null;wait=t+(m===3?900+Math.random()*2100:420)}}else msg=m===3?'Get ready…':'Next target…'
if(!f.length&&live){msg='Show your index finger';tgt=null;wait=t+500}
num=velocity;M=['Hits',count,'Last',num==null?'—':num+' ms','Best',low===Infinity?'—':low+' ms','Hands',hs.length];summary+='Time includes the reach and camera processing delay.'}
points.forEach(q=>dot(q,10,mint,2));if(notice&&t-notice<400)msg='✓  '+count}
if(p&&m!==0&&m!==4){trail.push(p);trail=trail.slice(-14);trail.forEach((q,i)=>{if(i&&D(q,trail[i-1])<W*.2)line([trail[i-1],q],'rgba(131,246,214,'+i/17+')',2)});dot(p,6,orange);dot(p,12,'white',1)}else trail=[]
prev={p,t,measured:(!live||stamp===t)?p:prev?.measured,measuredAt:(!live||stamp===t)?t:prev?.measuredAt};el('msg').textContent=msg
if(t<nextSample)return;nextSample=t+100
el('summary').textContent=summary;el('chartName').textContent=chart;el('metrics').innerHTML=M.map((s,i)=>i%2?'':'<div><small>'+s+'</small><b>'+M[i+1]+'</b></div>').join('')
hist.push([t,num]);hist=hist.filter(x=>t-x[0]<=10000)
if(live&&M.length)logs.push([Math.round(t-session),modes[m],...M,...['left_hand','right_hand','waist','left_ankle','right_ankle'].map(id=>imu[id]?.speed??'')])
let g=el('plot').getContext('2d');g.clearRect(0,0,560,170);let vs=hist.map(h=>h[1]).filter(Number.isFinite),max=Math.max(1,...vs),min=Math.min(0,...vs)
g.fillStyle='#e3eae7';for(let y of [12,82,153])g.fillRect(0,y,560,2)
g.strokeStyle='#ec562c';g.lineWidth=4;g.beginPath();let moved=false;for(let [at,n] of hist){if(!Number.isFinite(n)){moved=false;continue}g[moved?'lineTo':'moveTo'](558-(t-at)*.055,153-140*(n-min)/(max-min));moved=true}g.stroke()
let sec=Math.floor((t-origin)/1000);el('time').textContent=[Math.floor(sec/60),sec%60].map(n=>String(n).padStart(2,'0')).join(':')
el('exportBtn').disabled=!logs.length}
el('exportBtn').onclick=()=>{let link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['elapsed_ms,mode,label1,value1,label2,value2,label3,value3,label4,value4,left_hand_dps,right_hand_dps,waist_dps,left_ankle_dps,right_ankle_dps\n'+logs.map(r=>r.join(',')).join('\n')],{type:'text/csv'}));link.download='kinex-session.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}
el('mirror').onclick=()=>{el('mirror').setAttribute('aria-pressed',!on('mirror'));framed.style.transform=on('mirror')?'scaleX(-1)':'none';reset()}
function smooth(last,now){return now.map((p,i)=>{let q=last[i];if(!q||Math.abs(q.x-p.x)>.12)return p;return {...p,x:.65*p.x+.35*q.x,y:.65*p.y+.35*q.y}})}
let scanning=false,handBusy=false,handTime=-100,handFrame
async function scanFront(t,id){
try{
 if(!focus.copy(v))return
 if(m!==8&&m!==9&&hand&&!handBusy&&t-handTime>=65){
 handBusy=true;handTime=t
 Promise.resolve(hand.detectForVideo(framed,t)).then(result=>{
 if(id===trial)handFrame={result,time:t}
 }).catch(e=>{handError=true;hand?.close();hand=null;console.warn(e)}).finally(()=>{handBusy=false})
 }
 const res=await pose.detectForVideo(framed,t)
 if(id!==trial||!live)return
 fps=.8*fps+.2*1000/Math.max(1,t-stamp);stamp=t
 const target=focus.update(res.landmarks,t)
 if(!target){
 el('stats').textContent='FINDING PERSON'
 el('status').textContent='Return to camera view'
 return
 }
 const hr=m===8||m===9||!handFrame||t-handFrame.time>160?{landmarks:[]}:handFrame.result,keep=target.handIds(hr.landmarks)
 pose3=res.worldLandmarks?.[target.id]||[]
 digits=keep.map(i=>hr.worldLandmarks?.[i])
 body=smooth(body,res.landmarks[target.id])
 hands=keep.map((j,i)=>smooth(hands[i]||[],hr.landmarks[j]))
}catch(e){if(id===trial){stop();el('err').textContent=e.message}return}finally{scanning=false}
if(m!==7)el('stats').textContent=Math.round(fps)+' FPS';el('status').textContent=(body.length?'Body detected':'Body out of view')+(hand?' · '+hands.length+' hands · '+hands.length*21+' hand landmarks':handError?' · Hands unavailable · Restart camera to retry':' · Starting hands…')}

function frame(t){
if(m===7)el('sideSetup').hidden=el('angles').hidden
requestAnimationFrame(frame);W=m===8?el('arena').clientWidth:a.clientWidth;H=m===8?el('arena').clientHeight:a.clientHeight;if(!W||!H){if(!live)return;W=1280;H=720}
if(a.width!==W||a.height!==H){a.width=W;a.height=H}
if(m===9){
 const sample=live&&focus.ready&&pose3.length===33&&t-stamp<260?
 {...fuse(pose3,body,hardware.sidePose(stamp),stamp,el('profileFacing').value),time:stamp}:null
 ring.tick(t,rig,W,H,sample)
 }
 if(!live){if(stream&&v.readyState>=2)focus.copy(v);if(m===8)coach.tick(t,[],[],0);if(m===6)paint([],t);return}
if(m!==7)c.clearRect(0,0,W,H)
focus.stale(t);if(v.readyState<2||v.srcObject!==stream||stream?.getVideoTracks()[0]?.muted)return
if(!scanning&&v.currentTime!==last&&t-stamp>=32){
 last=v.currentTime;scanning=true;scanFront(t,trial)
}
if(m===9||!focus.ready||!body.length)return
let z=Math.min(W/framed.width,H/framed.height);sx=framed.width*z;sy=framed.height*z;X=(W-sx)/2;Y=(H-sy)/2
let pt=p=>[X+(on('mirror')?1-p.x:p.x)*sx,Y+p.y*sy]
if(m===8){coach.tick(t,pose3,body,stamp);return}
if(m===7){showAvatar(t);return}
if(m===6){paint(t-stamp<250?hands.map(h=>h.map(pt)):[],t);return}
track(body.map(p=>p.visibility<.55?null:pt(p)),hands.map(h=>h.map(pt)),t)}
requestAnimationFrame(frame)

el('feed').onclick=()=>{el('feed').setAttribute('aria-pressed',!on('feed'));framed.style.visibility=on('feed')?'visible':'hidden'}
function lift(){stroke=null;pressed=false;down=false}
function setTool(id){
lift();tool=id;until=performance.now()+250
for(let i of ['pointer','pen','eraser'])el(i).setAttribute('aria-pressed',i===id)
el('toolHint').textContent=id==='pointer'?'Move your index finger to point without leaving marks.':id==='pen'?'Pinch to draw. Open your fingers to lift the pen.':'Pinch and sweep over the ink to erase it.'
let e=id==='eraser'
el('sizeLabel').textContent=e?'Eraser size':'Brush size';el('size').max=e?125:32;el('size').min=e?12:2;el('size').value=e?rubber:brush;el('sizeValue').textContent=el('size').value+' px'
a.style.cursor=m===6&&id==='pointer'?'default':''
}
for(let [id,path] of [['pointer','M4 3l16 10-7 1-4 7Z'],['pen',icons[6]],['eraser','M4 15 15 4l6 6-10 10H8ZM9 10l6 6M10 20h11']]){
el(id).insertAdjacentHTML('afterbegin',icon(path));el(id).onclick=()=>setTool(id)}
for(let [name,col] of Object.entries({Mint:mint,Orange:orange,White:'#ffffff',Yellow:'#ffda53',Blue:'#60adff',Pink:'#ff78a6'})){
let b=document.createElement('button');b.style.background=col;b.title=name;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',color===col);el('colors').append(b);b.onclick=()=>{color=col;for(let j of el('colors').children)j.setAttribute('aria-pressed',j===b);setTool('pen')}}
el('size').oninput=e=>{let n=Number(e.target.value);if(tool==='eraser')rubber=n;else brush=n;el('sizeValue').textContent=n+' px'}
function historyState(){el('undo').disabled=!ops.length;el('redo').disabled=!future.length;el('clearInk').disabled=el('saveInk').disabled=!ops.length||ops.at(-1).clear}
function record(op){ops.push(op);future=[];historyState()}
el('undo').onclick=()=>{lift();if(ops.length)future.push(ops.pop());dirty=true;historyState()}
el('redo').onclick=()=>{lift();if(future.length)ops.push(future.pop());dirty=true;historyState()}
el('clearInk').onclick=()=>{lift();record({clear:true});dirty=true}
function render(o,all=false){
if(o.clear){ctx.clearRect(0,0,W,H);return}
ctx.globalCompositeOperation=o.erase?'destination-out':'source-over'
ctx.lineWidth=o.size;ctx.lineCap=ctx.lineJoin='round';ctx.strokeStyle=ctx.fillStyle=o.color
let ps=o.points
ctx.beginPath()
if(ps.length===1){ctx.arc(ps[0][0]*W,ps[0][1]*H,o.size/2,0,Math.PI*2);ctx.fill()}
else {for(let i=all?0:ps.length-2;i<ps.length;i++)ctx.lineTo(ps[i][0]*W,ps[i][1]*H);ctx.stroke()}
}
function rebuild(){if(dirty||ink.width!==W||ink.height!==H){ink.width=W;ink.height=H;for(let o of ops)render(o,true);dirty=false}}
function mark(p){
if(tool==='pointer')return
rebuild()
if(!stroke){stroke={erase:tool==='eraser',color,size:tool==='eraser'?rubber:brush,points:[]};record(stroke)}
let q=[p[0]/W,p[1]/H],last=stroke.points.at(-1)
if(last&&D(p,[last[0]*W,last[1]*H])<1)return
stroke.points.push(q);render(stroke)
}
function locationOf(e){let b=a.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]}
a.onpointerdown=e=>{if(m===7&&!pov){dragCam=[e.clientX,az,e.clientY,pitch];a.setPointerCapture(e.pointerId);return}if(m!==6||!e.isPrimary||e.button!==0)return;lift();mouse=e.pointerId;hover=locationOf(e);a.setPointerCapture(mouse);mark(hover)}
a.onpointermove=e=>{if(m===7&&dragCam){rotateCam(dragCam[1]+(e.clientX-dragCam[0])*300/W,dragCam[3]+(e.clientY-dragCam[2])*120/H);return}if(m!==6||!e.isPrimary)return;hover=locationOf(e);if(e.pointerId===mouse)mark(hover)}
a.onpointerup=a.onpointercancel=a.onlostpointercapture=e=>{dragCam=null;if(mouse===e.pointerId){mouse=null;lift();until=performance.now()+300}}
a.onpointerleave=()=>hover=null
window.addEventListener('keydown',e=>{if(!el("hardware").hidden||m!==6||dialog.open)return
let key=e.key.toLowerCase()
if(e.metaKey||e.ctrlKey){if(key==='z'){e.preventDefault();el(e.shiftKey?'redo':'undo').click()}return}
if(['d','p','e'].includes(key))setTool({d:'pen',p:'pointer',e:'eraser'}[key])
if(key==='delete'||key==='backspace'){e.preventDefault();el('undo').click()}})
function paint(hs,t){
c.clearRect(0,0,W,H);rebuild()
let pos=hover,action=mouse!==null
if(!action&&t>until){
let h=hs.sort((a,b)=>(b[8][0]-a[8][0])*Number(el('side').value))[0]
if(h){
draw(h,fingers,mint,2)
if(handPos&&D(handPos,h[8])>Math.max(70,W*.17)){lift();handPos=null}
handPos=handPos?handPos.map((x,i)=>x*.36+h[8][i]*.64):h[8];pos=handPos
let gap=D(h[4],h[8])/Math.max(1,D(h[0],h[9]))
if(gap<(pressed?.48:.29)){pressed=true;mark(pos);action=true}else lift()
}else{lift();handPos=null}}
c.drawImage(ink,0,0)
if(pos){let r=tool==='eraser'?rubber/2:tool==='pen'?brush/2:5
dot(pos,r+3,'#102225',3);dot(pos,r+3,'white',1.5);if(tool!=='eraser')dot(pos,r,tool==='pointer'?orange:color)}
el('inkStatus').textContent=live?(hs.length?'Hand detected · '+(tool==='pointer'?'Pointing':action?'Active':'Ready'):'Show your hand or use the mouse'):'Mouse and touch ready · Start camera for fingertip control'
}
el('saveInk').onclick=()=>{rebuild();let link=document.createElement('a');link.download='KINEX-drawing.png';link.href=ink.toDataURL();link.click()}
setTool('pointer');historyState()
function report(ok,legs,n){
const html=[['Body',ok?'Tracked':'Waiting'],['Legs',legs?'Tracked':'Out of view'],['Hands',n+' / 2'],['Finger points',n*21]].map(([k,v])=>'<div class=row>'+k+'<b>'+v+'</b></div>').join('')
if(el('signals').innerHTML!==html)el('signals').innerHTML=html
}
function loadAvatar(){
 if(rig||rigLoad)return
 el('msg').textContent='Loading 3D character…'
 rigLoad=import('./avatar.js?v=23').then(mod=>{rig=mod.studio(el('robot'));rig.setBoxing(m===9);avatarStamp=-1}).catch(e=>{
 rigLoad=null
 if(m===7||m===9){m=0;reset();el('err').textContent='3D view unavailable. Enable WebGL and reopen Avatar. '+e.message}
 })
}
el('sideSetup').onclick=()=>{
 const show=document.body.classList.toggle('cameraPreview')
 el('sideSetup').textContent=show?'Hide camera previews':'Show camera previews'
 el('sideSetup').setAttribute('aria-pressed',String(show))
 if(show)el('angles').scrollIntoView({block:'center'})
}
let drawTime=0,drawCount=0,drawStart=0,drawFPS=0,goal
function showAvatar(t){
 if(t-drawTime<15)return
 drawTime=t
 if(!drawStart||t-drawStart>2000){drawStart=t;drawCount=0}
 drawCount++
 if(t-drawStart>=1000){
 drawFPS=Math.round((drawCount-1)*1000/(t-drawStart));drawCount=1;drawStart=t
 el('stats').textContent=drawFPS+' FPS · '+Math.round(fps)+' scans/s'
 }
 if(!rig)return
 let ok=t-stamp<400&&pose3.length===33&&[11,12].every(i=>body[i]?.visibility>.42)
 if(!ok){if(rig.root.visible)rig.clear();report(false,false,0);avatarStamp=-1;el('msg').textContent='Step into view with both shoulders visible'}
 else {
 const sample=hardware.sidePose(stamp)
 const key=stamp+':'+(sample?.time??'')+':'+el('profileFacing').value
 const changed=!goal||avatarStamp!==key
 if(changed){
 avatarStamp=key
 goal=fuse(pose3,body,sample,stamp,el('profileFacing').value)
 }
 const spineHeight=((goal.world[23].y+goal.world[24].y)-(goal.world[11].y+goal.world[12].y))/2
 const compression=Math.max(0,Math.min(1,(.46-spineHeight)/.19))
 const n=rig.update(goal.world,goal.body,hands,digits,pov?false:on('mirror'),compression)
 if(changed){
 learn(stamp,goal.world,goal.body)
 const fused=goal
 report(true,[25,26,27,28].every(i=>body[i].visibility>.46),n)
 el('msg').textContent=fused.used?'Front + side · '+fused.used+' depth landmarks':
 sample&&!sample.sign?'Front only · Show previews to set facing':el('angles').hidden?'Front only':
 'Front only · '+el('sideStatus').textContent
 }
 }
 rig.render(W,H,az*Math.PI/180,upperBody,pov,+el("tilt").value*Math.PI/180,pitch*Math.PI/180)
}
el('pitch').oninput=e=>rotateCam(az,+e.target.value)
function rotateCam(y,h=pitch){
 pitch=Math.round(Math.min(65,Math.max(-40,h)))
 el('pitch').value=pitch;el('pitchLabel').textContent=pitch+'°'
 az=Math.round(y%360);if(az>180)az-=360;if(az< -180)az+=360
 el('yaw').value=az;el('yawLabel').textContent=az+'°'}
el('yaw').oninput=e=>rotateCam(+e.target.value)
for(let [id,ang] of [['front',0],['profile',90],['back',180]])el(id).onclick=()=>rotateCam(ang,0)
const cameras=['whole','upper','eyes']
for(const id of cameras)el(id).onclick=()=>{
 pov=id==='eyes';upperBody=id==='upper'
 for(const key of cameras)el(key).setAttribute('aria-pressed',key===id)
 for(const key of ['yaw','pitch','front','profile','back'])el(key).disabled=pov
 el('eyeOptions').hidden=!pov
 rig?.clear();avatarStamp=-1
}
el('tilt').oninput=()=>el('tiltLabel').textContent=el('tilt').value+'°'

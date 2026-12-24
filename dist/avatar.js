import * as T from './three.js'
const V=(...args)=>new T.Vector3(...args),up=V(0,1,0),sub=(a,b)=>a.clone().sub(b),step=(a,b,k)=>a.clone().addScaledVector(b,k),mix=(a,b,w=.5)=>a.clone().lerp(b,w),unit=a=>a.lengthSq()>.00001?a.normalize():up.clone()
function frame(right,y){
 const z=unit(right.clone().cross(y)),x=unit(y.clone().cross(z))
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,unit(y),z)).normalize()
}
export function makeRig(){
const root=new T.Group(),sph=new T.SphereGeometry(1,28,18),cyl=new T.CylinderGeometry(1,1,1,32)
const mat=(color,metalness=.22,roughness=.35)=>new T.MeshStandardMaterial({color,metalness,roughness})
const ceramic=mat(0xe0e9ea),carbon=mat(0x142328,.5),trim=mat(0x39515a),visor=mat(0x081319,.55,.16),signal=mat(0xff5328),light=new T.MeshBasicMaterial({color:0x72ffe1})
function mesh(parent,geom,m){const obj=new T.Mesh(geom,m);parent.add(obj);return obj}
function oval(parent,m,x,y,z,w,h,d){const o=mesh(parent,sph,m);o.position.set(x,y,z);o.scale.set(w,h,d);return o}
function shell(parent,m,y,w,h,d,profile){
const g=new T.LatheGeometry(profile.map(([r,v])=>new T.Vector2(r,v)),36)
const o=mesh(parent,g,m);o.position.y=y;o.scale.set(w,h,d);return o}
const armor=[[0,-.5],[.68,-.5],[.83,-.44],[1,.15],[.97,.37],[.8,.5],[0,.5]]
const group=()=>{let o=new T.Group();root.add(o);return o}
const chest=group(),head=group(),pelvis=group()
const spine=['Lumbar','Mid spine','Upper spine'].map((name,i)=>{
 const segment=group();segment.name=name
 shell(segment,carbon,0,.105,.124,.082,armor)
 oval(segment,trim,0,0,0,.114,.026,.088)
 return segment
})
const neck=group()
neck.name='Neck'
oval(neck,carbon,0,0,0,.061,.088,.06)
oval(neck,trim,0,.02,0,.064,.014,.063)
shell(chest,ceramic,-.078,.20,.265,.115,[[0,-.5],[.56,-.5],[.77,-.32],[1,.14],[.97,.32],[.61,.5],[0,.5]])
oval(chest,carbon,0,-.047,.109,.052,.029,.01)
oval(chest,light,0,-.047,.118,.032,.005,.003)

shell(pelvis,ceramic,.038,.151,.164,.105,armor)
oval(pelvis,carbon,0,.11,0,.143,.035,.104)
oval(pelvis,signal,0,.113,.101,.037,.016,.006)
oval(head,ceramic,0,0,0,.112,.141,.111)
oval(head,carbon,0,-.018,.048,.11,.096,.078)
oval(head,visor,0,.002,.068,.107,.075,.065)
for(const d of [-1,1]){
 oval(head,trim,d*.108,-.012,0,.015,.05,.044)
 oval(head,signal,d*.12,-.012,0,.008,.028,.026)
 oval(head,light,d*.042,.003,.126,.024,.008,.006).rotation.y=d*.23}
function connect(o,a,b,r){let v=sub(b,a);o.position.copy(mix(a,b));o.scale.set(r,v.length(),r);o.quaternion.setFromUnitVectors(up,unit(v))}
function limb(radius){
 const core=mesh(root,cyl,carbon),armorPart=group(),joint=oval(root,carbon,0,0,0,radius,radius,radius)
 shell(armorPart,ceramic,0,1,.79,1,armor)
 shell(armorPart,signal,-.32,.86,.055,.86,[[0,-.5],[1,-.5],[1,.5],[0,.5]])
 return (a,b)=>{joint.position.copy(a);connect(core,a,b,radius*.62);connect(armorPart,b,a,radius*1.15)}
}
const boxingParts=[]
const sides=[0,1].map(i=>{
 const clavicle=mesh(root,cyl,trim)
 const wrist=group()
 oval(wrist,trim,0,0,0,.036,.032,.031)
 oval(wrist,signal,0,.008,0,.037,.006,.032)
 const ankle=group()
 oval(ankle,carbon,0,0,0,.047,.042,.046)
 oval(ankle,trim,0,.015,0,.048,.008,.047)
 const suffix=i?'Right':'Left'
 clavicle.name=suffix+' clavicle';wrist.name=suffix+' wrist';ankle.name=suffix+' ankle'
 const arm=limb(.056),fore=limb(.05),thigh=limb(.078),shin=limb(.061),shoe=group(),palm=group()
 oval(shoe,carbon,0,-.052,.052,.064,.036,.128)
 oval(shoe,ceramic,0,-.02,.046,.061,.054,.111)
 oval(shoe,signal,0,-.045,-.067,.044,.011,.012)
 oval(palm,carbon,0,.041,0,.049,.065,.026)
 oval(palm,ceramic,0,.043,.012,.044,.052,.02)
 const bits=Array.from({length:20},(_,j)=>mesh(root,cyl,j%4===0?carbon:ceramic))
 const joints=bits.map((_,j)=>oval(root,j%4===3?signal:trim,0,0,0,.011,.011,.011))
 const glove=group(),leather=mat(i?0x177e88:0xe94d32,.1,.44)
 oval(glove,leather,0,.079,0,.086,.099,.081)
 oval(glove,leather,.045,.043,.04,.055,.065,.04)
 oval(glove,carbon,0,-.006,0,.068,.05,.067)
 oval(glove,ceramic,0,.004,0,.069,.009,.068)
 glove.visible=false
 boxingParts.push(active=>{glove.visible=active;for(const item of [palm,...bits,...joints])item.visible=!active})
 return (w,b,q,base,shoulder,hips,hand,mirror)=>{
 let d=(i?1:-1)*mirror,side=V(d,0,0).applyQuaternion(q)
 const dir=(a,c,f)=>b[a]?.visibility>.46&&b[c]?.visibility>.46?unit(sub(w[c],w[a])):unit(f)
 let sh=step(shoulder,side,.218),el=step(sh,dir(11+i,13+i,V(.19*d,-1,0)),.31)
 let fd=dir(13+i,15+i,V(.12*d,-1,.22)),wr=step(el,fd,.267)
 connect(clavicle,step(shoulder,side,.105),sh,.042)
 wrist.position.copy(wr)
 arm(sh,el);fore(el,wr)
 for(let [j,pos] of [[11,sh],[13,el],[15,wr]]){let id="joint"+(j+i),node=root.getObjectByName(id);if(!node){node=group();node.name=id}node.position.copy(pos)}
 let hip=step(base,V(d,0,0).applyQuaternion(hips),.105),knee=step(hip,dir(23+i,25+i,V(d*.08,-1,.05)),.433),ank=step(knee,dir(25+i,27+i,V(0,-1,0)),.42)
 thigh(hip,knee);shin(knee,ank)
 for(let [j,pos] of [[25,knee],[27,ank]]){let id="joint"+(j+i),node=root.getObjectByName(id);if(!node){node=group();node.name=id}node.position.copy(pos)}
 let foot=dir(29+i,31+i,V(0,0,1).applyQuaternion(hips))
 ankle.position.copy(ank)
 shoe.position.copy(ank)
 const lateral=unit(up.clone().cross(foot))
 const shoeUp=unit(foot.clone().cross(lateral))
 shoe.quaternion.slerp(frame(lateral,shoeUp),prevRotation ? .32:1)
 ankle.quaternion.copy(shoe.quaternion)
 palm.position.copy(wr)
 let tips=[wr]
 if(hand){
 const factor=.094/Math.max(.04,hand[9].distanceTo(hand[0]))
 for(let j=1;j<=20;j++)tips.push(step(wr,sub(hand[j],hand[0]),factor))
 palm.quaternion.slerp(frame(sub(tips[5],tips[17]).multiplyScalar(d),unit(sub(tips[9],wr))),prevRotation ? .38:1)
 }else{
 palm.quaternion.slerp(new T.Quaternion().setFromUnitVectors(up,fd),prevRotation ? .26:1)
 for(let j=0;j<5;j++)for(let n=0;n<4;n++){
 let local=V((j-2.3)*.021*d*(j===0?1.48:1),(j===0?.045:.088)+n*[.020,.026,.029,.026,.019][j],.007*n)
 tips.push(wr.clone().add(local.applyQuaternion(palm.quaternion)))}
 }
 glove.position.copy(wr);glove.quaternion.copy(palm.quaternion)
 wrist.quaternion.copy(palm.quaternion)
 bits.forEach((o,j)=>{connect(o,tips[j%4===0?0:j],tips[j+1],.009);joints[j].position.copy(tips[j+1])})
 return ank.y-.088
 }
})
let contraction=0,prev=[],floor=null,prevRotation=false,lastMirror
function update(world,b,hands,handWorld,mirror,compression=0){
 contraction+=(compression-contraction)*(prevRotation ? .48 : 1)
 if(lastMirror!==mirror){prev=[];prevRotation=false;lastMirror=mirror}
 const d=mirror?1:-1,transform=p=>V(-d*p.x,-p.y,-p.z)
 const w=world.map((p,i)=>{let x=transform(p);return prev[i]?mix(prev[i],x,.55):x});prev=w
 let u=unit(sub(mix(w[11],w[12]),mix(w[23],w[24]))),side=sub(w[12],w[11]).multiplyScalar(d)
 let q=frame(side,u.clone()),hips=frame(sub(w[24],w[23]).multiplyScalar(d),up.clone())
 const smoothing=prevRotation ? .36:1
 if(side.lengthSq()>.0025)chest.quaternion.slerp(q,smoothing)
 if(sub(w[24],w[23]).lengthSq()>.0025)pelvis.quaternion.slerp(hips,smoothing)
 q=chest.quaternion;hips=pelvis.quaternion
 const base=V(),shoulder=step(base,up.clone().applyQuaternion(q),.52-.065*contraction)
 chest.position.copy(shoulder)
 // Spine twist is inferred between measured hip and shoulder orientations.
 spine.forEach((joint,i)=>{
 joint.position.copy(mix(base,shoulder,.285+i*.184))
 joint.quaternion.copy(hips).slerp(q,(i+1)/4)
 })
 const across=sub(w[8],w[7]).multiplyScalar(d),face=sub(w[0],mix(w[7],w[8]))
 const normal=face.cross(across)
 const headGoal=b[0].visibility>.4&&normal.lengthSq()>.00001&&Math.min(b[7].visibility,b[8].visibility)>.22?
 frame(across,unit(normal)).slerp(q,.12):q
 head.quaternion.slerp(headGoal,smoothing)
 neck.quaternion.copy(q).slerp(head.quaternion,.5)
 const neckAxis=up.clone().applyQuaternion(neck.quaternion)
 neck.position.copy(step(shoulder,neckAxis,.082))
 head.position.copy(step(shoulder,neckAxis,.204))
 let pairs=[]
 for(let i of [0,1])hands.forEach((h,j)=>{let p=b[15+i];if(p.visibility>.36)pairs.push([Math.hypot(p.x-h[0].x,p.y-h[0].y),i,j])})
 let used=new Set(),matched=[]
 for(let [dist,i,j] of pairs.sort((a,b)=>a[0]-b[0]))if(dist<.22&&!used.has(j)&&!matched[i]&&handWorld[j]){matched[i]=handWorld[j].map(transform);used.add(j)}
 let ground=Math.min(...sides.map((fn,i)=>fn(w,b,q,base,shoulder,hips,matched[i],d)))
 floor=floor===null?ground:floor*.55+ground*.45
 prevRotation=true;root.position.y=-floor;root.visible=true
 return used.size
}
root.visible=false
return {root,head,chest,update,setBoxing(active){boxingParts.forEach(toggle=>toggle(active))},clear(){root.visible=false;prev=[];floor=null;prevRotation=false;contraction=0;root.position.z=0}}
}
export function eyeView(rig,camera,tilt,reset){
 const facing=V(0,0,1).applyQuaternion(rig.head.quaternion)
 if(!Number.isFinite(facing.x)||facing.z<.04)facing.copy(V(0,0,1).applyQuaternion(rig.chest.quaternion))
 const yaw=Math.atan2(facing.x,facing.z)
 const pitch=T.MathUtils.clamp(Math.asin(T.MathUtils.clamp(facing.y,-1,1))-tilt,-1.42,1.1)
 const dir=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
 const pos=rig.head.getWorldPosition(V()).addScaledVector(facing,.095)
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(pos,pos.clone().add(dir),up))
 camera.position.lerp(pos,reset?1:.34)
 camera.quaternion.slerp(q,reset?1:.25)
}
export function studio(canvas){
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.05,40),rig=makeRig()
renderer.setPixelRatio(Math.min(devicePixelRatio,1.25))
scene.add(rig.root,new T.HemisphereLight(0xedffff,0x91b4b3,1.85))
for(const [x,y,z,color,n] of [[3,5,4,0xffffff,2.45],[-3,2,-3,0x67ffdb,3],[-4,1,3,0xb2c9ff,1.1]]){
 let lamp=new T.DirectionalLight(color,n);lamp.position.set(x,y,z);scene.add(lamp)}
let grid=new T.GridHelper(9,36,0x457577,0x33545a);grid.material.transparent=true;grid.material.opacity=.44;scene.add(grid)
for(let r of [.57,.6,.95]){let o=new T.Mesh(new T.RingGeometry(r,r+.006,100),new T.MeshBasicMaterial({color:0x72b6ad,side:T.DoubleSide,opacity:.55,transparent:true}));o.rotation.x=-Math.PI/2;scene.add(o)}
for(let i=1;i<=9;i++){let o=new T.Mesh(new T.CircleGeometry(.068*i,64),new T.MeshBasicMaterial({color:0x020f13,transparent:true,opacity:.13}));o.rotation.x=-Math.PI/2;o.position.y=.001*i;scene.add(o)}
const range=new T.Group()
scene.add(range)
for(let j=-2;j<=2;j++){
 const panel=new T.Mesh(new T.BoxGeometry(1.08,2.65,.04),new T.MeshStandardMaterial({color:j===0?0x253f43:0x20363b}))
 panel.position.set(j*1.12,1.325,3);range.add(panel)
 for(const r of [.045,.16,.3]){
 const ring=new T.Mesh(new T.RingGeometry(r-.012,r,64),new T.MeshBasicMaterial({color:r<.1?0xff7845:0x86c5bc,side:T.DoubleSide}))
 ring.position.set(j*1.12,1.46,2.97);range.add(ring)
 }
}
const ring=new T.Group()
ring.visible=false;scene.add(ring)
const post=new T.BoxGeometry(.10,1.6,.10)
for(const x of [-1.65,1.65]){
 const m=new T.Mesh(post,new T.MeshStandardMaterial({color:x<0?0xe74c32:0x159a9a}))
 m.position.set(x,.8,-1.4);ring.add(m)
}
for(let i=0;i<4;i++){
 const rope=new T.Mesh(new T.CylinderGeometry(.018,.018,3.3,12),new T.MeshStandardMaterial({color:i===3?0xef6742:0x6b9499}))
 rope.rotation.z=Math.PI/2;rope.position.set(0,.39+i*.33,-1.4);ring.add(rope)
}
const enemy=makeRig()
enemy.setBoxing(true)
enemy.root.visible=false
enemy.root.position.set(0,0,1.45)
enemy.root.rotation.y=Math.PI
scene.add(enemy.root)
let width,height,wasEye=false
return {...rig,enemy,setBoxing(active){ring.visible=active;enemy.root.visible=active;rig.setBoxing(active)},render(W,H,angle,upper,pov=false,tilt=.36,elevation=0){
 const eye=pov&&rig.root.visible
 range.visible=eye&&!ring.visible;rig.head.visible=!eye
 if(eye!==wasEye){camera.fov=eye?88:32;camera.updateProjectionMatrix()}
 if(width!==W||height!==H){width=W;height=H;renderer.setSize(W,H,false);camera.aspect=W/H;camera.updateProjectionMatrix()}
 if(eye){eyeView(rig,camera,tilt,!wasEye);wasEye=true;renderer.render(scene,camera);return}
 wasEye=false
 let y=upper?rig.root.position.y+.43:.96,r=Math.max(upper?2.12:3.87,(upper?2.65:3.28)/camera.aspect)
 const radius=r*Math.cos(elevation)
 camera.position.set(Math.sin(angle)*radius,y+.17+r*Math.sin(elevation),Math.cos(angle)*radius);camera.lookAt(0,y,0);renderer.render(scene,camera)
}}}

export function trainingView(canvas){
 const render=new T.WebGLRenderer({canvas,antialias:true,alpha:true}),scene=new T.Scene(),cam=new T.OrthographicCamera(-2,2,1,-1,.05,30)
 const coach=makeRig(),player=makeRig()
 scene.add(coach.root,player.root,new T.HemisphereLight(0xedffff,0x819995,2))
 for(const [x,y,z,n] of [[4,6,5,2.4],[-4,2,-2,2],[-2,1,4,1.2]]){
 let l=new T.DirectionalLight(0xffffff,n);l.position.set(x,y,z);scene.add(l)}
 let grid=new T.GridHelper(16,60,0x335e62,0x335e62);grid.material.transparent=true;grid.material.opacity=.48;scene.add(grid)
 const ghost=new T.MeshBasicMaterial({color:0x64ffce,transparent:true,opacity:.21,depthWrite:false})
 const mint=new T.MeshStandardMaterial({color:0x83f6d6,roughness:.4})
 coach.root.traverse(o=>{if(o.isMesh)o.userData.solid=o.material.color.r>.55?mint:o.material})
 const highlights=[0,1].map(()=>{let o=new T.Mesh(new T.SphereGeometry(.068,16,12),new T.MeshBasicMaterial({color:0xff6236,depthTest:false,transparent:true,opacity:.82}));o.renderOrder=5;scene.add(o);return o})
 render.setPixelRatio(Math.min(window.devicePixelRatio,1.6))
 let w,h,lastOverlay
 return (ref,user,mirror,over,yaw,worst)=>{
 let W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return
 if(w!==W||h!==H){render.setSize(W,H,false);w=W;h=H}
 const split=user&&!over,span=Math.max(2.48,(split?3.85:2.02)*H/W)
 cam.left=-span*W/H/2;cam.right=-cam.left;cam.top=span/2;cam.bottom=-span/2;cam.updateProjectionMatrix()
 cam.position.set(Math.sin(yaw)*6,1.63,Math.cos(yaw)*6);cam.lookAt(0,1,0)
 let offset=split?span*W/H*.24:0
 coach.update(ref,ref,[],[],mirror)
 coach.root.position.x=-Math.cos(yaw)*offset;coach.root.position.z=Math.sin(yaw)*offset
 if(user){player.update(user,user,[],[],mirror);player.root.position.x=-coach.root.position.x;player.root.position.z=-coach.root.position.z}
 else player.clear()
 let trans=!!(user&&over)
 if(lastOverlay!==trans){coach.root.traverse(o=>{if(o.isMesh)o.material=trans?ghost:o.userData.solid});lastOverlay=trans}
 // Mark the corresponding joint on the avatar, with a fixed anatomical mesh mapping.
 for(let i=0;i<2;i++){let marker=highlights[i];marker.visible=false
 if(!worst||worst.deg<25||!user)continue
 let rig=i?player:coach,part=rig.root.getObjectByName('joint'+worst.j)
 if(part){marker.visible=true;part.getWorldPosition(marker.position)}
 }
 render.render(scene,cam)
 }
}

// Reference poses use camera-relative coordinates in metres, hips at origin.
const names={
 ready:['Ready','Stand facing the camera with your full body visible.'],
 guard:['Guard','Bring both wrists up near your cheeks.'],
 jab:['Left jab','Reach straight ahead with the left hand. Keep the right hand up.'],
 cross:['Right cross','Extend the right arm forward. Keep the left wrist near your face.'],
 block:['High guard','Raise both forearms in front of your face.'],
 knee:['Right knee up','Lift the right knee and keep the other foot planted.'],
 left:['Left knee up','Switch to the left knee. Keep the torso facing forward.'],
 pass:['Inside pass','Guide the right foot across your body without a ball.'],
 back:['Draw back','Bend the right knee and move the heel behind you.'],
 kick:['Follow through','Bring the right foot forward in a controlled arc.'],
 address:['Address','Bring the hands together in front of the hips. Use empty hands.'],
 takeaway:['Takeaway','Move both hands toward your right hip.'],
 top:['Backswing','Turn your shoulders and raise your hands to the right.'],
 finish:['Finish','Bring your hands up to the left shoulder.'],
 bend:['Squat','Bend both knees to match the reference. Use a comfortable range.'],
 curl:['Curl','Bring both wrists toward the shoulders.'],
 reach:['Overhead reach','Extend both arms above the shoulders.'],
 front:['Front kick','Extend the right lower leg forward at a comfortable height.'],
 side:['Side raise','Lift your left leg to the side. Keep your guard up.'],
 defend:['Upper block','Raise your left forearm above your forehead.']
}
export const library={
 Boxing:[['Jab and return','guard jab guard'],['One-two combination','guard jab cross guard'],['Guard recovery','guard block guard']],
 Football:[['Alternating knee lifts','ready knee ready left ready'],['Inside pass','ready back pass ready'],['Shadow shot','ready back kick ready']],
 Golf:[['Takeaway','address takeaway address'],['Backswing','address takeaway top address'],['Shadow swing','address top address finish address']],
 Fitness:[['Squat','ready bend ready'],['Arm curl','ready curl ready'],['Overhead reach','ready reach ready']],
 'Martial Arts':[['Front kick','guard knee front knee guard'],['Side leg raise','guard side guard'],['Upper block','guard defend guard']]
}
export const cue=k=>names[k]
export function poseFor(k){
 const p=Array.from({length:33},()=>({x:0,y:-.72,z:-.1,visibility:1}))
 const put=(i,x,y,z)=>p[i]={x,y,z,visibility:1}
 const arm=(i,e,w)=>{put(13+i,...e);put(15+i,...w)}
 const leg=(i,n,a)=>{put(25+i,...n);put(27+i,...a)}
 for(let i of [0,1]){
 const d=i?-1:1
 put(7+i,d*.08,-.72,0);put(11+i,d*.2,-.52,0);put(23+i,d*.11,0,0)
 arm(i,[d*.27,-.24,0],[d*.29,.02,-.07])
 leg(i,[d*.15,.42,0],[d*.19,.84,0])
 if(['guard','jab','cross','block','front','defend','side'].includes(k))arm(i,[d*.23,-.32,-.17],[d*.14,-.59,-.28])
 if(k==='block')arm(i,[d*.13,-.48,-.25],[d*.08,-.76,-.27])
 if(k==='bend')leg(i,[d*.2,.23,-.34],[d*.21,.59,-.16])
 if(k==='bend')arm(i,[d*.18,-.49,-.27],[d*.12,-.49,-.55])
 if(k==='curl')arm(i,[d*.23,-.24,0],[d*.21,-.48,-.17])
 if(k==='reach')arm(i,[d*.27,-.8,-.04],[d*.29,-1.08,0])
 if(k==='address')arm(i,[d*.15,-.3,-.14],[d*.03,-.06,-.3])
 if(k==='takeaway')arm(i,[d*.12-.11,-.32,-.19],[-.38+d*.03,-.2,-.32])
 if(k==='top'||k==='finish'){
 let a=k==='top'?-1:1
 put(11+i,d*.125,-.52,d*a*.15)
 arm(i,[a*.17+d*.14,-.57,-.24],[a*.34+d*.028,-.79,-.14])
 }}
 if(k==='jab')arm(0,[.18,-.55,-.3],[.15,-.56,-.56])
 if(k==='cross')arm(1,[-.15,-.52,-.3],[-.04,-.54,-.56])
 if(k==='defend')arm(0,[.37,-.71,-.11],[.1,-.85,-.2])
 if(k==='left'||k==='knee'){let i=k==='left'?0:1,d=i?-1:1;leg(i,[d*.14,.045,-.4],[d*.14,.45,-.32])}
 if(k==='back')leg(1,[-.15,.38,.12],[-.15,.48,.52])
 if(k==='pass')leg(1,[-.15,.38,-.1],[.14,.64,-.28])
 if(k==='kick')leg(1,[-.16,.33,-.24],[-.19,.49,-.62])
 if(k==='front')leg(1,[-.15,.11,-.39],[-.15,.2,-.8])
 if(k==='side')leg(0,[.44,.22,0],[.8,.39,0])
 for(let i of [0,1])for(let j of [29,31]){let {x,y,z}=p[i+27];put(j+i,x,y+.04,z+(j===29?.045:-.16))}
 return p
}
export function blend(a,b,t){return a.map((v,i)=>({x:v.x+(b[i].x-v.x)*t,y:v.y+(b[i].y-v.y)*t,z:v.z+(b[i].z-v.z)*t,visibility:1}))}
const links=[[11,13,'Left upper arm'],[13,15,'Left forearm'],[12,14,'Right upper arm'],[14,16,'Right forearm'],[23,25,'Left thigh'],[25,27,'Left shin'],[24,26,'Right thigh'],[26,28,'Right shin'],[12,11,'Shoulders']]
export function measure(actual,ref,ids){
 const axis=(p,i,j)=>{let a=['x','y','z'].map(k=>p[j][k]-p[i][k]),l=Math.hypot(...a);return a.map(n=>n/(l||1))}
 const errors=ids.map(id=>{
 let [i,j,label]=links[id]
 if(!actual[i]||!actual[j]||Math.min(actual[i].visibility??1,actual[j].visibility??1)<.48)return null
 let a=axis(actual,i,j),b=axis(ref,i,j)
 let deg=Math.acos(Math.max(-1,Math.min(1,a.reduce((s,n,k)=>s+n*b[k],0))))*180/Math.PI
 return {i,j,label,deg}
 })
 if(errors.includes(null))return null
 let worst=errors.reduce((a,b)=>a.deg>b.deg?a:b),mean=errors.reduce((s,v)=>s+v.deg,0)/ids.length
 return {score:Math.max(0,Math.round(100-.78*(mean*.45+worst.deg*.55))),worst,errors}
}
export function segments(seq){
 let poses=seq.map(poseFor)
 return links.map((_,i)=>i).filter(i=>poses.some(p=>measure(p,poses[0],[i]).worst.deg>10))
}

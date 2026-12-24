import {library,poseFor,blend} from './drills.js'

// Unit bone directions remove translation and differences in limb length.
const bones=[[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28],[12,11],[24,23],[23,11],[24,12]]
export function features(world,body=world){
 const out=[]
 for(const [i,j] of bones){
  const a=world[i],b=world[j]
  const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,n=Math.hypot(x,y,z)
  if(!(n>.025)||body[i].visibility<.46||body[j].visibility<.46)return null
  out.push(x/n,y/n,z/n)
 }
 return out
}
function difference(a,b){
 let sum=0
 for(let i=0;i<a.length;i++)sum+=(a[i]-b[i])**2
 return sum/bones.length
}
export function moving(seq){
 return seq.some(frame=>difference(frame,seq[0])>.075)
}
// Banded dynamic time warping allows faster or slower phases of a repetition.
export function distance(a,b){
 const n=b.length
 let last=new Float64Array(n+1).fill(Infinity),row=last.slice()
 last[0]=0
 for(let i=1;i<=a.length;i++){
  row.fill(Infinity)
  const center=Math.round(i*n/a.length)
  for(let j=Math.max(1,center-4);j<=Math.min(n,center+4);j++)
   row[j]=difference(a[i-1],b[j-1])+Math.min(last[j-1],last[j]+.01,row[j-1]+.01)
  ;[last,row]=[row,last]
 }
 return last[n]/Math.max(a.length,n)
}
export const examples=Object.values(library).flat().map(([name,steps])=>{
 const poses=steps.split(' ').map(poseFor)
 const seq=Array.from({length:21},(_,i)=>{
  const t=i*(poses.length-1)/20,k=Math.min(poses.length-2,Math.floor(t))
  return features(blend(poses[k],poses[k+1],t-k))
 })
 return {name,seq}
})
export function predict(seq,model=examples){
 if(!moving(seq))return null
 const scores=new Map()
 for(const {name,seq:ref} of model){
  const cost=distance(seq,ref)
  if(cost<(scores.get(name)??Infinity))scores.set(name,cost)
 }
 const [[name,cost],second]=[...scores].sort((a,b)=>a[1]-b[1])
 if(cost>.16||second&&second[1]-cost<.008)return null
 return name
}
const key='kinex.patterns.v1'
export function trainer(){
 const el=id=>document.getElementById(id),status=el('patternStatus'),record=el('teach'),name=el('patternName')
 const cue=el('motionCue')
 new MutationObserver(()=>{
 cue.textContent=status.textContent
 cue.hidden=!document.body.classList.contains('avatar')||['Watching for movement','Keep your whole body visible'].includes(status.textContent)
 }).observe(status,{childList:true})
 let saved=[],buffer=[],start=null,label='',last=-Infinity,check=0,until=0
 try{
  saved=JSON.parse(localStorage.getItem(key)||'[]').filter(e=>typeof e.name==='string'&&e.seq.length>=12&&e.seq.every(f=>f.length===36&&f.every(Number.isFinite))).slice(-60)
 }catch{saved=[]}
 function count(){
  el('savedPatterns').textContent=saved.length+' / 60 saved examples'
  el('undoExample').disabled=!saved.length||start!==null
  el('undoExample').textContent=saved.length?'Undo last · '+saved.at(-1).name:'Undo last'
 }
 function persist(next){
  try{localStorage.setItem(key,JSON.stringify(next));saved=next;count();return true}
  catch{status.textContent='Storage unavailable. Example not saved.';return false}
 }
 function finish(message){
  start=null;buffer=[];name.disabled=false;record.textContent='Record example'
  until=performance.now()+2000;status.textContent=message;count()
 }
 count()
 el('undoExample').onclick=()=>{if(persist(saved.slice(0,-1)))finish('Last example removed')}
 record.onclick=()=>{
  if(start!==null)return finish('Recording cancelled')
  label=name.value.trim()
  if(!label){name.focus();return finish('Name the movement first')}
  if(saved.length>=60)return finish('Remove an example before adding more')
  start=performance.now()+3000;buffer=[];record.textContent='Cancel';name.disabled=true;count()
 }
 setInterval(()=>{
  const now=performance.now()
  if(start!==null){
   if(now<start)status.textContent='Get ready · '+Math.ceil((start-now)/1000)
   else if(now<start+2000)status.textContent='Move now · '+((start+2000-now)/1000).toFixed(1)+' s'
   else if(buffer.length<12||now-last>300)finish('Keep arms and legs visible. Try again.')
   else if(!moving(buffer))finish('Too little motion. Try again.')
   else{
    const ok=persist([...saved,{name:label,seq:buffer}])
    const n=saved.filter(x=>x.name===label).length
    finish(ok?'Learned '+label+' · '+n+(n===1?' example':' examples'):status.textContent)
   }
  }else if(now>until&&now-last>400)status.textContent='Keep your whole body visible'
 },100)
 return (time,world,body)=>{
  if(time-last<85)return
  const frame=features(world,body)
  if(!frame)return
  if(time-last>320)buffer=[]
  last=time
  if(start!==null&&(time<start||time>start+2000))return
  buffer.push(frame)
  if(buffer.length>24)buffer.shift()
  if(start!==null||performance.now()<until||time-check<240||buffer.length<12)return
  check=time
  const model=[...saved,...examples]
  status.textContent=predict(buffer,model)||(buffer.length>18&&predict(buffer.slice(-15),model))||'Watching for movement'
 }
}

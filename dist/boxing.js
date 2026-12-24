import {moves,clip,detector} from './strikes.js?v=23'
import {posture,crouch} from './posture.js'
const ids=Object.keys(moves)
export function boxing(){
 const el=id=>document.getElementById(id)
 const stanceTracker=posture()
 let depth=0,bend=0,lastDraw=0
 el('standTall').onclick=()=>{stanceTracker.reset();depth=0}
 const sensor=detector(),idle=clip('guard'),menu=el('moveMenu')
 let current,next,stamp=-1,score=0,combo=0,cue='',end=0,lastCue=0,feedback='',notice=0,seen=0
 const lead=()=>Number(el('stance').value)
 function display(id,text){if(el(id).textContent!==text)el(id).textContent=text}
 function target(t){
 const choices=ids.filter(x=>x!==cue)
 cue=choices[Math.floor(Math.random()*choices.length)]
 lastCue=t
 }
 function perform({name,side},t,preview=false){
 const [label,duration]=moves[name]
 current={name,side,at:t,duration,sample:clip(name,side)}
 display('strikeName',(preview?'Preview · ':'')+label)
 if(preview)return
 if(end){
 if(name===cue){
 combo++;score+=100+10*Math.min(10,combo-1)
 feedback='Matched · '+label;target(t)
 }else{combo=0;feedback=label+' · Try again'}
 }else feedback='Registered · '+label
 notice=t+520
 }
 function reset(){
 stanceTracker.reset();depth=bend=lastDraw=0
 current=next=null;stamp=-1;end=combo=score=seen=notice=0;cue='';sensor.reset()
 el('bout').textContent='Start 45 s round';menu.inert=false
 display('strikeName','Ready')
 }
 for(const name of ids){
 const b=document.createElement('button')
 b.textContent=moves[name][0]
 b.onclick=()=>{
 if(end)return
 notice=0;next=null;sensor.reset()
 perform({name,side:lead()^Number(['cross','knee','round','elbow'].includes(name))},performance.now(),true)
 current.preview=true
 }
 menu.append(b)
 }
 el('stance').onchange=reset
 el('bout').onclick=()=>{
 if(end){reset();return}
 if(performance.now()-seen>450||!seen){display('ringHint','Start camera and step into view first');return}
 score=combo=0;current=next=null;notice=0;menu.inert=true
 end=performance.now()+45000;target(performance.now())
 el('bout').textContent='End round'
 }
 function tick(t,rig,width,height,measurement){
 if(end&&t>=end){
 end=0;menu.inert=false;next=null
 el('bout').textContent='Play again'
 feedback='Round complete · '+score+' pts';notice=t+3000
 }
 if(end&&t-lastCue>5000){combo=0;target(t)}
 if(current&&t-current.at>=current.duration){
 current=null
 if(next){perform(next,t);next=null}
 }
 if(measurement&&measurement.time!==stamp){
 stamp=measurement.time;seen=t
 depth=stanceTracker.read(measurement.world,measurement.body,stamp)
 if(!current?.preview){
 const event=sensor.read(measurement.world,measurement.body,stamp,lead())
 if(event){
 if(current)next=event
 else perform(event,t)
 }
 }
 }
 const tracking=seen&&t-seen<450
 const target=tracking&&!current?.preview&&!['teep','round','knee'].includes(current?.name)?depth:0
 bend+=(target-bend)*(1-Math.exp(-Math.min(90,t-lastDraw)/42))
 lastDraw=t
 if(bend<.012)bend=0
 display('stanceDepth',!tracking?'Stand upright':bend>.12?'Crouch · '+Math.round(bend*100)+'%':'Standing')
 el('bout').disabled=!tracking&&!end
 display('ringHint',tracking?'Camera active · Return to guard between moves':'Start camera or preview a move')
 display('ringScore',score+' pts · ×'+combo)
 display('ringTime',end?Math.ceil((end-t)/1000)+' s':'Free play')
 display('ringCue',t<notice?feedback:end?'Next · '+moves[cue][0]:current?'':tracking?'Hands up · Ready':'Shadow boxing')
 if(!current)display('strikeName',tracking?'Watching':'Ready')
 if(!rig)return
 // Only authored poses enter the renderer. No camera landmarks or hands.
 const pose=current?current.sample((t-current.at)/current.duration):idle(0)
 const breathe=.007*Math.sin(t*.004)
 for(const i of [0,7,8,11,12,13,14,15,16])pose[i].y+=breathe
 crouch(pose,bend)
 rig.update(pose,pose,[],[],false,bend)
 rig.root.position.z=-.14*bend
 rig.render(width,height,.87,false,false,.36,.035)
 }
 return {reset,tick}
}

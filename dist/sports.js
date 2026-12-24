import {library,poseFor,measure,segments,blend,cue} from './drills.js'
const $=id=>document.getElementById(id)
const avg=arr=>arr.length?Math.round(arr.reduce((a,b)=>a+b,0)/arr.length):0
const storage='kinex-training-history'
export function sports(live,open,mirrored){
 let active=false,sport='Boxing',mode='learn',state='preview',view,loading,seq,refs,ids,idx=0,start=0,last=0,prev=0,scroll=0,playing=true,over=false,yaw=0,hold=0,match=[],reps=0,record=[],replay=[],saved=[],poor={},threshold=72,deadline=0,hitTime=0,valid=0,frameCount=0,recap,selected='',camera=1
 try{saved=JSON.parse(localStorage.getItem(storage)||'[]').filter(x=>library[x.sport]?.some(d=>d[0]===x.drill))}catch{}
 for(let n of Object.keys(library)){let b=document.createElement('button');b.textContent=n;$('sportsList').append(b);b.onclick=()=>{if(n===sport)return;end();sport=n;setup();change(mode)}}
 const name=()=>library[sport][+$('drill').value][0]
 function setup(){
 $('drill').innerHTML=library[sport].map(([title],i)=>'<option value="'+i+'">'+title+'</option>').join('')
 $('sportLabel').textContent=sport+' drill'
 for(let b of $('sportsList').children)b.className=b.textContent===sport?'sel':''
 }
 function controls(){
 let running=state==='running',review=state==='replay'
 $('run').hidden=running
 $('run').textContent=live()?(mode==='learn'?'Follow the coach':'Start timed round'):'Start camera'
 $('finish').hidden=!running&&!review;$('finish').textContent=review?'Exit replay':'Finish & review'
 $('play').disabled=running;$('rate').disabled=running;$('play').textContent=playing?'Pause':'Play'
 $('scrub').hidden=!review;$('round').hidden=mode!=='practice'||review
 $('level').disabled=$('duration').disabled=running
 $('overlay').className=over?'sel':'';$('camView').className=camera?'sel':''
 const direct=camera===2&&live()&&!review
 $('arena').classList.toggle('direct',direct)
 $('photoGuide').hidden=!direct
 $('angleView').disabled=direct
 $('overlay').disabled=direct
 $('camView').textContent=direct?'Video + guide':camera?'Inset':'Video off'
 $('camView').disabled=!live()||review
 $('sportCam').hidden=!camera||!live()||review
 $('drill').disabled=running||review
 $('angleView').textContent=['Front','45°','Side','Back'][yaw]
 }
 function preview(){
 state='preview';idx=0;scroll=0;playing=true;last=0;prev=0;over=false
 selected=name();seq=library[sport][+$('drill').value][1].split(' ');ids=segments(seq);refs=seq.map(poseFor)
 $('steps').innerHTML=''
 seq.forEach((key,i)=>{let b=document.createElement('button');b.textContent=i+1;b.title=cue(key)[0];b.onclick=()=>{if(state!=='preview')return;scroll=i;idx=i;playing=false;controls()};$('steps').append(b)})
 $('values').innerHTML='';$('clock').textContent='';$('correction').textContent=mode==='learn'?'Watch the sequence. Select a step to freeze the coach.':'Complete the sequence in order before the round ends.'
 controls()
 }
 function change(next){
 end();mode=next
 for(let id of ['learn','practice','analysis'])$(id).className=id===mode?'sel':''
 $('training').hidden=next==='analysis';$('reports').hidden=next!=='analysis'
 if(next==='analysis')reports();else preview()
 }
 for(let id of ['learn','practice','analysis'])$(id).onclick=()=>change(id)
 $('drill').onchange=preview
 $('camView').onclick=()=>{camera=(camera+1)%3;controls()}
 $('play').onclick=()=>{playing=!playing;controls()}
 $('angleView').onclick=()=>{yaw=(yaw+1)%4;controls()}
 $('overlay').onclick=()=>{over=!over;controls()}
 $('scrub').oninput=()=>{playing=false;scroll=+$('scrub').value/1000*replay.at(-1).ms;controls()}
 $('run').onclick=()=>{
 if(!live()){if($('label').textContent==='Start camera')open();return}
 state='running';playing=false;start=performance.now();idx=reps=hold=hitTime=frameCount=valid=0;match=[];record=[];poor={};last=0
 threshold=mode==='learn'?72:[62,72,81,65][$('level').selectedIndex]
 deadline=start+parseInt($('duration').value)*1000
 controls()
 }
 $('finish').onclick=()=>{if(state==='replay'){preview();return}end();change('analysis')}
 function end(){
 if(state!=='running')return
 state='preview'
 if(!record.length)return
 replay=record
 let row={sport,drill:selected,mode,date:Date.now(),seconds:Math.round((performance.now()-start)/1000),reps,phases:match.length,match:avg(record.map(x=>x.score)),focus:Object.entries(poor).sort((a,b)=>b[1]-a[1])[0]?.[0]||'Repeat the sequence',coverage:Math.round(valid/Math.max(1,frameCount)*100)}
 recap=row;saved.unshift(row);saved=saved.slice(0,100)
 try{localStorage.setItem(storage,JSON.stringify(saved))}catch{}
 }
 function drawGuide(body,ref,mirror,worst){
 const canvas=$('photoGuide'),video=document.getElementById('framed'),c=canvas.getContext('2d')
 const w=canvas.width=canvas.clientWidth,h=canvas.height=canvas.clientHeight
 if(!body[24]||!video.width)return
 const z=Math.min(w/video.width,h/video.height),vw=video.width*z,vh=video.height*z
 const u=body.map(p=>[w/2+(mirror?-1:1)*(p.x-.5)*vw,h/2+(p.y-.5)*vh])
 const center=(a,b)=>a.map((n,i)=>(n+b[i])/2)
 const hips=center(u[23],u[24]),shoulders=center(u[11],u[12])
 const scale=Math.hypot(hips[0]-shoulders[0],hips[1]-shoulders[1])/.52
 const outline=ref.map(p=>[hips[0]+(mirror?-1:1)*scale*p.x,hips[1]+scale*p.y])
 for(let [points,col,width] of [[outline,'#60ffd1',6],[u,'white',2.5]]){
 c.lineCap='round';c.shadowBlur=4;c.shadowColor='#112628'
 for(let [i,j] of [[11,12],[11,23],[12,24],[23,24],[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28]]){
 if(points===u&&(body[i].visibility<.48||body[j].visibility<.48))continue
 c.strokeStyle=points===u&&worst?.j===j&&worst.deg>25?'#ff6436':col;c.lineWidth=width;c.beginPath();c.moveTo(...points[i]);c.lineTo(...points[j]);c.stroke()
 c.beginPath();c.arc(...points[j],width,0,7);c.fillStyle=c.strokeStyle;c.fill()
 }}
 }
 function reports(){
 let list=saved.filter(s=>s.sport===sport),r=list[0]
 $('downloadReport').disabled=!r;$('history').replaceChildren();$('latest').replaceChildren()
 if(!r){$('latest').textContent='No '+sport+' sessions yet. Start the camera and complete a drill to see your report.';return}
 let same=list.filter(x=>x.drill===r.drill&&x.mode===r.mode)
 $('latest').innerHTML='<h2>'+r.drill+'</h2><p></p><div class=row></div>'
 $('latest').querySelector('p').textContent='Most frequent correction · '+r.focus
 for(let [key,val] of [['Pose match',r.match+'%'],['Reps',r.reps],['Steps matched',r.phases],['Visible frames',r.coverage+'%'],['Best match',Math.max(...same.map(s=>s.match))+'%']]){
 let d=document.createElement('span');d.textContent=key;let b=document.createElement('b');b.textContent=val;d.append(b);$('latest').querySelector('.row').append(d)}
 for(let s of list){let d=document.createElement('div');d.className='row'
 for(let item of [new Date(s.date).toLocaleString(),s.drill+' · '+s.mode,s.seconds+' s',s.reps+' reps',s.match+'%']){let l=document.createElement('span');l.textContent=item;d.append(l)}
 let meter=document.createElement('meter');meter.max=100;meter.value=s.match;d.append(meter)
 if(s===recap){let b=document.createElement('button');b.textContent='Replay';b.onclick=()=>{change(s.mode);$('drill').value=library[sport].findIndex(x=>x[0]===s.drill);preview();state='replay';$('rate').value='0.5×';controls()};d.append(b)}
 $('history').append(d)}
 }
 $('downloadReport').onclick=()=>{let cols=['sport','drill','mode','date','seconds','reps','phases','match','coverage','focus']
 let csv=[cols.join(','),...saved.filter(x=>x.sport===sport).map(x=>cols.map(k=>JSON.stringify(k==='date'?new Date(x.date).toISOString():x[k])).join(','))].join('\n')
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='KINEX-'+sport+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 function activate(yes){
 if(!yes){if(active){end();preview()}active=false;return}
 if(!active){active=true;change(mode)}
 if(!live()&&state==='running'){end();preview()}
 controls()
 if(!loading)loading=import('./avatar.js').then(x=>{view=x.trainingView($('scene'))}).catch(e=>{$('err').textContent='Enable WebGL to view the 3D coach. '+e.message;loading=null})
 }
 setup()
 function tick(t,world,body,stamp){
 if(mode==='analysis')return
 let dt=prev?Math.min(t-prev,200):0;prev=t
 let speed=parseFloat($('rate').value),ref,user,score,feedback='',prompt='',mirror=mirrored()
 if(state==='preview'){
 if(playing)scroll=(scroll+dt*speed/1550)%seq.length
 idx=Math.floor(scroll);let s=Math.min(1,(scroll-idx)*1.85);ref=blend(refs[idx],refs[(idx+1)%seq.length],s*s*(3-2*s))
 if(scroll-idx>.3)idx=(idx+1)%seq.length
 prompt='Instructor preview · '+cue(seq[idx])[0]
 if(live()&&world.length===33&&body[11]?.visibility>.45&&body[12]?.visibility>.45)user=world
 }else if(state==='replay'){
 if(playing){scroll+=dt*speed;if(scroll>=replay.at(-1).ms)scroll=replay[0].ms}
 let r=replay.find(x=>x.ms>=scroll)||replay.at(-1);idx=r.idx;user=r.pose;ref=refs[idx];score=measure(user,ref,ids)
 $('scrub').value=1000*scroll/Math.max(1,replay.at(-1).ms);prompt='Replay · '+(scroll/1000).toFixed(1)+' s';feedback='Recorded landmarks · '+r.score+'% match'
 }else{
 if(mode==='practice'&&t>=deadline){end();change('analysis');return}
 if(world.length===33&&t-stamp<450&&body[11]?.visibility>.45&&body[12]?.visibility>.45)user=world.map((p,i)=>({x:p.x,y:p.y,z:p.z,visibility:body[i].visibility}))
 ref=refs[idx];score=user&&measure(user,ref,ids)
 if(stamp!==last){
 let elapsed=Math.min(130,stamp-last);last=stamp;frameCount++
 if(score){
 valid++
 if(!record.length||t-start-record.at(-1).ms>=65)record.push({ms:t-start,pose:user,idx,score:score.score})
 if(record.length>2800)record.splice(0,100)
 const closer=idx===0||measure(user,refs[idx-1],ids).score+4<score.score;score.ok=score.score>=threshold&&closer;if(score.ok){hold+=elapsed}else{hold=0;let s=score.worst.label;poor[s]=(poor[s]||0)+1}
 if(hold>=(mode==='learn'?390:140)){
 match.push(score.score);hold=0;idx++;hitTime=t
 if(idx===seq.length){idx=0;reps++;if(mode==='practice'&&$('level').value==='Adaptive')threshold=Math.min(84,threshold+3)}
 ref=refs[idx];score=measure(user,ref,ids)
 }
 }else hold=0
 }
 prompt=t-hitTime<330?'✓ Step matched':!score?'Keep the whole movement visible':score.ok?'Hold the pose':'Match the highlighted joint'
 feedback=!score?'Step back so the camera can see the required joints.':score.ok?'On target. Hold briefly.':score.worst.label+' · '+Math.round(score.worst.deg)+'° from the reference direction.'
 $('clock').textContent=mode==='practice'?Math.ceil((deadline-t)/1000)+' s':Math.floor((t-start)/1000)+' s'
 }
 if(!ref)return
 $('labels').innerHTML=user&&!over?'<span>COACH</span><span>YOU</span>':user?'GHOST + YOU':'3D COACH'
 $('prompt').textContent=prompt
 $('stepName').textContent=cue(seq[idx])[0];$('instruction').textContent=cue(seq[idx])[1]
 ;[...$('steps').children].forEach((b,i)=>{b.className=idx===i?'sel':'';b.disabled=state!=='preview'})
 if(feedback)$('correction').textContent=feedback
 if(state!=='preview')$('values').innerHTML='<span>Match<b>'+(score?score.score+'%':'—')+'</b></span><span>Reps<b>'+(state==='replay'?recap.reps:reps)+'</b></span><span>Step<b>'+(idx+1)+'/'+seq.length+'</b></span>'
 else $('values').textContent='Step '+(idx+1)+' of '+seq.length+' · '+(live()?'Camera on':'Preview only')
 if(camera===2&&live()&&state!=='replay'){
 $('labels').textContent='MINT · GUIDE    /    WHITE · YOU'
 drawGuide(body,ref,mirror,score?.worst)
 }else view?.(ref,user,mirror,over,[0,.785,1.571,3.142][yaw],score?.worst)
 }
 let pausedAt=null
 function pause(paused){
 if(paused){pausedAt??=performance.now();hold=0}
 else if(pausedAt!==null){
 const t=performance.now()
 if(state==='running'){deadline+=t-pausedAt;start+=t-pausedAt;last=t}
 prev=t;pausedAt=null
 }}
 return {activate,tick,pause}
}

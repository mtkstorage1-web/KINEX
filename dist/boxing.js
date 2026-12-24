import {moves,clip,detector} from './strikes.js?v=23'
import {posture,crouch} from './posture.js'
const ids=Object.keys(moves)
const DAMAGE={jab:10,cross:15,hook:18,uppercut:20,elbow:16,knee:19,teep:14,round:22}
const CHECK_KEY='kinex-boxing-cam-check-v1'
function analyzeVideo(video){
 if(!video||!video.videoWidth)return {brightness:0,clarity:0,res:'—'}
 const c=document.createElement('canvas');c.width=64;c.height=48
 const ctx=c.getContext('2d');if(!ctx)return {brightness:0,clarity:0,res:'—'}
 ctx.drawImage(video,0,0,64,48)
 const d=ctx.getImageData(0,0,64,48).data
 let sum=0,sumSq=0,n=64*48
 for(let i=0;i<d.length;i+=4){
  const l=.299*d[i]+.587*d[i+1]+.114*d[i+2]
  sum+=l;sumSq+=l*l
 }
 const mean=sum/n,std=Math.sqrt(Math.max(0,sumSq/n-mean*mean))
 return {brightness:Math.round(mean),clarity:Math.round(std),res:`${video.videoWidth}×${video.videoHeight}`}
}
function checkReport(name,video,hint){
 const {brightness,clarity,res}=analyzeVideo(video)
 const dark=brightness<35,blown=brightness>235,blocked=clarity<16
 const ok=!dark&&!blown&&!blocked
 const msg=dark?'Too dark — add light or uncover lens':blown?'Overexposed — reduce backlight':blocked?'View unclear/blocked — wipe or uncover lens':'View clear & ready'
 return {name,ok,brightness,clarity,res,hint,msg}
}
export function boxing(){
 const el=id=>document.getElementById(id)
 const stanceTracker=posture()
 let depth=0,bend=0,lastDraw=0
 let homeX=null,homeS=null,moveX=0,moveZ=0,lean=0,targetX=0,targetZ=0,targetLean=0
 el('standTall').onclick=()=>{stanceTracker.reset();depth=0;homeX=null;homeS=null;targetX=0;targetZ=0;targetLean=0}
 const sensor=detector(),idle=clip('guard'),enemyPunch=clip('cross',1),menu=el('moveMenu')
 let current,next,stamp=-1,score=0,combo=0,cue='',end=0,lastCue=0,feedback='',notice=0,seen=0
 let enemyHp=100,playerHp=100,enemyState='idle',enemyStateAt=0,lastGuard=0,lastWindup=0,dmgText='',dmgAt=0,callout='',calloutAt=0
 const lead=()=>Number(el('stance').value)
 function display(id,text){const n=el(id);if(n&&n.textContent!==text)n.textContent=text}

 // Build FPP overlay once inside #stage
 const stage=el('stage')
 let overlay=el('fppOverlay'),enemyEl,hpYou,hpEnemy,dmgEl,callEl,warnEl
 if(stage&&!overlay){
  overlay=document.createElement('div');overlay.id='fppOverlay'
  overlay.innerHTML=`
   <div style="position:absolute;top:10px;left:12px;right:12px;display:flex;gap:14px;align-items:center">
    <div style="flex:1"><div style="font:700 11px system-ui;color:#fff;text-shadow:0 1px 4px #000">YOU <span id=fppYouTxt>100%</span></div><div style="height:8px;background:rgba(0,0,0,.55);border-radius:6px;overflow:hidden"><div id=fppYouBar style="width:100%;height:100%;background:#2ecc71;transition:width 160ms"></div></div></div>
    <div style="flex:1;text-align:right"><div style="font:700 11px system-ui;color:#fff;text-shadow:0 1px 4px #000">ENEMY <span id=fppEnemyTxt>100%</span></div><div style="height:8px;background:rgba(0,0,0,.55);border-radius:6px;overflow:hidden"><div id=fppEnemyBar style="width:100%;height:100%;background:#ff744d;margin-left:auto;transition:width 160ms"></div></div></div>
   </div>
   <div id=fppWarn style="display:none;position:absolute;top:42px;left:50%;transform:translateX(-50%);background:#d92b2b;color:#fff;padding:5px 14px;border-radius:8px;font:800 13px system-ui">INCOMING! GUARD / CROUCH</div>
   <svg id=fppEnemy viewBox="0 0 220 260" style="position:absolute;bottom:-12px;left:50%;width:min(42%,230px);height:auto;transform:translateX(-50%);transition:transform 130ms ease,filter 130ms ease,opacity 200ms ease">
    <ellipse cx="110" cy="68" rx="34" ry="40" fill="#c98f74"/>
    <path d="M76 58 Q110 22 144 58 L140 42 Q110 18 80 42 Z" fill="#23262f"/>
    <circle cx="96" cy="66" r="4" fill="#181b22"/><circle cx="124" cy="66" r="4" fill="#181b22"/>
    <rect x="64" y="108" width="92" height="122" rx="28" fill="#2c3340"/>
    <circle cx="110" cy="152" r="24" fill="none" stroke="#ff744d" stroke-width="4" stroke-dasharray="6 4"/>
    <circle cx="110" cy="152" r="7" fill="#ff744d"/>
    <ellipse id=fppGL cx="52" cy="148" rx="23" ry="27" fill="#cc3910"/>
    <ellipse id=fppGR cx="168" cy="148" rx="23" ry="27" fill="#cc3910"/>
   </svg>
   <div id=fppDmg style="display:none;position:absolute;top:36%;left:50%;transform:translate(-50%,-50%);font:900 40px system-ui;color:#ffd166;text-shadow:0 4px 16px rgba(0,0,0,.85)"></div>
   <div id=fppCall style="display:none;position:absolute;top:52%;left:50%;transform:translate(-50%,-50%);background:rgba(255,116,77,.94);color:#14181f;padding:10px 28px;border-radius:14px;font:900 clamp(26px,4vw,44px) system-ui;letter-spacing:.04em;text-transform:uppercase;box-shadow:0 10px 30px rgba(0,0,0,.45)"></div>
  `
  stage.append(overlay)
 }
 enemyEl=el('fppEnemy');hpYou=el('fppYouBar');hpEnemy=el('fppEnemyBar');dmgEl=el('fppDmg');callEl=el('fppCall');warnEl=el('fppWarn')

 // One-time initial camera checkup (Mac + side iPhone)
 let checkDone=false
 try{checkDone=localStorage.getItem(CHECK_KEY)==='1'}catch{}
 if(stage&&!checkDone&&!el('fppCheck')){
  const box=document.createElement('div');box.id='fppCheck'
  box.innerHTML=`
   <h3>Initial Camera Checkup (runs once only)</h3>
   <p style="margin:0 0 8px;color:#b8c2cf">Check height &amp; clear view for your Mac camera and optional side iPhone camera. After this, it will never check again.</p>
   <div><label>Mac cam <select id=chkMac></select></label> <label>Side iPhone cam <select id=chkSide><option value="">None / skip</option></select></label></div>
   <div style="margin-top:6px"><button id=chkRun class=primary>Run Checkup</button><button id=chkDone>Done — Start Boxing</button></div>
   <div id=chkOut style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"></div>
   <video id=chkV1 autoplay playsinline muted style="display:none"></video>
   <video id=chkV2 autoplay playsinline muted style="display:none"></video>
  `
  stage.append(box)
  const md=navigator.mediaDevices
  const selMac=el('chkMac'),selSide=el('chkSide'),out=el('chkOut'),v1=el('chkV1'),v2=el('chkV2')
  let streams=[]
  const stopAll=()=>{streams.forEach(s=>s.getTracks().forEach(t=>t.stop()));streams=[]}
  const loadDevices=async()=>{
   try{
    const list=(await md.enumerateDevices()).filter(d=>d.kind==='videoinput')
    selMac.innerHTML='';selSide.innerHTML='<option value="">None / skip</option>'
    list.forEach((d,i)=>{
     selMac.add(new Option(d.label||'Camera '+(i+1),d.deviceId))
     selSide.add(new Option(d.label||'Camera '+(i+1),d.deviceId))
    })
    const iphone=list.find(d=>/iphone|continuity/i.test(d.label))
    if(iphone)selSide.value=iphone.deviceId
    else if(list[1])selSide.value=list[1].deviceId
   }catch{}
  }
  loadDevices()
  const renderReport=r=>`<div style="padding:8px;border-radius:8px;background:${r.ok?'#143022':'#3a1e16'};border:1px solid ${r.ok?'#2ecc71':'#ff744d'};font-size:12px"><b>${r.name}</b> — ${r.ok?'PASS':'CHECK'}<div>${r.msg}</div><div>Light ${r.brightness} · Clarity ${r.clarity} · ${r.res}</div><div style="color:#cfd6df;margin-top:2px">Height: ${r.hint}</div></div>`
  el('chkRun').onclick=async()=>{
   stopAll();out.innerHTML='<div style="font-size:12px;color:#b8c2cf">Checking cameras…</div>'
   const reports=[]
   try{
    const s1=await md.getUserMedia({video:selMac.value?{deviceId:{exact:selMac.value}}:{facingMode:'user'},audio:false})
    streams.push(s1);v1.srcObject=s1;await v1.play().catch(()=>{})
    await loadDevices()
    await new Promise(r=>setTimeout(r,450))
    reports.push(checkReport('Mac Camera (Front)',v1,'Chest-to-eye height, 1–1.5 m away, facing straight ahead.'))
    if(selSide.value&&selSide.value!==selMac.value){
     try{
      const s2=await md.getUserMedia({video:{deviceId:{exact:selSide.value}},audio:false})
      streams.push(s2);v2.srcObject=s2;await v2.play().catch(()=>{})
      await new Promise(r=>setTimeout(r,450))
      reports.push(checkReport('Side iPhone Camera',v2,'Hip-to-shoulder height at 90° side angle, 1.5–2 m away.'))
     }catch{reports.push({name:'Side iPhone Camera',ok:false,brightness:0,clarity:0,res:'—',hint:'Hip-to-shoulder height at 90° side angle.',msg:'Could not open side iPhone camera'})}
    }
    out.innerHTML=reports.map(renderReport).join('')
   }catch(e){out.innerHTML=`<div style="color:#ff744d;font-size:12px">${e?.message||'Camera check failed'}</div>`}
   finally{stopAll()}
  }
  el('chkDone').onclick=()=>{
   stopAll();checkDone=true
   try{localStorage.setItem(CHECK_KEY,'1')}catch{}
   box.remove()
  }
 }

 function target(t){
  const choices=ids.filter(x=>x!==cue)
  cue=choices[Math.floor(Math.random()*choices.length)]
  lastCue=t
 }
 function perform({name,side},t,preview=false){
  const [label,duration]=moves[name]
  current={name,side,at:t,duration,sample:clip(name,side)}
  display('strikeName',(preview?'Preview · ':'')+label)
  callout=label.toUpperCase()+'!';calloutAt=t+900
  if(name==='guard'){lastGuard=t}
  const dmg=DAMAGE[name]||0
  if(dmg&&enemyHp>0&&playerHp>0&&!preview){
   enemyHp=Math.max(0,enemyHp-dmg)
   enemyState=enemyHp<=0?'ko':'hit';enemyStateAt=t
   dmgText=enemyHp<=0?'KO!':'-'+dmg;dmgAt=t+700
   score+=dmg*10;combo++
   feedback=label+' · '+dmgText;notice=t+520
  }
  if(preview)return
  if(end){
   if(name===cue){
    combo++;score+=100+10*Math.min(10,combo-1)
    feedback='Matched · '+label;target(t)
   }else if(!dmg){combo=0;feedback=label+' · Try again'}
  }else if(!dmg)feedback='Registered · '+label
  notice=t+520
 }
 function reset(){
  stanceTracker.reset();depth=bend=lastDraw=0
  homeX=null;homeS=null;moveX=moveZ=lean=targetX=targetZ=targetLean=0
  current=next=null;stamp=-1;end=combo=score=seen=notice=0;cue='';sensor.reset()
  enemyHp=100;playerHp=100;enemyState='idle';lastWindup=0;dmgText='';callout=''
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
  score=combo=0;enemyHp=100;playerHp=100;enemyState='idle';lastWindup=performance.now()
  current=next=null;notice=0;menu.inert=true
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
   if(depth>.18)lastGuard=t
   // Track body lateral position (step left/right), depth (step forward/back), and torso lean
   const b=measurement.body,w=measurement.world
   if(b&&b[11]&&b[12]&&b[23]&&b[24]){
    const hx=(b[23].x+b[24].x)*.5
    const sw=Math.hypot(b[11].x-b[12].x,b[11].y-b[12].y)
    if(homeX===null&&sw>.04){homeX=hx;homeS=sw}
    if(homeX!==null&&homeS>.04){
     const mir=el('mirror')?.getAttribute('aria-pressed')!=='false'?1:-1
     targetX=Math.max(-.95,Math.min(.95,(homeX-hx)*mir*2.2))
     targetZ=Math.max(-.85,Math.min(.85,(sw/homeS-1)*1.4))
    }
   }
   if(w&&w[11]&&w[12]&&w[23]&&w[24]){
    const sx=(w[11].x+w[12].x)*.5,sy=(w[11].y+w[12].y)*.5
    const hxw=(w[23].x+w[24].x)*.5,hyw=(w[23].y+w[24].y)*.5
    targetLean=Math.max(-.42,Math.min(.42,Math.atan2(sx-hxw,Math.max(.08,hyw-sy))))
    if(Math.abs(targetLean)>.16)lastGuard=t
   }
   if(!current?.preview){
    const event=sensor.read(measurement.world,measurement.body,stamp,lead())
    if(event){
     if(current)next=event
     else perform(event,t)
    }
   }
  }
  // Enemy windup attack during active round
  if(enemyHp>0&&playerHp>0&&end){
   if(enemyState==='idle'&&t-lastWindup>5200){enemyState='windup';enemyStateAt=t;lastWindup=t}
   if(enemyState==='windup'&&t-enemyStateAt>950){
    const safe=t-lastGuard<1200
    if(!safe){playerHp=Math.max(0,playerHp-10);dmgText='-10 HP';dmgAt=t+700}
    else{dmgText='DEFENDED!';dmgAt=t+700}
    enemyState='idle';enemyStateAt=t
   }
  }
  if(enemyState==='hit'&&t-enemyStateAt>240)enemyState='idle'

  const tracking=seen&&t-seen<450
  const tgt=tracking&&!current?.preview&&!['teep','round','knee'].includes(current?.name)?depth:0
  const k=1-Math.exp(-Math.min(90,t-lastDraw)/48)
  bend+=(tgt-bend)*k
  moveX+=((tracking?targetX:0)-moveX)*k
  moveZ+=((tracking?targetZ:0)-moveZ)*k
  lean+=((tracking?targetLean:0)-lean)*k
  lastDraw=t
  if(bend<.012)bend=0
  window.__kinexBodyPos={x:+moveX.toFixed(3),z:+moveZ.toFixed(3),lean:+lean.toFixed(3),crouch:+bend.toFixed(3)}
  const leanDeg=Math.round(lean*180/Math.PI)
  const posText=`X ${moveX>=0?'+':''}${moveX.toFixed(2)}m · Z ${moveZ>=0?'+':''}${moveZ.toFixed(2)}m · Lean ${leanDeg}°`
  display('stanceDepth',!tracking?'Stand upright':bend>.12?'Crouch '+Math.round(bend*100)+'% · '+posText:posText)
  el('bout').disabled=!tracking&&!end
  display('ringHint',tracking?'Camera active · Throw a punch at the enemy':'Start camera or preview a move')
  display('ringScore',score+' pts · ×'+combo)
  display('ringTime',end?Math.ceil((end-t)/1000)+' s':'Free play')
  display('ringCue',enemyHp<=0?'KO! You win':playerHp<=0?'Knocked out':t<notice?feedback:end?'Next · '+moves[cue][0]:current?'':tracking?'FPP Ready · Hands up':'Shadow boxing')
  if(!current)display('strikeName',tracking?'Watching':'Ready')

  // Update FPP overlay
  if(hpYou){hpYou.style.width=playerHp+'%';display('fppYouTxt',playerHp+'%')}
  if(hpEnemy){hpEnemy.style.width=enemyHp+'%';display('fppEnemyTxt',enemyHp+'%')}
  if(warnEl)warnEl.style.display=enemyState==='windup'?'block':'none'
  if(dmgEl){
   if(dmgText&&t<dmgAt){dmgEl.textContent=dmgText;dmgEl.style.color=dmgText.includes('HP')?'#ff4d4d':'#ffd166';dmgEl.style.display='block'}
   else dmgEl.style.display='none'
  }
  if(callEl){
   if(callout&&t<calloutAt){callEl.textContent=callout;callEl.style.display='block'}
   else callEl.style.display='none'
  }
  if(enemyEl){
   enemyEl.style.opacity=enemyState==='ko'?'0.38':'0.94'
   enemyEl.style.transform=enemyState==='hit'?'translateX(-50%) translateY(-8px) scale(.9)':enemyState==='windup'?'translateX(-50%) scale(1.12)':enemyState==='ko'?'translateX(-50%) translateY(70px) rotate(18deg) scale(.85)':'translateX(-50%) scale(1)'
   enemyEl.style.filter=enemyState==='hit'?'drop-shadow(0 0 22px #ff744d) brightness(1.35)':enemyState==='windup'?'drop-shadow(0 0 20px #ff2e2e)':'drop-shadow(0 8px 18px rgba(0,0,0,.45))'
  }
  // Render 3D First-Person POV (same eyeView as Avatar > First-person POV view) + 3D fighting enemy
  if(!rig)return
  const pose=current?current.sample((t-current.at)/current.duration):idle(0)
  const breathe=.007*Math.sin(t*.004)
  for(const i of [0,7,8,11,12,13,14,15,16])pose[i].y+=breathe
  crouch(pose,bend)
  rig.update(pose,pose,[],[],false,bend)
  rig.root.position.x=moveX
  rig.root.position.z=moveZ-.14*bend
  rig.root.rotation.z=lean
  if(rig.enemy){
   const ePose=enemyState==='windup'?enemyPunch(Math.min(1,(t-enemyStateAt)/950)):idle(0)
   const sway=.02*Math.sin(t*.003)
   for(const i of [0,7,8,11,12,13,14,15,16])ePose[i].y+=breathe
   rig.enemy.update(ePose,ePose,[],[],false,0)
   rig.enemy.root.visible=true
   rig.enemy.root.position.x=sway
   rig.enemy.root.position.z=enemyState==='hit'?1.72:enemyState==='windup'?1.18:1.45
   rig.enemy.root.rotation.x=enemyState==='ko'?-Math.PI/2.1:enemyState==='hit'?-.18:0
  }
  rig.render(width,height,.87,false,true,.36,.035)
 }
 return {reset,tick}
}

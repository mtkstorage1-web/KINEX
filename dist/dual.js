import {sideTracking} from './side.js?v=19'
const phone=d=>/iphone|continuity|apple camera/i.test(d.label)&&!/desk\s*view/i.test(d.label)
const mac=d=>/facetime|macbook|built.in|studio display|imac/i.test(d.label)&&!phone(d)
const release=s=>s?.getTracks().forEach(t=>t.stop())
const track=s=>s?.getVideoTracks()[0]
const key=s=>track(s)?.getSettings?.().deviceId||''
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
export function dual(primary,connect,makeTracker=sideTracking){
 const $=id=>document.getElementById(id),md=navigator.mediaDevices,side=$('sideFeed'),menu=$('auxChoice'),tracker=makeTracker(side)
 let aux=null,version=0,busy=false,scan=0
 function note(t){$('sideNote').textContent=t;$('sideAlert').textContent=t}
 function lock(x){
 busy=x
 for(const id of ['pairPhone','scanSide','addSide'])$(id).disabled=x
 menu.disabled=x||!!aux
 $('pairPhone').disabled=x||!!aux
 }
 function stopSide(reason='Side camera off'){
 version++;tracker.stop();release(aux);aux=null;side.srcObject=null;$('angles').hidden=true
 $('addSide').textContent='Start side view';lock(false);note(reason)
 }
 function isMain(d){
 const t=track(primary())
 return t&&(key(primary())?d.deviceId===key(primary()):d.label&&d.label===t.label)
 }
 async function refresh(){
 if(!md?.enumerateDevices||!md.getUserMedia)throw Error('Open KINEX directly in a secure browser tab and allow camera access.')
 const n=++scan
 const list=(await md.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId&&!/desk\s*view/i.test(d.label))
 if(n!==scan)return list
 const old=menu.value
 menu.length=1
 for(const [i,d] of list.entries()){
 const option=new Option((d.label||'Camera '+(i+1))+(isMain(d)?' · Main':''),d.deviceId)
 option.disabled=!!isMain(d);menu.add(option)
 }
 menu.value=list.some(d=>!isMain(d)&&d.deviceId===old)?old:''
 $('foundCams').textContent=list.length?'Browser sees '+list.map((d,i)=>(d.label||'Camera '+(i+1))+(isMain(d)?' (main)':'')).join(' · '):'No cameras visible to this browser yet.'
 return list
 }
 function explain(e){
 return ({NotAllowedError:'Camera access blocked. Allow this website and your browser in Mac System Settings → Privacy & Security → Camera, then reopen KINEX.',NotReadableError:'Camera busy or simultaneous capture unavailable. Quit other camera apps, connect by USB, and try desktop Chrome.',OverconstrainedError:'The selected camera changed. Refresh and select it again.',NotFoundError:'Camera missing. Connect by USB, trust the Mac, lock and mount the iPhone, then refresh.',AbortError:'Capture was interrupted. Close other camera apps and retry.'})[e.name]||e.message
 }
 async function openSide(d,n){
 if(!primary()||isMain(d))throw Error('Choose a different main camera in Setup first.')
 note('Opening '+(d.label||'side camera')+'…')
 const s=await md.getUserMedia({audio:false,video:{deviceId:{exact:d.deviceId},width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}})
 if(version!==n){release(s);return}
 aux=s
 const t=track(s)
 if(!t||t.readyState==='ended'||key(s)&&key(s)!==d.deviceId||key(s)&&key(s)===key(primary()))throw Error('The browser did not open a separate camera. Select the Mac camera in Setup and retry.')
 t.onended=()=>{if(aux===s)stopSide('Side camera disconnected. Return to Devices and reconnect.')}
 t.onmute=()=>{if(aux===s){tracker.reset('Side camera paused');note('Side camera paused. Lock the iPhone and check its connection.')}}
 t.onunmute=()=>{if(aux===s)note(t.label+' · Connected')}
 menu.value=d.deviceId
 $('addSide').textContent='Stop side view'
 // The video must be visible before Safari starts playback.
 location.hash='#lab'
 document.body.classList.remove('devices');$('hardware').hidden=true
 $('angles').hidden=false;side.muted=true;side.playsInline=true;side.srcObject=s
 let timer
 try{
 await Promise.race([side.play(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('No video started. Check the iPhone, connect over USB and retry.')),9000)})])
 }finally{clearTimeout(timer)}
 if(n!==version||aux!==s)return
 if(track(primary())?.muted||t.muted)throw Error('One camera paused when both opened. Try desktop Chrome or use Setup → Use iPhone for single-camera tracking.')
 note(t.label+' · Automatic single-person tracking.')
 tracker.start()
 }
 async function run(mode){
 if(busy)return
 if(aux&&mode==='side')return stopSide()
 let n=++version
 lock(true)
 try{
 let list=await refresh()
 if(n!==version)return
 if(!primary()&&!list.some(d=>d.label)){
 note('Allow camera access so KINEX can list available devices.')
 const probe=await md.getUserMedia({video:true,audio:false})
 try{list=await refresh()}finally{release(probe)}
 if(n!==version)return
 }
 if(mode==='scan')return note(aux?'Side camera connected.':list.some(d=>phone(d)&&isMain(d))?'iPhone is the main camera. Use Connect Mac + iPhone to switch.':list.some(phone)?'iPhone found. Choose Connect Mac + iPhone.':'Choose a named side camera or use Connect Mac + iPhone to scan again.')
 const selected=mode==='side'?menu.value:''
 let target=list.find(d=>d.deviceId===selected)
 for(let i=0;!target&&i<=10;i++){
 const phones=list.filter(phone)
 if(phones.length>1)return note('Multiple iPhones found. Select one manually and choose Start side view.')
 if(phones.length){target=phones[0];break}
 if(i===10)break
 note('Searching for iPhone… '+(10-i)+' s. Lock and mount it or connect by USB.')
 await sleep(1000);if(n!==version)return
 list=await refresh();if(n!==version)return
 }
 if(!target)return note('No iPhone identified. If your phone has a custom name, select it manually. Otherwise check the steps below.')
 if(!primary()||isMain(target)||mode==='pair'&&!mac(track(primary()))){
 const main=list.find(d=>mac(d)&&d.deviceId!==target.deviceId)
 if(!main)return note('Select the Mac camera under Setup first, then start the side view.')
 if(!isMain(main)){
 note('Starting Mac camera. Confirm yourself in the main view.')
 await connect(main.deviceId)
 if(!primary()||key(primary())&&key(primary())!==main.deviceId)return
 // Changing the main stream also shuts down the previous side session.
 n=version;lock(true)
 }
 }
 if(n!==version||!primary())return
 await openSide(target,n)
 }catch(e){
 if(n===version){
 const reason=explain(e)
 if(aux){stopSide(reason);location.hash='#devices'}else note(reason)
 }
 }finally{if(n===version)lock(false)}
 }
 $('scanSide').onclick=()=>run('scan')
 $('addSide').onclick=()=>run('side')
 $('pairPhone').onclick=()=>run('pair')
 const update=()=>refresh().catch(e=>note(explain(e)))
 md?.addEventListener?.('devicechange',()=>{if(!busy)update()})
 window.addEventListener('hashchange',()=>{if(location.hash==='#devices'&&!busy)update()})
 if(location.hash==='#devices')update()
 return {sidePose:time=>tracker.snapshot(time),stopSide,refresh:update,isSide:k=>!!aux&&k===key(aux)}
}

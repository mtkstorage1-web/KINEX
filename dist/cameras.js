export function cameraPicker({current,connect,release}){
 const $=id=>document.getElementById(id),md=navigator.mediaDevices,menu=$('cam')
 let busy=false,version=0,devices=[]
 const phone=d=>/iphone|continuity camera/i.test(d.label)&&!/desk view/i.test(d.label)
 function status(s){$('cameraNote').textContent=s}
 function track(){return current()?.getVideoTracks()[0]}
 function selected(){return track()?.getSettings?.().deviceId||''}
 function show(){
 let t=track(),cfg=t?.getSettings?.()
 $('cameraSource').textContent=t?(t.label||'Active camera')+(cfg?.width?' · '+cfg.width+' × '+cfg.height:''):'Camera source'
 $('cameraSource').title=$('cameraSource').textContent
 }
 async function refresh(){
 if(!md?.enumerateDevices){status('Open KINEX in its own HTTPS browser tab.');return []}
 let n=++version
 const list=(await md.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId)
 if(n!==version)return devices
 let value=selected()||menu.value
 menu.length=1
 list.forEach((d,i)=>menu.add(new Option(d.label||'Camera '+(i+1),d.deviceId)))
 menu.value=list.some(d=>d.deviceId===value)?value:''
 devices=list;show()
 if(!busy)status(list.some(phone)?'iPhone detected. Select it below or use the shortcut.':list.some(d=>d.label)?'Choose a camera below. If your iPhone is missing, check the setup steps.':'Allow camera access to reveal device names.')
 return list
 }
 function lock(x){busy=x;for(let id of ['cam','usePhone','refreshCam','useCam'])$(id).disabled=x}
 async function apply(auto){
 if(busy)return
 lock(true)
 try{
 let id=menu.value
 if(auto){
 status('Checking for Continuity Camera…')
 let list=await refresh()
 if(!current()&&!list.some(d=>d.label)){
 status('Allow temporary camera access to identify cameras on this Mac.')
 let probe=await md.getUserMedia({audio:false,video:true})
 try{list=await refresh()}finally{release(probe)}
 }
 const matches=list.filter(phone)
 if(matches.length!==1){status(matches.length?'Several iPhones are available. Choose one below.':'No iPhone label found. Select it manually if listed, or follow the setup steps and refresh.');return}
 id=matches[0].deviceId
 }
 if(!current()||!id||id!==selected()){
 status('Connecting camera…')
 await connect(id)
 }
 show();status('Connected to '+(track()?.label||'the selected camera')+'.')
 $('config').close()
 }catch(e){status(e.name==='NotAllowedError'?'Allow camera access in your browser settings.':e.message||'Unable to open camera. Refresh and retry.')}
 finally{lock(false)}
 }
 $('usePhone').onclick=()=>apply(true);$('useCam').onclick=()=>apply(false)
 $('refreshCam').onclick=()=>refresh().catch(e=>status(e.message))
 $('settings').onclick=$('cameraSource').onclick=()=>{$('config').showModal();$('refreshCam').click()}
 md?.addEventListener?.('devicechange',()=>{if(!busy)refresh().catch(()=>{})})
 function watch(s){
 const t=s.getVideoTracks()[0]
 t.onmute=()=>{if(current()===s)$('err').textContent='Camera paused. Lock and mount the iPhone again or select another camera in Setup.'}
 t.onunmute=()=>{if(current()===s){$('err').textContent='';show()}}
 show();refresh().catch(()=>{})
 }
 return {watch,show,refresh}
}

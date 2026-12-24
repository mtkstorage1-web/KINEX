import {dual} from './dual.js?v=23'
const ids=['left_hand','right_hand','waist','left_ankle','right_ankle']
const states={missing:'Not detected',read_error:'Read error',unstable:'Hold still',calibrating:'Calibrating'}
export function decode(p){
 if(!p||!ids.includes(p.id))return
 const strap=typeof p.strap==='boolean'?p.strap:null
 if('state' in p)return typeof p.state==='string'&&Object.hasOwn(states,p.state)?{state:p.state,strap}:undefined
 const axes=['ax','ay','az','gx','gy','gz'].map(k=>p[k])
 if(!ids.includes(p.id)||!axes.every(Number.isFinite)||Math.hypot(...axes.slice(0,3))>32||axes.slice(3).some(n=>Math.abs(n)>2100))return
 return {strap,axes,speed:Math.hypot(...axes.slice(3)),impulse:Math.abs(Math.hypot(...axes.slice(0,3))-1)}
}
export function rigControls(primary,receive,connect){
 const $=id=>document.getElementById(id),local=location.port==='8765'&&['127.0.0.1','localhost'].includes(location.hostname)
 const rows=ids.map((id,i)=>{
 const r=document.createElement('div')
 const name=['Left glove','Right glove','Waist','Left ankle','Right ankle'][i]
 r.innerHTML='<b>'+name+'</b><span></span><span></span><span></span><button aria-label="Confirm wearing '+name+'"></button><span></span><output></output><output></output>'
 $('units').append(r)
 const row={cells:r.children,worn:false,lastMove:0,lastSeen:null}
 r.children[4].onclick=()=>{row.worn=!row.worn;render()}
 return row
 })
 let wifi={},usb={},port,reader,closing=false
 const note=t=>$('rigNote').textContent=t
 if(local){
 async function poll(){
 try{
 const res=await fetch('/imu',{cache:'no-store',signal:AbortSignal.timeout(1200)})
 if(!res.ok)throw Error()
 const data=await res.json()
 wifi={}
 for(let id of ids)if(data[id]?.axes?.length===6||data[id]?.state)wifi[id]={...data[id],at:performance.now()-data[id].age*1000}
 $('network').textContent='Wi-Fi receiver · UDP 4210'
 }catch{$('network').textContent='Receiver unavailable · restart bridge.py';wifi={}}
 setTimeout(poll,80)
 }
 poll()
 }
 function render(){
 const now=performance.now(),live={}
 ids.forEach((id,i)=>{
 const u=usb[id],w=wifi[id],wired=u&&now-u.at<1000,d=wired?u:w
 const row=rows[i],[,board,chip,motion,strap,age,acc,gyro]=row.cells
 const online=d&&now-d.at<1000,valid=online&&!d.state
 if(online)row.lastSeen=d.at
 const elapsed=row.lastSeen===null?null:Math.max(0,now-row.lastSeen)
 age.textContent=elapsed===null?'—':elapsed<1000?Math.floor(elapsed)+' ms':elapsed<60000?Math.floor(elapsed/1000)+' s':'> 1 min'
 board.textContent=online?'On · '+(wired?'USB':'Wi-Fi'):elapsed===null?'No signal':'Link lost'
 board.className=online?'connected':''
 chip.textContent=!online?'Unknown':valid?'Streaming':states[d.state]
 chip.className=valid?'connected':online?'attention':''
 const auto=online&&typeof d.strap==='boolean'
 if(!online||auto||d.state==='calibrating')row.worn=false
 strap.disabled=!online||auto||d.state==='calibrating'
 strap.textContent=!online?'Unknown':auto?(d.strap?'Closed':'Open'):row.worn?'Worn ✓':'Mark worn'
 strap.setAttribute('aria-label',row.cells[0].textContent+' strap · '+strap.textContent)
 strap.setAttribute('aria-pressed',String(!!(auto?d.strap:row.worn)))
 if(!valid){row.lastMove=0;motion.textContent='Inactive';motion.className='';acc.textContent=gyro.textContent='—';return}
 live[id]={...d,impulse:now-(d.peakAt??d.at)<220?d.impulse:0}
 if(d.speed>25||Math.abs(Math.hypot(...d.axes.slice(0,3))-1)>.15)row.lastMove=d.at
 const moving=row.lastMove&&now-row.lastMove<450
 motion.textContent=moving?'Moving':'Still'
 motion.className=moving?'connected':''
 acc.textContent=d.axes.slice(0,3).map(x=>x.toFixed(2)).join('  ')
 gyro.textContent=d.axes.slice(3).map(x=>x.toFixed(1)).join('  ')
 })
 receive(live)
 $('sensor').textContent=$('countLive').textContent=Object.keys(live).length+' / 5 streaming'
 }
 render();setInterval(render,100)
 const btn=$('serial')
 if(!navigator.serial){btn.disabled=true;note('Open in desktop Chrome for USB or use the Mac package for Wi-Fi.')}
 async function closeUSB(){closing=true;await reader?.cancel().catch(()=>{})}
 btn.onclick=async()=>{
 if(port)return closeUSB()
 btn.disabled=true;closing=false
 try{
 port=await navigator.serial.requestPort()
 await port.open({baudRate:230400})
 reader=port.readable.getReader()
 btn.textContent='Disconnect USB';btn.disabled=false;note('USB open · Hold the tracker still while it starts.')
 let buffer='',decoder=new TextDecoder()
 while(!closing){
 const {value,done}=await reader.read()
 if(done)break
 const lines=(buffer+decoder.decode(value,{stream:true})).split('\n')
 buffer=lines.pop().slice(-512)
 for(let line of lines)try{
 const p=JSON.parse(line),d=decode(p)
 if(!d)continue
 const at=performance.now(),old=usb[p.id]
 let peakAt=at
 if(old&&at-old.peakAt<160&&old.impulse>d.impulse){peakAt=old.peakAt;d.impulse=old.impulse}
 usb[p.id]={...d,at,peakAt};note('USB connected · '+p.id.replace('_',' '))
 }catch{if(line.startsWith('Check MPU'))note(line)}
 }
 note('USB disconnected.')
 }catch(e){note(e.name==='NotFoundError'?'No port selected.':'USB unavailable. Close Serial Monitor and reconnect. '+e.message)}
 finally{reader?.releaseLock();reader=null;await port?.close().catch(()=>{});port=null;usb={};btn.textContent='Connect USB';btn.disabled=false}
 }
 const cameras=dual(primary,connect)
 window.addEventListener('pagehide',()=>{cameras.stopSide();closeUSB()})
 return cameras
}

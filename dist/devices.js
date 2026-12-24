const ids=['left_hand','right_hand','waist','left_ankle','right_ankle']
const names=['Left glove','Right glove','Waist','Left ankle','Right ankle']
const colors=['#62efd5','#b6a1ff','#ffab69']
const $=id=>document.getElementById(id)
export function plot(canvas,points,end,span,axis,mini=false){
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 const ctx=canvas.getContext('2d'),ratio=Math.min(devicePixelRatio||1,2)
 if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
 }
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h)
 const l=mini?0:39,r=w-5,top=mini?2:9,bottom=h-(mini?2:21),mid=(top+bottom)/2
 const data=points.filter(p=>p.t>=end-span&&p.t<=end)
 let peak=axis?30:1.25
 for(const p of data)if(p.axes)for(let i=axis;i<axis+3;i++)peak=Math.max(peak,Math.abs(p.axes[i])*1.08)
 const max=axis?Math.ceil(peak/10)*10:Math.ceil(peak*2)/2
 ctx.font='10px monospace';ctx.fillStyle='#829aaf';ctx.lineWidth=1
 for(let i=0;i<=(mini?0:4);i++){
 const y=mini?mid:top+(bottom-top)*i/4
 ctx.strokeStyle=y===mid?'#355363':'#1c303e';ctx.beginPath();ctx.moveTo(l,y);ctx.lineTo(r,y);ctx.stroke()
 if(!mini&&i%2===0){ctx.textAlign='right';ctx.fillText(String(max*(1-i/2)),l-6,y+3)}
 }
 if(!mini)for(let i=0;i<=10;i++){
 let x=l+(r-l)*i/10
 ctx.strokeStyle='#1c303e';ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke()
 if(i%2===0){ctx.textAlign=i===10?'right':i?'center':'left';ctx.fillText(i===10?'0 s':((i-10)*span/10000)+' s',x,h-4)}
 }
 for(let i=0;i<3;i++){
 ctx.strokeStyle=colors[i];ctx.lineWidth=mini?1.15:1.8;ctx.beginPath()
 let prev=null
 for(const p of data){
 if(!p.axes){prev=null;continue}
 const x=r-(end-p.t)*(r-l)/span,y=mid-p.axes[axis+i]*(bottom-top)/(2*max)
 if(prev===null||p.t-prev>320)ctx.moveTo(x,y);else ctx.lineTo(x,y)
 prev=p.t
 }
 ctx.stroke()
 }
 if(!mini&&!data.some(p=>p.axes)){ctx.fillStyle='#93adbf';ctx.textAlign='center';ctx.fillText('Waiting for samples',(l+r)/2,mid-9)}
}
export function dashboard(){
 let selected=0,frozen=null,manual=false
 const history=ids.map(()=>[])
 const cards=names.map((name,i)=>{
 const el=document.createElement('button')
 el.innerHTML='<b>'+name+'</b><canvas aria-hidden="true"></canvas><small>Offline</small>'
 el.onclick=()=>{selected=i;manual=true;draw()}
 $('channels').append(el);return el
 })
 function route(){
 const show=location.hash==='#devices'
 document.body.classList.toggle('devices',show);$('hardware').hidden=!show
 $('deviceLink').removeAttribute('aria-current');$('labLink').removeAttribute('aria-current')
 $(show?'deviceLink':'labLink').setAttribute('aria-current','page')
 if(show)draw()
 window.scrollTo(0,0)
 }
 $('manageCam').onclick=()=>$('settings').click()
 $('powerCam').onclick=()=>$('go').click()
 $('freeze12').onclick=()=>{
 frozen=frozen?null:{end:performance.now(),points:history.map(h=>h.slice())}
 $('freeze12').textContent=frozen?'Resume':'Freeze';draw()
 }
 $('window12').onchange=draw
 function draw(){
 if($('hardware').hidden)return
 const end=frozen?.end??performance.now(),span=+$('window12').value*1000
 const points=frozen?.points??history,series=points[selected],values=series.at(-1)?.axes
 $('waveName').textContent=names[selected]
 $('traceState').textContent=frozen?'Frozen · live capture continues':values?'Live · XYZ':'No current sample'
 $('accVal').textContent=values?values.slice(0,3).map(x=>x.toFixed(2)).join('  ')+' g':'— g'
 $('rotVal').textContent=values?values.slice(3).map(x=>x.toFixed(1)).join('  ')+' °/s':'— °/s'
 plot($('accWave'),series,end,span,0);plot($('rotWave'),series,end,span,3)
 cards.forEach((el,i)=>{
 el.setAttribute('aria-pressed',String(i===selected))
 const last=points[i].at(-1)?.axes
 el.lastElementChild.textContent=last?Math.hypot(...last.slice(0,3)).toFixed(2)+' g · '+Math.round(Math.hypot(...last.slice(3)))+' °/s':$('units').children[i]?.children[2]?.textContent||'Offline'
 plot(el.children[1],points[i],end,span,0,true)
 })
 }
 window.addEventListener('hashchange',route);route()
 return live=>{
 const t=performance.now()
 ids.forEach((id,i)=>{
 let h=history[i],v=live[id]
 if(v&&t-v.at<320){
 if(!h.length||v.at>h.at(-1).t+1)h.push({t:v.at,axes:v.axes})
 }else if(h.at(-1)?.axes)h.push({t,axes:null})
 while(h.length&&h[0].t<t-31000)h.shift()
 })
 if(!frozen&&!manual&&!live[ids[selected]]&&Object.keys(live).length)selected=ids.findIndex(k=>live[k])
 if($('hardware').hidden)return
 $('powerCam').textContent=$('label').textContent
 $('mainName').textContent=$('raw').srcObject?.getVideoTracks()[0]?.label||'Disconnected'
 $('camIssue').textContent=$('err').textContent
 draw()
 }
}

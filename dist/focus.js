export function crop(w,h,portrait,offset){
 const ratio=portrait?9/16:16/9
 const width=Math.min(w,h*ratio),height=width/ratio
 return [(w-width)*offset,(h-height)*offset,width,height]
}
export function people(sets,aspect){
 const list=[]
 sets.forEach((b,id)=>{
 if(!b[12]||[11,12].some(i=>b[i].visibility<.48))return
 const x=(b[11].x+b[12].x)/2,y=(b[11].y+b[12].y)/2
 if(x<0||x>1||y<0||y>1)return
 const hip=b[23].visibility>.5&&b[24].visibility>.5
 const size=Math.max(.065,Math.hypot((b[11].x-b[12].x)*aspect,b[11].y-b[12].y),hip?Math.abs(y-(b[23].y+b[24].y)/2)*.72:0)
 const pts=b.filter(p=>p.visibility>.5)
 if(!pts.length)return
 const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y)
 list.push({id,b,x,y,size,aspect,left:Math.max(.005,Math.min(...xs)-.04/aspect),right:Math.min(.995,Math.max(...xs)+.04/aspect),top:Math.max(.005,Math.min(...ys)-.07),bottom:Math.min(.995,Math.max(...ys)+.045)})
 })
 return list
}
export const recoveryMs=1050
export function follow(previous,list){
 if(!previous)return null
 const ranked=list.map(p=>({p,d:Math.hypot((p.x-previous.x)*p.aspect,p.y-previous.y)/previous.size+Math.abs(Math.log(p.size/previous.size))*.45})).sort((a,b)=>a.d-b.d)
 if(!ranked.length||ranked[0].d>(list.length===1 ? .95 : .65)||ranked[1]&&ranked[1].d-ranked[0].d<.34)return null
 return ranked[0].p
}
export function ownHands(target,list,hands){
 const score=(p,h)=>Math.min(...[15,16].map(i=>p.b[i].visibility>.28?Math.hypot((p.b[i].x-h[0].x)*p.aspect,p.b[i].y-h[0].y):Infinity))
 return hands.map((h,i)=>({i,d:score(target,h),other:Math.min(...list.filter(x=>x.id!==target.id).map(x=>score(x,h)))})).filter(x=>x.d<Math.min(.32,target.size*.85)&&x.d+.04<x.other).sort((a,b)=>a.d-b.d).slice(0,2).map(x=>x.i)
}
// Prefer continuity. If a target disappears, allow a short gap before
// choosing the most central visible torso, independently in each camera.
export function autoTarget(){
 let previous=null,last=-Infinity
 function clear(){previous=null;last=-Infinity}
 function update(list,t){
  if(t-last>recoveryMs)clear()
  let target=list.length===1?list[0]:follow(previous,list)
  if(!target&&!previous&&list.length){
   const score=p=>Math.abs(p.x-.5)*p.aspect-.35*p.size
   target=list.reduce((a,b)=>score(a)<=score(b)?a:b)
  }
  if(target){previous=target;last=t}
  return target||null
 }
 return {clear,update}
}
export function selection(frame,mirror,pause){
 const ctx=frame.getContext('2d'),target=autoTarget(),offset=document.getElementById('offset')
 let portrait=false,pan=.5,ready=false,stamp=0,src=''
 function setReady(value){
  if(ready!==value){ready=value;pause(!ready)}
 }
 function clear(){
  target.clear();setReady(false);src='';stamp=0
  ctx.clearRect(0,0,frame.width,frame.height)
 }
 function setRatio(p){
  clear();portrait=p;pan=.5;offset.value=50
  for(const b of document.querySelectorAll('[data-shape]'))b.setAttribute('aria-pressed',String((b.dataset.shape==='tall')===p))
  document.body.classList.toggle('portrait',p)
 }
 for(const b of document.querySelectorAll('[data-shape]'))b.onclick=()=>setRatio(b.dataset.shape==='tall')
 offset.oninput=e=>{pan=e.target.value/100;clear()}
 setRatio(false)
 return {clear,get ready(){return ready},
 copy(v){
 let w=v.videoWidth,h=v.videoHeight;if(!w||!h)return false
 if(src&&src!==w+'x'+h)clear()
 src=w+'x'+h
 let xPan=mirror()&&w/h>(portrait?9/16:16/9)?1-pan:pan
 const area=crop(w,h,portrait,xPan)
 let scale=Math.max(1,Math.min(80,Math.round(Math.max(area[2],area[3])/16)))
 let W=scale*(portrait?9:16),H=scale*(portrait?16:9)
 if(frame.width!==W||frame.height!==H){frame.width=W;frame.height=H}
 ctx.drawImage(v,...area,0,0,W,H);return true
 },
 update(sets,t){
  stamp=t
  const list=people(sets,frame.width/frame.height),choice=target.update(list,t)
  setReady(!!choice)
  return choice?{id:choice.id,handIds:hs=>ownHands(choice,list,hs)}:null
 },
 stale(t){if(stamp&&t-stamp>1600)clear()}
 }
}

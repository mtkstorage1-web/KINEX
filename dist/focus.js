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
export function selection(frame,mirror,stop,pause){
 const el=id=>document.getElementById(id),panel=el('subjects'),pic=el('finder'),c=pic.getContext('2d'),ctx=frame.getContext('2d')
 let portrait=false,pan=.5,choice=null,locked=false,list=[],visible=[],reason='',stamp=0,missing=0,src=''
 function reacquire(){
 if(panel.open){ask();return}
 clear();pause(true)
 }
 function setRatio(p){
 portrait=p;pan=.5;el('offset').value=50
 for(let b of document.querySelectorAll('[data-shape]'))b.setAttribute('aria-pressed',String((b.dataset.shape==='tall')===p))
 document.body.classList.toggle('portrait',p)
 if(locked||panel.open)reacquire()
 }
 function ask(msg='Choose the person to follow.'){
 stamp=0;c.clearRect(0,0,pic.width,pic.height);locked=false;choice=null;missing=0;reason=msg;list=[];visible=[]
 el('subject').textContent='Select person';el('confirmPerson').disabled=true
 el('pickNote').textContent=msg;el('numbers').replaceChildren();pause(true)
 if(!panel.open)panel.showModal()
 }
 function clear(){
 locked=false;choice=null;missing=0;src='';if(panel.open)panel.close();el('subject').textContent='Select person'
 ctx.clearRect(0,0,frame.width,frame.height);c.clearRect(0,0,pic.width,pic.height)
 }
 function draw(){
 if(!panel.open)return
 const w=frame.width,h=frame.height
 if(pic.width!==w||pic.height!==h){pic.width=w;pic.height=h}
 c.save();if(mirror()){c.translate(w,0);c.scale(-1,1)}c.drawImage(frame,0,0);c.restore()
 visible=list.map(p=>({p,l:(mirror()?1-p.right:p.left)*w,r:(mirror()?1-p.left:p.right)*w,t:p.top*h,b:p.bottom*h})).sort((a,b)=>a.l-b.l)
 let n=visible.length,s=Math.max(22,w/31,h/31)
 if(el('numbers').children.length!==n){
 el('numbers').replaceChildren()
 visible.forEach((_,i)=>{let b=document.createElement('button');b.textContent='Person '+(i+1);b.onclick=()=>{choice=visible[i]?.p;draw()};el('numbers').append(b)})}
 visible.forEach(({p,l,r,t,b},i)=>{
 let picked=p===choice,col=picked?'#72ffce':'#ffffff'
 c.strokeStyle=col;c.lineWidth=s*.1;c.shadowColor='#0d232a';c.shadowBlur=5;c.strokeRect(l,t,r-l,b-t);c.shadowBlur=0
 c.fillStyle=col;c.fillRect(l,t,s,s);c.fillStyle='#112728';c.font='bold '+Math.round(s*.69)+'px Arial';c.textAlign='center';c.fillText(i+1,l+s/2,t+s*.75)
 el('numbers').children[i].setAttribute('aria-pressed',String(picked))
 })
 el('pickNote').textContent=choice?'Check the highlighted box, then confirm.':n?reason:'Keep your face and both shoulders in view.'
 el('confirmPerson').disabled=!choice
 }
 pic.onclick=e=>{
 let rect=pic.getBoundingClientRect(),x=(e.clientX-rect.left)*pic.width/rect.width,y=(e.clientY-rect.top)*pic.height/rect.height
 let dist=p=>Math.hypot((mirror()?1-p.x:p.x)*pic.width-x,p.y*pic.height-y)
 choice=visible.filter(b=>x>=b.l&&x<=b.r&&y>=b.t&&y<=b.b).map(b=>b.p).sort((a,b)=>dist(a)-dist(b))[0]||null;draw()
 }
 el('confirmPerson').onclick=()=>{if(!choice||performance.now()-stamp>900)return;locked=true;missing=0;panel.close();pause(false);el('subject').textContent='✓ Change person'}
 el('stopPick').onclick=stop;panel.oncancel=e=>{e.preventDefault();stop()}
 for(let b of document.querySelectorAll('[data-shape]'))b.onclick=()=>setRatio(b.dataset.shape==='tall')
 el('offset').oninput=e=>{pan=e.target.value/100;choice=null;list=[];draw()}
 setRatio(false)
 return {ask,clear,get ready(){return locked&&!missing},
 copy(v){
 let w=v.videoWidth,h=v.videoHeight;if(!w||!h)return false
 if((locked||panel.open)&&src&&src!==w+'x'+h)reacquire()
 src=w+'x'+h
 let xPan=mirror()&&w/h>(portrait?9/16:16/9)?1-pan:pan
 const area=crop(w,h,portrait,xPan)
 let scale=Math.max(1,Math.min(80,Math.round(Math.max(area[2],area[3])/16)))
 let W=scale*(portrait?9:16),H=scale*(portrait?16:9)
 if(frame.width!==W||frame.height!==H){frame.width=W;frame.height=H}
 ctx.drawImage(v,...area,0,0,W,H);return true
 },
 update(sets,t){
 if(locked&&t-stamp>1600)reacquire()
 stamp=t;list=people(sets,frame.width/frame.height)
 if(!panel.open&&list.length===1){
 if(!locked||missing){pause(false);el('subject').textContent='✓ Change person'}
 choice=list[0];locked=true;missing=0
 }else if(!panel.open&&!locked&&list.length>1){
 ask('Multiple people detected. Choose one.');return null
 }
 if(choice){
 const next=missing&&t-missing>recoveryMs?null:follow(choice,list)
 if(next){choice=next;if(missing){missing=0;pause(false)}}
 else if(locked){
 if(list.length>1||missing&&t-missing>recoveryMs)reacquire()
 else if(!missing){missing=t;pause(true)}
 return null
 }else choice=null
 }
 if(!locked){draw();return null}
 return {id:choice.id,handIds:hs=>ownHands(choice,list,hs)}
 },
 stale(t){if(stamp&&t-stamp>1600&&(locked||choice))reacquire()}
 }
}

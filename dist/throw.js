// Positions are in camera-view pixels. Times are monotonic milliseconds.
export const len=v=>Math.hypot(...v)
export const sub=(p,q)=>p.map((v,i)=>v-q[i])
export const plus=(p,q,s=1)=>p.map((v,i)=>v+s*q[i])
export function motion(samples,size,extra=0){
 const zero={v:[0,0],acc:0,power:0}
 if(samples.length<3)return zero
 const last=samples.at(-1)
 const recent=samples.filter(a=>last.t-a.t<=225)
 if(recent.length<3)return zero
 const vel=(a,b)=>sub(b.p,a.p).map(x=>x*1000/(b.t-a.t))
 let j=recent.length-2
 while(j>1&&last.t-recent[j].t<72)j--
 let b=recent[j],a=recent[0]
 if(last.t-b.t<18||b.t-a.t<18)return zero
 let v=vel(b,last),old=vel(a,b),speed=len(v)
 let acc=Math.max(0,(speed-len(old))*2000/(last.t-a.t))
 // Opening a pinch or resting at the end of a fast reach should not fling the cube.
 if(speed<size*.55||speed>size*7||len(sub(last.p,a.p))<size*.064)return {...zero,acc}
 let gain=1.08+Math.min(.72,acc/size*.05)+Math.min(.25,Math.max(0,extra)*.18)
 let power=Math.min(1,speed*gain/(size*3.6))
 return {v:v.map(n=>n/speed*power*size*3.6),acc,power}
}
export function advance(state,dt,edges,gravity,target,radius){
 let remaining=Math.min(dt,.12)
 while(remaining>0){
 const h=Math.min(1/150,remaining);remaining-=h
 state.v[1]+=gravity*h
 state.p=plus(state.p,state.v,h)
 for(let i=0;i<2;i++){
 let [lo,hi]=edges[i]
 if(state.p[i]<lo||state.p[i]>hi){
 const bottom=i===1&&state.p[i]>hi
 state.p[i]=Math.min(hi,Math.max(lo,state.p[i]))
 state.v[i]*=-.65
 if(bottom){state.v[0]*=.84;if(Math.abs(state.v[1])<gravity*.045)state.v[1]=0}
 }}
 if(len(sub(state.p,target))<=radius)return 'hit'
 if(state.p[1]===edges[1][1]&&len(state.v)<gravity*.025)return 'rest'
 }
 return 'flying'
}

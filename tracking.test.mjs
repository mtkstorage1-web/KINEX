import test from 'node:test'
import assert from 'node:assert/strict'
import {fuse} from './dist/fusion.js'
import {sideTracking} from './dist/side.js'
const points=Array.from({length:33},()=>({x:.5,y:.4,visibility:.95}))
points[0].x=.6
points[23].y=points[24].y=.65
const world=points.map(()=>({x:0,y:0,z:0}))
const side=world.map(p=>({...p}))
side[15].x=.3
test('profile depth, orientation, occlusion and stale fallback',()=>{
 const s={world:side,points,sign:-1,time:100}
 assert.equal(fuse(world,points,s,150,0).world[15].z,-.27)
 assert.equal(fuse(world,points,s,150,1).world[15].z,.27)
 assert.equal(fuse(world,points,s,400,1).used,0)
 assert.equal(fuse(world,points,null,150,0).used,0)
 const hidden=points.map(p=>({...p}))
 hidden[15].visibility=.1
 assert.equal(fuse(world,hidden,s,150,0).world[15].z,-.3)
 assert.equal(fuse(world,points,{...s,points:hidden},150,0).world[15].z,0)
 assert.equal(world[15].z,0)
})
test('single side person automatically drives avatar and recovers after loss',async()=>{
 const ctx=new Proxy({},{get:()=>()=>{}})
 const make=()=>({children:[],getContext:()=>ctx,append(x){this.children.push(x)},replaceChildren(){this.children=[]},setAttribute(){}})
 const nodes={}
 globalThis.document={getElementById:id=>nodes[id]??=make(),createElement:make}
 let frame,seen=true
 globalThis.requestAnimationFrame=f=>{frame=f}
 globalThis.cancelAnimationFrame=()=>{}
 const video={readyState:4,videoWidth:640,videoHeight:480,currentTime:1}
 const tracker=sideTracking(video,async()=>({close(){},detectForVideo:()=>({landmarks:seen?[[],points]:[],worldLandmarks:[[],side]})}))
 await tracker.start()
 frame(100)
 assert.equal(tracker.snapshot().world,side)
 video.currentTime++;frame(200)
 assert.equal(tracker.snapshot(115).time,100)
 assert.equal(fuse(world,points,tracker.snapshot(),200,0).world[15].z,-.27)
 seen=false;video.currentTime++;frame(300)
 assert.equal(tracker.snapshot(),null)
 seen=true;video.currentTime++;frame(900)
 assert.equal(tracker.snapshot().world,side)
 seen=false;video.currentTime++;frame(1000)
 video.currentTime++;frame(2150)
 seen=true;video.currentTime++;frame(2300)
 assert.equal(tracker.snapshot().world,side)
 tracker.stop()
 assert.equal(tracker.snapshot(),null)
})

import {bounded} from './dist/startup.js'
test('startup times out, allows retry and releases late models',async()=>{
 let finish,closed=false
 await assert.rejects(bounded(()=>new Promise(resolve=>{finish=resolve}),'Body',5),/Body timed out/)
 finish({close(){closed=true}})
 assert.equal(await bounded(async()=>42,'Body'),42)
 assert.ok(closed)
})

import {selection} from './dist/focus.js'
test('front auto-locks and returns after long gaps without a picker',()=>{
 const nodes={}
 const canvas={width:640,height:480,getContext:()=>({clearRect(){}})}
 const el=id=>nodes[id]??={...canvas,showModal(){this.open=true},close(){this.open=false}}
 globalThis.document={getElementById:el,querySelectorAll:()=>[],body:{classList:{toggle(){}}}}
 const focus=selection(canvas,()=>false,()=>{})
 assert.equal(focus.update([points],100).id,0)
 assert.equal(focus.update([],200),null)
 focus.stale(2600)
 assert.equal(focus.update([points],3000).id,0)
 assert.ok(focus.ready)
 assert.ok(!el('subjects').open)
})

import {autoTarget} from './dist/focus.js'
test('both cameras can choose among multiple people without input',()=>{
 const tracker=autoTarget()
 const person=x=>({x,y:.4,size:.25,aspect:1})
 const center=person(.52),edge=person(.12)
 assert.equal(tracker.update([edge,center],100),center)
 const moved=person(.55)
 assert.equal(tracker.update([moved,edge],200),moved)
 assert.equal(tracker.update([],300),null)
 assert.equal(tracker.update([edge,center],2000),center)
})

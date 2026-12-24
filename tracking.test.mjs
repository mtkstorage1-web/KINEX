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
test('confirmed side person feeds avatar until loss or stop',async()=>{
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
 nodes.sidePeople.children[0].onclick()
 assert.equal(tracker.snapshot(),null)
 nodes.sideConfirm.onclick()
 video.currentTime++;frame(200)
 assert.equal(fuse(world,points,tracker.snapshot(),200,0).world[15].z,-.27)
 seen=false;video.currentTime++;frame(300)
 assert.equal(tracker.snapshot(),null)
 seen=true;video.currentTime++;frame(900)
 assert.equal(tracker.snapshot().world,side)
 seen=false;video.currentTime++;frame(1000)
 video.currentTime++;frame(2150)
 seen=true;video.currentTime++;frame(2300)
 assert.equal(tracker.snapshot(),null)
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

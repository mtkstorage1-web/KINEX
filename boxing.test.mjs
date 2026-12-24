import test from 'node:test'
import assert from 'node:assert/strict'
import {clip,detector,moves} from './dist/strikes.js'
import {makeRig} from './dist/avatar.js'

test('authored clips register once with varied sampling and either stance',()=>{
 for(const name of Object.keys(moves))for(const lead of [0,1]){
  const side=name==='cross'?1-lead:lead
  const run=clip(name,side)
  for(const step of [33,65])for(let offset=0;offset<step;offset+=5){
   const d=detector(),events=[]
   for(let t=offset;t<1000;t+=step){
    const p=run(t/1000)
    const result=d.read(p,p,100+t,lead)
    if(result)events.push(result)
   }
   assert.deepEqual(events,[{name,side}],name+' at '+offset+'/'+step)
  }
 }
})
test('missing arm cannot score a jab and holding a pose cannot repeat it',()=>{
 const d=detector(),run=clip('jab'),guard=run(0),hit=run(.5)
 assert.equal(d.read(guard,guard,1),null)
 const hidden=structuredClone(hit);hidden[15].visibility=0
 assert.equal(d.read(hit,hidden,50),null)
 assert.equal(d.read(hit,hit,100).name,'jab')
 for(let t=150;t<1500;t+=50)assert.equal(d.read(hit,hit,t),null)
})
test('all clips animate finite 3D poses and return to stance',()=>{
 const rig=makeRig();rig.setBoxing(true)
 for(const name of Object.keys(moves)){
 const run=clip(name,0)
 for(let i=0;i<=20;i++){
 const pose=run(i/20)
 rig.update(pose,pose,[],[],false)
 assert.ok(Number.isFinite(rig.root.position.y))
 }
 assert.ok(Math.abs(run(0)[15].z-run(1)[15].z)<1e-8)
 }
})

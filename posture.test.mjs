import test from 'node:test'
import assert from 'node:assert/strict'
import {posture,crouch} from './dist/posture.js'
import {clip,detector} from './dist/strikes.js'
import {makeRig} from './dist/avatar.js'

test('lower chest bends hips and knees then returns to standing and scores a jab',()=>{
 const h=posture(),rig=makeRig(),strike=detector(),jab=clip('jab')
 const events=[],heights=[]
 for(let i=0;i<55;i++){
 const amount=Number(i>=10&&i<30),t=33*i
 const w=crouch(jab(Math.max(0,(i-29)/15)),amount)
 const b=w.map(p=>({...p,y:.55+.43*p.y+amount*.14}))
 const depth=h.read(w,b,t)
 const action=strike.read(w,b,t)
 if(action)events.push(action.name)
 const p=crouch(jab(0),depth)
 rig.update(p,p,[],[],false,depth)
 heights.push(rig.root.position.y+rig.head.position.y)
 }
 assert.ok(heights[28]<heights[9]-.3)
 assert.ok(Math.abs(heights[54]-heights[9])<.02)
 assert.deepEqual(events,['jab'])
})

test('one knee lift leaves standing height unchanged',()=>{
 const h=posture(),knee=clip('knee')
 for(let i=0;i<20;i++){
 const w=knee(i/20),b=w.map(p=>({...p,y:.55+.43*p.y}))
 assert.ok(h.read(w,b,i*35)<.06)
 }
})

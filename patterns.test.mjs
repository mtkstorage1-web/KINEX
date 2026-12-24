import test from 'node:test'
import assert from 'node:assert/strict'
import {features,examples,predict} from './dist/patterns.js'
import {poseFor} from './dist/drills.js'
import {makeRig} from './dist/avatar.js'

test('starter drills tolerate timing variation and feature noise',()=>{
 for(const {name,seq} of examples){
 const replay=Array.from({length:17},(_,i)=>seq[Math.round(20*(i/16)**1.17)].map((v,j)=>v+.035*Math.sin(i*37+j*13)))
 assert.equal(predict(replay),name)
 }
})
test('reject stillness, incomplete tracking and unrelated templates',()=>{
 const w=poseFor('ready')
 assert.equal(predict(Array(20).fill(features(w))),null)
 w[15].visibility=.2
 assert.equal(features(w),null)
 assert.equal(predict(examples[0].seq,[examples[10]]),null)
})
test('personalized sequence is recognized after adding it',()=>{
 const seq=[...examples[2].seq.slice(0,10),...examples[11].seq.slice(10)]
 assert.equal(predict(seq,[...examples,{seq,name:'Custom'}]),'Custom')
})
test('rig supports mirrored motion and finite joint rotations',()=>{
 const rig=makeRig()
 for(const mirror of [true,false]){
 for(const key of ['ready','bend','reach','kick','top']){
 const w=poseFor(key)
 rig.update(w,w,[],[],mirror)
 for(const name of ['Lumbar','Mid spine','Upper spine','Neck','Left wrist','Right ankle']){
 const o=rig.root.getObjectByName(name)
 assert.ok(o.position.toArray().every(Number.isFinite))
 assert.ok(Math.abs(o.quaternion.length()-1)<1e-5)
 }
 }
 }
})

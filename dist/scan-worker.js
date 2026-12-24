// Classic worker so MediaPipe can import its generated WASM loader.
let detector
onmessage=async ({data:{hands,image,time}})=>{
 try{
 if(!image){
 const name=hands?'hand_landmarker':'pose_landmarker_lite'
 const [{FilesetResolver,HandLandmarker,PoseLandmarker},buffer]=await Promise.all([
 import('./vision_bundle.mjs'),
 fetch('./'+name+'.task',{cache:'force-cache'}).then(r=>{
 if(!r.ok)throw Error('Model download failed: '+r.status)
 return r.arrayBuffer()
 })])
 const files=await FilesetResolver.forVisionTasks(new URL('./wasm',location.href).href)
 const options={baseOptions:{modelAssetBuffer:new Uint8Array(buffer)},runningMode:'VIDEO'}
 detector=await (hands?HandLandmarker.createFromOptions(files,{...options,numHands:2}):
 PoseLandmarker.createFromOptions(files,{...options,numPoses:2}))
 postMessage({ready:true})
 }else{
 const {landmarks,worldLandmarks}=detector.detectForVideo(image,time)
 postMessage({landmarks,worldLandmarks})
 }
 }catch(e){postMessage({error:e.message})}
 finally{image?.close()}
}

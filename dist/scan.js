// One in-flight bitmap per detector. Never queue old camera frames.
export async function scanner(hands,fallback,quality='full'){
 if(typeof Worker==='undefined'||!globalThis.OffscreenCanvas||!globalThis.createImageBitmap)return fallback()
 let worker,pending,local,closed=false
 function send(message,transfer=[]){
 return new Promise((resolve,reject)=>{
 pending={resolve,reject}
 worker.postMessage(message,transfer)
 })
 }
 async function downgrade(error){
 worker?.terminate()
 if(closed)return
 console.warn('Switching to inline tracking:',error)
 local=await fallback()
 if(closed)local.close()
 }
 try{
 worker=new Worker(new URL('./scan-worker.js?v=23',import.meta.url))
 worker.onmessage=({data})=>data.error?pending.reject(Error(data.error)):pending.resolve(data)
 worker.onerror=e=>pending.reject(Error(e.message))
 await send({hands,quality})
 }catch(e){await downgrade(e)}
 return {
 async detectForVideo(canvas,time){
 if(local)return local.detectForVideo(canvas,time)
 try{
 const image=await createImageBitmap(canvas)
 if(closed){image.close();throw Error('Stopped')}
 return await send({image,time},[image])
 }catch(e){
 await downgrade(e)
 if(!closed)return local.detectForVideo(canvas,time)
 }
 },
 close(){closed=true;worker?.terminate();pending?.reject(Error('Stopped'));local?.close()}
 }
}

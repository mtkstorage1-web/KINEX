// Dispose a late MediaPipe result after timeout so a retry owns the tracker.
export async function bounded(start,label,ms=150000){
 let timer,expired=false
 const limit=new Promise((_,reject)=>{
 timer=setTimeout(()=>{expired=true;reject(Error(label+' timed out. Check your connection.'))},ms)
 })
 try{
 return await Promise.race([limit,start().then(value=>{
 if(expired){value?.close?.();return}
 return value
 })])
 }finally{clearTimeout(timer)}
}

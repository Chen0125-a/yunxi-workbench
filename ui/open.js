// The desktop has a local, read-only load operation. Start it while the browser
// is resolving the rest of the module graph. Consume it once and release the data.
(() => {
 const native=window.chrome?.webview
 if(!native)return
 let done
 window.yunxiOpening=new Promise(resolve=>{done=resolve})
 function receive({data}){
  if(data.id!=='opening'&&!(data.event==='error'&&data.error?.includes('已停止')))return
  native.removeEventListener('message',receive)
  done(data)
 }
 native.addEventListener('message',receive)
 native.postMessage({id:'opening',op:'load',args:{}})
})()

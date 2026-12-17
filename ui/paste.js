import {trackAttachment} from './core.js'
import {rpc,uid,toast} from './core.js'

// Only the files delivered with a paste event are candidates. Never query the
// system clipboard or use HTML, URLs, drop payloads or a filename as source.
const MiB=1024*1024
const formats=new Set(['image/png','image/jpeg','image/webp'])
let queued=0,tail=Promise.resolve()
function dimensions(bytes){
 const d=new DataView(bytes),u16=i=>d.getUint16(i),le16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i)
 const le24=i=>le16(i)+d.getUint8(i+2)*65536
 if(d.byteLength<26)return
 if(u32(0)===0x89504e47&&u32(4)===0x0d0a1a0a&&u32(12)===0x49484452)return [u32(16),u32(20)]
 if(u32(0)===0x52494646&&u32(8)===0x57454250&&d.byteLength>=30){
  const tag=u32(12)
  if(tag===0x56503858)return [le24(24)+1,le24(27)+1]
  if(tag===0x56503820)return [le16(26)&16383,le16(28)&16383]
  if(tag===0x5650384c)return [(le16(21)&16383)+1,((le24(22)>>6)&16383)+1]
 }
 if(u16(0)===0xffd8){
  for(let i=2;i+9<d.byteLength;){
   if(d.getUint8(i++)!==255)break
   const tag=d.getUint8(i++)
   if(tag===255){i--;continue}
   if(tag===0xda||tag===0xd9)break
   if(tag>=0xc0&&tag<=0xcf&&![0xc4,0xc8,0xcc].includes(tag))return [u16(i+5),u16(i+3)]
   const len=u16(i)
   if(len<2)break
   i+=len
  }
 }
}
async function check(file){
 if(!formats.has(file.type.toLowerCase()))throw Error('支持粘贴 PNG、JPEG 和 WebP 图片，其他文件请用「附件」。')
 if(file.size>20*MiB)throw Error('原图超过 20 MB，请先裁剪或使用附件引用。')
 const [w,h]=dimensions(await file.slice(0,256*1024).arrayBuffer())||[]
 if(!w||!h)throw Error('无法识别图片内容，请重新复制。')
 if(Math.max(w,h)>12288||w*h>20*1024*1024)throw Error('原图分辨率过大，请先裁剪或使用附件引用。')
}
function base64(blob){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onerror=()=>reject(Error('无法读取粘贴图片。'))
  reader.onload=()=>resolve(reader.result.split(',')[1])
  reader.readAsDataURL(blob)
 })
}
async function png(file){
 let image
 try{image=await createImageBitmap(file)}catch{throw Error('无法解码图片，请尝试重新截图。')}
 const {width:w,height:h}=image
 const canvas=document.createElement('canvas')
 try{
  // Strip metadata and limit decoded, transported and persisted data separately.
  let scale=Math.min(1,3072/Math.max(w,h),Math.sqrt(5*1024*1024/(w*h)))
  for(let pass=0;pass<4;pass++){
   canvas.width=Math.max(1,Math.floor(w*scale))
   canvas.height=Math.max(1,Math.floor(h*scale))
   const ctx=canvas.getContext('2d')
   if(!ctx)throw Error('当前无法处理图片，请稍后再试。')
   ctx.imageSmoothingQuality='high'
   ctx.drawImage(image,0,0,canvas.width,canvas.height)
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
   if(!blob?.size)throw Error('无法转换图片，请重新复制。')
   if(blob.size<=4*MiB)return base64(blob)
   scale*=Math.min(.85,.94*Math.sqrt(4*MiB/blob.size))
  }
  throw Error('图片压缩后仍然过大，请先裁剪。')
 }finally{image.close();canvas.width=canvas.height=1}
}
async function store(files){
 const refs=[]
 try{
  for(const file of files)await check(file)
  for(const file of files){
   const data=await png(file)
   const path=await rpc('pasteImage',{data})
   if(typeof path!=='string'||!path)throw Error('未收到附件的保存路径。')
   if(refs.some(r=>r.path===path))continue
   const name=file.name.split(/[\\/]/).pop().replace(/\.[^.]+$/,'').slice(0,110)
   const title=name&&name.toLowerCase()!=='image'?name+'.png':'粘贴图片 · '+new Date().toLocaleTimeString('zh-CN',{hourCycle:'h23'})
   refs.push({type:'file',id:uid(),title,path,use:'参考'})
  }
 }catch(err){
  const message=err.message||'请检查数据目录的写入权限。'
  if(!refs.length)toast('图片未粘贴。'+message)
  else Object.defineProperty(refs,'warning',{value:'部分图片未保存。'+message})
 }
 return refs
}
export async function pasteImages(event){
 const data=event.clipboardData
 if(event.type!=='paste'||event.defaultPrevented||!data?.files?.length||data.getData('text/plain'))return []
 event.preventDefault()
 if(data.files.length>6){toast('一次最多粘贴 6 张图片。');return []}
 if(queued+data.files.length>8){toast('还有图片正在保存，请稍后再粘贴。');return []}
 const files=Array.from(data.files)
 queued+=files.length
 const task=trackAttachment(tail.then(()=>store(files)))
 tail=task.catch(()=>{})
 try{return await task}finally{queued-=files.length}
}

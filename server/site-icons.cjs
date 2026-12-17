'use strict'
// Desktop cache only. No URL is requested. The HTML is never mounted or run.
const fs=require('node:fs'),path=require('node:path')
const {createHash,randomUUID}=require('node:crypto')
const {crc32}=require('node:zlib')
const key=host=>createHash('sha256').update(host).digest('hex')
const cachePath=dir=>path.join(dir,'网站图标-v1.json')
const maxSource=32*1024*1024,maxCache=12*1024*1024
function png(data){
 if(typeof data!=='string'||!data.length||data.length>48*1024||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))return false
 const bytes=Buffer.from(data,'base64')
 if(bytes.length<57||bytes.toString('base64')!==data||bytes.readBigUInt64BE()!==0x89504e470d0a1a0an)return false
 let image=false
 for(let i=8;i+12<=bytes.length;){
  const n=bytes.readUInt32BE(i),end=i+8+n,type=bytes.toString('latin1',i+4,i+8)
  if(end+4>bytes.length||crc32(bytes.subarray(i+4,end))!==bytes.readUInt32BE(end))return false
  if(i===8){
   if(type!=='IHDR'||n!==13)return false
   const w=bytes.readUInt32BE(16),h=bytes.readUInt32BE(20)
   if(!w||!h||w>256||h>256)return false
  }else if(type==='IHDR'||type==='acTL')return false
  if(type==='IDAT')image=true
  if(type==='IEND')return image&&!n&&end+4===bytes.length
  i=end+4
 }
 return false
}
function parseIcons(html){
 const found=new Map()
 if(typeof html!=='string'||html.length>maxSource||!/<\!DOCTYPE NETSCAPE-Bookmark-file-1>/i.test(html.slice(0,520)))throw Error('请选择浏览器导出的收藏夹 HTML 文件。')
 for(const [tag] of html.matchAll(/<a\s[^<>]{1,65536}>/gi)){
  const url=tag.match(/\shref\s*=\s*["']([^"']{1,8192})["']/i)?.[1]
  const data=tag.match(/\sicon\s*=\s*["']data:image\/png;base64,([^"']+)["']/i)?.[1]
  if(!url||!data||!/^https?:\/\//i.test(url)||!png(data))continue
  try{
   const u=new URL(url)
   if(!u.username&&!u.password&&u.host)found.set(key(u.host.toLowerCase()),data)
  }catch{}
 }
 return found
}
function read(dir){
 const file=cachePath(dir)
 if(!fs.existsSync(file))return {}
 const stat=fs.lstatSync(file)
 if(!stat.isFile()||stat.size>maxCache)throw Error('本地图标缓存异常，请检查数据目录。')
 let obj
 try{obj=JSON.parse(fs.readFileSync(file,'utf8'))}catch{throw Error('图标缓存无法读取，原网站仍可正常使用。')}
 if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error('图标缓存格式异常。')
 return obj
}
function loadIcons(dir,hosts){
 if(!Array.isArray(hosts)||hosts.length>256)throw Error('一次最多读取 256 个域名的图标。')
 const data=read(dir),out=[]
 let bytes=0
 for(const host of new Set(hosts)){
  if(typeof host!=='string'||!host||host.length>320)continue
  const b64=data[key(host.toLowerCase())]
  if(png(b64)&&bytes+b64.length<4*1024*1024){out.push([host,b64]);bytes+=b64.length}
 }
 return out
}
function saveIcons(dir,file,hosts){
 if(!/\.html?$/i.test(file)||fs.statSync(file).size>maxSource)throw Error('请选择不超过 32 MB 的浏览器收藏夹 HTML 文件。')
 const found=parseIcons(fs.readFileSync(file,'utf8'))
 const allowed=hosts&&new Set(hosts.map(key))
 const data=read(dir)
 let matched=0,updated=0
 for(const [k,v] of found){
  if(allowed&&!allowed.has(k))continue
  matched++
  if(data[k]!==v){data[k]=v;updated++}
 }
 if(updated){
  const text=JSON.stringify(data)
  if(Buffer.byteLength(text)>maxCache)throw Error('图标缓存超过 12 MB，未更改原缓存。')
  const dst=cachePath(dir),tmp=dst+'.'+randomUUID()+'.tmp'
  fs.writeFileSync(tmp,text,{flag:'wx',mode:0o600})
  try{fs.renameSync(tmp,dst)}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
 }
 return {found:found.size,matched,updated}
}
module.exports={parseIcons,saveIcons,loadIcons,cachePath}

// Series are a read-only view over titles. Only explicit filing changes personal categories.
import {isSite,shelfType,siteKey,resourceFolders} from './resource-folders.js'
export function formatOf(r){
 if(r.kind==='网站')return '网站'
 const ext=(r.path||'').split('.').at(-1).toLowerCase()
 if(/^(jpe?g|png|bmp|webp|gif|avif|jfif|tiff?|heic|svg)$/.test(ext))return '图片'
 if(/^(mp4|mov|webm|mkv|avi|m4v|wmv|flv)$/.test(ext))return '视频'
 if(/^(mp3|aac|flac|wav|m4a|ogg|opus)$/.test(ext))return '音频'
 return r.path?'文件':r.url?'链接':'灵感'
}
const prefix=/^([^|｜·\n]{1,48}?)\s*(?:[|｜]|\s+·\s+)\s*(.+)$/
export function seriesOf(r){
 const m=r.title?.trim().match(prefix)
 return m?.[1].trim()||''
}
export function topicOf(r){
 const body=r.title?.trim().match(prefix)?.[2]
 return body?.match(prefix)?.[1].trim()||''
}
export function collections(rows){
 const groups=new Map()
 for(const r of rows){
  if(r.kind==='网站')continue
  const key=seriesOf(r)
  if(!key)continue
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(r)
 }
 return [...groups].filter(([,items])=>items.length>1).sort((a,b)=>b[1].length-a[1].length)
}
export function archived(db,id){return db.settings?.resourceTrash?.find(x=>x.record.id===id)?.record}
// Only resolve old links. New pickers, search and MCP still read the live catalogue.
export function resolveRecord(db,type,id){
 return db[type]?.find?.(x=>x.id===id)??(type==='resources'?archived(db,id):type==='prompts'?db.settings?.promptTrash?.find(x=>x.record.id===id)?.record:undefined)
}
export function recycle(db,record,group,assign){
 const old=db.resources,prev=db.settings.resourceTrash,recent=db.recent,hadRecent=Object.hasOwn(db,'recent')
 if(!old.includes(record)||archived(db,record.id))throw Error('条目已变化，请刷新后重试。')
 const undo=assign(shelfType('resources',record),[record.id],'')
 db.resources=old.filter(r=>r!==record)
 // The bin holds the previous group. Never leave deleted IDs on active shelves.
 const s=db.settings.shelves
 if(s?.siteLoose?.includes(record.id))db.settings.shelves={...s,siteLoose:s.siteLoose.filter(id=>id!==record.id)}
 db.recent=(recent||[]).filter(x=>x.type!=='resources'||x.id!==record.id)
 db.settings.resourceTrash=[{record,group,at:Date.now()},...(prev||[])]
 return ()=>{
  db.resources=old;undo()
  if(hadRecent)db.recent=recent
  else delete db.recent
  if(prev)db.settings.resourceTrash=prev
  else delete db.settings.resourceTrash
 }
}
export function recover(db,record,assign){
 const prev=db.settings.resourceTrash,old=db.resources
 const row=prev?.find(e=>e.record===record)
 if(!row||old.some(r=>r.id===record.id))throw Error('条目已变化，请刷新后重试。')
 const norm=p=>String(p||'').replaceAll('/','\\').toLowerCase()
 if(old.some(r=>record.path&&norm(r.path)===norm(record.path)||record.url&&isSite(r)===isSite(record)&&(record.url===r.url||siteKey(record.url)&&siteKey(record.url)===siteKey(r.url))))throw Error('库中已存在相同文件或网址。回收站里的记录已保留。')
 const type=shelfType('resources',record)
 const group=resourceFolders(db)[type].find(x=>x.name===row.group)
 db.resources=[record,...old]
 let undo
 try{undo=assign(type,[record.id],group?.name||'')}catch(error){db.resources=old;throw error}
 db.settings.resourceTrash=prev.filter(e=>e!==row)
 return ()=>{undo();db.resources=old;db.settings.resourceTrash=prev}
}

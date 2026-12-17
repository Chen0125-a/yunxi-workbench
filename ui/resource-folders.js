// Read old, mixed shelves without writing to the database. Only an explicit
// filing operation commits the split. Original descriptions/categories survive.
export const isSite=r=>r?.kind==='网站'
export const shelfType=(type,r)=>type==='resources'&&isSite(r)?'sites':type
export const siteHost=url=>{
 if(typeof url!=='string'||!/^https?:\/\/[^/\\\s?#]/i.test(url)||/[\u0000-\u001f\\]/.test(url))return ''
 try{const u=new URL(url);return /^(http|https):$/.test(u.protocol)&&!u.username&&!u.password?u.host.toLowerCase():''}catch{return ''}
}
export function siteKey(value){
 if(!siteHost(value))return ''
 // Browsers add a slash at the origin. Preserve paths, fragments and query strings.
 return new URL(value).href
}
export const normalizedName=x=>String(x||'').normalize('NFKC').toLowerCase().replace(/\s+/g,'')
export function groupName(raw){
 const text=String(raw||'').trim().replace(/\s+/g,' ')
 return text.length<=32&&!['全部','全部分类','未分类','待整理'].includes(normalizedName(text))?text:''
}
const cache=new WeakMap()
export function resourceFolders(db){
 const all=db.settings?.shelves||{},records=db.resources||[]
 const prev=cache.get(db)
 if(prev&&prev.records===records&&prev.n===records.length&&prev.first===records[0]&&prev.last===records.at(-1)&&prev.assets===all.resources&&prev.sites===all.sites&&prev.loose===all.siteLoose)return prev.result
 const siteIds=new Set(records.filter(isSite).map(r=>r.id)),legacy=new Map()
 const resources=[]
 for(const g of all.resources||[]){
  const keep=[]
  for(const id of g.items){
   if(siteIds.has(id))legacy.set(id,g.name)
   else keep.push(id)
  }
  if(keep.length===g.items.length)resources.push(g)
  else if(keep.length)resources.push({...g,items:keep})
 }
 const assigned=new Set(all.siteLoose||[]),groups=new Map()
 function place(name,id){
  const k=normalizedName(name)
  if(!groups.has(k))groups.set(k,{name,items:[]})
  if(id&&!assigned.has(id)){groups.get(k).items.push(id);assigned.add(id)}
 }
 for(const g of all.sites||[]){
  place(g.name)
  for(const id of g.items)if(siteIds.has(id))place(g.name,id)
 }
 for(const r of records){
  if(!siteIds.has(r.id)||assigned.has(r.id))continue
  const old=legacy.get(r.id),name=old&&old!=='网站与工具'?old:groupName(r.category)||old
  if(name)place(name,r.id)
 }
 const result={resources,sites:[...groups.values()]}
 cache.set(db,{records,n:records.length,first:records[0],last:records.at(-1),assets:all.resources,sites:all.sites,loose:all.siteLoose,result})
 return result
}
export function folderIndex(db){
 const {resources,sites}=resourceFolders(db)
 return new Map([...resources,...sites].flatMap(g=>g.items.map(id=>[id,g.name])))
}
export function refile(db,type,list){
 const old=db.settings.shelves||{},next={...old,...resourceFolders(db),[type]:list}
 // Keep the category on each record as its source. Persist only personal
 // overrides. Filing a picture must never freeze unrelated website categories.
 const sites=new Map((db.resources||[]).filter(isSite).map(r=>[r.id,groupName(r.category)]))
 const explicit=new Set((old.sites||[]).flatMap(g=>g.items))
 const grouped=new Set(next.sites.flatMap(g=>g.items))
 const keep=new Set((old.sites||[]).map(g=>g.name))
 next.sites=next.sites.map(g=>({name:g.name,items:g.items.filter(id=>explicit.has(id)||sites.get(id)!==g.name)}))
 if(type!=='sites')next.sites=next.sites.filter(g=>g.items.length||keep.has(g.name))
 next.siteLoose=[...sites].filter(([id,source])=>!grouped.has(id)&&source).map(([id])=>id)
 return next
}
export function remapTrash(trash,type,move){
 return trash.map(t=>shelfType('resources',t.record)===type?{...t,group:move(t.group)}:t)
}

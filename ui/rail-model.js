// Sidebar editing is a transaction. The editor works on group names, stable IDs
// and counts only. Text, file paths and project references never go into the form.
import {resourceFolders,refile,remapTrash} from './resource-folders.js'
import {indexTree,makeName,renameTree,leaf} from './doc-tree.js'
import {sceneOf,moveToScene,revise,unfiled,normal} from './prompt-index.js'

const defaults={
 prompts:[['home','场景概览'],['all','全部提示词'],['recent','最近使用'],['star','我的星标'],['templates','工作流模板'],['trash','回收站']],
 sites:[['web','全部网站'],['star','星标网站'],['waiting','待整理'],['trash','回收站']],
 resources:[['home','素材概览'],['all','全部素材'],['star','我的星标'],['waiting','待整理'],['web','资源网站'],['trash','回收站']],
 docs:['全部文档','收藏','最近打开','待整理','路径异常'].map(name=>[name,name]),
 skills:[['fav','我的收藏']],
 flows:[['项目','进行中'],['归档','已归档'],['草稿','独立草稿']]
}
export function shortcuts(db,type,all=false,reset=false){
 const src=reset?[]:db.settings?.sidebarViews?.[type]||[]
 const order=defaults[type].map(([id,base])=>{
  const item=src.find(x=>x.id===id)
  return {id,base,name:item?.name||base,hidden:!!item?.hidden,rank:item?src.indexOf(item):Infinity}
 })
 return order.filter(x=>all||!x.hidden).sort((a,b)=>a.rank-b.rank)
}
export const labelFor=(db,type,id)=>shortcuts(db,type,true).find(x=>x.id===id)?.name||id
export function sortedBy(list,order,key=x=>x){
 const rank=new Map((order||[]).map((k,i)=>[k,i]))
 return [...list].sort((a,b)=>(rank.get(key(a))??Infinity)-(rank.get(key(b))??Infinity))
}
export const categoryList=text=>String(text||'').split(/[，,、;；]/).map(x=>x.trim()).filter(Boolean)
export const categories=db=>[...new Set([...(db.settings.promptCategories||[]),...db.prompts.flatMap(r=>categoryList(r.category))])]
export const templateScenes=(db,scene)=>{
 const active=new Set(db.templates.map(t=>scene(t)[0]))
 return [...new Set([...(db.settings?.templateGroups||[]),...['建模','视频制作','绘图','文案','文档整理','项目交付'].filter(k=>active.has(k)),...active])]
}
const row=(name,count=0,extra={})=>({name,old:name,count,...extra})
export function makeDraft(db,type,context={}){
 const prefs=db.settings,sections=[]
 const add=(key,title,noun,items,help)=>sections.push({key,title,noun,items,help,dirty:false})
 if(type==='prompts'){
  const scenes=context.groups.filter(([k])=>k!==unfiled).map(([k,items])=>row(k,items.length))
  add('scene','使用场景','场景',scenes,'这里的顺序也用于首页场景卡片。')
  add('category','分类','分类',categories(db).map(k=>row(k,db.prompts.filter(r=>categoryList(r.category).includes(k)).length)),'分类和使用场景可以分别整理。')
 }
 if(type==='resources'||type==='sites'){
  add(type,type==='sites'?'网站分类':'素材分类','分类',resourceFolders(db)[type].map(g=>row(g.name,g.items.length)),type==='sites'?'这里的顺序也用于全部网站。删除分类会保留网站。':'只整理素材，原文件留在原位。网站有独立的分类。')
 }
 if(type==='docs'){
  const folders=structuredClone(prefs.shelves.docs)
  add('docs','我的文件夹','文件夹',folders,'点击文件夹进入下一级，排序只影响当前层。')
 }
 if(type==='skills'){
  add('skills','使用场景','场景',context.catalogue.scenes.map(s=>row(s.name,s.rows.length,{id:s.id,custom:s.custom})),'包含待试用技能。要调整里面的技能，可回到场景点「编辑场景」。')
 }
 if(type==='flows'){
  const scene=context.scene
  add('flows','场景模板','场景',templateScenes(db,scene).filter(k=>k!=='其他').map(k=>row(k,db.templates.filter(t=>scene(t)[0]===k).length)),'调整模板的场景归属，已有项目画布保持原样。')
 }
 add('quick',type==='flows'?'项目管理':'快捷入口','入口',shortcuts(db,type,true),'这里可以改显示名、调整顺序或隐藏入口，随时可以恢复。')
 const get=k=>sections.find(x=>x.key===k)
 const removed=new Map()
 let serial=0
 function children(parent){
  return indexTree(get('docs').items,db.docs).under(parent)
 }
 function order(section,list,parent){
  if(section.key==='docs')list.forEach((item,i)=>item.sortRank=i)
  else section.items=list
  section.dirty=true
 }
 function edit(section,item,text,parent=''){
  const {key,items,noun}=section
  const name=text.trim().replace(/\s+/g,' ')
  if(key==='docs'){
   const full=makeName(items,parent,name,item?.name)
   if(item){
    const siblings=children(parent)
    renameTree(items,item.name,full)
    order(section,siblings,parent)
   }
   else{
    const siblings=children(parent)
    items.push({name:full,items:[],parent})
    order(section,[...siblings,items.at(-1)],parent)
   }
  }else{
   const max=key==='quick'?18:key==='skills'?36:32
   if(!normal(name)||name.length>max)throw Error('请用 1 到 '+max+' 个字符填写'+noun+'名称。')
   const reserved={scene:[unfiled,'未分类'],category:['未分类','全部分类'],resources:['未分类','全部分类','全部',unfiled],sites:['未分类','全部分类','全部',unfiled],flows:['其他'],skills:['我的收藏']}[key]||[]
   if(reserved.some(v=>normal(v)===normal(name)))throw Error('这个名称已用于导航，请换一个。')
   if(key==='category'&&/[,，、;；]/.test(name)||key==='scene'&&/\s+·\s+/.test(name))throw Error('名称不能含有分隔符。')
   if(items.some(r=>r!==item&&normal(r.name)===normal(name)))throw Error('已有同名'+noun+'，请换一个名称。')
   if(key==='skills'&&context.catalogue.all.some(r=>r.id!==item?.id&&normal(r.name)===normal(name)))throw Error('场景名已被使用。已删除的场景可以在「管理场景与资料」恢复。')
   if(item)item.name=name
   else items.push(row(name,0,{old:null,token:++serial}))
  }
  section.dirty=true
 }
 function erase(section,item,dest=null){
  const {key,items}=section
  if(key==='quick'||!items.includes(item)||item===dest||dest&&!items.includes(dest))throw Error('请重新选择。')
  if(key==='docs'){
   // Promote child folders as a unit. Abort on conflicts before modifying the draft.
   const copy=structuredClone(items),p=item.parent||''
   const kids=indexTree(copy,[]).under(item.name)
   for(const child of kids){
    const full=makeName(copy,p,leaf(child),child.name)
    renameTree(copy,child.name,full)
   }
   section.items=copy.filter(g=>g.name!==item.name)
   order(section,children(p),p)
  }else{
   items.splice(items.indexOf(item),1)
   if(dest)dest.count+=item.count
   item.collection=key
   removed.set(item,dest)
  }
  section.dirty=true
 }
 function target(key,old){
  const group=get(key)
  if(!group?.dirty)return old
  const kept=group.items.find(x=>x.old===old)
  if(kept)return kept.name
  let obj=[...removed.keys()].find(x=>x.old===old&&x.collection===key)
  if(!obj)return old
  while(obj&&removed.has(obj))obj=removed.get(obj)
  return obj?.name||''
 }
 function reset(section){
  section.items=shortcuts(db,type,true,true);section.dirty=true
 }
 function changes(uid){
  const settings={},records={},changed=k=>get(k)?.dirty
  if(type==='skills'&&!get('skills').items.length&&get('quick').items.every(x=>x.hidden))throw Error('请至少保留一个场景或打开收藏入口。')
  if(changed('quick')){
   const quick=get('quick').items
   settings.sidebarViews={...prefs.sidebarViews,[type]:quick.map(({id,name,hidden})=>({id,name,hidden}))}
  }
  if(changed('docs'))settings.shelves={...prefs.shelves,docs:get('docs').items}
  if(changed('resources')||changed('sites')){
   const groups=resourceFolders(db)[type]
   const list=get(type).items.map(r=>({name:r.name,items:groups.filter(g=>target(type,g.name)===r.name).flatMap(g=>g.items)}))
   settings.shelves=refile(db,type,list)
   if(prefs.resourceTrash)settings.resourceTrash=remapTrash(prefs.resourceTrash,type,name=>target(type,name))
  }
  if(changed('scene')||changed('category')){
   if(changed('scene'))settings.promptScenes=get('scene').items.map(x=>x.name)
   if(changed('category'))settings.promptCategories=get('category').items.map(x=>x.name)
   const update=r=>{
    const old=sceneOf(r),name=target('scene',old)
    const cats=categoryList(r.category),mapped=cats.map(v=>target('category',v))
    const modified=mapped.some((v,i)=>v!==cats[i])
    if(!modified&&old===name)return r
    const next={...r,...(old!==name?moveToScene(r,name):{})}
    if(modified)next.category=[...new Set(mapped.filter(Boolean))].join('，')
    return revise(r,next)
   }
   records.prompts=db.prompts.map(update)
   if(prefs.promptTrash)settings.promptTrash=prefs.promptTrash.map(t=>({...t,record:update(t.record)}))
  }
  if(changed('skills')){
   const studio=structuredClone(prefs.skillStudio),items=get('skills').items
   const find=s=>s.custom?studio.custom.find(x=>x.id===s.id):(studio.adjust[s.id]??={})
   for(const s of context.catalogue.scenes){
    const item=items.find(x=>x.id===s.id)
    if(!item)find(s).removed=true
    else if(item.name!==s.name)find(s).name=item.name
   }
   studio.order=items.map(item=>{
    if(item.id)return item.id
    const id=uid()
    studio.custom.push({id,name:item.name,manual:true,items:[]})
    return id
   })
   settings.skillStudio=studio
  }
  if(changed('flows')){
   settings.templateGroups=get('flows').items.map(item=>item.name)
   records.templates=db.templates.map(t=>{
    const [old,direction]=context.scene(t),name=target('flows',old)
    return name===old?t:{...t,scene:name||'其他',direction}
   })
  }
  return {settings,records}
 }
 return {type,sections,children,order,edit,erase,target,reset,changes}
}

// Publish one replacement per changed key. Failure restores even missing preferences.
export async function saveDraft(db,draft,uid,save,flush){
 const {records,settings}=draft.changes(uid),undo=[]
 for(const [obj,patch] of [[db.settings,settings],[db,records]]){
  for(const [k,v] of Object.entries(patch)){
   const before=obj[k],had=Object.hasOwn(obj,k)
   undo.push(()=>{if(had)obj[k]=before;else delete obj[k]})
   obj[k]=v
  }
 }
 try{save();await flush()}catch(error){
  for(const revert of undo)revert()
  save()
  throw Error('保存失败，修改还在这里。'+error.message)
 }
}

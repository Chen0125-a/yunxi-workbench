'use strict'
// Only the native desktop process opens this bridge. Do not expose it as an MCP command.
const processLine=require('node:readline')
const path=require('node:path')
const {randomUUID}=require('node:crypto')
const store=require('./storage.cjs')
const files=require('./files.cjs')
const recovery=require('./recovery.cjs')
let db
function protectedPaths(state){
  return [store.data,path.join(store.root,'server'),path.join(store.root,'ui'),state?.settings?.vault,state?.vault?.path,state?.obsidian?.path]
    .filter(a=>typeof a==='string'&&a)
}
function knowledgeMove(args){
  const rev=store.revision(args.rev)
  const {state,knowledgeDir}=store.current(db,rev)
  if(!state)throw Error('请先初始化工作台。')
  const item=args.docId?state.docs.find(r=>r.id===args.docId):null
  if(args.docId&&!item)throw Error('原登记已不存在，请重新加载。')
  if(item?.managed)throw Error('该文档已在库内，请从详情重新定位。')
  const values={}
  for(const key of ['title','category','tags','desc']){
    const v=args.fields?.[key]
    if(v===undefined)continue
    if(typeof v!=='string')throw Error('请检查文档字段。')
    values[key]=v.trim()
  }
  const register=(to,from)=>store.transaction(db,()=>{
    // Check the revision again after potentially slow I/O, while holding the writer lock.
    const current=store.current(db,rev).state
    if(current.docs.some(d=>d.id!==args.docId&&d.path&&(files.equal(d.path,from)||files.equal(d.path,to))))
      throw Error('已有相同文档，请从已有条目操作。')
    const now=Date.now(),doc=args.docId?current.docs.find(r=>r.id===args.docId):{id:randomUUID(),created:now}
    Object.assign(doc,values,{managed:true,path:to,updated:now})
    if(!doc.title)doc.title=path.basename(to)
    if(!args.docId)current.docs.unshift(doc)
    current.recent=[{type:'docs',id:doc.id,time:now},...(current.recent||[]).filter(r=>r.type!=='docs'||r.id!==doc.id)].slice(0,22)
    const shelves=current.settings?.shelves?.docs
    if(Array.isArray(shelves)&&typeof args.destination==='string'){
      const dest=args.destination.trim()
      if(!dest||!shelves.some(g=>g.name===dest)&&(dest.length>32||dest==='全部分类'||dest==='全部'))throw Error('分类名称无效。')
      for(const g of shelves)g.items=g.items.filter(id=>id!==doc.id)
      if(dest!=='未分类'){
        let g=shelves.find(x=>x.name===dest)
        if(!g)shelves.push(g={name:dest,items:[]})
        g.items.push(doc.id)
      }
    }
    const result=store.persist(db,current,rev)
    return {...result,doc,recent:current.recent,shelves}
  })
  return files.moveInto(args.path,knowledgeDir,files.equal(knowledgeDir,store.defaultDir),protectedPaths(state),register,path.join(store.data,'知识库移入记录'))
}
function handle(op,args){
  db ||= store.createDB('desktop')
  switch(op){
    case 'load':{
      const loaded=store.current(db)
      if(loaded.rev===0&&files.equal(loaded.knowledgeDir,store.defaultDir)){
        try{files.directory(store.defaultDir,true)}
        catch(e){loaded.knowledgeError=files.friendly(e)}
      }
      return {...store.config,...loaded}
    }
    case 'save':return store.transaction(db,()=>store.persist(db,args.state,args.rev))
    case 'mcpStatus':return store.status(db,args)
    case 'mcpAccess':return store.access(db,args.manage,args.compact)
    case 'review':return store.review(db,args,(state,item,target)=>{
      // Only the desktop, after a local approval, may verify the existence of an external file.
      if(item.type==='projects')require('./delivery.cjs').verify(state,item,files,protectedPaths(state))
      const demos=item.type==='skills'?[item.patch]:item.patch.workflow?.newSkills||[]
      for(const s of demos)if(s.showcasePath)require('./delivery.cjs').verify(state,{patch:{output:s.showcasePath}},files,protectedPaths(state))
      if(item.type==='docs'&&item.patch.path){
        const file=files.documentPath(item.patch.path)
        if(protectedPaths(state).some(dir=>files.inside(dir,file)))throw Error('不能通过提案登记工作台内部文件或记忆库文档。')
        if(state.docs.some(d=>d.id!==target?.id&&d.path&&files.equal(file,d.path)))throw Error('这份文档已经登记。')
      }
      return require('./records.cjs').apply(state,item,target)
    })
    case 'loadSiteIcons':return require('./site-icons.cjs').loadIcons(store.data,args.hosts)
    case 'importSiteIcons':{
      const file=files.documentPath(args.path)
      const {state}=store.current(db)
      if(protectedPaths(state).some(dir=>files.inside(dir,file)))throw Error('请选择工作台数据目录和记忆库以外的收藏夹。')
      const hosts=state.resources.filter(r=>r.kind==='网站').map(r=>{
        try{return new URL(r.url).host.toLowerCase()}catch{return ''}
      }).filter(Boolean)
      return require('./site-icons.cjs').saveIcons(store.data,file,hosts)
    }
    case 'saveStarPhoto':return files.saveStarPhoto(args.path,store.data)
    case 'stat':return files.fileStats(args.paths)
    case 'export':return recovery.write(args.dest,store.current(db,args.rev))
    case 'restorePreview':return recovery.preview(db,args)
    case 'restore':return recovery.restore(db,args)
    case 'backup':return files.backup(args.source,args.dest)
    case 'knowledgeMove':return knowledgeMove(args)
    case 'knowledgeDir':return store.transaction(db,()=>{
      const row=store.current(db,store.revision(args.rev))
      if(typeof args.migrate!=='boolean')throw Error('请选择仅改存放位置或同时迁移。')
      const next=files.directory(args.path,files.equal(args.path,store.defaultDir))
      if(protectedPaths(row.state).some(dir=>files.inside(dir,next)))throw Error('请选择工作台数据和指定记忆库之外的独立文档目录。')
      const count=args.migrate?files.migrateDocs(row.state,next):0
      const {rev}=store.persist(db,row.state,row.rev,next)
      return {...row,rev,knowledgeDir:next,count}
    })
    default:throw Error('不支持的工作台操作。')
  }
}
function errorMessage(e){
  if(e?.code==='ERR_SQLITE_ERROR'){
    if(e.errcode===5||e.errcode===6)return '数据正忙，请稍后重试。'
    if(e.errcode===8||e.errcode===14)return '无法访问工作台数据目录，请检查所在目录的读写权限。'
    if(e.errcode===13)return '磁盘空间不足，未保存。'
    return '本地数据库操作失败，请保留草稿。'+(e.errstr||e.message)
  }
  return files.friendly(e)
}
const lines=processLine.createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false})
lines.on('line',line=>{
  let id=null,reply
  try{
    const msg=JSON.parse(line.replace(/^\uFEFF/,''))
    id=msg.id
    reply={id,result:handle(msg.op,msg.args||{})}
  }catch(e){reply={id,error:errorMessage(e)}}
  process.stdout.write(JSON.stringify(reply)+'\n')
})
lines.on('close',()=>db?.close())

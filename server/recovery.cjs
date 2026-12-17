'use strict'
// Desktop-only. A signature authenticates the entire UTF-8 file (including whitespace)
// before parsing. Identical content may be moved or renamed. The signing key never leaves 数据.
const fs=require('node:fs'),path=require('node:path')
const {randomBytes,randomUUID,createHmac,createHash,timingSafeEqual}=require('node:crypto')
const store=require('./storage.cjs'),files=require('./files.cjs')
const sections=['notes','flows','templates','projects','docs','skills','resources','prompts']
const format='yunxi.local.2',maxBytes=64*1024*1024
const keyPath=path.join(store.data,'工作台导出校验.key')
const header='{\n  "signature": "',blank='0'.repeat(64)
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const idOk=s=>typeof s==='string'&&/^[a-zA-Z0-9._:-]{1,180}$/.test(s)
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const validHttp=s=>{
  if(!/^https?:\/\//i.test(s))return false
  try{const u=new URL(s);return !u.username&&!u.password}catch{return false}
}
function localPath(s){
  if(typeof s!=='string'||!s||/[\u0000-\u001f]/.test(s)||/^[\\/]{2}/.test(s))return false
  if(process.platform==='win32')return /^[A-Za-z]:[\\/]/.test(s)&&!s.slice(2).includes(':')
  return path.isAbsolute(s)
}
function validateState(state){
  check(object(state)&&object(state.settings),'记录缺少工作台配置。')
  const allowed=new Set([...sections,'settings','recent'])
  check(Object.keys(state).every(k=>allowed.has(k)),'记录包含不支持的数据区。')
  const sidebarIds=new Set()
  for(const [section,keys] of [['docs',['全部文档','收藏','最近打开','待整理','路径异常']],['flows',['项目','归档','草稿']]]){
    const links=state.settings.sidebarViews?.[section]
    if(Array.isArray(links))for(const row of links)if(object(row)&&keys.includes(row.id))sidebarIds.add(row)
  }
  function walk(value,depth){
    check(depth<=80,'记录层级过深。')
    if(typeof value==='string')check(!value.includes('\0'),'记录含有无效字符。')
    if(!value||typeof value!=='object')return
    if(Array.isArray(value)){for(const v of value)walk(v,depth+1);return}
    for(const [k,v] of Object.entries(value)){
      check(!['__proto__','prototype','constructor'].includes(k),'记录中存在非法字段。')
      if(k==='id'&&v)check(idOk(v)||sidebarIds.has(value),'记录含有无效编号。')
      if(['path','cover','workspace'].includes(k)&&v)
        check(localPath(v)||k==='workspace'&&typeof v==='string'&&validHttp(v),'记录中包含不支持的路径。仅限本机文件和有效的工作区网址。')
      if(k==='url'&&v)check(typeof v==='string'&&validHttp(v),'记录中包含无效网址。')
      if(['title','body','desc'].includes(k)&&v!=null)check(typeof v==='string','记录含有无效文字字段。')
      if(['refs','versions','nodes','edges','groups','examples','history'].includes(k))
        check(Array.isArray(v),'记录的关联数据损坏。')
      walk(v,depth+1)
    }
  }
  walk(state,0)
  for(const k of sections){
    check(Array.isArray(state[k]),'记录缺少数据区 '+k+'。')
    const ids=new Set()
    for(const row of state[k]){
      check(object(row)&&idOk(row.id)&&!ids.has(row.id),'记录编号缺失或重复。')
      ids.add(row.id)
      if(k==='projects'){
        for(const p of [row,...(row.versions||[]).map(v=>v?.snapshot).filter(Boolean)]){
          if(p.demo)check(localPath(p.demo),'项目演示路径无效。')
          if(p.archiveFiles!=null)check(Array.isArray(p.archiveFiles)&&p.archiveFiles.every(f=>object(f)&&localPath(f.path)),'项目档案索引损坏。')
          if(p.output)check(localPath(p.output)||typeof p.output==='string'&&validHttp(p.output),'项目成果路径无效。')
        }
      }
      if(k==='flows'||k==='templates'){
        check(Array.isArray(row.nodes)&&Array.isArray(row.edges),'画布结构损坏。')
        check(row.nodes.every(n=>object(n)&&idOk(n.id)&&Number.isFinite(n.x)&&Number.isFinite(n.y)),'画布节点无效。')
      }
    }
  }
  check(state.recent==null||Array.isArray(state.recent),'最近浏览记录损坏。')
}
function key(create){
  if(create&&!fs.existsSync(keyPath)){
    const fd=fs.openSync(keyPath,'wx',0o600)
    try{fs.writeFileSync(fd,randomBytes(32));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  }
  check(fs.existsSync(keyPath),'当前工作台没有对应的导出校验文件，不能恢复外部记录。')
  const p=files.documentPath(keyPath)
  check(fs.statSync(p).size===32,'导出校验文件异常，已停止。')
  return fs.readFileSync(p)
}
function digest(k,b){return createHmac('sha256',k).update(b).digest('hex')}
function read(file){
  check(typeof file==='string'&&path.extname(file).toLowerCase()==='.json','请选择本工作台导出的 JSON。')
  const src=files.documentPath(file)
  const fd=fs.openSync(src,'r')
  let data
  try{
    const size=fs.fstatSync(fd).size
    check(size>header.length+64&&size<=maxBytes,'导出包为空、过短或超过 64 MiB。')
    data=Buffer.alloc(size)
    let offset=0
    while(offset<size){
      const n=fs.readSync(fd,data,offset,size-offset,null)
      check(n>0,'文件读取中断。')
      offset+=n
    }
    check(fs.fstatSync(fd).size===size,'文件大小已改变，请重新选择。')
  }finally{fs.closeSync(fd)}
  const fp=createHash('sha256').update(data).digest('hex')
  const pre=data.subarray(0,header.length+64).toString('utf8')
  const sig=pre.slice(header.length)
  check(pre.startsWith(header)&&/^[0-9a-f]{64}$/.test(sig),'只支持当前工作台新导出的带校验签名的 JSON。')
  data.write(blank,header.length,'ascii')
  check(timingSafeEqual(Buffer.from(sig),Buffer.from(digest(key(false),data))),'校验失败。文件可能已改动、损坏或来自其他工作台。')
  let doc
  try{doc=JSON.parse(data.toString('utf8'))}catch{throw Error('无法解析导出记录。')}
  check(doc.format===format&&Number.isSafeInteger(doc.rev)&&doc.rev>=0&&
    Number.isFinite(Date.parse(doc.exportedAt))&&localPath(doc.knowledgeDir),'版本、时间或导出目录格式不兼容。')
  validateState(doc.state)
  return {src,fp,doc}
}
function write(dest,{state,rev,knowledgeDir},before=false){
  validateState(state)
  const folder=files.directory(dest,before)
  if(state.settings.vault&&files.inside(state.settings.vault,folder))throw Error('不可把工作台记录写入记忆库。')
  const exportedAt=new Date().toISOString()
  const name=(before?'恢复前快照-':'云汐工作台-')+exportedAt.replace(/[-:]/g,'').replace(/\..*$/,'Z')+'-'+randomUUID().slice(0,8)+'.json'
  const file=path.join(folder,name)
  const doc={signature:blank,format,exportedAt,rev,knowledgeDir,state}
  const bytes=Buffer.from(JSON.stringify(doc,null,2)+'\n')
  check(bytes.length<=maxBytes,'记录超出 64 MiB，请使用完整本地备份。')
  doc.signature=digest(key(true),bytes)
  files.jsonNew(file,doc)
  read(file)
  return {path:file,rev}
}
const counts=state=>Object.fromEntries(sections.map(k=>[k,state[k].length]))
function permissions(db){
  const r=store.status(db)
  check(!r.pending.length,'请先处理待审箱的全部建议，随后重新预览。')
  return r.manage
}
let ticket=null
function preview(db,args){
  ticket=null
  const cur=store.current(db,store.revision(args.rev))
  check(cur.state,'请先完成工作台初始化。')
  const manage=permissions(db)
  const {src,fp,doc}=read(args.path)
  const token=randomUUID()
  ticket={src,fp,rev:cur.rev,manage,token,expires:Date.now()+300000}
  return {token,path:src,exportedAt:doc.exportedAt,rev:cur.rev,sourceRev:doc.rev,counts:counts(doc.state),current:counts(cur.state),
    changedDir:!files.equal(cur.knowledgeDir,doc.knowledgeDir)}
}
function restore(db,args){
  const p=ticket
  ticket=null
  check(p&&args.token===p.token&&args.confirm===true&&p.rev===store.revision(args.rev)&&Date.now()<p.expires,'需要重新预览记录，并明确确认恢复。')
  return store.transaction(db,()=>{
    const cur=store.current(db,p.rev)
    check(p.manage===permissions(db),'管理权限已有变化，请重新预览。')
    const {doc,fp}=read(p.src)
    check(fp===p.fp,'预览后文件已改变，请重新选择。')
    // A failed snapshot aborts before any state change. Never write to a path from the JSON.
    const backup=write(path.join(store.data,'恢复前快照'),cur,true)
    const state=doc.state
    for(const item of state.skills)item.shared=false
    const pref={}
    for(const k of ['theme','motion','fold','homeView','wallpaperId','wallpapers','shelves','starPhoto','starPhotos','noteOrder','noteSort','scratchId','projectGraph','flowScenes','skillStudio','templateGroups','sidebarViews','resourceTrash','promptTrash','promptScenes','promptCategories','promptRecent']){
      if(Object.hasOwn(state.settings,k))pref[k]=state.settings[k]
    }
    for(const k of ['vault','vaultBackup'])if(Object.hasOwn(cur.state.settings,k))pref[k]=cur.state.settings[k]
    state.settings=pref
    db.exec('UPDATE work SET manage=0; DELETE FROM review_undo')
    const {rev}=store.persist(db,state,cur.rev)
    return {rev,backup:backup.path}
  })
}
module.exports={write,preview,restore,validateState}

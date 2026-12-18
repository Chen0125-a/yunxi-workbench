'use strict'
// Only validate declarations in the MCP process. File access belongs to desktop approval.
const {win32}=require('node:path'),{randomUUID}=require('node:crypto')
const photo=/\.(jpe?g|jfif|png|webp|avif|gif|bmp)$/i
const movie=/\.(mp4|webm|m4v)$/i
const key=v=>win32.normalize(v).toLowerCase()
const required=(s,max=4000)=>typeof s==='string'&&s.trim().length&&s.length<=max&&!s.includes('\0')&&!/^(无|暂无|未填写|待补充|占位|todo|n\/a|[-—.]+)$/i.test(s.trim())
function local(p){
 if(!required(p,2048)||!/^[A-Za-z]:[\\/]/.test(p)||p.trim()!==p||/[<>:*?"|\x00-\x1f]/.test(p.slice(2))||/(?:^|[\\/])\.\.(?:[\\/]|$)/.test(p))throw Error('请填写本机完整路径，不能使用相对位置、控制字符或网络盘。')
 return p
}
function location(p){
 if(/^https?:\/\//i.test(p)){
  let u;try{u=new URL(p)}catch{}
  if(!u||u.username||u.password||!u.hostname)throw Error('请使用有效、不含账号信息的项目链接。')
 }else local(p)
}
const text=(description,maxLength=4000)=>({type:'string',description,minLength:1,maxLength})
const object=(properties,required)=>({type:'object',properties,required,additionalProperties:false})
const array=(items,maxItems=48)=>({type:'array',minItems:1,maxItems,items})
const file=text('本机文件绝对路径，桌面端批准时核对。',2048)
const workflow=require('./workflow.cjs')
const schema={
 workflow:workflow.schema,
 cover:text('项目真实封面图的本机路径。没有独立封面时可用成果图片或本机演示视频。',2048),
 demo:text('独立的演示视频路径（MP4、M4V、WebM）。保留原作品 output。',2048),
 archiveFiles:array(file,60),
 fileRefs:array(object({title:text('参与项目的本地文件或工具名',140),path:file,reason:text('具体在哪一步使用',1000),use:{type:'string',enum:['实际使用','参考','候选']}},['title','path','reason','use'])),
 checkpoint:object({title:text('版本号或阶段名称',160),issue:text('原问题'),why:text('原因或取舍'),change:text('本次具体变化'),verification:text('检查方法和实际结果，未测请明确说明'),remaining:text('遗留和下一步'),evidence:array(file,16)},['title','change','verification'])
}
function read(def,v,name){
 const fail=()=>{throw Error(name+' 内容无效，请检查必填字段、格式和长度。')}
 if(def.type==='string'){
  if(!required(v,def.maxLength)||def.enum&&!def.enum.includes(v))fail()
  return def===file?local(v):v.trim()
 }
 if(def.type==='array'){
  if(!Array.isArray(v)||v.length<(def.minItems??1)||v.length>def.maxItems)fail()
  const list=v.map(x=>read(def.items,x,name))
  if(name==='workflow.steps'||name==='workflow.newSkills')return list
  const ids=list.map(x=>key(x.path||x))
  if(new Set(ids).size!==ids.length)throw Error(name+' 请合并重复的文件。')
  return list
 }
 if(!v||typeof v!=='object'||Array.isArray(v)||def.required.some(k=>!Object.hasOwn(v,k))||Object.keys(v).some(k=>!Object.hasOwn(def.properties,k)))fail()
 return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,read(def.properties[k],x,name+'.'+k)]))
}
// Reuse unambiguous media declared for this project. Never scan the file system from MCP.
function inferMedia(p,row){
 const declared=[...p.archiveFiles||[],...p.checkpoint?.evidence||[]]
 const find=(pattern,label)=>{
  const all=[...new Map(declared.filter(s=>pattern.test(s)&&label.test(win32.basename(s,win32.extname(s)))).map(s=>[key(s),s])).values()]
  return all.length===1?all[0]:null
 }
 if(!row&&!p.cover&&!photo.test(p.output||'')){
  const still=find(photo,/^(?:cover|poster|screenshot|room|封面|实机图|项目封面|成片预览|预览图)(?:[ _-]\d+)?$/i)
  if(still)p.cover=still
 }
 if(!row&&!p.demo&&!movie.test(p.output||'')){
  const clip=find(movie,/^(?:demo|tour|preview|演示|演示视频|项目演示|成片|竖屏演示|录屏)$/i)
  if(clip)p.demo=clip
 }
}
function check(p,row){
 inferMedia(p,row)
 const merged={...row,...p},missing=[]
 for(const name of ['title','workspace','output','design','handoff'])if(!required(merged[name],64000))missing.push(name)
 for(const name of ['workspace','output'])if(p[name])location(p[name])
 for(const [k,format] of [['cover',photo],['demo',movie]])if(p[k]&&!format.test(local(p[k])))throw Error(k+' 必须指向格式受支持的本机'+(k==='cover'?'图片':'视频')+'。')
 const media=[merged.cover,merged.demo,merged.output].some(f=>typeof f==='string'&&/^[a-z]:[\\/]/i.test(f)&&(photo.test(f)||movie.test(f)))
 if(!media)missing.push('封面 cover 或演示 demo')
 const refs=new Map((row?.refs||[]).filter(r=>r.type!=='file'||r.path).map(r=>[r.type==='file'?key(r.path):r.type+'|'+r.id,r.use]))
 for(const r of p.refs||[])refs.set(r.type+'|'+r.id,r.use)
 for(const r of p.fileRefs||[])refs.set(key(r.path),r.use)
 if((p.refs||[]).some(r=>!required(r.reason,1000)))throw Error('请写明引用的具体使用原因。')
 if(![...refs.values()].includes('实际使用'))missing.push('至少一条实际使用的 refs 或 fileRefs（写清原因）')
 if(!merged.archiveFiles?.length)missing.push('档案 archiveFiles')
 if(!p.checkpoint&&(!row?.versions?.length||['workspace','output','cover','demo'].some(k=>p[k]&&p[k]!==row?.[k])))missing.push('版本 checkpoint（title、change、verification）')
 if(!p.workflow&&(!row||p.checkpoint))missing.push('制作流程 workflow（含逐步提示词、干预、素材与新技能）')
 if(missing.length)throw Error('项目资料不完整，未进入待审箱。缺少 '+missing.join('、')+'。请按实际文件补齐，不能虚构验收。')
 if(p.workflow)workflow.check(p.workflow,p)
}
// Only the desktop checks local paths. Group all uses of the same path before
// deciding whether an absent reference may be retained as a note.
function verifyMedia(f){
  const fs=require('node:fs')
  if(!fs.statSync(f).size)throw Error('项目文件为空。'+f)
  if(!photo.test(f)&&!movie.test(f))return
  const b=Buffer.alloc(20),fd=fs.openSync(f,'r')
  try{fs.readSync(fd,b)}finally{fs.closeSync(fd)}
  const h=b.toString('hex'),s=b.toString('latin1')
  const ext=win32.extname(f).toLowerCase().slice(1)
  const match=/^(jpg|jpeg|jfif)$/.test(ext)?h.startsWith('ffd8ff'):ext==='png'?h.startsWith('89504e470d0a1a0a'):ext==='gif'?s.startsWith('GIF8'):ext==='bmp'?s.startsWith('BM'):ext==='webp'?s.startsWith('RIFF')&&s.slice(8,12)==='WEBP':ext==='webm'?h.startsWith('1a45dfa3'):ext==='avif'?s.slice(4,12)==='ftypavif':s.slice(4,8)==='ftyp'
  if(!match)throw Error('项目媒体格式与扩展名不符。'+f)
}
function inspect(state,item,files,blocked,fixes=[]){
 const p=item.patch,groups=new Map(),issues=[],deferred=new Set()
 const project=!item.type||item.type==='projects'
 const add=(obj,field,label,role='required')=>{
  const raw=obj?.[field]
  if(!raw||/^https?:\/\//i.test(raw))return
  const k=key(raw)
  if(!groups.has(k))groups.set(k,{raw,slots:[],optional:true})
  const group=groups.get(k)
  group.slots.push({obj,field})
  if(role!=='optional'||!group.label)group.label=label
  if(role!=='optional')group.optional=false
  if(role==='folder')group.folder=true
 }
 if(project){
  add(p,'workspace','项目目录','folder')
  for(const r of p.fileRefs||[])add(r,'path',r.use+' · '+r.title,['参考','候选'].includes(r.use)?'optional':'required')
  for(const i of (p.archiveFiles||[]).keys())add(p.archiveFiles,i,'项目档案')
  for(const i of (p.checkpoint?.evidence||[]).keys())add(p.checkpoint.evidence,i,'版本证据')
  add(p,'cover','项目封面');add(p,'demo','演示视频');add(p,'output','项目成果')
  for(const s of p.workflow?.newSkills||[])add(s,'showcasePath','技能演示')
 }else if(item.type==='skills')add(p,'showcasePath','技能演示')
 else if(item.type==='docs'||item.type==='resources')add(p,'path',item.type==='docs'?'文档原件':'素材原件')
 const protectedFile=raw=>blocked.some(d=>files.inside(d,raw))
 const check=(raw,folder)=>{
  local(raw)
  if(protectedFile(raw))throw Error('不可引用工作台程序或记忆库的内部文件。')
  const f=folder?files.folderPath(raw):files.documentPath(raw)
  if(protectedFile(f))throw Error('请将原件放在工作台和记忆库之外。')
  if(folder)return
  if(item.type==='docs'&&state.docs.some(d=>d.id!==item.targetId&&d.path&&files.equal(f,d.path)))throw Error('这份文档已经登记。')
  if(item.type!=='docs')verifyMedia(f)
 }
 const fixed=new Set()
 for(const fix of fixes){
  if(typeof fix.path!=='string'||!groups.has(key(fix.path))||fixed.has(key(fix.path)))throw Error('原文件列表已变化，请重新核对。')
  const k=key(fix.path)
  fixed.add(k);groups.get(k).fix=fix
 }
 const occupied=new Set(groups.keys())
 for(const [k,g] of groups){
  const {raw,slots,label,folder,fix}=g
  let error
  try{
   if(folder&&slots.length!==1)throw Error('项目目录不能同时用作交付文件。')
   check(raw,folder)
  }catch(e){error=e}
  if(!error){
   if(fix)throw Error('文件状态已变化，请重新核对。')
   continue
  }
  const missing=error.code==='ENOENT'
  const existing=state.projects?.find(x=>x.id===item.targetId)
  const critical=existing&&[existing.output,existing.demo,existing.cover,...(existing.archiveFiles||[]).map(a=>a.path||a),...(existing.refs||[]).filter(r=>r.use==='实际使用').map(r=>r.path)].some(x=>typeof x==='string'&&key(x)===k)
  const optional=missing&&g.optional&&!critical
  const canPick=missing&&!folder
  if(fix){
   if(optional&&fix.keep===true&&fix.to===undefined){deferred.add(k);continue}
   if(!canPick||fix.keep!==undefined||typeof fix.to!=='string'||win32.extname(local(fix.to)).toLowerCase()!==win32.extname(raw).toLowerCase())throw Error('请选择同格式的原文件，必需文件不能略过。')
   if(occupied.has(key(fix.to)))throw Error('这个文件已用于其他位置，请核对原件。')
   occupied.add(key(fix.to))
   try{check(fix.to,false)}catch(e){throw Error(files.friendly(e))}
   for(const {obj,field} of slots)obj[field]=fix.to
   continue
  }
  issues.push({id:item.id,title:item.title,path:raw,label,optional:!!optional,canPick,
   message:missing?(folder?'项目目录不存在':'文件不存在'):files.friendly(error)})
 }
 return {issues,deferred}
}
function verify(state,item,files,blocked,fixes=[]){
 const {issues,deferred}=inspect(state,item,files,blocked,fixes)
 if(issues.length){
  const {label,path,message}=issues[0]
  throw Error(label+' · '+message+'（'+win32.basename(path)+'）。未写入任何改动，请重新核对。')
 }
 return deferred
}
function finish(p,extra,state,now){
 const {checkpoint,archiveFiles,fileRefs}=extra
 if(!p.cover&&photo.test(p.output)&&!/^(https?:)/i.test(p.output))p.cover=p.output
 if(archiveFiles){
  p.archiveFiles??=[]
  for(const path of archiveFiles)if(!p.archiveFiles.some(a=>key(a.path)===key(path)))p.archiveFiles.push({path,title:win32.basename(path)})
 }
 const linkedFiles=[]
 for(const ref of fileRefs||[]){
  const pending=extra.deferred?.has(key(ref.path))
  const same=r=>r.type==='file'&&(r.path||r.pendingPath)&&key(r.path||r.pendingPath)===key(ref.path)
  const entry=p.refs.find(same)||{type:'file',id:randomUUID()}
  Object.assign(entry,ref)
  if(pending){entry.pendingPath=ref.path;entry.path=''}
  else delete entry.pendingPath
  if(!p.refs.includes(entry))p.refs.push(entry)
  linkedFiles.push(entry)
 }
 if(extra.workflow)workflow.attach(state,p,extra.workflow,extra.links,linkedFiles,now)
 if(checkpoint){
  const {title,output,cover,demo,workspace,design,handoff}=p
  const boards=state.flows.filter(f=>f.projectId===p.id)
  const refs=structuredClone(p.refs||[])
  for(const board of boards)for(const n of board.nodes||[])for(const item of n.refs||[]){
   let ref=refs.find(r=>r.type===item.type&&r.id===item.id&&r.version===item.version&&r.use===item.use&&r.body===item.body)
   if(!ref){ref=structuredClone(item);refs.push(ref)}
   ref.from??=[];ref.from.push(board.title+' / '+n.title)
  }
  for(const ref of refs){
   const src=state[ref.type]?.find?.(x=>x.id===ref.id)
   if(src){
    for(const k of ['kind','desc','path','url','source','title'])if(src[k])ref[k]=src[k]
    if(ref.type==='notes')ref.body=src.body||''
   }
  }
  const snapshot={title,output,cover,demo,workspace,design,handoff,refs,flows:boards.map(({id,title,sections})=>({id,title,...sections?.length?{sectionId:sections.at(-1).id}:{}})),archiveFiles:structuredClone(p.archiveFiles||[])}
  const evidence=(checkpoint.evidence||[p.demo||p.cover||p.output]).map(path=>({path,title:win32.basename(path)}))
  p.versions.unshift({...checkpoint,kind:'导入记录',id:randomUUID(),created:now,evidence,snapshot})
 }
}
module.exports={schema,check,verify,inspect,finish,read,inferMedia}

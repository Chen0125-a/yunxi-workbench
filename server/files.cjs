'use strict'
// File operations live exclusively in the desktop bridge. The MCP tools do not import this module.
const fs = require('node:fs')
const path = require('node:path')
const { createHash, randomUUID } = require('node:crypto')
const norm = p => path.normalize(p).toLowerCase().replace(/[\\/]+$/, '')
const equal = (a,b) => norm(a) === norm(b)
const inside = (dir,p) => equal(dir,p) || norm(p).startsWith(norm(dir)+path.sep)
const stamp = () => new Date().toISOString().replace(/[-:]/g,'').replace(/\..*$/,'Z')+'-'+randomUUID().slice(0,8)
function absolute(p){
  if(typeof p!=='string'||!p.trim()||p.includes('\0')||!path.isAbsolute(p)||
     (process.platform==='win32'&&(!/^[a-zA-Z]:[\\/]/.test(p)||p.slice(2).includes(':'))))
    throw Error('请选择本机绝对路径，不支持网络路径或设备路径。')
  return path.resolve(p)
}
function local(p,kind){
  p=absolute(p)
  let part=path.parse(p).root
  for(const section of p.slice(part.length).split(path.sep).filter(Boolean)){
    part=path.join(part,section)
    if(fs.lstatSync(part).isSymbolicLink())throw Error('发现符号链接或目录联接，请选真实路径。'+part)
  }
  const st=fs.statSync(p)
  if(kind==='file'?!st.isFile():!st.isDirectory())throw Error(kind==='file'?'请选择普通文件。':'请选择已有目录。')
  return fs.realpathSync.native(p)
}
function directory(p,create){
  p=absolute(p)
  if(create&&!fs.existsSync(p)){
    local(path.dirname(p))
    fs.mkdirSync(p)
  }
  const to=local(p)
  const probe=path.join(to,'.yunxi-test-'+randomUUID())
  fs.writeFileSync(probe,'',{flag:'wx'})
  fs.unlinkSync(probe)
  return to
}
function fileStats(paths){
  if(!Array.isArray(paths)||paths.length>20000)throw Error('请分批检查文件。')
  return paths.map(p=>{
    try{
      const s=fs.statSync(absolute(p))
      return {path:p,exists:true,isDir:s.isDirectory(),size:s.size,error:''}
    }catch(e){
      return {path:p,exists:false,isDir:false,size:0,error:friendly(e)}
    }
  })
}
function hash(file){
  const h=createHash('sha256'), b=Buffer.allocUnsafe(512*1024)
  const f=fs.openSync(file,'r')
  try{
    let n
    while((n=fs.readSync(f,b,0,b.length,null)))h.update(b.subarray(0,n))
    return h.digest('hex')
  }finally{fs.closeSync(f)}
}
function version(file){
  const s=fs.lstatSync(file,{bigint:true})
  if(!s.isFile())throw Error('文件类型已改变。'+file)
  return [s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join(':')
}
function verifyCopy(file,target){
  const v=version(file)
  fs.copyFileSync(file,target,fs.constants.COPYFILE_EXCL)
  // Read-only source metadata may make the Windows copy read-only as well.
  try{
    const fd=fs.openSync(target,'r+')
    try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  }catch(e){
    if(!['EACCES','EPERM'].includes(e.code)||fs.statSync(target).mode&0o222)throw e
  }
  if(v!==version(file)||hash(file)!==hash(target)||v!==version(file))
    throw Error('复制期间文件发生变化或 SHA-256 校验失败，原件已保留。'+file)
  return v
}
function jsonNew(file,obj){
  const body=JSON.stringify(obj,null,2)+'\n'
  const fd=fs.openSync(file,'wx')
  try{fs.writeFileSync(fd,body,'utf8');fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  if(fs.readFileSync(file,'utf8')!==body)throw Error('文件写入校验失败。')
}
function backup(source,dest){
  const src=local(source),parent=local(dest)
  if(equal(src,path.parse(src).root))throw Error('请选择记忆库，不能备份整个盘。')
  if(inside(src,parent))throw Error('备份位置不能在原目录内。')
  const tag='云汐记忆库-'+stamp()
  const tmp=path.join(parent,'.未完成-'+tag), out=path.join(parent,tag)
  // Unfinished copies never replace or masquerade as a previously verified backup.
  fs.mkdirSync(tmp)
  const snapshot=[]
  let bytes=0
  function visit(folder,to){
    const names=fs.readdirSync(folder).sort()
    const stamp=fs.statSync(folder,{bigint:true}).mtimeNs
    snapshot.push([folder,null,stamp])
    for(const name of names){
      const srcFile=path.join(folder,name),target=path.join(to,name)
      const st=fs.lstatSync(srcFile)
      if(st.isSymbolicLink())throw Error('备份中遇到联接或符号链接，已停止。'+srcFile)
      if(st.isDirectory()){fs.mkdirSync(target);visit(srcFile,target)}
      else if(st.isFile()){
        const v=verifyCopy(srcFile,target)
        bytes+=st.size
        snapshot.push([srcFile,v])
      }else throw Error('不支持备份特殊文件。'+srcFile)
    }
  }
  try{
    visit(src,tmp)
    let count=0
    for(const [file,v,dirTime] of snapshot){
      if(v)count++
      if(v?version(file)!==v:fs.statSync(file,{bigint:true}).mtimeNs!==dirTime)
        throw Error('备份期间内容已变更，请稍后重试。'+file)
    }
    if(fs.existsSync(out))throw Error('备份路径已存在。')
    fs.renameSync(tmp,out)
    return {path:out,count,bytes,time:new Date().toISOString()}
  }catch(e){throw Error(friendly(e)+' 未完成副本位于 '+tmp)}
}
// Source removal is the last step. Any interruption leaves at least one accessible copy:
// before commit the old file, after commit a verified target already registered in SQLite.
function moveInto(source,dir,allowCreate,protect,register,logs){
  const p=local(source,'file')
  if(protect.some(folder=>folder&&inside(folder,p)))throw Error('工作台数据和指定记忆库不能移作知识库文档。')
  const folder=directory(dir,allowCreate)
  if(protect.some(folderRoot=>folderRoot&&inside(folderRoot,folder)))throw Error('请选择工作台数据和指定记忆库之外的独立文档目录。')
  const to=path.join(folder,path.basename(p))
  if(equal(to,p))return {...register(to,p),path:to,oldPath:p}
  const ver=verifyCopy(p,to)
  const targetVer=version(to)
  let record
  try{record=register(to,p)}
  catch(e){throw Error('登记未完成，原件未移除。已校验的副本位于 '+to+'。'+friendly(e))}
  const result={...record,path:to,oldPath:p}
  try{
    const receipt=path.join(directory(logs,true),'移入-'+stamp()+'.json')
    jsonNew(receipt,{
      recordedAt:new Date().toISOString(),docId:record.doc.id,rev:record.rev,oldPath:p,path:to,
      status:'副本已校验，工作台已登记。此记录在清理原件前写入。恢复时请核对两处文件。'
    })
    result.receipt=receipt
    if(ver!==version(p)||targetVer!==version(to))throw Error('文件在校验后有变化。')
    fs.unlinkSync(p)
    return result
  }catch(e){
    return {...result,warning:'工作台已登记 '+to+'。原件保留在 '+p+'。'+friendly(e)}
  }
}
function migrateDocs(state,dest){
  const mapped=new Map(), seen=new Set()
  for(const doc of state?.docs||[]){
    if(doc.managed!==true||!doc.path)continue
    const f=local(doc.path,'file'),to=path.join(dest,path.basename(f)),key=norm(f)
    if(mapped.has(key)||equal(f,to))continue
    if(seen.has(norm(to)))throw Error('有同名文件，请先区分名称。'+to)
    if(fs.existsSync(to)&&(!fs.lstatSync(to).isFile()||hash(f)!==hash(to)))
      throw Error('目标存在同名且内容不同的文件。'+to)
    seen.add(norm(to));mapped.set(key,{f,to})
  }
  for(const {f,to} of mapped.values()){
    if(!fs.existsSync(to))verifyCopy(f,to)
    else if(!fs.lstatSync(to).isFile()||hash(f)!==hash(to))throw Error('迁移校验失败。'+to)
  }
  for(const doc of state?.docs||[]){
    if(doc.managed===true&&doc.path&&mapped.has(norm(doc.path)))doc.path=mapped.get(norm(doc.path)).to
  }
  return mapped.size
}
function friendly(e){
  const msg={
    ENOENT:'路径不存在，请重新定位。', EISDIR:'此位置是目录。', ENOTDIR:'请选择一个目录。',
    ENOSPC:'磁盘空间不足。',EEXIST:'目标同名文件已存在，未覆盖。',EROFS:'目录只读，请换一个位置。',
    EPERM:'操作未获允许或文件正被占用。',EACCES:'没有访问权限，请更换目录。',EBUSY:'文件忙，请关闭占用后重试。',
    ENAMETOOLONG:'请换用较短的路径。'
  }[e?.code]
  return msg?msg+(e.dest||e.path||''):e?.message||'本地操作失败，请重试。'
}
// Made only on Apply. Deduplicate by content, never overwrite the user's source or a collision.
function saveStarPhoto(p,data){
  const file=local(p,'file')
  if(!/\.(jpe?g|jfif|png|webp|avif|bmp)$/i.test(file))throw Error('请选择 JPG、PNG、WebP、AVIF 或 BMP 图片。')
  const size=fs.statSync(file).size
  if(size>32*1024*1024||size<12)throw Error('请使用 32 MB 以内的有效图片。')
  const buf=fs.readFileSync(file)
  const id=buf.subarray(0,12).toString('hex')
  const ext=id.startsWith('ffd8ff')?'jpg':id.startsWith('89504e470d0a1a0a')?'png':id.startsWith('424d')?'bmp':
    id.startsWith('52494646')&&id.endsWith('57454250')?'webp':id.endsWith('6674797061766966')?'avif':''
  if(!ext||size!==buf.length)throw Error('图片格式无效或文件已变动，请重新选择。')
  const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
  const hex=digest(buf)
  const dest=path.join(directory(path.join(data,'主题背景'),true),hex+'.'+ext)
  if(!fs.existsSync(dest)){
    const temp=dest+'.'+randomUUID()+'.tmp'
    fs.writeFileSync(temp,buf,{flag:'wx'})
    try{fs.linkSync(temp,dest)}catch(e){if(e.code!=='EEXIST')throw e}finally{fs.unlinkSync(temp)}
  }
  if(digest(fs.readFileSync(local(dest,'file')))!==hex)throw Error('背景副本校验失败，请检查磁盘。')
  return {path:dest}
}
module.exports={folderPath:p=>local(p),saveStarPhoto,fileStats,jsonNew,backup,moveInto,migrateDocs,directory,equal,friendly,inside,documentPath:p=>local(p,'file')}

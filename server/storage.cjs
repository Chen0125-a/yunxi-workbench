'use strict'
const {siteKey,isSite}=require('../ui/resource-folders.js')
const path=require('node:path')
const fs=require('node:fs')
const { DatabaseSync,constants }=require('node:sqlite')
const { createHash,randomUUID }=require('node:crypto')
const root=path.resolve(process.env.YUNXI_TEST_ROOT || path.join(__dirname,'..'))
const data=path.join(root,'数据'),file=path.join(data,'云汐.sqlite'),defaultDir=path.join(root,'知识库')
const config={root,node:process.execPath,mcp:path.join(__dirname,'mcp.cjs')}
const object=o=>!!o&&typeof o==='object'&&!Array.isArray(o)
function allowedSkills(record){
  const keys=['id','title','desc','category','tags','kind','skillType','copyName','package','usage','avoid','origin','source','install','path','url','requires','notes','verified','environment','used']
  return Object.fromEntries(keys.filter(k=>Object.hasOwn(record,k)&&['string','boolean','number'].includes(typeof record[k])).map(k=>[k,record[k]]))
}
function createDB(mode){
  const desktop=mode==='desktop',readonly=mode==='reader'
  if(desktop)fs.mkdirSync(data,{recursive:true})
  if(!desktop&&!fs.existsSync(file))throw Error('请先启动云汐工作台并配置共享技能。')
  if(fs.lstatSync(data).isSymbolicLink()||fs.existsSync(file)&&fs.lstatSync(file).isSymbolicLink())throw Error('数据路径不能是目录联接。')
  const db=new DatabaseSync(file,{readOnly:readonly,allowExtension:false,timeout:5000})
  db.exec('PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=5000;')
  if(desktop){
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;')
    db.exec('BEGIN IMMEDIATE;'+
      'CREATE TABLE IF NOT EXISTS work (singleton INTEGER PRIMARY KEY CHECK(singleton=1),rev INTEGER NOT NULL, state TEXT, knowledge TEXT, manage INTEGER NOT NULL DEFAULT 0);'+
      'INSERT OR IGNORE INTO work(singleton,rev) VALUES (1,0);'+
      'CREATE TABLE IF NOT EXISTS catalog (id TEXT PRIMARY KEY, card TEXT NOT NULL);'+
      'CREATE TABLE IF NOT EXISTS proposals (id TEXT PRIMARY KEY, body TEXT NOT NULL, parentHash TEXT);'+
      'CREATE TABLE IF NOT EXISTS review_undo (singleton INTEGER PRIMARY KEY CHECK(singleton=1),summary TEXT NOT NULL, body TEXT NOT NULL);'+
      'COMMIT;')
  }else{
    // The ordinary MCP connection can only see the shared projection, even if a new tool issues SQL by mistake.
    const c=constants
    if(readonly)db.exec('PRAGMA query_only=ON')
    db.setAuthorizer((op,t,col)=>{
      if(op===c.SQLITE_SELECT)return c.SQLITE_OK
      if(op===c.SQLITE_READ&&t==='catalog')return c.SQLITE_OK
      if(!readonly&&(
        (op===c.SQLITE_READ&&t==='work'&&['state','manage'].includes(col))||
        (op===c.SQLITE_READ&&t==='proposals')||
        (op===c.SQLITE_INSERT&&t==='proposals')||
        (op===c.SQLITE_FUNCTION&&col==='count')||op===c.SQLITE_TRANSACTION))return c.SQLITE_OK
      return c.SQLITE_DENY
    })
  }
  return db
}
function transaction(db,fn){
  db.exec('BEGIN IMMEDIATE')
  try{const val=fn();db.exec('COMMIT');return val}
  catch(e){try{db.exec('ROLLBACK')}catch{}throw e}
}
function current(db,rev){
  const row=db.prepare('SELECT rev,state,knowledge FROM work').get()
  if(rev!==undefined&&row.rev!==rev)throw Error('此工作台已在其他窗口更新，请先保留草稿并重新加载。')
  return {state:JSON.parse(row.state),rev:row.rev,knowledgeDir:row.knowledge||defaultDir}
}
function revision(n){
  if(!Number.isSafeInteger(n)||n<0)throw Error('缺少数据版本，请重新加载。')
  return n
}
function persist(db,state,rev,dir){
  revision(rev)
  if(!object(state))throw Error('没有可保存的工作台内容。')
  for(const key of ['notes','docs','flows','templates','projects','resources','skills','prompts']){
    if(!Array.isArray(state[key]))throw Error('缺少 '+key+' 数据，已取消覆盖。')
    const seen=new Set()
    for(const card of state[key]){
      if(!object(card)||!card.id||seen.has(card.id))throw Error(key+' 有缺失或重复的条目编号，未保存。')
      seen.add(card.id)
    }
  }
  const changed=db.prepare('UPDATE work SET state=?,rev=rev+1,knowledge=COALESCE(?,knowledge) WHERE rev=?').run(JSON.stringify(state),dir||null,rev)
  if(changed.changes!==1)throw Error('此工作台已在其他窗口更新，请先保留草稿并重新加载。')
  const before=new Map(db.prepare('SELECT id,card FROM catalog').all().map(o=>[o.id,o.card]))
  const write=db.prepare('INSERT OR REPLACE INTO catalog (id,card) VALUES (?,?)')
  for(const sk of state.skills){
    if(sk.shared!==true)continue
    const raw=JSON.stringify(allowedSkills(sk)), id=String(sk.id)
    if(before.get(id)!==raw)write.run(id,raw)
    before.delete(id)
  }
  const drop=db.prepare('DELETE FROM catalog WHERE id=?')
  for(const k of before.keys())drop.run(k)
  return {rev:rev+1}
}
function status(db,options={}){
  if(options.countOnly)return {count:db.prepare('SELECT COUNT(*) AS n FROM proposals').get().n}
  if(options.detailId){
   const row=db.prepare('SELECT body FROM proposals WHERE id=?').get(options.detailId)
   if(!row)throw Error('此建议已处理，请刷新。')
   return JSON.parse(row.body)
  }
  const undo=JSON.parse(db.prepare('SELECT summary FROM review_undo').get()?.summary||'null')
  const manage=db.prepare('SELECT manage FROM work').get().manage===1
  const pending=[]
  let state
  for(const row of db.prepare('SELECT body FROM proposals ORDER BY rowid DESC').iterate()){
   const item=JSON.parse(row.body)
   if(options.compact){
    const {summarize}=require('../ui/review-text.js')
    if(item.targetId&&!state)state=current(db).state
    const {id,title,type,targetId}=item
    pending.push({id,title,type,targetId,summary:summarize(item,state)})
   }else pending.push(item)
  }
  return {...config,manage,undo,pending}
}
function access(db,value,compact=false){
  if(typeof value!=='boolean')throw Error('请选择是否启用管理模式。')
  db.prepare('UPDATE work SET manage=?').run(+value)
  return status(db,{compact})
}
function managed(db){
  const r=db.prepare('SELECT manage,state FROM work').get()
  if(!r.manage)throw Error('工作台尚未允许管理接口。请在工作台确认开启或改用只读查询。')
  const state=JSON.parse(r.state)
  if(!state)throw Error('工作台尚未初始化。')
  return state
}
function fingerprint(row){return row?createHash('sha256').update(JSON.stringify(row)).digest('hex'):null}
// Viewport and selection are not edits. Pinned files and hand-arranged positions are.
function content(type,row){
 if(type!=='flows'||!row)return row
 const {view={},...rest}=row
 const {x,y,z,tab,nodeId,scroll,hidden,autofit,...layout}=view
 return {...rest,view:layout}
}
function parentHash(state,row,patch,version=false){
 if(version&&row&&patch.workflow){
  const boards=state.flows.filter(b=>b.projectId===row.id).map(b=>content('flows',b))
  return 'g2:'+fingerprint([parentHash(state,row,patch),boards])
 }
  if(!patch.refs)return fingerprint(row)
  return fingerprint({row:row||null,refs:patch.refs.map(r=>state[r.type].find(i=>i.id===r.id))})
}
const projectName=v=>String(v||'').normalize('NFKC').toLowerCase().trim()
function pendingProjects(db,a){
 const title=projectName(a.title||a.patch?.title)
 if(!title&&!a.targetId)return []
 const result=[]
 for(const {body} of db.prepare('SELECT body FROM proposals').iterate()){
  const r=JSON.parse(body)
  if(r.type==='projects'&&(a.targetId?r.targetId===a.targetId:!r.targetId&&projectName(r.title)===title))
   result.push({id:r.id,title:r.title,version:r.patch.checkpoint?.title,submitted:true,applied:false})
 }
 return result
}
function reviewIds(args){
 const {id,ids=id?[id]:[]}=args
 if(!Array.isArray(ids)||!ids.length||ids.length>128||(id&&args.ids)||ids.some(k=>!k||typeof k!=='string')||new Set(ids).size!==ids.length)throw Error('请选择有效且不重复的建议。')
 return ids
}
function reviewFixes(args,ids){
 const fixes=args.fixes??[]
 if(!Array.isArray(fixes)||fixes.some(x=>!object(x)||!ids.includes(x.id)))throw Error('建议已变化，请重新核对文件。')
 const byId=Map.groupBy(fixes,f=>f.id)
 return id=>byId.get(id)||[]
}
// Explicit desktop action only. No state or queue writes, including on cancel.
function reviewPreview(db,args,inspect){
 const ids=reviewIds(args),changes=reviewFixes(args,ids)
 const {state}=current(db,revision(args.rev)),issues=[]
 const get=db.prepare('SELECT * FROM proposals WHERE id=?'),targets=new Set()
 for(const id of ids){
  const r=get.get(id)
  if(!r)throw Error('此建议已处理，请刷新待审箱。')
  const item=JSON.parse(r.body),{type,targetId,patch}=item
  const target=targetId?state[type].find(o=>o.id===targetId):null
  if(r.parentHash!==parentHash(state,target,patch,r.parentHash?.startsWith('g2:'))){
   issues.push({id,title:item.title,label:'内容已更新',message:'原记录或画布有变化，请让 AI 读取最新版后重新提交。'})
   continue
  }
  if(target&&targets.has(target)){
   issues.push({id,title:item.title,label:'同一条记录',message:'请分别核对对同一条记录的修改。'})
   continue
  }
  if(target)targets.add(target)
  try{issues.push(...inspect(state,item,target,changes(id)))}
  catch(e){issues.push({id,title:item.title,label:'请核对建议',message:e.message})}
 }
 return {issues}
}
function submit(db,type,targetId,patch,reason,rule){
  return transaction(db,()=>{
    const state=managed(db),target=targetId?state[type].find(o=>o.id===targetId):null
    if(targetId&&!target)throw Error('没有对应记录，请重新查询。')
    const clean=rule(type,patch,target,state)
    if(type==='projects'||type==='docs'||type==='resources'&&clean.path){
      // Retrying a lost response should not create a second approval.
      for(const rec of db.prepare('SELECT body,parentHash FROM proposals').iterate()){
        const other=JSON.parse(rec.body)
        if(type!==other.type||(targetId||'')!==(other.targetId||''))continue
        if(require('node:util').isDeepStrictEqual(other.patch,clean)){
          if(rec.parentHash!==parentHash(state,target,clean,rec.parentHash?.startsWith('g2:')))throw Error('相同建议还在待审箱，但原记录已有变化。请先核对旧建议。')
          return {id:other.id,submitted:true,reused:true,applied:false,message:'相同内容已在待审箱。已沿用原建议，尚未入库，请勿重复提交。'}
        }
        if(type==='projects'&&!targetId&&projectName(other.title)===projectName(clean.title))throw Error('待审箱已有同名新项目，请先核对现有建议。')
      }
    }
    if(type==='resources'&&clean.url){
      const key=siteKey(clean.url)
      if(key&&db.prepare('SELECT body FROM proposals').all().some(({body})=>{
        const other=JSON.parse(body)
        if(other.type!=='resources'||siteKey(other.patch.url)!==key)return false
        const previous=other.targetId&&state.resources.find(r=>r.id===other.targetId)
        return isSite({...previous,...other.patch})===isSite({...target,...clean})
      }))throw Error('待审箱中已有这个网址，请先处理已有建议。')
    }
    const item={id:randomUUID(),type,targetId:targetId||'',title:clean.title||target.title,patch:clean,
      createdAt:new Date().toISOString(),reason,previous:target?Object.fromEntries(Object.keys(clean).map(k=>[k,target[k]??''])):null}
    if(db.prepare('SELECT COUNT(*) AS n FROM proposals').get().n>=128)throw Error('待审箱已满，请先在工作台审核。')
    db.prepare('INSERT INTO proposals (id,body,parentHash) VALUES (?,?,?)').run(item.id,JSON.stringify(item),parentHash(state,target,clean,true))
    return {id:item.id,submitted:true,applied:false,message:'已放入工作台待审箱，未写入正式记录。请用户确认。'}
  })
}
// Store one reversible change set. Unrelated projects and later edits are never replaced by a database snapshot.
function remember(db,before,state,records){
 const changes=[]
 for(const [type,rows] of Object.entries(before)){
  const original=new Map(rows.map((row,index)=>[row.id,{row,index}]))
  for(const row of state[type]){
   const prev=original.get(row.id)
   const after=fingerprint(content(type,row))
   if(!prev||fingerprint(content(type,prev.row))!==after)
    changes.push({type,id:row.id,old:prev?.row||null,index:prev?.index,after})
   original.delete(row.id)
  }
  for(const {row,index} of original.values())changes.push({type,id:row.id,old:row,index,after:null})
 }
 const summary={id:randomUUID(),count:records.length,title:records[0].item.title,at:new Date().toISOString()}
 db.prepare('INSERT OR REPLACE INTO review_undo(singleton,summary,body) VALUES(1,?,?)')
   .run(JSON.stringify(summary),JSON.stringify({changes,proposals:records.map(r=>[r.item.id,r.body,r.parentHash])}))
}
function reverse(db,obj,token){
 const receipt=db.prepare('SELECT summary,body FROM review_undo').get()
 if(!receipt||JSON.parse(receipt.summary).id!==token)throw Error('可撤销的更新已变化，请刷新后再试。')
 const {changes,proposals}=JSON.parse(receipt.body),{state}=obj,removed=new Set()
 if(db.prepare('SELECT COUNT(*) AS n FROM proposals').get().n+proposals.length>128)throw Error('待审箱空间不足，请先处理部分建议。')
 for(const {type,id,old,after} of changes){
  const rows=state[type],i=rows.findIndex(o=>o.id===id)
  if(fingerprint(content(type,rows[i]))!==after)throw Error('「'+(rows[i]?.title||old?.title||'相关条目')+'」在批准后已有改动。为保留新内容，本次未撤销。')
  if(!old){removed.add(id);rows.splice(i,1)}
  else if(i>=0)rows[i]=old
 }
 for(const {type,old,index} of changes.filter(c=>!c.after).sort((a,b)=>a.index-b.index))state[type].splice(index,0,old)
 if(removed.size){
  if(state.recent)state.recent=state.recent.filter(r=>!removed.has(r.id))
  // Filing and opening do not create project references. Remove only the
  // index entries for records undone here. Actual references still block undo.
  const pref=state.settings
  for(const key of ['sites','resources','docs','skills']){
   for(const g of pref?.shelves?.[key]||[])if(Array.isArray(g.items))g.items=g.items.filter(id=>!removed.has(id))
  }
  if(pref?.shelves?.siteLoose)pref.shelves.siteLoose=pref.shelves.siteLoose.filter(id=>!removed.has(id))
  if(pref?.promptRecent)pref.promptRecent=pref.promptRecent.filter(r=>!removed.has(r.id||r))
  const linked=v=>typeof v==='string'?removed.has(v):v&&typeof v==='object'&&(Array.isArray(v)?v.some(linked):Object.keys(v).some(k=>removed.has(k)||linked(v[k])))
  if(linked(state))throw Error('本次新增内容已被其他记录引用。请先解除关联再撤销。')
  for(const record of db.prepare('SELECT body FROM proposals').all())if(linked(JSON.parse(record.body)))throw Error('待审箱还有建议引用这些内容，请先处理关联建议。')
 }
 const add=db.prepare('INSERT INTO proposals(id,body,parentHash) VALUES(?,?,?)')
 for(const row of proposals.reverse())add.run(...row)
 obj.rev=persist(db,state,obj.rev).rev
 db.exec('DELETE FROM review_undo')
 return obj
}
function review(db,args,apply){
 return transaction(db,()=>{
  const {id,approve,rev,undo}=args
  const obj=current(db,revision(rev))
  if(undo&&approve===undefined&&!id&&!args.ids)return reverse(db,obj,undo)
  if(undo||typeof approve!=='boolean')throw Error('请选择批准或拒绝。')
  const ids=reviewIds(args),changes=reviewFixes(args,ids)
  const get=db.prepare('SELECT * FROM proposals WHERE id=?'),seen=new Set()
  const records=ids.map(k=>{
   const record=get.get(k)
   if(!record)throw Error('待审建议已处理或不存在，请刷新。')
   const item=JSON.parse(record.body),{type,targetId,patch}=item
   const target=targetId?obj.state[type].find(o=>o.id===targetId):null
   if(approve){
    if(record.parentHash!==parentHash(obj.state,target,patch,record.parentHash?.startsWith('g2:')))throw Error('「'+item.title+'」提交后内容有变化，请重新提交。未写入任何改动。')
    if(target&&seen.has(target))throw Error('多条建议修改「'+target.title+'」，请分别核对。未写入任何改动。')
    if(target)seen.add(target)
   }
   return {...record,item,target}
  })
  if(approve){
   const keys=new Set(records.map(r=>r.item.type))
   if(keys.has('projects')){keys.add('flows');keys.add('skills')}
   const before=Object.fromEntries([...keys].map(k=>[k,structuredClone(obj.state[k])]))
   // Apply referenced records first so a version snapshot reflects the approved values.
   for(const {item,target} of [...records].sort((a,b)=>Number(a.item.type==='projects')-Number(b.item.type==='projects'))){
    try{apply(obj.state,item,target,changes(item.id))}catch(e){throw Error('「'+item.title.slice(0,64)+'」'+e.message)}
   }
   remember(db,before,obj.state,records)
   obj.rev=persist(db,obj.state,obj.rev).rev
  }
  const drop=db.prepare('DELETE FROM proposals WHERE id=?')
  for(const k of ids)drop.run(k)
  return obj
 })
}
module.exports={root,data,file,config,defaultDir,createDB,transaction,current,persist,status,access,managed,revision,submit,review,reviewPreview,pendingProjects}

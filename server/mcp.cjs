'use strict'
// Private, local MCP over the launching client's stdin/stdout. Never bind a port.
const readline=require('node:readline')
const store=require('./storage.cjs')
const delivery=require('./delivery.cjs')
const {skillOrigins,displayFields}=require('./workflow.cjs')
const {instructions,release}=require('../ui/platform.js')
const {prepare}=require('./preparation.cjs')
const {milestones}=require('../ui/flow-layout.js')
const {folderIndex}=require('../ui/resource-folders.js')
const {types,fields,validate}=require('./records.cjs')
const admin=process.argv.length===3&&process.argv[2]==='--manage'
let conn
function db(){return conn ||= store.createDB(admin?'manager':'reader')}
const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05']
const schema=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false})
const query={type:'string',maxLength:180,description:'自然语言任务、场景、用途、名称或编号，例如“要拆解参考视频”。空串浏览全部。'}
const limit={type:'integer',minimum:1,maximum:30,default:10}
const offset={type:'integer',minimum:0,default:0}
const type={type:'string',enum:types}
const read={readOnlyHint:true,destructiveHint:false,openWorldHint:false,idempotentHint:true}
const refSchema={type:'array',minItems:1,maxItems:48,items:schema({
  type:{type:'string',enum:['skills','resources','prompts','docs','notes']},
  id:{type:'string'},reason:{type:'string'},use:{type:'string',enum:['候选','参考','实际使用']}
},['type','id','use','reason'])}
const tools=[{name:'search_skills',description:'从用户主动共享的技能目录按场景或任务寻找候选。返回用途、限制、来源类型 origin、出处、路径、安装说明、环境和验证标注。不代表当前可执行。',inputSchema:schema({query,limit,offset}),annotations:read}]
if(admin){
  tools.push({name:'search_records',description:'经桌面授权后查询指定库。只读条目文字字段（含正文或路径），技能仍限已共享项。不读取附件、文件或记忆库。查询项目先取得 id。用返回的 workflows 画布 id 作为 flows 的完整 query 可读逐步复建提示词、行动和检验记录。',inputSchema:schema({type,query,limit,offset},['type']),annotations:read})
  tools.push({name:'prepare_project',description:'项目开始和提交前调用。查询当前项目、工作流节点、使用场景，补齐可确定的档案和步骤信息。已有项目传 targetId，新项目传 title。可传部分项目 patch 试填，按 missing、errors 补齐。ready 后核实并把 proposal 传给 propose_record。仅预检，不写入、不访问文件。',inputSchema:schema({
    targetId:{type:'string',maxLength:128},title:{type:'string',maxLength:2048},patch:{type:'object',description:'与 propose_record 的项目 patch 相同，可只给部分字段。'},reason:{type:'string',maxLength:500}
  }),annotations:read})
  tools.push({name:'propose_record',description:'只提交待审建议，不能直接写入。新建需 title，修改传 targetId。先查重，reason 一句话交代新增或修改。项目先调用 prepare_project，按其返回的可提交 proposal 填写。真实文件在桌面审核时校验。技能需 desc，填 skillType、scenes、copyName 和真实出处 origin、source，保持私有。文档需绝对路径 path，提示词需原文 body。各库可写字段 '+JSON.stringify(fields),inputSchema:schema({type:{type:'string',enum:Object.keys(fields)},targetId:{type:'string',maxLength:128},patch:{type:'object',minProperties:1,properties:Object.fromEntries([...new Set(Object.values(fields).flat())].map(k=>[k,k==='refs'?refSchema:k==='origin'?{type:'string',enum:skillOrigins,description:'技能来源类型，与验证状态无关'}:delivery.schema[k]||displayFields[k]||{type:'string'}])),additionalProperties:false},reason:{type:'string',minLength:1,maxLength:500}},['type','patch','reason']),annotations:{readOnlyHint:false,destructiveHint:false,openWorldHint:false,idempotentHint:false}})
}
const normalized=t=>String(t).normalize('NFKC').toLowerCase()
const extras=[
 [/拆解.{0,4}视频|视频.{0,6}(拆解|分析|理解|参考)|参考.{0,3}视频|逐帧|分镜/,['视频分析','视频理解','分镜','逐帧','参考拆解','video-understanding','视频转写','帧分析']],
 [/粒子|点阵/,['粒子','点阵','webgl','three.js','shader']],
 [/界面|ui设计|动效/,['界面','ui','动效','finesse']],
 [/建模|三维|3d/,['建模','3d','blender']],
 [/文档|报告|word|排版/,['文档','word','排版','docx']],
 [/色板|配色/,['配色','色板','调色']]
]
function terms(q){
  const v=normalized(q).trim()
  const out=new Map()
  function add(t,n){if(t&&n>(out.get(t)||0))out.set(t,n)}
  add(v,26)
  for(const m of v.matchAll(/[\p{Script=Han}]{2,}|[a-z0-9_\-+#.]+/gu)){
    add(m[0],12)
    if(/^\p{Script=Han}/u.test(m[0]))for(let i=0;i<m[0].length-1;i++)add(m[0].slice(i,i+2),2)
  }
  for(const [re,keywords] of extras)if(re.test(v))for(const word of keywords)add(word,5)
  return out
}
function search(rows,a){
  const query=a.query??'',limit=a.limit??10,offset=a.offset??0
  if(typeof query!=='string'||query.length>180||!Number.isSafeInteger(limit)||limit<1||limit>30||!Number.isSafeInteger(offset)||offset<0)throw Error('请缩短检索词，limit 在 1 到 30 之间，offset 从 0 开始。')
  const tokens=terms(query)
  const scored=[]
  for(const row of rows){
    const title=normalized(row.title||'')
    const text=normalized(JSON.stringify(Object.values(row)))
    let score=0
    const matched=[]
    for(const [token,weight] of tokens){
      if(!text.includes(token))continue
      score+=weight*(title.includes(token)?2:1)
      matched.push(token)
    }
    if(tokens.size&&!score)continue
    scored.push({row,score,matched})
  }
  scored.sort((a,b)=>b.score-a.score)
  const items=scored.slice(offset,offset+limit).map(({row,matched})=>({...row,matched}))
  return {total:scored.length,offset,items,nextOffset:offset+items.length<scored.length?offset+items.length:null}
}
function run(name,a){
  const tool=tools.find(t=>t.name===name)
  if(!tool)throw Error('工具未开放。')
  if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).some(k=>!Object.hasOwn(tool.inputSchema.properties,k)))throw Error('参数不匹配。')
  if(name==='search_skills')return search(db().prepare('SELECT card FROM catalog').all().map(o=>JSON.parse(o.card)),a)
  if(admin&&name==='prepare_project'){
    const result=prepare(store.managed(db()),a)
    result.pending=store.pendingProjects(db(),a)
    if(result.pending.length)result.next='已有建议等待用户批准，尚未写入项目库。请先核对 pending，勿重复提交同一版本。'
    return result
  }
  if(!admin||!types.includes(a.type))throw Error('该库未开放。')
  if(name==='search_records'){
    const data=store.managed(db())
    const folders=a.type==='resources'?folderIndex(data):null
    const sharedIds=new Set((data.skills||[]).filter(sk=>sk.shared===true).map(sk=>sk.id))
    return search((data[a.type]||[]).filter(row=>a.type!=='skills'||row.shared===true).map(row=>{
      // Exclude embedded examples, binary content, histories and nested records.
      const keys=fields[a.type]||['title','desc','scene','domain','projectId']
      const visible=Object.fromEntries(['id',...keys,'updated','version','verified','used','archived','status'].filter(k=>['number','string','boolean'].includes(typeof row[k])).map(k=>[k,row[k]]))
      if(folders)visible.filedCategory=folders.get(row.id)||'待整理'
      if(a.type==='projects'){
        visible.workflows=(data.flows||[]).filter(b=>b.projectId===row.id).map(({id,title})=>({id,title}))
        visible.archiveFiles=(row.archiveFiles||[]).map(o=>o.path)
        visible.checkpoints=(row.versions||[]).slice(0,20).map(({title,kind,created})=>({title,kind,created}))
        visible.refs=(row.refs||[]).filter(r=>r.type!=='skills'||sharedIds.has(r.id)).map(({type,id,title,reason,use,path,pendingPath})=>({type,id,title,reason,use,...type==='file'?{path,...pendingPath?{needsFile:true}:{}}:{}}))
      }
      if(a.type==='flows'||a.type==='templates'){
        visible.nodes=(row.nodes||[]).map(({id,title,status,goal})=>({id,title,status,goal}))
        const old=row.sections?.find(s=>s.id===a.query)
        if(a.query===row.id||old){
          if(old)visible.matchedSection=old.id
          if(row.projectId)visible.milestones=milestones(row,(data.projects||[]).find(p=>p.id===row.projectId))
          visible.sections=(row.sections||[]).map(({id,title,nodeIds})=>({id,title,nodeIds}))
          visible.steps=row.nodes.map(n=>({...Object.fromEntries(['id','title','topic','branch','goal','input','action','prompt','origin','intervention','output','accept','verification','result','review'].map(k=>[k,n[k]])),refs:(n.refs||[]).filter(r=>r.type!=='skills'||sharedIds.has(r.id)).map(({type,id,title,use})=>({type,id,title,use}))}))
          visible.edges=(row.edges||[]).map(({from,to})=>({from,to}))
        }
      }
      return visible
    }),a)
  }
  if(name==='propose_record'){
    if(!Object.hasOwn(fields,a.type)||typeof a.reason!=='string'||!a.reason.trim()||a.reason.length>500||
       (a.targetId!==undefined&&(typeof a.targetId!=='string'||!a.targetId||a.targetId.length>128)))throw Error('请检查库名、目标编号和变更原因。')
    if(a.type==='skills'&&a.targetId)throw Error('已有技能请在工作台编辑。')
    return store.submit(db(),a.type,a.targetId,a.patch,a.reason,validate)
  }
  throw Error('工具未开放。')
}
const send=reply=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...reply})+'\n')
const fail=(id,code,message)=>send({id,error:{code,message}})
let initialized=false
function dispatch(msg){
  if(!msg||typeof msg!=='object'||msg.jsonrpc!=='2.0'||typeof msg.method!=='string')return fail(null,-32600,'无效请求。')
  const {id,method,params}=msg
  if(id===undefined)return
  if(typeof id!=='string'&&!Number.isSafeInteger(id))return fail(null,-32600,'无效请求编号。')
  const ok=result=>send({id,result})
  if(method==='ping')return ok({})
  if(method==='initialize'){
    const req=params?.protocolVersion
    if(typeof req!=='string')return fail(id,-32602,'缺少 protocolVersion。')
    initialized=true
    return ok({protocolVersion:versions.includes(req)?req:versions[0],capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'yunxi-local',version:release},
      instructions:instructions(admin)})
  }
  if(!initialized)return fail(id,-32002,'请先 initialize。')
  if(method==='tools/list')return ok({tools})
  if(method==='tools/call'){
    if(!tools.some(t=>t.name===params?.name))return fail(id,-32602,'工具未开放。')
    try{
      const result=run(params.name,params.arguments??{})
      return ok({content:[{type:'text',text:JSON.stringify(result)}],isError:false})
    }catch(e){
      const message=e.code?'本地资料暂不可用，请检查工作台是否已启动过并完成配置。':e.message
      return ok({content:[{type:'text',text:message}],isError:true})
    }
  }
  return fail(id,-32601,'未提供该方法。')
}
const input=readline.createInterface({input:process.stdin,crlfDelay:Infinity,terminal:false})
input.on('line',line=>{
  if(line.length>160000)return fail(null,-32600,'请求过长。')
  let parsed
  try{parsed=JSON.parse(line.replace(/^\uFEFF/,''))}catch{return fail(null,-32700,'无法解析 JSON。')}
  dispatch(parsed)
})
input.on('close',()=>conn?.close())

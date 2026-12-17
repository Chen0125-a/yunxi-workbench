'use strict'
// Pure dry run. Project preparation never opens or probes paths, or changes records.
const {win32}=require('node:path')
const {release}=require('../ui/platform.js')
const {topic}=require('../ui/atlas.js')
const {milestones}=require('../ui/flow-layout.js')
const {catalogue,types:skillTypes}=require('../ui/skill-scenes.js')
const {validate,fields}=require('./records.cjs')
const delivery=require('./delivery.cjs')
const {fieldNames,origins,checks}=require('./workflow.cjs')
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)
const text=x=>typeof x==='string'&&!!x.trim()
const local=s=>text(s)&&/^[a-z]:[\\/]/i.test(s)
const key=s=>s.normalize('NFKC').toLowerCase().trim()
const projectKeys=['title','workspace','output','cover','demo','design','handoff']
const projection=(o,keys)=>Object.fromEntries(keys.filter(k=>text(o[k])).map(k=>[k,o[k]]))
function prepare(state,{targetId,title,patch={},reason}){
 if(!obj(patch)||JSON.stringify(patch).length>64000||Object.keys(patch).some(k=>!fields.projects.includes(k)))throw Error('请提供 64000 字符内的项目 patch，使用 propose_record 的项目字段。')
 if(targetId!==undefined&&(!text(targetId)||targetId.length>128)||title!==undefined&&(!text(title)||title.length>2048))throw Error('项目编号或标题无效。')
 if(reason!==undefined&&(!text(reason)||reason.length>500))throw Error('reason 请用 500 字以内说明这次改了什么。')
 const p=structuredClone(patch),label=title||p.title
 const row=targetId?state.projects.find(x=>x.id===targetId):null
 if(targetId&&!row)throw Error('找不到目标项目，请重新查询。')
 const similar=!row&&text(label)?state.projects.filter(x=>key(x.title)===key(label)):[]
 if(similar.length)return {release,ready:false,missing:['targetId'],errors:['存在同名项目。核对工作区后用 targetId 继续，独立项目请另取名称。'],matches:similar.map(r=>projection(r,['id','title','workspace']))}
 const missing=[],errors=[],filled=[]
 const fill=(o,k,val,slot=k)=>{
  if(Object.hasOwn(o,k)||val==null||val==='')return
  o[k]=val;filled.push(slot)
 }
 if(!row)fill(p,'title',title)
 const merged={...row,...p}
 for(const k of ['title','workspace','output','design','handoff'])if(!text(merged[k]))missing.push(k)
 for(const k of ['archiveFiles','refs','fileRefs'])if(p[k]!==undefined&&!Array.isArray(p[k]))throw Error(k+' 需要数组。')
 if(p.checkpoint!==undefined&&!obj(p.checkpoint)||p.workflow!==undefined&&!obj(p.workflow))throw Error('checkpoint 和 workflow 需要对象。')
 const cp=p.checkpoint,w=p.workflow
 const newVersion=!row||!!cp||!row.versions?.length||['workspace','output','cover','demo'].some(k=>p[k]&&p[k]!==row[k])
 if(newVersion&&!cp)missing.push('checkpoint')
 if(cp)for(const k of ['title','change','verification'])if(!text(cp[k]))missing.push('checkpoint.'+k)
 if(cp?.evidence!==undefined&&!Array.isArray(cp.evidence))throw Error('checkpoint.evidence 需要文件路径数组。')
 const declared=[...cp?.evidence||[],p.output,p.cover,p.demo].filter(local)
 if(!p.archiveFiles&&declared.length){
  const seen=new Set((row?.archiveFiles||[]).map(r=>key(win32.normalize(r.path||r))))
  const paths=[]
  for(const path of declared){
   const id=key(win32.normalize(path))
   if(!seen.has(id)){seen.add(id);paths.push(path)}
  }
  if(paths.length)fill(p,'archiveFiles',paths)
 }
 if(!p.archiveFiles?.length&&!row?.archiveFiles?.length)missing.push('archiveFiles')
 if([...(p.archiveFiles||[]),...(cp?.evidence||[])].some(v=>!text(v)))throw Error('档案和证据需提供本机文件路径。')
 if(!row){
  if(local(p.output)&&/\.(png|webp|avif|jpe?g|jfif|gif|bmp)$/i.test(p.output))fill(p,'cover',p.output)
  const had=[!!p.cover,!!p.demo]
  delivery.inferMedia(p,row)
  if(!had[0]&&p.cover)filled.push('cover')
  if(!had[1]&&p.demo)filled.push('demo')
 }
 if(![p.cover||row?.cover,p.demo||row?.demo,merged.output].some(s=>local(s)&&/\.(png|webp|avif|jpe?g|jfif|gif|bmp|mp4|m4v|webm)$/i.test(s)))missing.push('cover 或 demo')
 const files=p.fileRefs||[]
 for(const [i,r] of files.entries()){
  if(!obj(r))throw Error('请检查 fileRefs 中的文件。')
  if(local(r.path))fill(r,'title',win32.basename(r.path).slice(0,140),'fileRefs['+i+'].title')
 }
 if(![...p.refs||[],...files,...row?.refs||[]].some(r=>r?.use==='实际使用'))missing.push('refs 或 fileRefs 中的实际使用项')
 const boards=row?state.flows.filter(b=>b.projectId===row.id):[]
 if(!w&&newVersion)missing.push('workflow')
 if(w){
  fill(w,'newSkills',[],'workflow.newSkills')
  if(text(cp?.title))fill(w,'title',cp.title.slice(0,140),'workflow.title')
  if(text(cp?.change)&&cp.change.length<=2400)fill(w,'summary',cp.change,'workflow.summary')
  for(const k of ['title','summary'])if(!text(w[k]))missing.push('workflow.'+k)
  if(!Array.isArray(w.steps)||w.steps.length<2||w.steps.length>30)missing.push('workflow.steps (2–30)')
  if(w.startAfter&&!boards.some(b=>b.nodes.some(n=>n.id===w.startAfter)))errors.push('workflow.startAfter 不属于当前项目。')
  if(Array.isArray(w.steps))for(const [i,n] of w.steps.entries()){
   const at='workflow.steps['+i+'].'
   if(!obj(n))throw Error(at+'缺少步骤内容。')
   if(text(n.title))fill(n,'topic',topic(n),at+'topic')
   for(const k of [...Object.keys(fieldNames),'origin','verification'])if(!text(n[k]))missing.push(at+k)
   if(!Array.isArray(n.links)||!n.links.length)missing.push(at+'links')
   if(n.verification?.includes?.('实测')&&!cp?.evidence?.length)missing.push('checkpoint.evidence')
  }
 }
 let summary=reason||cp?.change
 if(!summary&&!row&&text(p.title))summary='新增项目「'+p.title+'」'
 if(!text(summary))missing.push('reason')
 const proposal={type:'projects',...row?{targetId:row.id}:{},patch:p,reason:text(summary)?summary.slice(0,500):''}
 if(!missing.length){
  try{proposal.patch=validate('projects',p,row,state)}
  catch(e){errors.push(e.message)}
 }
 const ready=!missing.length&&!errors.length
 return {release,ready,missing:[...new Set(missing)],errors,filled,proposal,
  current:row?{...projection(row,['id',...projectKeys]),latest:row.versions?.[0]?.title,
   workflows:boards.map(b=>({id:b.id,title:b.title,milestones:milestones(b,row),nodes:b.nodes.map(n=>projection(n,['id','title','branch','topic']))}))}:null,
  scenes:catalogue({settings:state.settings||{},skills:[]}).scenes.map(s=>s.name),skillTypes,
  requirements:{project:'只填变化项。版本更新需 checkpoint 和 workflow，原档案和关联会保留。',checkpoint:delivery.schema.checkpoint.required,
   workflow:delivery.schema.workflow.required,step:fieldNames,origin:origins,verification:checks,topic:delivery.schema.workflow.properties.steps.items.properties.topic.enum,
   links:'ref:1 → refs[0]，file:1 → fileRefs[0]，skill:1 → workflow.newSkills[0]，按实际用途填写。'},
  next:ready?'已通过字段校验，尚未提交。核实文件和证据后将 proposal 原样传给 propose_record，等待用户审批。':'根据缺项准备真实资料，补齐并重新调用 prepare_project。'}
}
module.exports={prepare}

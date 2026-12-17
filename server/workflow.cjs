'use strict'
// A project, its teaching board and any new techniques are reviewed and committed together.
const {randomUUID:uid}=require('node:crypto')
const {win32}=require('node:path')
const {types,catalogue}=require('../ui/skill-scenes.js')
const {unify,appendBoard,topics}=require('../ui/atlas.js')
const text=(description,maxLength=2400)=>({type:'string',minLength:1,maxLength,description})
const obj=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false})
const list=(items,minItems,maxItems)=>({type:'array',minItems,maxItems,items})
const fieldNames={title:'步骤',goal:'目标',input:'输入材料与来源',action:'AI 操作、参数与工具',intervention:'人做了什么取舍，推测请注明',prompt:'本步可独立复用的完整提示词',output:'产物与下步衔接',accept:'验收方法和失败时如何回退',result:'实际复跑结果、证据出处或缺口'}
const origins=['原文','复建','本次编写'],checks=['实测','部分实测','仅有记录','待验证']
const step=obj({...Object.fromEntries(Object.entries(fieldNames).map(([k,t])=>[k,text(t,k==='title'?100:k==='prompt'?6000:2400)])),
 origin:{type:'string',enum:origins},verification:{type:'string',enum:checks},
 links:list({...text('本提案中从 1 起算的 refs、fileRefs、newSkills 序号，如 ref:1、file:2、skill:1。',16),pattern:'^(ref|file|skill):[1-9][0-9]?$'},1,60)})
Object.assign(step.properties,{
 topic:{type:'string',enum:topics,description:'本步主要工作类型'},
 branch:text('所属功能分支，例如角色建模、自由漫游、成片剪辑',60),
 after:list(text('前置步骤的序号字符串，从 1 起，仅限本次更早的步骤。不填则接上一步。',2),1,29)
})
const skillOrigins=['自主沉淀','网络引入','插件提供','平台内置','待核实']
const skill=obj({origin:{type:'string',enum:skillOrigins,description:'方法本身的来源。自研或复盘总结选自主沉淀，引进现成技能请标实际出处。'},title:text('新增方法名称',120),desc:text('解决什么问题'),usage:text('具体步骤与参数'),avoid:text('边界和易错点'),source:text('项目和出处')},['title','desc','usage','avoid','source'])
const displayFields={
 skillType:{type:'string',enum:types,description:'技能库中展示的具体类型'},
 copyName:text('复制给 AI 的规范名称',160),
 scenes:list(text('已有的使用场景名称',100),1,24),
 showcasePath:text('可选，本机效果演示视频或图片的绝对路径',2048)
}
Object.assign(skill.properties,displayFields)
function skillFields(s,state){
 const {scenes,showcasePath,...card}=s
 if(scenes){
  const known=catalogue({settings:state.settings||{},skills:[]}).scenes
  card.sceneIds=scenes.map(title=>{
   const matches=known.filter(c=>c.name===title)
   if(matches.length!==1)throw Error('无法确定使用场景「'+title+'」，请核对场景名称。')
   return matches[0].id
  })
  card.manualScenes=true
  card.category??=scenes[0]
 }
 if(showcasePath){
  if(!/^[A-Za-z]:[\\/]/.test(showcasePath)||!/[.](?:mp4|webm|m4v|jpe?g|png|webp|avif|gif|bmp)$/i.test(showcasePath))throw Error('请提供本机演示视频或图片。')
  card.showcase={mode:'file',path:showcasePath}
 }
 if(s.skillType)card.kind=['软件','插件','工具'].includes(s.skillType)?'工具':['Skill','技能包'].includes(s.skillType)?s.skillType:'技术'
 return card
}
const schema=obj({title:text('该项目本次制作流程名',140),summary:text('复现起点、经过、终点和未验证范围'),steps:list(step,2,30),newSkills:list(skill,0,12)})
schema.properties.startAfter=text('接在本项目已有的哪一步之后，填写该步骤 id。无直接依赖时留空不传。',128)
const cleanName=s=>s.normalize('NFKC').trim().toLowerCase()
function check(w,p){
 if(w.steps.some(n=>n.verification.includes('实测'))&&!p.checkpoint?.evidence?.length)throw Error('标注实测的流程需提供 checkpoint.evidence 本地证据文件。')
 const counts={ref:p.refs?.length||0,file:p.fileRefs?.length||0,skill:w.newSkills.length}
 const used=new Set(),prompts=new Set(),names=new Set()
 for(const [index,n] of w.steps.entries()){
  if(n.after?.some(i=>!/^[1-9]\d?$/.test(i)||+i>index))throw Error('前置步骤只能引用本次更早的步骤序号。')
  if(prompts.has(n.prompt)||n.prompt.length<16)throw Error('各步应有独立、具体的提示词，请补充「'+n.title+'」。')
  prompts.add(n.prompt)
  for(const token of n.links){
   const [kind,i]=token.split(':')
   if(!/^(ref|file|skill):[1-9][0-9]?$/.test(token)||+i>counts[kind])throw Error('「'+n.title+'」引用越界。请按本次提案数组从 1 编号。')
   used.add(token)
  }
 }
 for(const [i,s] of w.newSkills.entries()){
  if(!used.has('skill:'+(i+1))||names.has(cleanName(s.title)))throw Error('请合并重复的新技能，并关联到实际使用步骤。')
  names.add(cleanName(s.title))
 }
 for(const [key,rows] of [['ref',p.refs],['file',p.fileRefs]])(rows||[]).forEach((r,i)=>{
  if(r.use==='实际使用'&&!used.has(key+':'+(i+1)))throw Error('实际使用的资料必须关联到节点。缺少 '+key+':'+(i+1))
 })
}
function board(p,w,now=Date.now()){
 const b={id:uid(),title:w.title,domain:'项目制作',projectId:p.id,confirmed:w.summary,production:true,nodes:[],edges:[],groups:[],view:{},version:1,updated:now}
 const cols=w.steps.length<=8?Math.ceil(w.steps.length/2):Math.min(5,Math.ceil(Math.sqrt(w.steps.length)))
 w.steps.forEach(({links,after,...n},i)=>{
  const id=uid(),prev=b.nodes.at(-1),x=60+(i%cols)*292,y=60+Math.floor(i/cols)*222
  if(after)for(const num of after)b.edges.push({from:b.nodes[num-1].id,to:id})
  else if(prev)b.edges.push({from:prev.id,to:id})
  b.nodes.push({...n,id,x,y,status:'未开始',refs:structuredClone(links),checks:[{text:n.accept,done:false}],history:[]})
 })
 return b
}
function attach(state,p,w,links,files,now){
 const skills=w.newSkills.map(s=>{
  // Never discover or modify an unrelated private skill by title.
  let card=state.skills.find(a=>a.fromProject===p.id&&['title','desc','usage','avoid','source'].every(k=>s[k]===a[k]))
  if(!card){
   card={origin:'待核实',kind:'技术',category:'项目方法',...skillFields(s,state),id:uid(),fromProject:p.id,created:now,updated:now,shared:false,verified:false,used:true,examples:[]}
   state.skills.unshift(card)
  }
  const ref={type:'skills',id:card.id,title:card.title,use:'实际使用',reason:card.desc}
  if(!p.refs.some(r=>r.type==='skills'&&r.id===card.id))p.refs.push(ref)
  return ref
 })
 const pools={skill:skills,ref:links.map(a=>p.refs.find(r=>a.type===r.type&&a.id===r.id)),file:files.map(a=>p.refs.find(r=>r.type==='file'&&r.path&&win32.normalize(a.path).toLowerCase()===win32.normalize(r.path).toLowerCase()))}
 const steps=w.steps.map(n=>({...n,links:n.links.map(k=>{const [name,i]=k.split(':');const row=pools[name][i-1];if(!row)throw Error('缺少引用 '+k);return row})}))
 const b=board(p,{...w,steps},now)
 const current=unify(state,p)
 if(w.startAfter&&!current?.nodes.some(n=>n.id===w.startAfter))throw Error('当前项目没有这个前置步骤，请核对画布。')
 if(!current){state.flows.unshift(b);return b}
 if(w.startAfter)b.startAfter=w.startAfter
 const positions=current.view
 appendBoard(current,b,p)
 if(positions)current.view=positions
 if(w.startAfter)current.edges.push({from:w.startAfter,to:b.nodes[0].id})
 return current
}
module.exports={displayFields,skillFields,schema,check,board,attach,fieldNames,checks,origins,skillOrigins}

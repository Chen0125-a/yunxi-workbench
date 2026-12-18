'use strict'
// MCP proposals may only change plain, reviewable fields. No install, execute, delete, share or approve tools.
const {randomUUID,createHash}=require('node:crypto')
const {win32}=require('node:path')
const {siteKey,isSite}=require('../ui/resource-folders.js')
const delivery=require('./delivery.cjs')
const {skillOrigins,displayFields,skillFields}=require('./workflow.cjs')
const base=['title','desc','category','tags']
const fields={
  projects:['title','workspace','output','design','handoff','refs',...Object.keys(delivery.schema)],
  notes:['title','body'],
  docs:[...base,'path'],
  resources:[...base,'kind','path','url','source','notes'],
  skills:[...base,...Object.keys(displayFields),'origin','kind','package','usage','avoid','source','install','path','url','requires','notes','environment'],
  prompts:[...base,'body','source','notes','scene','stage','example']
}
const types=[...Object.keys(fields),'flows','templates']
const refs=['skills','resources','prompts','notes','docs']

function proposalHash(patch){
  const stable=JSON.stringify(patch,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
  return createHash('sha256').update(stable).digest('hex')
}
function validate(type,patch,row,state){
  const allowed=Object.hasOwn(fields,type)?fields[type]:null
  if(!allowed||!patch||typeof patch!=='object'||Array.isArray(patch)||!Object.keys(patch).length)
    throw Error('请提交允许编辑的文本字段。')
  if(JSON.stringify(patch).length>64000)throw Error('提案过长，建议保留摘要与入口。')
  const copy={}
  for(const [k,v] of Object.entries(patch)){
    if(type==='skills'&&Object.hasOwn(displayFields,k)){copy[k]=delivery.read(displayFields[k],v,k);continue}
    if(type==='projects'&&Object.hasOwn(delivery.schema,k)){copy[k]=delivery.read(delivery.schema[k],v,k);continue}
    if(k==='refs'&&type==='projects'){
      if(!Array.isArray(v)||v.length<1||v.length>48)throw Error('refs 包含 1 到 48 项引用。')
      const seen=new Set()
      copy.refs=v.map(item=>{
        if(!item||typeof item!=='object'||Object.keys(item).some(key=>!['type','id','use','reason'].includes(key))||
          !refs.includes(item.type)||!['候选','参考','实际使用'].includes(item.use)||typeof item.id!=='string'||
          typeof item.reason!=='string'||!item.reason.trim()||item.reason.length>1000)
          throw Error('引用需要 type、id、use（候选、参考或实际使用）和 reason。')
        const key=item.type+'|'+item.id
        if(seen.has(key))throw Error('请合并同一条引用。')
        seen.add(key)
        const linked=state[item.type].find(r=>r.id===item.id)
        if(!linked||item.type==='skills'&&linked.shared!==true)throw Error('引用不存在或尚未共享，请重新查询对应库。')
        return item
      })
      continue
    }
    if(!allowed.includes(k)||typeof v!=='string'||v.includes('\0'))throw Error('不支持该提案字段。'+k)
    if(['title','path','url','output','workspace','linkId','linkType'].includes(k)&&(/[\r\n]/.test(v)||v.length>2048))throw Error('标题或路径需单行且不超过 2048 字。')
    if(k==='url'&&v){
      let url
      try{url=new URL(v)}catch{}
      if(!url||!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('只接受不含登录信息的 HTTP 或 HTTPS 网址。')
    }
    if(['path','output','workspace'].includes(k)&&v){
      if(!/^[A-Za-z]:[\\/]/.test(v)&&!(k!=='path'&&/^https?:\/\//i.test(v)))throw Error('请填写本机绝对路径。成果或工作区也可用 HTTP 或 HTTPS 链接。')
    }
    copy[k]=v
  }
  if(!row&&!copy.title?.trim()||Object.hasOwn(copy,'title')&&!copy.title.trim())throw Error('请填写标题。')
  if(type==='projects'){
    delivery.check(copy,row)
    const normal=v=>v?.normalize('NFKC').trim().toLowerCase()
    if(!row&&state.projects.some(p=>normal(p.title)===normal(copy.title)))throw Error('项目库已有同名项目，请核对工作区并使用 targetId 更新。')
    if(copy.checkpoint&&row){
      const stamp=proposalHash(copy)
      if(row.versions?.some(v=>v.proposalHash===stamp))throw Error('这个项目版本已入库，请勿重复提交。')
    }
    const w=copy.workflow
    if(w?.startAfter&&(!row||!state.flows.some(b=>b.projectId===row.id&&b.nodes.some(n=>n.id===w.startAfter))))throw Error('当前项目没有这个前置步骤，请核对画布。')
    for(const sk of w?.newSkills||[])skillFields(sk,state)
  }
  if(type==='skills')skillFields(copy,state)
  const merged={...row,...copy}
  if(type==='docs'){
    if(!merged.path?.trim())throw Error('文档登记需要 path，请提供本机文件的完整路径。')
    if(row?.managed&&'path' in copy)throw Error('托管文档的路径只能在桌面端调整。')
    if('path' in copy){
      const value=copy.path
      if(value.slice(2).includes(':')||/[\\/]$/.test(value)||/[?*"<>|]/.test(value)||value.trim()!==value)
        throw Error('请填写本机文档文件的完整路径。')
      const key=p=>win32.normalize(p).toLowerCase()
      if(state.docs.some(d=>d.id!==row?.id&&d.path&&key(d.path)===key(value)))
        throw Error('文档已登记，请通过 targetId 修改原记录。')
    }
  }
  if(type==='prompts'&&!merged.body?.trim())throw Error('提示词需要原文 body。')
  if(type==='skills'&&Object.hasOwn(copy,'origin')&&!skillOrigins.includes(copy.origin))throw Error('请选择技能来源类型。')
  if(type==='skills'&&!merged.desc?.trim())throw Error('技能需要功能与用途描述 desc。')
  if(type==='skills'&&!['Skill','技术','工具','技能包'].includes(merged.kind||'Skill'))throw Error('技能 kind 应为 Skill、技术、工具或技能包。')
  if(type==='resources'){
    if(!['素材','网站'].includes(merged.kind||'素材'))throw Error('资源 kind 需为素材或网站。')
    if(isSite(merged)){
      if(!siteKey(merged.url))throw Error('网站需要不含登录信息的 http:// 或 https:// 完整网址。')
      if(!merged.desc?.trim()&&(!isSite(row)||'desc' in copy))throw Error('请在 desc 用一句话写明网站能做什么。')
      if(merged.path&&(!isSite(row)||'path' in copy))throw Error('网站只登记网址，本机文件请另存为素材。')
    }
    if(merged.url&&(!row||row.url!==merged.url||isSite(row)!==isSite(merged))){
      const key=siteKey(merged.url)
      if(!key)throw Error('请填写完整的 HTTP 或 HTTPS 网址。')
      if(state.resources.some(r=>r.id!==row?.id&&isSite(r)===isSite(merged)&&siteKey(r.url)===key))throw Error('这个网址已收录，请通过 targetId 修改原记录。')
      if(state.settings?.resourceTrash?.some(t=>isSite(t.record)===isSite(merged)&&siteKey(t.record?.url)===key))throw Error('回收站中已经有这个网址，请先恢复。')
    }
  }
  if(type==='prompts'&&row?.kind==='模板')throw Error('请将改稿作为新收藏提交，确认后在桌面端另存为模板。')
  if(type==='skills'&&row)throw Error('已有技能请在工作台编辑。')
  return copy
}
function apply(state,item,target,deferred){
  const {type}=item
  const patch=validate(type,item.patch,target,state)
  const now=Date.now()
  if(type==='projects'&&patch.checkpoint)patch.checkpoint.proposalHash=proposalHash(patch)
  const links=patch.refs || []
  delete patch.refs
  const extra={links,deferred}
  if(type==='projects')for(const k of ['archiveFiles','fileRefs','checkpoint','workflow']){extra[k]=patch[k];delete patch[k]}
  if(!target){
    const defaults={
      notes:{refs:[]},
      projects:{status:'进行中',workspace:'',output:'',design:'',handoff:'',refs:[],versions:[]},
      resources:{kind:'素材',license:'未确认',projects:[]},
      docs:{managed:false},
      skills:{kind:'Skill',origin:'待核实',shared:false,verified:false,used:false,examples:[]},
      prompts:{kind:'收藏',version:1,body:'',verified:false,original:patch.body||'',history:[]}
    }
    target={id:randomUUID(),created:now,...defaults[type]}
    state[type].unshift(target)
  }
  if(type==='prompts'&&target.body&&!target.original)target.original=target.body
  if(type==='skills')target.verified=false
  Object.assign(target,type==='skills'?skillFields(patch,state):patch,{updated:now})
  for(const link of links){
    const record=state[link.type].find(r=>r.id===link.id)
    const ref={...link,title:record.title,path:record.path||'',url:record.url||''}
    if(ref.type==='prompts')Object.assign(ref,{version:record.version||1,body:record.body||''})
    target.refs ||= []
    const existing=target.refs.find(r=>r.id===ref.id&&r.type===ref.type)
    if(existing)Object.assign(existing,ref)
    else target.refs.push(ref)
  }
  if(type==='projects')delivery.finish(target,extra,state,now)
}
module.exports={types,fields,validate,apply}

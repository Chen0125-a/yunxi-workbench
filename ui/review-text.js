export const types={projects:'项目',docs:'文档',notes:'便签',prompts:'提示词收藏',resources:'资源',skills:'技能'}
export const names={scenes:'使用场景',skillType:'技能类型',copyName:'复制给 AI 的名称',showcasePath:'效果演示',title:'名称',body:'正文',desc:'描述',workspace:'工作区',output:'成果',design:'设计思路',handoff:'交接',refs:'项目关联',cover:'演示封面',demo:'演示视频',fileRefs:'本地构成',archiveFiles:'新增项目档案',workflow:'工作流步骤和私有技能',checkpoint:'新增版本与修复',category:'分类',tags:'标签',path:'原件路径',kind:'类型',url:'网址',origin:'技能来源类型',source:'来源',notes:'备注',package:'所属包',usage:'用途和用法',avoid:'不适用',install:'安装说明',requires:'前置条件',environment:'环境',scene:'场景',stage:'阶段',example:'示例'}
export const clip=(v,length=94)=>{
 const s=String(v??'').replace(/\s+/g,' ').trim()
 return s.length>length?s.slice(0,length)+'…':s
}
export function summarize(o,db){
 let type=Object.hasOwn(types,o.type)?types[o.type]:null
 const p=o.patch||{},current=o.targetId&&type&&db[o.type].find(r=>r.id===o.targetId)
 const keys=Object.keys(p),valid=type&&o.id&&keys.length&&keys.every(k=>Object.hasOwn(names,k))&&(!o.targetId||current)
 const changed=keys.filter(k=>!current||JSON.stringify(current[k])!==JSON.stringify(p[k]))
 const clear=changed.filter(k=>current?.[k]&&typeof p[k]==='string'&&!p[k].trim())
 const bits=[],w=p.workflow,cp=p.checkpoint
 if(cp)bits.push(clip(cp.title,32))
 if(w?.steps?.length)bits.push(w.steps.length+' 个步骤')
 if(w?.newSkills?.length)bits.push(w.newSkills.length+' 条私有技能')
 const refs=(p.refs?.length||0)+(p.fileRefs?.length||0)
 if(refs)bits.push(refs+' 项关联')
 if(p.archiveFiles?.length)bits.push(p.archiveFiles.length+' 份档案')
 const ordinary=changed.filter(k=>!['workflow','checkpoint','refs','fileRefs','archiveFiles','title'].includes(k)&&!clear.includes(k))
 if(o.targetId&&changed.includes('title'))bits.unshift('原名「'+clip(current?.title,26)+'」')
 if(o.targetId&&ordinary.length)bits.push(ordinary.map(k=>names[k]).join('、'))
 if(o.type==='skills')bits.push([p.skillType||p.kind||'Skill',...(Array.isArray(p.scenes)?p.scenes:[]),'仅自己可见'].join(' · '))
 if(o.type==='docs')bits.push('登记原件位置')
 if(o.type==='resources'){
  const r={...current,...p}
  type=r.kind==='网站'?'网站':'素材'
  if(r.category)bits.push(clip(r.category,32))
  if(r.kind==='网站'&&r.url){try{bits.push(new URL(r.url).host)}catch{}}
 }
 const text=cp?.change||w?.summary||['design','desc','body','handoff','notes','usage'].filter(k=>changed.includes(k)).map(k=>p[k]).find(Boolean)||o.reason
 const risk=!valid?'记录不完整或目标已移除，请检查详情':clear.length?'将清空'+clear.map(k=>names[k]).join('、'):''
 return {valid:!!valid,risk,text:clip(text),bits:bits.join(' · '),label:(o.targetId?'修改':'新增')+(type||'未知类型')}
}

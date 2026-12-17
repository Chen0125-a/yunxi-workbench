// Shared by the WebView and the bundled Node runtime. A section describes a
// contribution to ONE live graph. Ordering sections never implies a dependency.
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
const signature=({id,x,y,refs,...content})=>canonical(content)
const keyRef=({id,...r})=>canonical(r.type==='file'&&r.path?r:{...r,id})
const simple=b=>b.production&&!b.groups?.length&&b.edges.length===b.nodes.length-1&&b.nodes.slice(1).every((n,i)=>b.edges[i].from===b.nodes[i].id&&b.edges[i].to===n.id)
const metadata=({nodes,edges,groups,sections,...meta})=>({...meta,view:{...meta.view},nodeIds:nodes.map(n=>n.id)})
export const matchesBoard=(b,id)=>b.id===id||!!b.sections?.some(s=>s.id===id)
export const sectionFor=(b,id,preferred)=>b.sections?.find(s=>s.id===preferred&&s.nodeIds.includes(id))||b.sections?.find(s=>s.nodeIds.includes(id))
// Shared steps keep a union of their references. Only annotate differences
// backed by the original per-stage snapshots. New links are never backdated.
export function stageReferenceLabels(b,n){
 const rows=(b.sections||[]).filter(s=>s.nodeIds.includes(n.id))
 if(rows.length<2)return []
 const sets=rows.map(s=>s.refSets?.[s.nodeIds.indexOf(n.id)])
 if(sets.some(r=>!r))return []
 const keys=sets.map(refs=>new Set(refs.map(keyRef)))
 return n.refs.map(r=>{
  const key=keyRef(r),matched=rows.filter((s,i)=>keys[i].has(key))
  return !matched.length||matched.length===rows.length?'':'关联阶段 · '+matched.map(s=>s.title).join('、')
 })
}
export const resolveStep=(b,id)=>b.nodes.some(n=>n.id===id)?id:b.sections?.flatMap(s=>s.aliases||[]).find(x=>x[0]===id)?.[1]
export function parts(b){
 const remaining=new Map(b.nodes.map(n=>[n.id,n])),rows=[]
 for(const s of b.sections||[]){
  const nodes=s.nodeIds.map(id=>remaining.get(id)).filter(Boolean)
  for(const n of nodes)remaining.delete(n.id)
  if(nodes.length)rows.push({section:s,nodes})
 }
 if(remaining.size)rows.push({section:{title:rows.length?'新增步骤':b.title,id:'current',confirmed:b.confirmed},nodes:[...remaining.values()]})
 return rows
}
function ensureSections(b){
 if(!b.sections)b.sections=[metadata(b)]
 const known=new Set(b.sections.flatMap(s=>s.nodeIds))
 const rest=b.nodes.filter(n=>!known.has(n.id))
 if(rest.length)b.sections.push({title:'新增步骤',id:'extra-'+rest[0].id,nodeIds:rest.map(n=>n.id)})
}
function uniqueId(seen,id,suffix){
 let next=id
 for(let i=1;seen.has(next);i++)next=id+'-'+suffix+'-'+i
 seen.add(next)
 return next
}
export function appendBoard(main,src,project){
 ensureSections(main)
 const incoming=src.sections||[metadata(src)]
 const graph=new Map(main.nodes.map(n=>[n.id,n])),ids=new Set(graph.keys()),alias=new Map()
 // Only share the identical prefix of recorded, ungrouped linear runs. Never
 // collapse two similar prompts, manual branches, edited results or checklists.
 let prefix=0
 if(!src.sections&&!src.startAfter&&simple(src)){
  const connected=new Set(main.edges.map(r=>JSON.stringify([r.from,r.to])))
  for(const s of main.sections){
   if(!s.production||s.nodeIds.length<=prefix)continue
   let i=0
   while(i<src.nodes.length&&i<s.nodeIds.length){
    const n=graph.get(s.nodeIds[i])
    if(!n||n.groupId||signature(n)!==signature(src.nodes[i])||i&&!connected.has(JSON.stringify([s.nodeIds[i-1],n.id])))break
    i++
   }
   if(i>prefix){
    prefix=i
    for(let j=0;j<i;j++)alias.set(src.nodes[j].id,s.nodeIds[j])
   }
  }
 }
 const groups=new Map(),groupIds=new Set((main.groups??=[]).map(g=>g.id))
 for(const g of src.groups||[]){
  const id=uniqueId(groupIds,g.id,src.id)
  groups.set(g.id,id);main.groups.push({...g,id})
 }
 const offset=main.nodes.length?Math.max(...main.nodes.map(n=>n.y))+242-Math.min(0,...src.nodes.map(n=>n.y)):0
 for(const [i,n] of src.nodes.entries()){
  if(i<prefix){
   const old=graph.get(alias.get(n.id))
   const seen=new Set((old.refs||[]).map(keyRef))
   if(canonical(old.refs)!==canonical(n.refs)){
    // Keep the exact reference membership of each run, even if the same file
    // was imported with a different local UUID in a later version.
    for(const s of [...main.sections,...incoming]){
     const idx=s.nodeIds.indexOf(s===incoming[0]?n.id:old.id)
     if(idx<0)continue
     s.refSets??={}
     s.refSets[idx]??=s===incoming[0]?n.refs||[]:(old.refs||[]).slice()
    }
   }
   for(const r of n.refs||[])if(!seen.has(keyRef(r))){(old.refs??=[]).push(r);seen.add(keyRef(r))}
   continue
  }
  const id=uniqueId(ids,n.id,src.id)
  alias.set(n.id,id)
  const fresh={...n,id,y:n.y+offset}
  if(n.groupId)fresh.groupId=groups.get(n.groupId)
  main.nodes.push(fresh)
 }
 for(const r of src.edges){
  const from=alias.get(r.from),to=alias.get(r.to)
  if(!from||!to)throw Error('步骤连接缺少端点，已停止合并')
  if(!main.edges.some(e=>e.from===from&&e.to===to))main.edges.push({...r,from,to})
 }
 for(const s of incoming){
  const aliases=s.nodeIds.filter(id=>alias.has(id)&&alias.get(id)!==id).map(id=>[id,alias.get(id)])
  main.sections.push({...s,nodeIds:s.nodeIds.map(id=>alias.get(id)||id),aliases:[...(s.aliases||[]).map(([a,z])=>[a,alias.get(z)||z]),...aliases]})
 }
 main.updated=Math.max(src.updated||0,main.updated||0)
 main.production=!!(src.production||main.production)
 if(!main.atlasTitle){main.title=project.title;main.atlasTitle=true}
 // A summary for one version belongs to that section, never all subsequent work.
 if(main.confirmed===main.sections[0].confirmed)main.confirmed=''
 main.view={}
 return main
}
export function unify(state,project){
 const list=state.flows.filter(b=>b.projectId===project.id)
 if(list.length<2)return list[0]
 const ordered=list.slice().reverse().sort((a,b)=>Number(!!b.sections)-Number(!!a.sections)||(a.updated||0)-(b.updated||0))
 const main=ordered.shift()
 for(const b of ordered)appendBoard(main,b,project)
 state.flows=state.flows.flatMap(b=>b===list[0]?[main]:list.includes(b)?[]:[b])
 if(state.recent){
  let used=false
  state.recent=state.recent.filter(r=>{
   if(r.type!=='flows'||!matchesBoard(main,r.id))return true
   if(used)return false
   used=true;r.id=main.id;return true
  })
 }
 return main
}
export function initAtlas(state){
 let changed=false
 if(!state.settings.projectGraph){
  // Previously detached records only rejoin if a unique project contains
  // the same entire ordered run, with matching source files.
  for(const b of state.flows){
   if(b.projectId||!simple(b)||b.nodes.length<2||!b.nodes.some(n=>n.refs?.some(r=>r.type==='file'&&r.path)))continue
   const matches=state.projects.filter(p=>b.title.startsWith(p.title+' · ')&&state.flows.some(t=>t.projectId===p.id&&simple(t)&&b.nodes.every((n,i)=>{
    const m=t.nodes[i]
    return m&&signature(m)===signature(n)&&(n.refs||[]).every(r=>m.refs?.some(q=>q.type===r.type&&(r.type==='file'?!!r.path&&r.path===q.path:r.id===q.id)))
   })))
   if(matches.length===1)b.projectId=matches[0].id
  }
  state.settings.projectGraph=1;changed=true
 }
 for(const p of state.projects){
  if(state.flows.filter(b=>b.projectId===p.id).length>1){unify(state,p);changed=true}
 }
 return changed
}

// Display categories can be corrected by the author. They do not change
// verification, provenance, graph order or what the user actually said.
export const topics=['构思','制作','优化','修复','视频','文案','检查','交付']
export function topic(n){
 if(topics.includes(n.topic))return n.topic
 const s=n.title||''
 if(/确认工具|确定四景|核定单图|锁定.*画面|交互分镜|定故事|查库去重|区分画面|定桥|拆开两条/.test(s))return '构思'
 if(/停滞|俯首和转弯|查找.*鼓起|靠边横跳|修复|纠正|排错|修正|排除|补救|故障排查|消除/.test(s))return '修复'
 if(/文案|标题|口播|脚本文字|旁白/.test(s))return '文案'
 if(/实编|复跑环境/.test(s))return '制作'
 if(/复跑|读回|独立解包|从分享包重新打开|实际文件进入|试验|从独立发行包检查|核验|对照版本|对照原片|逐帧检查/.test(s))return '检查'
 if(/减少每帧|只改识别|改成按|换成流光|补江|重绘|对齐光球/.test(s))return '优化'
 if(/重录|重制三段预览|独立封面|导出实机镜头|实机演示|录制|录屏|摄制|分镜|动画|剪辑|拍摄|成片|样片|片头|首帧|视频|影片|短片|竖片|运镜|剪映|时码|转写|采集.*演示/.test(s)&&!/^.{0,4}(检查|验证|核验|核查|回放)/.test(s))return '视频'
 if(/改善|修形|细化|精修|扩大|完善|调整|优化|校准|重排|收窄|重做|精细|增强|改进|微调|降噪|扩展|打磨|重构|回弯/.test(s))return '优化'
 if(/提交|归档|导出|发布|打包|发行|交付|交接|入库|分享包/.test(s))return '交付'
 if(/验证|复测|复核|核对|复验|检查|核查|测试|对照|验收|实测|回归|核验|回放|试跑|走查/.test(s))return '检查'
 if(/参考|拆解|定调|构图|构思|需求|定位|盘点|分解|规划|读图|想法|设立|确定|设计思路|读懂|边界|准备|查库/.test(s))return '构思'
 return '制作'
}

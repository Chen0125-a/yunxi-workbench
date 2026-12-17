// Read-only projections. Opening a scene must never migrate or rename saved prompts.
export const unfiled='待整理'
export const normal=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/\s+/g,'')
// Older entries put the source code or a long usage note after the scene name.
const suffix=scene=>scene?.trim().match(/\s+·\s+(?:[a-z]\d{1,6}|[^·\n]{12,})$/i)?.[0]||''
export function sceneOf(r){
 const scene=r.scene?.trim()||''
 return scene.slice(0,scene.length-suffix(scene).length)||unfiled
}
export function moveToScene(r,name){
 const dest=name.trim()===unfiled?'':name.trim(),tail=suffix(r.scene)
 if(dest===(sceneOf(r)===unfiled?'':sceneOf(r)))return {scene:r.scene||''}
 if(dest||!tail)return {scene:dest+tail}
 const note=tail.slice(tail.indexOf('·')+1).trim()
 if(/^[a-z]\d{1,6}$/i.test(note)){
  const tags=r.tags||''
  return {scene:'',tags:tags.split(/[,，、\s]+/).includes(note)?tags:[tags,note].filter(Boolean).join(',')}
 }
 return {scene:'',notes:[r.notes,note].filter(Boolean).join('\n')}
}
export function titleParts(r){
 const full=r.title?.trim()||r.body?.trim().split('\n')[0].slice(0,70)||'未命名'
 const parts=full.split(/[｜|]/)
 return [parts[0].trim()||full,parts.slice(1).join('｜').trim()]
}
export function groupByScene(records,names=[]){
 const groups=new Map()
 for(const r of records){
  const k=sceneOf(r)
  if(!groups.has(k))groups.set(k,[])
  groups.get(k).push(r)
 }
 for(const k of names)if(k&&!groups.has(k))groups.set(k,[])
 return groups
}
export function matchesPrompt(r,query){
 if(!query.trim())return true
 const haystack=normal([r.title,r.desc,r.body,r.scene,r.category,r.stage,r.example,r.tags,r.notes,r.source,r.kind,sceneOf(r)].join(' '))
 return query.trim().split(/\s+/u).every(part=>haystack.includes(normal(part)))
}
// Recognise explicit blanks without treating ordinary quotations, CSS or JSON as input.
export function blanks(text=''){
 const re=/\{\{([^{}\r\n]{1,60})\}\}|(?<!\{)\{([\p{L}\p{N} _-]{1,42})\}(?!\})|【((?:填|粘贴|写|说[明说]|描述|尽量|输入|列出|提供|补充|你的|[0-9]+天或)[^【】\n]{0,88})】|「(XX+)」/giu
 const names=new Map(),fields=[],parts=[]
 let last=0
 for(const match of text.matchAll(re)){
  const label=match.slice(1).find(Boolean)?.trim()
  if(!label)continue
  const key=match[0]
  if(!names.has(key)){
   names.set(key,fields.length)
   fields.push({key,label:match[4]?'主题或概念':label,quote:!!match[4]})
  }
  parts.push(text.slice(last,match.index),names.get(key))
  last=match.index+key.length
 }
 parts.push(text.slice(last))
 return {fields,parts}
}
export function filled({fields,parts},values){
 return parts.map(p=>{
  if(typeof p==='string')return p
  const v=values[p]?.trim(),f=fields[p]
  return !v?f.key:f.quote?'「'+v+'」':v
 }).join('')
}
export function revise(original,draft){
 const next={...draft,original:original?.original||original?.body||draft.body}
 if(original?.kind==='模板'&&['title','scene','stage','body','example','source'].some(k=>(original[k]||'')!==(next[k]||''))){
  const {history,...snapshot}=original
  next.history=[...(history||[]),{...snapshot,version:original.version||1}]
  next.version=(+original.version||1)+1
 }
 return next
}
export function promptContext(db,pick){
 const board=(db.flows||[]).find(f=>f.id===pick?.flowId)||(db.templates||[]).find(f=>f.id===pick?.flowId)
 const node=board?.nodes?.find(n=>n.id===pick?.nodeId)
 const source=(db.templates||[]).find(f=>f.id===board?.templateId)
 const text=[pick?.scene,pick?.stage,board?.templateTitle,source?.title,board?.title,node?.goal].filter(Boolean).join(' ').toLowerCase()
 const applicable=r=>[r.scene,r.stage,r.title,r.tags,r.category].filter(Boolean).join(' ').toLowerCase().split(/[\s,，、]+/).some(v=>
  v.length>=2&&(text.includes(v)||/[\u3400-\u9fff]/.test(v)&&Array.from({length:v.length-1},(_,i)=>v.slice(i,i+2)).some(pair=>text.includes(pair))))
 return {text,applicable,title:pick?.stage||node?.title||'当前步骤'}
}

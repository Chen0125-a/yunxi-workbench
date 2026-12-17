import {topic} from './atlas.js'
import {clean,resolveRef,canonicalPath,mediaKind,where} from './project-parts.js'

export const W=226,H=126,X=W+64,Y=H+54
export const seq=i=>String(i+1).padStart(2,'0')
export const cardName=n=>clean(n.title)||'未命名步骤'
const coords=o=>Number.isFinite(o?.x)&&Number.isFinite(o?.y)
const close=(a,c)=>Math.abs(c.x-a.x)<W+20&&Math.abs(c.y-a.y)<H+22
export function openSpot(p,occupied){
 const at={x:p.x,y:p.y}
 while(occupied.some(c=>close(at,c)))at.y+=Y
 return at
}

// Old snapshots listed all boards newest first. New ones name a section in the single board.
// A shared prefix belongs to its first appearance, never to every successive release.
function segments(b,p,cards,lookup){
 const versions=p?.versions||[],sections=b.sections?.length?b.sections:[{id:b.id,title:b.title,nodeIds:b.nodes.map(n=>n.id)}]
 const groups=[],seen=new Set()
 let pending=[]
 for(const s of sections){
  const part=[]
  for(const id of s.nodeIds){
   const c=lookup.get(id)
   if(!c||seen.has(id))continue
   seen.add(id);part.push(c)
  }
  if(!part.length)continue
  const version=versions.find(v=>v.snapshot?.flows?.some(f=>f.sectionId===s.id))||
    versions.find(v=>v.created&&v.created===s.updated&&v.snapshot?.flows?.some(f=>f.id===s.id||f.id===b.id))||
    versions.find(v=>{const first=v.snapshot?.flows?.[0];return first&&!first.sectionId&&first.id===s.id})
  if(s.iteration||version){
   if(s.iteration&&pending.length){groups.push({list:pending});pending=[]}
   groups.push({list:[...pending,...part],s,version});pending=[]
  }else if(groups.length)groups.at(-1).list.push(...part)
  else pending.push(...part)
 }
 const rest=cards.filter(c=>!seen.has(c.key))
 if(!groups.length)groups.push({list:pending,version:!b.sections?.length&&!versions[0]?.snapshot?.flows?.length?versions[0]:undefined})
 groups.at(-1).list.push(...rest)
 return groups.filter(g=>g.list.length)
}
function place(t,at,fixed,occupied){
 if(fixed){Object.assign(t,{x:fixed.x,y:fixed.y});return}
 Object.assign(t,openSpot(at,occupied));occupied.push(t)
}
// Version continuity is a separate visual relation. Never turn the order of
// records into task dependencies, invalidate past approvals, or clone steps.
export function layout(b,project){
 const {nodes,edges,view}=b
 const cards=nodes.map((n,i)=>({n,i,key:n.id,title:cardName(n),kind:topic(n),prev:[],next:[],rank:0,media:[]}))
 const lookup=new Map(cards.map(c=>[c.key,c])),wires=[],timeline=[],results=[]
 edges.forEach(({from,to},index)=>{
  const a=lookup.get(from),c=lookup.get(to)
  if(!a||!c||a===c)return
  wires.push({a,c,index});a.next.push(c);c.prev.push(a)
 })
 const groups=segments(b,project,cards,lookup)
 const fixed=new Map(),occupied=[]
 for(const c of cards){
  // A moved legacy group anchors its first step only. Keep all stored group data intact.
  const pos=view?.spots?.[c.key]||view?.spots?.['run:'+c.key]||(!b.production&&!view?.auto&&c.n)
  if(coords(pos)){fixed.set(c,pos);occupied.push(pos)}
 }
 for(const a of view?.media||[])if(coords(a))occupied.push(a)
 groups.forEach((g,i)=>{
  for(const c of g.list)c.group=i
  if(!b.projectId)return
  const version=g.version,title=version?.title||g.s?.iteration||'',key='result:'+(g.s?.id||b.id)
  const number=title.match(/(?:^|[^\d.])v?(\d+\.\d+(?:\.\d+)?)(?![\d.])/i)?.[1]
  const t={key,outcome:true,title,project:project?.title||b.title,version,index:i,
   draft:!!g.s?.iteration&&!version,label:number?'v'+number:g.s?.iteration||(!version&&groups.length===1?'项目成果':'记录 '+seq(i))}
  results.push(t)
  const pos=view?.spots?.[key]
  if(coords(pos)){fixed.set(t,pos);occupied.push(pos)}
 })
 const roots=cards.filter(c=>!c.prev.length)
 let start=0
 groups.forEach(({list},i)=>{
  const prev=results[i-1],end=results[i],order=[]
  for(const c of list){
   c.pending=c.prev.filter(o=>o.group===i).length
   if(!c.pending)order.push(c)
  }
  for(const a of order){
   for(const c of a.next)if(c.group===i){
    c.rank=Math.max(c.rank,a.rank+1)
    if(!--c.pending)order.push(c)
   }
  }
  for(const c of list)if(c.pending)order.push(c)
  const cols=[]
  for(const c of order)(cols[c.rank]??=[]).push(c)
  // Center sibling lanes around the main line. Merges return to the center.
  for(const col of cols)for(const [j,c] of col.entries()){
   place(c,{x:start+c.rank*X,y:(j-(col.length-1)/2)*Y},fixed.get(c),occupied)
  }
  if(!end)return
  end.starts=list.filter(c=>!c.prev.some(a=>a.group===i))
  end.tails=list.filter(c=>!c.next.some(a=>a.group===i))
  const x=Math.max(start+cols.length*X,...list.map(c=>c.x+X))
  place(end,{x,y:0},fixed.get(end),occupied)
  for(const a of end.tails)timeline.push({a,c:end})
  if(prev)for(const c of end.starts)timeline.push({a:prev,c})
  start=Math.max(start+cols.length*X,end.x)+X
 })
 // A real boundary edge keeps its identity (and unlink command) on the
 // incoming half of the continuation, so it doesn't pass through a result.
 for(const w of wires){
  const t=results[w.a.group]
  if(t&&w.c.group===w.a.group+1&&t.tails.includes(w.a)&&results[w.c.group].starts.includes(w.c)){
   w.via=t
   const hop=timeline.find(l=>l.a===t&&l.c===w.c)
   if(hop&&!hop.direct){hop.direct=true}
   else w.via=null
  }
 }
 return {positions:view?.spots,cards,lookup,roots,wires,timeline:timeline.filter(l=>!l.direct),results,groups}
}
// Keep the management API and the canvas aligned without exporting file paths or prompts.
export function milestones(b,p){
 const plan=layout(b,p)
 return plan.results.map(t=>({title:t.title||t.project,draft:t.draft,versionId:t.version?.id,
  starts:t.starts.map(c=>c.key),ends:t.tails.map(c=>c.key)}))
}
// Media cards point to shared files. Step refs, not a parallel edge table, own their links.
export function projectMedia(b,plan,db,arrange=false){
 const byPath=new Map()
 function ensure(r,pin){
  const resolved=resolveRef(r,db),path=where(resolved),key=canonicalPath(path)
  if(!mediaKind(path))return
  if(!byPath.has(key))byPath.set(key,{key:pin?.id||'file:'+key,path,ref:r,title:resolved.title||path.split(/[\\/]/).pop(),pin,links:[]})
  return byPath.get(key)
 }
 for(const pin of b.view?.media||[])ensure(pin.ref,pin)
 for(const c of plan.cards){
  const n=c.n
  for(const r of n.refs||[]){
   const a=ensure(r)
   if(!a||c.media.includes(a))continue
   a.links.push({n,c,r});c.media.push(a)
  }
 }
 placeMedia(plan,[...byPath.values()],arrange)
}
function placeMedia(plan,files,arrange=false){
 const all=[...plan.cards,...plan.results],first=plan.results[0]?.starts[0]||plan.roots[0]||plan.cards[0]
 for(const a of files){
  if(!arrange&&coords(a.pin)){a.x=a.pin.x;a.y=a.pin.y;all.push(a)}
 }
 for(const a of files){
  if(!arrange&&coords(a.pin))continue
  const c=a.links[0]?.c,anchor=c||first||{x:X,y:0}
  const source=!c||(!c.group&&!c.prev.length)
  let x=anchor.x-(source?X:0),y=anchor.y
  // Keep additional references to either side of the line, close to their first use.
  const sign=anchor.y>0?1:-1
  for(let k=0;;k++){
   const ring=source?k:k+1
   y=anchor.y+sign*(ring%2?1:-1)*Math.ceil(ring/2)*Y
   if(!all.some(t=>close(t,{x,y})))break
  }
  Object.assign(a,{x,y});all.push(a)
  if(arrange&&a.pin)Object.assign(a.pin,{x,y})
 }
 if(first&&!first.media.length&&first.n.title!=='最初想法'){
  const original=first.n.refs?.find(r=>r.type==='idea'&&r.body)
  const text=original?.body||first.n.goal||(first.n.origin==='原文'&&first.n.prompt)
  if(text&&text.trim()!==first.title.trim()&&plan.results.length){
   const idea={key:'idea:'+first.key,idea:true,title:text,source:first,label:original?'最初想法':first.n.goal?'起点 · 目标':'最初想法'}
   const old=plan.positions?.[idea.key]
   place(idea,{x:first.x-X,y:first.y},coords(old)&&old,all)
   if(!all.includes(idea))all.push(idea)
   plan.idea=idea;plan.timeline.unshift({a:idea,c:first})
  }
 }
 plan.media=plan.files=files;plan.all=all
 plan.start=plan.idea||first?.media[0]||first||files[0]
}

import {db,modal,closeModal,icon,label,esc,routes} from './core.js'
import {isSite} from './resource-folders.js'
import {siteMark,paintMarks} from './site-browser.js'
import {filed} from './shelves.js'
const sources=['notes','projects','flows','docs','skills','resources','prompts','templates']
const normalize=x=>String(x??'').normalize('NFKC').toLowerCase().trim()
const line=x=>String(x??'').replace(/\s+/g,' ').trim()
function rowFor(type,o){
 const k=type==='templates'?'flows':type
 if(type==='resources'&&isSite(o))return {title:label(o),type:k,arg:{id:o.id},kind:'资源网站',site:o,sub:line(o.desc||filed(type,o)),stamp:o.updated||0}
 return {title:label(o),type:k,arg:type==='templates'?{templateId:o.id}:{id:o.id},kind:type==='templates'?'流程模板':routes[k][0],stamp:o.updated||0}
}
function find(q){
 const parts=normalize(q).split(/\s+/).filter(Boolean)
 if(!parts.length)return (db.recent||[]).flatMap(({type,id})=>{
  if(!sources.includes(type))return []
  const item=db[type].find(x=>x.id===id)
  return item?[rowFor(type,item)]:[]
 }).slice(0,10)
 const rows=[]
 const byId=new Map(db.notes.map(n=>[n.id,normalize(label(n))]))
 for(const type of sources)for(const o of db[type]){
   const base=rowFor(type,o),title=normalize(base.title)
   const exact=title===normalize(q),head=parts.every(p=>title.includes(p))
   const tags=normalize([filed(type,o),o.category,o.tags,o.scene,o.stage,o.package,o.kind,type==='skills'?(o.origin||'待核实'):'',o.domain,base.kind].join(' '))
   const body=[o.body,o.desc,o.path,o.url,o.original,o.usage,o.source,o.originNote,o.handoff,o.design,o.notes,o.sourceNames?.join(' '),o.workspace,o.output,o.reason,
     ...(o.nodes||[]).flatMap(n=>[n.title,n.goal,n.action,n.accept]),...(o.versions||[]).flatMap(n=>[n.title,n.problem,n.change])]
   const fields=body.filter(x=>typeof x==='string'&&x)
   if(!head){
     const index=[title,tags,...fields.map(normalize)].join(' ')
     if(!parts.every(p=>index.includes(p)))continue
   }
   const matched=fields.find(f=>parts.some(p=>normalize(f).includes(p))&&line(f)!==base.title)
   const text=line(base.site&&o.desc||matched||o.desc||filed(type,o)||o.category||o.stage||o.path)
   const start=Math.max(0,Math.min(...parts.map(p=>normalize(text).indexOf(p)).filter(i=>i>=0),text.length)-21)
   const sub=base.site?text.slice(0,150):(matched&&start?'…'+text.slice(start):text).slice(0,150)
   // Original notes outrank a canvas with the same inherited name.
   const inherited=type==='flows'&&o.noteId&&byId.get(o.noteId)?.slice(0,56)===title
   rows.push({...base,sub,score:exact?(inherited?5.5:6):head?(title.startsWith(parts[0])?5:4):parts.every(p=>tags.includes(p))?2:1})
 }
 if(parts.some(p=>p.includes('网'))&&parts.every(p=>'资源网站'.includes(p)))rows.push({type:'resources',arg:{web:true},title:'资源网站',sub:'按用途分类浏览网站',kind:'前往',score:7,stamp:0})
 for(const [type,[title]] of Object.entries(routes)){
   if(parts.every(p=>normalize(title).includes(p)))rows.push({type,title,arg:type==='resources'?{web:false}:{},kind:'前往',score:normalize(title)===normalize(q)?7:3,stamp:0})
 }
 return rows.sort((a,b)=>b.score-a.score||b.stamp-a.stamp)
}
export function openFinder(state,open){
 const panel=modal('搜索工作台',`<div class="find-field">${icon('search',18)}<input id="searchAll" type="search" aria-label="搜索工作台" placeholder="搜标题、正文、标签或文件名" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="matches"></div><div id="hits" aria-live="polite"></div><div class="results" id="matches" role="listbox"></div><div class="find-keys"><span>↑ ↓  选择</span><span>Enter  打开</span><span>Esc  关闭</span></div>`,620)
 panel.parentElement.classList.add('finder')
 const q=panel.querySelector('input'),hint=panel.querySelector('#hits'),list=panel.querySelector('.results')
 let i=0,rows=[],shown=0
 function extend(){
  const chunk=rows.slice(shown,shown+48).map(({type,title,kind,sub,site},n)=>{
   const j=n+shown
   return `<button data-i="${j}" role="option" id="hit${j}" aria-selected="false" tabindex="-1">${site?siteMark(site):icon(routes[type][1])}<span><b>${esc(title)}</b>${sub?'<em>'+esc(sub)+'</em>':''}</span><small>${esc(kind)}</small></button>`
  })
  shown+=chunk.length
  list.insertAdjacentHTML('beforeend',chunk.join(''))
  if(list.querySelector('[data-mark]'))paintMarks(list)
 }
 function activate(idx,scroll=true){
  const old=list.children[i]
  if(old){old.classList.remove('active');old.ariaSelected='false'}
  i=idx
  while(i>=shown&&shown<rows.length)extend()
  const el=list.children[i]
  if(!el)return
  el.classList.add('active');el.ariaSelected='true';q.setAttribute('aria-activedescendant',el.id)
  if(scroll)el.scrollIntoView({block:'nearest'})
 }
 function render(restore=false){
  rows=find(q.value);i=0;shown=0
  q.removeAttribute('aria-activedescendant');list.replaceChildren()
  const query=q.value.trim()
  hint.textContent=query?(rows.length?'找到 '+rows.length+' 项':'没有找到匹配内容'):rows.length?'最近打开':'输入关键词开始搜索'
  if(!rows.length){if(query)list.innerHTML='<div class="empty">试试缩短关键词，或用空格分开多个词。</div>';return}
  extend()
  let pos=restore?rows.findIndex(r=>r.type===state.type&&(r.arg.id||r.arg.templateId)===state.id):-1
  list.scrollTop=0;activate(Math.max(0,pos))
 }
 function choose(j){
  const r=rows[j];if(!r)return
  closeModal()
  open(r.type,r.arg,{value:q.value,type:r.type,id:r.arg.id||r.arg.templateId})
 }
 list.onscroll=()=>{if(shown<rows.length&&list.scrollHeight-list.scrollTop-list.clientHeight<150)extend()}
 list.onclick=e=>{const b=e.target.closest('[data-i]');if(b)choose(+b.dataset.i)}
 list.onpointermove=e=>{const b=e.target.closest('[data-i]');if(b&&(e.movementX||e.movementY))activate(+b.dataset.i,false)}
 list.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()}
 q.oninput=e=>{if(!e.isComposing)render()}
 q.oncompositionend=()=>render()
 q.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229)return
  if(e.key==='Escape'){e.preventDefault();closeModal();return}
  if(!rows.length)return
  if(e.key==='Enter'){e.preventDefault();choose(i)}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();activate((i+(e.key==='ArrowUp'?-1:1)+rows.length)%rows.length)
  }
 }
 q.value=state?.value||'';render(!!state);q.focus()
}

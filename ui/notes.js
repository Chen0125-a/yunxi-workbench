import {siteMark,paintMarks} from './site-browser.js'
import {isSite,siteHost,siteKey} from './resource-folders.js'
import {filed} from './shelves.js'
import {resolveRecord} from './resource-index.js'

// Drafts become real records on the first meaningful character or reference.
import {revealPanel,db,uid,esc,icon,go,save,saveState,flush,remember,label,toast,pick,copy,confirmBox,openPath,mediaURL,modal,closeModal,rpc} from './core.js'
import {pasteImages} from './paste.js'
const locate=id=>db.notes.find(n=>n.id===id)
const empty=()=>({id:uid(),title:'',body:'',refs:[],created:Date.now(),updated:Date.now()})
const basename=p=>String(p||'').split(/[\\/]/).pop()
const norm=p=>String(p||'').trim().toLowerCase().replaceAll('\\','/')
const isImage=p=>/\.(png|webp|jpe?g|bmp|avif)$/i.test(p||'')
const isMovie=p=>/\.(mp4|webm|mov|m4v)$/i.test(p||'')
const fmt=n=>n?new Date(n).toLocaleString('zh-CN',{year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):''
const formatTime=new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const formatDate=new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric'})
const formatYear=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'numeric',day:'numeric'})
const brief=n=>{
 const now=new Date(),v=new Date(n)
 if(!n||!Number.isFinite(v.getTime()))return ''
 return (now.toDateString()===v.toDateString()?formatTime:now.getFullYear()===v.getFullYear()?formatDate:formatYear).format(v)
}
const bt=(action,text,symbol,classes='iconbtn',extra='')=>`<button type="button" class="${classes}" data-n="${action}" title="${esc(text)}" aria-label="${esc(text)}" ${extra}>${symbol?icon(symbol,17):''}${classes.includes('iconbtn')?'':esc(text)}</button>`
const normal=(ref)=>{
 const target=ref.type==='docs'||ref.type==='resources'?resolveRecord(db,ref.type,ref.id):null
 return target?{...ref,path:target.path||'',url:target.url||'',title:label(target),kind:target.kind,desc:target.desc}:ref
}
const noteName=n=>n.title?.trim()||n.body?.trim().slice(0,110).split('\n')[0]||(n.refs?.length?normal(n.refs[0]).title:'')||'无标题便签'
const canSave=n=>!!(n?.title?.trim()||n?.body?.trim()||n?.refs?.length)
// One reversible deletion across views in this workspace. No second copy in
// the persisted database. Invalidation replaces the user's current data.
let removed
document.addEventListener('invalidate',()=>{removed=null})
const attaching=new WeakMap()
const blankPaper=`<svg class="nt-feather" width="164" height="118" viewBox="0 0 164 118" fill="none" aria-hidden="true">
<path d="M8 87C43 99 72 109 84 88S47 68 52 90 101 94 119 69" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="3 6"/>
<g class="nt-air"><path d="M69 42 150 10 128 73 104 50Z" fill="currentColor" opacity=".24"/>
<path d="m150 10-46 40-35-8Z" fill="currentColor" opacity=".45"/><path d="m104 50-2 19 11-13-3-3 40-43Z" fill="currentColor" opacity=".63"/>
<path d="m128 73-18-20 40-43Z" fill="currentColor" opacity=".85"/></g></svg>`

export function renderNotes(root,arg={}){
 db.settings.noteSort??='recent'
 let current=arg.create?empty():locate(arg.id)||empty()
 let draft=!locate(current.id),token=0,events,composing=false,refresh,drag='',limit=80,opening=-1
 const anchors=new Map()
 if(arg.id===current.id&&Array.isArray(arg.selection)){
  const [start,end]=arg.selection
  if(Number.isInteger(start)&&Number.isInteger(end))anchors.set(current.id,{start,end})
 }
 const keys=()=>db.settings.noteOrder
 function reconcile(){
  const existent=new Set(db.notes.map(n=>n.id))
  const prior=[...new Set(db.settings.noteOrder||[])].filter(id=>existent.has(id))
  const known=new Set(prior)
  const missing=db.notes.filter(n=>!known.has(n.id)).map(n=>n.id)
  if(missing.length||!db.settings.noteOrder||prior.length!==db.settings.noteOrder.length){
   db.settings.noteOrder=[...missing,...prior];save()
  }
 }
 function ordered(){
  if(db.settings.noteSort==='manual'){
   const byId=new Map(db.notes.map(n=>[n.id,n]))
   return keys().map(id=>byId.get(id)).filter(Boolean)
  }
  return [...db.notes].sort((a,b)=>b.updated-a.updated)
 }
 reconcile()
 if(!arg.create&&!arg.id&&db.notes.length){current=ordered()[0];draft=false}
 if(arg.id&&!locate(arg.id))toast('原便签已移除，可以重新记录。')
 root.innerHTML=`<section class="nt">
  <aside class="nt-index" aria-label="便签目录">
   <div class="nt-top">
    <label class="nt-search">${icon('search',16)}<input type="search" aria-label="搜索便签" aria-keyshortcuts="Control+F" placeholder="搜索便签与附件"><kbd>Ctrl F</kbd></label>
    ${bt('new','新建','plus','btn primary','aria-keyshortcuts="Control+N"')}
   </div>
   <div class="nt-sorting" role="group" aria-label="排序方式">
    ${bt('recent','最近编辑','','nt-sort')}${bt('manual','手动排序','','nt-sort')}<span class="nt-count" role="status"></span>
   </div>
   <div class="nt-list" aria-label="全部便签"></div>
   <div class="nt-help"></div>
  </aside>
  <section class="nt-paper" aria-label="便签编辑区">
   <header class="nt-tools">
    ${bt('wide','专注书写','maximize-2')}
    <time class="nt-time"></time><button type="button" data-n="reveal" class="nt-action" title="清除搜索并定位当前便签" hidden>当前不在结果中</button><span class="nt-grow"></span>
    <button type="button" class="nt-action" data-n="complete" hidden></button><span class="nt-state" role="status"></span>
    ${bt('undo','撤销删除','undo','nt-action','hidden')}
    ${bt('copy','复制便签','copy')}${bt('remove','删除便签','trash-2')}
   </header>
   <div class="nt-text">
    <input class="nt-title" aria-label="便签标题" placeholder="标题（可选）" maxlength="300">
    <textarea class="nt-body" aria-label="便签正文" spellcheck="false" placeholder="写下刚想到的事…"></textarea>${blankPaper}
   </div>
   <div class="nt-refs" aria-label="相关资料" hidden></div>
   <footer class="nt-bar">
    ${bt('file','附件','paperclip','nt-action')}${bt('link','链接','link','nt-action')}${bt('source','从库中选','folder','nt-action')}
    <span class="nt-grow"></span><span class="nt-length"></span>${bt('flow','带入工作流','workflow','btn nt-flow')}
   </footer>
  </section>
 </section>`
 const app=root.firstElementChild,$=q=>app.querySelector(q)
 const search=$('.nt-search input'),list=$('.nt-list'),title=$('.nt-title'),body=$('.nt-body'),paper=$('.nt-paper')
 const manual=()=>db.settings.noteSort==='manual'
 const searched=()=>!!search.value.trim()
 const associated=()=>db.flows.find(b=>b.noteId===current.id||b.sections?.some(s=>s.noteId===current.id))
 const action=k=>app.querySelector('[data-n="'+k+'"]')
 function listItem(n,inFlow){
  const text=n.body?.trim()||''
  let snippet=n.title?.trim()?text:text.slice(text.indexOf('\n')<0?text.length:text.indexOf('\n')).trim()
  if(!snippet&&n.refs?.length)snippet=n.refs.slice(n.title?.trim()||text?0:1,4).map(r=>normal(r).title).filter(Boolean).join('、')
  const id=esc(n.id),active=current.id===n.id,sortable=manual()&&!searched()
  return `<article class="nt-line" data-id="${id}" draggable="${sortable}" data-active="${active}">
    ${sortable?`<span class="nt-grip" title="拖动调整顺序">${icon('grip-vertical',16)}</span>`:''}
    <button type="button" class="nt-switch" data-n="switch" aria-pressed="${active}">
     <b title="${esc(noteName(n))}">${esc(noteName(n))}</b>${snippet?`<span>${esc(snippet.slice(0,150))}</span>`:''}
     <small>${esc(n.task?(n.task.done?'已完成':'待办'):n.category||'')} ${brief(n.updated)}${n.refs?.length?`${icon('paperclip',12)}${n.refs.length}`:''}${inFlow?`${icon('workflow',13)}已带入`:''}</small>
    </button>
    ${sortable?`<div class="nt-shift">${bt('up','上移','chevron-up')}${bt('down','下移','chevron-down')}</div>`:''}
   </article>`
 }
 function matches(){
  const terms=norm(search.value).split(/\s+/).filter(Boolean)
  if(!terms.length)return ordered()
  return ordered().filter(n=>{
   const text=norm([n.title,n.body,n.category,n.task?.done?'已完成':'',...(n.refs||[]).map(ref=>{const r=normal(ref);return [r.title,r.path,r.url,r.desc].join(' ')})].join(' '))
   return terms.every(term=>text.includes(term))
  })
 }
 function drawList(follow=false){
  clearTimeout(refresh);refresh=null
  const prev=list.scrollTop,group=matches(),position=group.indexOf(current)
  const linked=new Set(db.flows.flatMap(f=>[f.noteId,...(f.sections||[]).map(s=>s.noteId)]))
  action('reveal').hidden=!searched()||draft||position!==-1
  if(follow)limit=Math.max(limit,position+1)
  list.innerHTML=group.length?group.slice(0,limit).map(n=>listItem(n,linked.has(n.id))).join('')+(limit<group.length?bt('more','显示更多','chevron-down','btn nt-more'):''):
   `<div class="nt-nothing">${icon(searched()?'search':'notebook-pen',25)}<b>${searched()?'没有匹配的便签':'暂无便签'}</b>${searched()?bt('clear','清除搜索','','nt-action'):'<span>在右侧输入，或按 Ctrl + V 粘贴截图。</span>'}</div>`
  action('recent').setAttribute('aria-pressed',String(!manual()))
  action('manual').setAttribute('aria-pressed',String(manual()))
  $('.nt-sorting').hidden=db.notes.length<2
  $('.nt-count').textContent=searched()?`${group.length} / ${db.notes.length}`:db.notes.length+' 条'
  $('.nt-help').innerHTML=searched()?'↑ ↓ 浏览　Enter 编辑　Esc 清除':manual()&&db.notes.length>1?'拖动便签，或选中后用 Alt + ↑ / ↓':`<kbd>Ctrl N</kbd> 新建便签`
  if(manual()&&!searched()){
   const first=list.querySelector('.nt-line:first-of-type [data-n=up]')
   const last=list.querySelector('.nt-line:last-of-type [data-n=down]')
   if(first)first.disabled=true
   if(last)last.disabled=limit>=group.length
  }
  list.scrollTop=prev
  if(follow)list.querySelector('[data-active=true]')?.scrollIntoView({block:'nearest'})
 }
 const status=()=>{
  let state=saveState()
  if(attaching.has(current))state='attaching'
  else if(draft&&state!=='error')state='blank'
  const b=$('.nt-state')
  if(state===b.dataset.state)return
  b.dataset.state=state
  b.innerHTML=state==='blank'?'输入后自动保存':state==='attaching'?'正在添加图片…':state==='pending'?'保存中…':state==='error'?bt('retry','未保存 · 重试','alert','nt-action'):`${icon('check',15)}已保存`
 }
 function bind(){
  events?.abort()
  events=new AbortController()
  for(const name of ['saving','saved','saveerror']){
   document.addEventListener(name,status,{signal:events.signal})
  }
 }
 function updateMeta(){
  const b=associated(),can=canSave(current)
  $('.nt-time').textContent=draft?'新便签':fmt(current.updated)
  const done=action('complete')
  done.hidden=!current.task
  if(current.task){
   done.textContent=current.task.done?'已完成 · 撤销':'标记完成'
   done.title=current.task.done?'恢复为待办':'开始日期 '+current.task.StartDate+' · 没有定时提醒'
  }
  action('remove').disabled=draft
  action('undo').hidden=!removed
  action('undo').title=removed?'撤销删除「'+noteName(removed.note).slice(0,60)+'」':'撤销删除'
  action('copy').disabled=!(current.body?.trim()||current.title?.trim())
  action('flow').disabled=opening===token||!can&&!b
  const what=b?'回到工作流':'带入工作流'
  if(action('flow').getAttribute('aria-label')!==what){
   action('flow').setAttribute('aria-label',what)
   action('flow').innerHTML=icon('workflow',17)+what
  }
  action('flow').title=b?'打开已有画布，保留当时的原话和引用':can?'以当前原文和资料新建画布草稿':'先写下内容或添加附件'
  paper.classList.toggle('nt-pristine',!can)
  $('.nt-length').textContent=current.body?.length?current.body.length.toLocaleString('zh-CN')+' 字符':''
 }
 function attachments(){
  const parent=$('.nt-refs')
  parent.hidden=!current.refs?.length
  parent.innerHTML=(current.refs||[]).map((ref,index)=>{
   const r=normal(ref)
   const image=isSite(r)?siteMark(r):isImage(r.path)?`<img src="${esc(mediaURL(r.path))}" alt="">`:''
   return `<div class="nt-ref">
    <button data-n="inspect" type="button" data-i="${index}" title="${esc(r.path||r.url||r.title)}">
      ${image||icon(r.url?'link':isMovie(r.path)?'video':'file-text',16)}<span>${esc(r.title||basename(r.path)||r.url)}</span>
    </button>${bt('detach','移除附件引用','x','iconbtn',`data-i="${index}"`)}
   </div>`
  }).join('')
  if(parent.querySelector('[data-mark]'))paintMarks(parent)
 }
 function retain(){
  if(!draft)anchors.set(current.id,{start:body.selectionStart,end:body.selectionEnd,direction:body.selectionDirection,scroll:body.scrollTop})
 }
 function display(n,focus=true,row=null){
  token++
  current=n;draft=!locate(n.id);composing=false
  if(title.value!==(n.title||''))title.value=n.title||''
  if(body.value!==(n.body||''))body.value=n.body||''
  title.scrollLeft=0
  const anchor=anchors.get(n.id)
  body.setSelectionRange(anchor?.start||0,anchor?.end||0,anchor?.direction||'none')
  updateMeta();attachments()
  if(row){
   // Selecting an existing result leaves query, sort order and snippets unchanged.
   // Keep the row DOM, scroll and pointers stable even deep in a large index.
   const previous=list.querySelector('[data-active=true]')
   if(previous&&previous!==row){
    previous.dataset.active='false'
    previous.querySelector('.nt-switch').setAttribute('aria-pressed','false')
   }
   row.dataset.active='true'
   row.querySelector('.nt-switch').setAttribute('aria-pressed','true')
   action('reveal').hidden=true
   row.scrollIntoView({block:'nearest'})
  }else drawList(true)
  status()
  if(focus)body.focus({preventScroll:true})
  if(anchor?.scroll!=null)body.scrollTop=anchor.scroll
  else if(!anchor)body.scrollTop=0
 }
 function switchTo(n,preview=false,reuse=false){
  if(!n)return
  retain()
  const row=reuse&&!refresh?list.querySelector('.nt-line[data-id="'+CSS.escape(n.id)+'"]'):null
  display(n,!preview,row)
  if(!draft&&!preview)revealPanel($('.nt-text'))
  if(preview)list.querySelector('[data-active=true] .nt-switch')?.focus({preventScroll:true})
  else if(!draft)remember('notes',n.id)
 }
 function begin(){
  search.value='';limit=80;list.scrollTop=0
  switchTo(empty())
 }
 root.addEventListener('newnote',begin)
 function modified(immediate=false){
  if(draft&&!canSave(current)){updateMeta();return}
  if(draft){
   draft=false
   db.notes.unshift(current)
   keys().unshift(current.id)
   remember('notes',current.id)
   immediate=true
  }
  current.updated=Date.now()
  if(db.recent?.[0]?.id!==current.id||db.recent[0].type!=='notes')remember('notes',current.id)
  save();updateMeta()
  clearTimeout(refresh)
  if(immediate)drawList(true)
  else refresh=setTimeout(()=>drawList(!manual()&&!searched()),130)
 }
 function change(){
  if(composing)return
  if(title.value===current.title&&body.value===current.body)return
  current.title=title.value;current.body=body.value;modified()
 }
 for(const el of [title,body]){
  el.oninput=change
  el.oncompositionstart=()=>{composing=true}
  el.oncompositionend=()=>{composing=false;change()}
 }
 title.onkeydown=ev=>{
  if(ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();body.focus()}
 }
 search.oninput=()=>{limit=80;list.scrollTop=0;drawList()}
 search.onkeydown=ev=>{
  if(ev.isComposing)return
  if(ev.key==='Enter'){ev.preventDefault();list.querySelector('button.nt-switch')?.click()}
 }
 function move(id,to){
  const order=keys(),index=order.indexOf(id)
  if(!manual()||searched()||index<0||to<0||to>=order.length||to===index)return
  order.splice(index,1);order.splice(to,0,id)
  save();limit=Math.max(limit,to+1);drawList()
  const b=[...list.querySelectorAll('article')].find(el=>el.dataset.id===id)?.querySelector('.nt-switch')
  b?.focus();b?.scrollIntoView({block:'nearest'})
 }
 list.ondragstart=e=>{
  const n=e.target.closest('.nt-line')
  if(!n||!manual()||searched())return
  drag=n.dataset.id
  e.dataTransfer.setData('application/x-yunxi-sort',drag)
  e.dataTransfer.effectAllowed='move'
 }
 function resetDrop(){
  const old=list.querySelector('[data-insert]');if(old)delete old.dataset.insert
 }
 list.ondragover=e=>{
  if(!drag)return
  e.preventDefault();resetDrop()
  const line=e.target.closest('.nt-line')
  if(!line||line.dataset.id===drag)return
  const r=line.getBoundingClientRect()
  line.dataset.insert=e.clientY<r.top+r.height/2?'before':'after'
 }
 list.ondrop=e=>{
  if(!drag)return
  e.preventDefault()
  const row=list.querySelector('[data-insert]')
  if(row){
   const x=keys().indexOf(drag),y=keys().indexOf(row.dataset.id)
   move(drag,y-(x<y?1:0)+(row.dataset.insert==='after'?1:0))
  }
  drag='';resetDrop()
 }
 list.ondragend=()=>{drag='';resetDrop()}
 function key(ev){
  if(ev.isComposing||ev.defaultPrevented||document.querySelector('dialog[open]'))return
  if(ev.ctrlKey&&!ev.altKey&&!ev.shiftKey&&ev.key.toLowerCase()==='n'){
   ev.preventDefault();begin();return
  }
  if(ev.ctrlKey&&!ev.altKey&&ev.key.toLowerCase()==='f'){
   ev.preventDefault()
   if(app.classList.contains('nt-wide'))toggle()
   search.focus();search.select();return
  }
  if(ev.key==='Enter'&&ev.target.matches('.nt-switch')){
   ev.preventDefault();ev.target.click();return
  }
  if(ev.key==='Escape'){
   if(app.classList.contains('nt-wide')){ev.preventDefault();toggle();return}
   if(searched()||ev.target===search||list.contains(ev.target)){ev.preventDefault();ev.stopPropagation();search.value='';drawList(true);body.focus()}
   return
  }
  if(ev.shiftKey||ev.ctrlKey||!['ArrowDown','ArrowUp'].includes(ev.key))return
  const line=ev.target.closest('.nt-line'),delta=ev.key==='ArrowDown'?1:-1
  if(ev.altKey){
   if(line&&manual()&&!searched()){ev.preventDefault();move(line.dataset.id,keys().indexOf(line.dataset.id)+delta)}
   return
  }
  if(!line&&ev.target!==search)return
  const group=matches()
  if(!group.length)return
  ev.preventDefault()
  const i=line?group.findIndex(n=>n.id===line.dataset.id)+delta:delta===1?0:group.length-1
  if(i<0){search.focus();return}
  if(group[i])switchTo(group[i],true,true)
 }
 app.addEventListener('keydown',key)
 function toggle(){
  const full=app.classList.toggle('nt-wide')
  action('wide').title=action('wide').ariaLabel=full?'显示便签列表':'专注书写'
  action('wide').innerHTML=icon(full?'minimize-2':'maximize-2')
  action('wide').setAttribute('aria-pressed',String(full))
  body.focus()
 }
 async function removeNote(){
  if(draft)return
  const note=current,at=token
  if(!await confirmBox('「'+noteName(note).slice(0,86)+'」将从便签中移除。原文件、资料和画布保留。下次删除或关闭程序前可撤销。','删除这条便签？','删除便签'))return
  if(!root.isConnected||at!==token||!locate(note.id))return
  retain()
  const group=matches(),pos=group.indexOf(note)
  removed={note,position:db.notes.indexOf(note),manual:keys().indexOf(note.id),anchor:anchors.get(note.id)}
  db.notes.splice(removed.position,1)
  db.recent=(db.recent||[]).filter(x=>!(x.type==='notes'&&x.id===note.id))
  if(db.settings.scratchId===note.id)db.settings.scratchId=''
  anchors.delete(note.id)
  reconcile()
  const next=group[pos+1]||group[pos-1]
  if(!next)search.value=''
  display(next||ordered()[0]||empty())
  save()
 }
 function restoreNote(){
  if(!removed)return
  const {note,position,manual,anchor}=removed
  if(locate(note.id)){toast('这条便签已在列表中。');return}
  db.notes.splice(position,0,note)
  keys().splice(manual<0?0:manual,0,note.id)
  if(anchor)anchors.set(note.id,anchor)
  removed=null;search.value='';switchTo(note)
 }


 function appendRefs(note,items){
  const refs=note.refs??=[]
  let count=0
  for(const r of items){
   if(refs.some(x=>x.type===r.type&&x.id===r.id||r.path&&norm(normal(x).path)===norm(r.path)||r.url&&(r.url===normal(x).url||siteKey(r.url)&&siteKey(r.url)===siteKey(normal(x).url))))continue
   refs.push({...r,use:'参考'});count++
  }
  return count
 }
 function addRefs(items){
  const count=appendRefs(current,items)
  if(!count){if(items.length)toast('这条便签已有该引用。');return}
  modified(true);attachments();$('.nt-refs').scrollTop=$('.nt-refs').scrollHeight;body.focus()
  toast('已关联 '+count+' 项，原件保留在原处。')
 }
 function register(paths){
  const items=[]
  for(const path of paths){
   const type=['docs','resources'].find(k=>db[k].some(r=>norm(r.path)===norm(path)))
   const item=type&&db[type].find(r=>norm(r.path)===norm(path))
   items.push(item?{id:item.id,type,title:label(item),path,url:item.url}:{id:uid(),type:'file',title:basename(path),path})
  }
  addRefs(items)
 }
 function addLink(){
  const panel=modal('添加参考链接',`<form class="nt-prompt">
   <label>网页地址<input name="url" placeholder="https://…" type="url" required autofocus></label>
   <label>名称（可选）<input name="title"></label>
   <p role="alert"></p><div class="nt-inline"><button type="button" class="btn">取消</button><button class="btn primary" type="submit">关联到便签</button></div>
  </form>`,490)
  const form=panel.querySelector('form')
  form.querySelector('[type=button]').onclick=()=>form.closest('dialog').requestClose()
  form.onsubmit=ev=>{
   ev.preventDefault()
   let url
   try{url=new URL(form.elements.url.value.trim())}catch{}
   if(!url||!siteHost(form.elements.url.value.trim())){
    form.querySelector('p').textContent='请输入不含登录信息的 http 或 https 链接。';return
   }
   const name=form.elements.title.value.trim()||url.hostname
   closeModal();addRefs([{id:uid(),type:'url',url:url.href,title:name}])
  }
  form.elements.url.focus()
 }
 function sourcePicker(){
  const panel=modal('关联现有资料',`<div class="nt-prompt">
   <div class="nt-inline"><select aria-label="资料库"><option value="resources">素材</option><option value="sites">资源网站</option><option value="docs">知识库</option></select>
   <input aria-label="搜索资料" type="search" placeholder="搜索名称、用途、分类或地址"></div>
   <div class="nt-choices"></div></div>`)
  const type=panel.querySelector('select'),q=panel.querySelector('input'),opts=panel.querySelector('.nt-choices')
  let max=60
  const source=()=>type.value==='sites'?'resources':type.value
  function draw(){
   const k=source(),sites=type.value==='sites',terms=norm(q.value).split(/\s+/).filter(Boolean)
   const matches=db[k].filter(r=>{
    if(k==='resources'&&isSite(r)!==sites)return false
    const text=norm([r.title,r.path,r.url,r.desc,r.tags,r.category,filed(k,r)].join(' '))
    return terms.every(term=>text.includes(term))
   })
   opts.innerHTML=matches.slice(0,max).map(r=>`<button type="button" data-id="${esc(r.id)}">${sites?siteMark(r):icon(r.url?'link':'file-text',17)}
   <span>${esc(label(r))}<small>${esc(sites?[siteHost(r.url),r.desc||'未填写用途'].join(' · '):r.path||r.url||r.desc)}</small></span>${icon('plus',15)}</button>`).join('')+
    (matches.length>max?bt('extra','显示更多','','btn'):'')||'<div class="empty">没有匹配的资料，可以换一个库查找。</div>'
   if(sites)paintMarks(opts)
  }
  opts.onclick=ev=>{
   const row=ev.target.closest('button')
   if(row?.dataset.n==='extra'){max+=60;draw();return}
   const r=row&&db[source()].find(x=>x.id===row.dataset.id)
   if(!r)return
   closeModal();addRefs([{type:source(),id:r.id,title:label(r),path:r.path,url:r.url}])
  }
  type.onchange=()=>{q.value='';max=60;draw();q.focus()}
  q.oninput=()=>{max=60;draw()};draw();q.focus()
 }
 function inspect(index){
  const note=current,ref=note.refs[index],r=normal(ref),p=r.path||r.url
  const record=['docs','resources'].includes(r.type)&&db[r.type].some(item=>item.id===r.id)
  const media=isImage(r.path)?`<img alt="" src="${esc(mediaURL(p))}">`:isMovie(r.path)?`<video controls preload="metadata" src="${esc(mediaURL(p))}"></video>`:''
  const panel=modal('附件与引用',`<div class="nt-prompt nt-preview">
   ${isSite(r)?'<div class="ws-heading">'+siteMark(r)+'<b>'+esc(r.title)+'</b></div><div>'+esc(r.desc||'未填写用途')+'</div>':'<b>'+esc(r.title||'资料')+'</b>'}${media}
   <span>${esc(p||'没有可打开的路径')}</span><p role="alert"></p>
   <div class="nt-inline">
    ${record?bt('record','查看记录','external-link','btn'):''}
    ${!record&&r.path?bt('locate','重新定位','folder','btn','hidden'):''}
    ${p?bt('copy','复制地址','copy','btn')+bt('open','打开','external-link','btn primary'):''}
   </div>
  </div>`,625)
  if(isSite(r))paintMarks(panel)
  const error=panel.querySelector('p'),relocate=panel.querySelector('[data-n=locate]')
  const unavailable=msg=>{
   error.textContent=msg+(record?' 可在原记录中重新定位。':'')
   if(relocate)relocate.hidden=false
   const open=panel.querySelector('[data-n=open]')
   if(open)open.disabled=true
  }
  panel.addEventListener('error',ev=>{if(ev.target.closest?.('[data-mark]'))return;if(!error.textContent)error.textContent='无法预览。请检查文件位置或使用原软件打开。'},true)
  if(r.path)rpc('stat',{paths:[r.path]}).then(([st])=>{if(!st.exists)unavailable(st.error||'文件已移动或不可访问。')}).catch(ex=>error.textContent=ex.message)
  panel.onclick=async ev=>{
   const key=ev.target.closest('button')?.dataset.n
   if(key==='copy')copy(p)
   if(key==='open')openPath(p)
   if(key==='record'){closeModal();go(r.type,{id:r.id})}
   if(key==='locate'){
    const [path]=await pick('file')
    if(!panel.isConnected||current!==note||!path||current.refs[index]!==ref)return
    if(current.refs.some(x=>x!==ref&&norm(normal(x).path)===norm(path))){error.textContent='这份文件已在当前便签中。';return}
    current.refs[index]={type:'file',id:r.type==='file'?r.id:uid(),path,title:basename(path),use:r.use||'参考'}
    closeModal();modified(true);attachments();body.focus();toast('已更新这条便签的文件位置。')
   }
  }
 }
 app.onclick=async ev=>{
  const b=ev.target.closest('[data-n]')
  if(!b)return
  const a=b.dataset.n,nid=b.closest('.nt-line')?.dataset.id,index=+b.dataset.i
  try{
   if(a==='new')return begin()
   if(a==='recent'||a==='manual'){db.settings.noteSort=a;save();drawList(true);return}
   if(a==='clear'||a==='reveal'){search.value='';drawList(true);(a==='reveal'?body:search).focus();return}
   if(a==='more'){limit+=80;drawList();return}
   if(a==='switch')return switchTo(locate(nid),false,true)
   if(a==='up'||a==='down')return move(nid,keys().indexOf(nid)+(a==='up'?-1:1))
   if(a==='wide')return toggle()
   if(a==='complete'&&current.task){
    current.task.done=!current.task.done
    current.task.CompletedOn=current.task.done?new Date().toLocaleDateString('sv-SE'):null
    modified(true);return
   }
   if(a==='copy')return await copy([current.title,current.body].filter(Boolean).join('\n\n'))
   if(a==='retry'){b.disabled=true;try{await flush()}finally{if(b.isConnected)b.disabled=false};return}
   if(a==='remove')return await removeNote()
   if(a==='undo')return restoreNote()
   if(a==='flow'){
    const at=token,existing=associated(),note=current
    if(opening===at||!existing&&!canSave(note))return
    opening=at;updateMeta()
    try{
     while(attaching.has(note))await Promise.all([...attaching.get(note)])
     if(!root.isConnected||at!==token)return
     await flush()
     if(root.isConnected&&at===token)go('flows',existing?{id:existing.id,sectionId:existing.sections?.find(s=>s.noteId===note.id)?.id}:{noteId:note.id})
    }finally{if(at===token){opening=-1;updateMeta()}}
    return
   }
   if(a==='file'){
    const at=token,paths=await pick('files')
    if(root.isConnected&&at===token&&paths.length)register(paths)
    return
   }
   if(a==='link')return addLink()
   if(a==='source')return sourcePicker()
   if(a==='inspect')return inspect(index)
   if(a==='detach'){
    const ref=current.refs[index]
    if(await confirmBox('「'+normal(ref).title+'」将从便签移除。原文件和资料库条目保留。','移除附件引用？','移除引用')&&root.isConnected&&current.refs?.[index]===ref){
     current.refs.splice(index,1);modified(true);attachments();body.focus()
    }
   }
  }catch(ex){toast(ex.message||String(ex))}
 }
 app.addEventListener('error',e=>{
  if(e.target.matches('.nt-ref img'))e.target.replaceWith(document.createTextNode('预览失效'))
 },true)
 action('file').title='关联本地文件，或在正文中按 Ctrl + V 粘贴图片'
 paper.addEventListener('paste',ev=>{
  if(!ev.clipboardData?.files?.length||ev.clipboardData.getData('text/plain'))return
  const note=current,jobs=attaching.get(note)||new Set()
  const job=attachPastedImages(ev).catch(e=>toast(e.message)).finally(()=>{
   jobs.delete(job)
   if(!jobs.size)attaching.delete(note)
   if(root.isConnected&&current===note)status()
  })
  jobs.add(job);attaching.set(note,jobs);status()
 })
 async function attachPastedImages(ev){
  // Encoding and writing can finish after switching notes. Attach only to
  // the note that received this event, and never revive a deleted note.
  const original=current,wasDraft=draft
  const items=await pasteImages(ev)
  if(!items.length)return
  let target=locate(original.id)
  if(!target&&wasDraft&&!canSave(original))target=original
  if(!target){toast('原便签已移除，图片保留在数据目录的「便签附件」中。');return}
  const count=appendRefs(target,items)
  if(!count){toast(items.warning||'这条便签已有该图片。');return}
  const active=root.isConnected&&current===target
  if(active){modified(true);attachments();$('.nt-refs').scrollTop=$('.nt-refs').scrollHeight}
  else{
   if(!locate(target.id)){db.notes.unshift(target);keys().unshift(target.id)}
   target.updated=Date.now();save()
   if(root.isConnected)drawList()
  }
  toast(`已向${active?'当前便签':'原便签'}添加 ${count} 张图片。${items.warning||''}`)
 }
 root.addEventListener('nativefiles',e=>{if(root.isConnected)register(e.detail.paths||[])})
 root.addEventListener('leaving',()=>{
  retain();events?.abort();clearTimeout(refresh);token++
 })
 root.addEventListener('returning',()=>{
  bind();reconcile()
  const prev=locate(current.id)
  if(prev)display(prev)
  else if(!draft)display(ordered()[0]||empty())
  else display(current)
 })
 bind();display(current)
 if(!draft)remember('notes',current.id)
}

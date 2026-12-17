import {customize,bindSidebar,editSidebar} from './rail-editor.js'
import {shortcuts,labelFor} from './rail-model.js'
import {db,icon,toast,revealPanel,confirmBox} from './core.js'
import {shelves,filed} from './shelves.js'
import {caption,leaf,inbox,indexTree,makeName,renameTree,relocate} from './doc-tree.js'

const groups=()=>shelves('docs')
const browse='文件夹'
const quick=[['全部文档','files'],['收藏','star'],['最近打开','refresh-cw'],['待整理','inbox'],['路径异常','circle-alert']]
const text=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'')
const title=s=>`title="${text(s)}" aria-label="${text(s)}"`
const more=(name,act='options')=>`<button class="df-more" data-df="${act}" aria-haspopup="menu" ${title(name)}>${icon('ellipsis',18)}</button>`
const folderIcon=`<span class="df-folder" aria-hidden="true"><i></i></span>`
const folderLabel=name=>text(caption(name))
const pathLabel=name=>folderLabel(name).replaceAll(' / ',' › ')
const childName=(tree,name)=>tree.byName.has(name)?leaf(tree.byName.get(name)):caption(name)
// Keep the compact label for unique names. When siblings in different branches
// share a name, show enough of each ancestry to tell them apart.
const labelCache=new WeakMap()
function locationText(name){
 if(name===inbox)return caption(name)
 const list=groups()
 if(!labelCache.has(list)){
  const tree=indexTree(list,[]),counts=new Map(),labels=new Map()
  for(const g of list)counts.set(leaf(g),(counts.get(leaf(g))||0)+1)
  for(const g of list)labels.set(g.name,counts.get(leaf(g))>1?tree.chain(g.name).map(n=>childName(tree,n)).join(' › '):leaf(g))
  labelCache.set(list,labels)
 }
 return labelCache.get(list).get(name)||caption(name)
}
const options=tree=>[inbox,...tree.flat.map(x=>x.g.name)]
export function docPlacement(r){
 const name=filed('docs',r)
 return `<div class="df-placement"><span>所属文件夹</span>
 <button data-df="locate" data-folder="${text(name)}" ${title(caption(name))}>${icon('folder',16)}<b>${pathLabel(name)}</b></button>
 <button class="li-btn" data-df="move-one">移动到…</button></div>`
}
export function docFields(value){
 const tree=indexTree(groups(),db.docs)
 return `<label class="li-field li-wide"><span>所属文件夹</span><select name="category">${options(tree).map(n=>`<option value="${text(n)}" ${value===n?'selected':''}>${pathLabel(n)}</option>`).join('')}</select></label>`
}
export function startingFolder(){
 const tree=indexTree(groups(),db.docs),top=tree.under('')
 return top.length===1&&!tree.count(inbox)?top[0].name:''
}
export function matchesFolder(s,r){
 if(s.q.trim())return true
 const name=filed('docs',r)
 if(s.tab===browse)return name===s.category
 return s.tab!=='待整理'||name===inbox
}
export function docTarget(s,r){
 const name=filed('docs',r)
 s.category=name===inbox?'':name;s.tab=name===inbox?'待整理':browse
}
export function docRow(r,{label,fileMark,actions}){
 const name=filed('docs',r),id=text(r.id),full=label(r)
 return `<article class="li-item" data-id="${id}" draggable="true">
 <label class="df-tick"><input type="checkbox" data-check="${id}" aria-label="选择 ${text(full)}"></label>
 <button type="button" data-action="detail" class="li-body" ${title(full)}>${fileMark(r)}<b>${text(full)}</b></button>
 <button type="button" class="df-location" data-df="locate" data-folder="${text(name)}" ${title('在文件夹中查看 · '+caption(name))}>${icon('folder',14)}<span>${text(locationText(name)+(name===inbox&&r.category&&r.category!==inbox?' · 原分类 '+r.category:''))}</span></button>
 <span data-state></span><div class="li-rowactions">${actions}${more('更多操作 · '+full)}</div></article>`
}

export function mountDocFolders({app,root,list,s,search,form,commit,refresh,check,runAction,focusRow}){
 const $=sel=>app.querySelector(sel)
 const bar=$('.df-bar'),rail=$('.df-rail'),selection=new Set()
 let tree,history=[],expanded=new Set(s.expanded||[]),undo=null,busy=false,shown=[],activeMenu=null
 let lastPick='',marked=null,drag=null,scrolls=new Map(),jump=true
 const query=()=>s.q.trim()
 const inFolder=()=>!query()&&s.tab===browse
 const dest=()=>inFolder()?s.category:''
 const folder=()=>dest()||inbox
 const viewKey=()=>JSON.stringify([s.tab,s.category,s.q])
 const openParents=name=>{for(const n of tree.chain(name))expanded.add(n)}
 const chosenIds=id=>selection.has(id)?new Set(selection):new Set([id])
 const crumb=(n,cls='')=>`<button class="${cls}" data-df="enter" data-folder="${text(n)}" ${title(caption(n))}>${text(childName(tree,n))}</button>`

 function treeHTML(parent='',depth=0){
  return tree.under(parent).map(g=>{
   const name=g.name,active=inFolder()&&s.category===name,has=tree.under(name).length>0,open=expanded.has(name)
   return `<div class="df-node" data-folder="${text(name)}" style="--depth:${Math.min(depth,5)}" data-here="${active}">
    ${has?`<button class="df-fold" data-df="fold" aria-expanded="${open}" ${title((open?'折叠 ':'展开 ')+leaf(g))}>${icon('chevron-right',14)}</button>`:'<span class="df-gap"></span>'}
    <button data-df="enter" aria-current="${active}" ${title(name)}>${icon(active?'folder-open':'folder',16)}<span>${text(leaf(g))}</span><small>${tree.count(name)}</small></button></div>${has&&open?treeHTML(name,depth+1):''}`
  }).join('')
 }
 function customizeDocs(key,name){
  if(busy)return
  dismiss()
  editSidebar('docs',{},draft=>{
   if(draft.sections.find(x=>x.key==='docs').dirty){
    history=[];expanded.clear();jump=true;clear()
    if(s.category&&!groups().some(g=>g.name===s.category)){s.category='';s.tab=browse}
    if(s.category)openParents(s.category)
   }
   refresh(list.scrollTop)
  },key,name)
 }
 bindSidebar(rail,customizeDocs,el=>{
  const b=el.closest('[data-tab]')
  if(b)return ['quick',b.dataset.tab]
 })
 function sidebar(){
  const scroll=$('.df-scroll')?.scrollTop||0
  rail.innerHTML=`<div class="df-scroll"><nav class="df-quick" aria-label="快捷查看">${shortcuts(db,'docs').map(({id:n,name})=>`<button data-df="tab" data-tab="${n}" ${n==='待整理'?'data-folder="'+inbox+'"':''} aria-pressed="${!query()&&s.tab===n}">${icon(quick.find(pair=>pair[0]===n)[1],17)}<span>${text(name)}</span><small>${n==='全部文档'?db.docs.length:n==='待整理'?tree.count(inbox):''}</small></button>`).join('')}</nav>
   <div class="df-title"><button data-df="enter" data-folder="" aria-current="${inFolder()&&!s.category}">${icon('library',17)}我的文件夹</button><button data-df="new-root" ${title('新建顶层文件夹')}>${icon('plus',16)}</button></div>
   <nav class="df-tree" aria-label="文件夹目录">${treeHTML()||'<button data-df="new-root" class="df-first">创建第一个文件夹</button>'}</nav></div>
   <div class="side-docs"><button data-action="dir" class="df-dir" title="设置磁盘上的存放目录">${icon('folder-open',16)}存放目录</button>${customize()}</div>`
  $('.df-scroll').scrollTop=scroll
  if(jump)rail.querySelector('[aria-current=true],[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  s.expanded=[...expanded]
 }
 function breadcrumbs(){
  let body
  if(query())body=`<button data-df="reset-q" class="df-return" ${title('退出搜索')}>${icon('arrow-left',17)}</button><b>搜索结果</b><span class="df-scope">整个知识库</span>`
  else if(!inFolder())body=`<b>${text(s.tab)}</b>`
  else{
   const chain=tree.chain(s.category)
   body=`${s.category?`<button data-df="up" class="df-return" ${title('上一级')}>${icon('arrow-left',17)}</button>`:''}
    <nav class="df-crumbs" aria-label="当前位置">${['',...chain].map((n,i)=>crumb(n,i===chain.length?'df-current':'')).join(icon('chevron-right',14))}</nav>
    ${s.category?`<span data-folder="${text(s.category)}">${more('当前文件夹操作','folder-options')}</span>`:''}`
  }
  bar.innerHTML=body+`<div class="df-bulk"></div>`
  const crumbs=$('.df-crumbs')
  if(crumbs)crumbs.scrollLeft=crumbs.scrollWidth
 }
 function cards(folders,includeInbox){
  const tile=(n,l,detail)=>`<div class="df-card" data-folder="${text(n)}">
   <button data-df="enter" ${title(caption(n))}>${n===inbox?icon('inbox',34):folderIcon}<span><b>${text(l)}</b><small>${detail}</small></span></button>
   ${n===inbox?'':more('文件夹操作 · '+l,'folder-options')}</div>`
  return `<div class="df-cards">${folders.map(g=>{
   const sub=tree.under(g.name).length
   const detail=query()?pathLabel(g.parent):[sub?sub+' 个子文件夹':'',tree.count(g.name)+' 份文档'].filter(Boolean).join(' · ')
   return tile(g.name,leaf(g),detail)
  }).join('')}${includeInbox?tile(inbox,'待整理',tree.count(inbox)+' 份文档'):''}</div>`
 }
 function syncSelection(){
  const n=selection.size,all=$('[data-all-docs]')
  if(all){all.indeterminate=n>0&&n<shown.length;all.checked=!!n&&n===shown.length}
  for(const box of list.querySelectorAll('[data-check]')){
   box.checked=selection.has(box.dataset.check)
   box.closest('article').classList.toggle('df-checked',box.checked)
  }
  $('.df-bulk').innerHTML=n?`<span>已选 ${n} 份</span><button class="li-btn li-primary" data-df="move">${icon('folder',15)}移动到…</button><button data-df="deselect" ${title('取消选择')}>${icon('x',16)}</button>`:''
  bar.classList.toggle('df-picking',!!n)
 }
 function render(records,row,empty,scanning){
  tree=indexTree(groups(),db.docs)
  if(jump)openParents(s.category)
  sidebar();breadcrumbs();jump=false
  const folders=query()?tree.flat.filter(({g})=>normalize(leaf(g)).includes(normalize(query()))).map(x=>x.g):inFolder()?tree.under(s.category):[]
  const includeInbox=inFolder()&&!s.category&&tree.count(inbox)>0
  const count=folders.length+Number(includeInbox)
  shown=records.slice(0,s.limit)
  const ids=new Set(shown.map(r=>r.id))
  for(const id of selection)if(!ids.has(id))selection.delete(id)
  const info=[count?count+' 个文件夹':'',!count||records.length?records.length+' 份文档':''].filter(Boolean)
  if(inFolder()&&count)info.push('含子文件夹共 '+(s.category?tree.count(s.category):db.docs.length)+' 份')
  let html=count?cards(folders,includeInbox):''
  if(count&&records.length)bar.insertAdjacentHTML('beforeend',`<button class="df-skip" data-df="skip" title="跳到文档列表">${query()?'匹配文档':'本层文档'} ${records.length}${icon('chevron-down',14)}</button>`)
  if(records.length)html+=`<div class="df-cols"><label class="df-tick"><input type="checkbox" data-all-docs aria-label="全选已显示的文档"></label><span>${count?'本层文档':'文档名称'} · ${records.length}</span><span class="df-loc-head">所属文件夹</span><span class="df-state-head">保存方式</span><span></span></div>
   <div class="li-lines">${shown.map(row).join('')}</div>${shown.length<records.length?'<button class="li-btn li-more" data-action="more">显示更多文档</button>':''}`
  if(!html){
   const message=query()?['没有匹配的文件夹或文档','试试文件名、文件夹名、标签或路径。']:
    s.tab==='收藏'?['还没有收藏','点文档旁的星标，常用资料就会出现在这里。']:
    s.tab==='最近打开'?['还没有打开记录','从知识库打开文档后，可以在这里找回。']:
    s.tab==='路径异常'?['未发现路径异常','所有已检查的文件都可以找到。']:
    s.tab==='待整理'?['全部整理好了','尚未放入文件夹的文档会出现在这里。']:
    s.category?['这个文件夹还是空的','添加文档，或从其他位置选择文档移到这里。']:
    ['从第一份文档开始','可先创建文件夹，也可以直接添加文档。']
   html=`<div class="li-empty">${empty}<h2>${text(message[0])}</h2><p>${text(message[1])}</p>${query()?'<button class="li-btn" data-df="reset-q">退出搜索</button>':''}</div>`
  }
  if(!scanning||records.length)list.innerHTML=html
  syncSelection()
  if(undo&&groups()!==undo.after)undo=null
  const receipt=$('.df-receipt')
  receipt.hidden=!undo
  if(undo)receipt.innerHTML=`<span>已将 ${undo.n} 份文档移到「${text(childName(tree,undo.dest))}」</span><button data-df="show-dest">查看</button><button data-df="undo">${icon('undo',14)}撤销</button>`
  return info.join('　·　')
 }


 function clear(){selection.clear();lastPick=''}
 function navigate(tab,category='',id='',push=true,restore){
  if(busy)return
  if(category===inbox){category='';tab='待整理'}
  if(category&&!tree.byName.has(category)){category='';tab=browse}
  const prev={tab:s.tab,category:s.category,q:s.q,limit:s.limit,scroll:list.scrollTop}
  scrolls.set(viewKey(),prev.scroll)
  if(push&&(query()||tab!==s.tab||category!==s.category)){
   history.push(prev);if(history.length>30)history.shift()
  }
  Object.assign(s,{tab,category,q:restore?.q||'',id,limit:restore?.limit||60})
  search.value=s.q;clear();jump=true
  refresh(restore?.scroll??scrolls.get(viewKey())??0)
  revealPanel(list)
  if(id)focusRow()
  else list.focus({preventScroll:true})
  if(tab==='路径异常')check()
 }
 function previous(){
  if(activeMenu){dismiss(true);return true}
  if(selection.size){clear();syncSelection();return true}
  if(query()){search.value='';search.oninput();return true}
  const entry=history.pop()
  if(!entry)return false
  navigate(entry.tab,entry.category,'',false,entry)
  return true
 }
 // All operations publish a replacement shelf array. Keep the exact previous
 // reference for rollback, and never apply an undo to a newer filing layout.
 async function publish(next,source){
  if(busy||groups()!==source)throw Error('文件夹已变更，请重新选择。')
  busy=true;db.settings.shelves.docs=next
  try{await commit('',()=>{if(groups()===next)db.settings.shelves.docs=source})}
  finally{busy=false}
 }
 function editFolder(parent,original){
  const current=groups(),value=original?leaf(original):''
  const el=form(original?'重命名文件夹':'新建文件夹',`<div class="li-wide df-belong">${icon('folder',16)}<span>${pathLabel(parent)}</span></div>
   <label class="li-field li-wide">文件夹名称<input name="folder" maxlength="96" placeholder="输入名称" required autocomplete="off" value="${text(value)}"></label>`,async data=>{
   const next=structuredClone(current),name=makeName(current,parent,data.folder,original?.name)
   let names
   if(original)names=renameTree(next,original.name,name)
   else next.push({name,parent,items:[]})
   await publish(next,current)
   return ()=>{
    if(names){
     s.category=names.get(s.category)||s.category
     history=history.map(x=>({...x,category:names.get(x.category)||x.category}))
     expanded=new Set([...expanded].map(n=>names.get(n)||n))
    }else{
     openParents(parent)
    }
    if(!names&&(!inFolder()||parent!==s.category)){
     tree=indexTree(next,db.docs);navigate(browse,parent)
    }else refresh(list.scrollTop)
    const card=[...list.querySelectorAll('.df-card')].find(el=>el.dataset.folder===name)
    const target=card?.querySelector('button')||[...rail.querySelectorAll('.df-node')].find(el=>el.dataset.folder===name)?.querySelector('[data-df=enter]')
    if(target){target.scrollIntoView({block:'nearest'});target.focus({preventScroll:true})}
    toast(original?'已重命名':'已新建「'+data.folder+'」')
   }
  },original?'保存':'创建')
  el.elements.folder.select()
 }
 async function removeFolder(g){
  const source=groups()
  if(tree.count(g.name)||tree.under(g.name).length){toast('仅可删除空文件夹，请先移出文档和子文件夹。');return}
  if(!await confirmBox('只移除工作台中的空文件夹，磁盘目录保留。','删除「'+leaf(g)+'」？','删除空文件夹'))return
  await publish(source.filter(item=>item!==g),source)
  history=history.filter(x=>x.category!==g.name)
  expanded.delete(g.name)
  if(s.category===g.name)navigate(browse,g.parent||'','',false)
  else refresh(list.scrollTop)
  toast('已删除空文件夹')
 }
 async function move(ids,source,target,newName=''){
  const next=structuredClone(source)
  if(newName){
   const name=makeName(next,target,newName)
   next.push({name,parent:target,items:[]});target=name
  }
  const changed=new Set(db.docs.filter(r=>ids.has(r.id)&&filed('docs',r)!==target).map(r=>r.id))
  if(!changed.size)throw Error('所选文档已经在这里。')
  relocate(next,changed,target)
  await publish(next,source)
  return ()=>{
   undo={before:source,after:next,n:changed.size,dest:target}
   clear();openParents(target);refresh(list.scrollTop)
   $('.df-receipt [data-df=undo]')?.focus({preventScroll:true})
  }
 }
 async function revert(){
  const entry=undo
  if(!entry)return
  await publish(entry.before,entry.after)
  if(s.category&&!entry.before.some(g=>g.name===s.category))s.category=tree.parent(s.category)
  clear();undo=null;refresh(list.scrollTop);toast('已撤销移动')
 }
 function pickTarget(ids){
  if(!ids.size)return
  const source=groups(),one=db.docs.find(r=>ids.has(r.id))
  if(!one)return
  let target='',creating=false
  const formEl=form('移动到文件夹',`<div class="li-wide df-move">
   <div class="df-summary"><b>${ids.size===1?text(one.title||one.path):'已选 '+ids.size+' 份文档'}</b><small>只调整工作台内的归属，磁盘文件留在原处。</small></div>
   <input type="search" aria-label="搜索目标文件夹" placeholder="搜索目标文件夹" autocomplete="off">
   <div class="df-choices" aria-label="选择文件夹"></div>
   <div class="df-target"><span></span><button type="button" class="li-btn" data-dest-new>${icon('plus',16)}新建文件夹</button></div>
   <label class="li-field" hidden>在所选位置新建<input name="child" maxlength="96" placeholder="输入新文件夹名称" autocomplete="off"></label></div>`,async values=>{
    if(creating&&!values.child)throw Error('请输入新文件夹名称。')
    if(!target&&!creating)throw Error('请选择目标文件夹，或在顶层新建。')
    return move(ids,source,target,creating?values.child:'')
   },'移动到这里')
  const $m=sel=>formEl.querySelector(sel),input=$m('[type=search]'),choices=$m('.df-choices')
  const field=$m('[name=child]'),newBtn=$m('[data-dest-new]'),submit=$m('[type=submit]')
  function highlight(){
   for(const item of choices.querySelectorAll('button'))item.ariaPressed=String(item.dataset.dest===target&&!!(target||creating))
   $m('.df-target span').textContent=target?'已选 · '+caption(target):creating?'我的文件夹':'请选择目标，或在顶层新建'
   $m('[role=alert]').textContent=''
   field.closest('label').hidden=!creating
   newBtn.disabled=target===inbox&&!creating
   newBtn.lastChild.textContent=creating?'取消新建':'新建文件夹'
   const same=target&&[...ids].every(id=>(tree.owner.get(id)||inbox)===target)
   submit.disabled=!creating&&(!target||same)
   submit.textContent=creating?'创建并移动':same?'已在此处':'移动到这里'
  }
  function populate(){
   const q=normalize(input.value)
   if(q&&target&&!normalize(caption(target)).includes(q))target=''
   const option=(name,depth=0)=>`<button type="button" data-dest="${text(name)}" style="--depth:${Math.min(depth,6)}" ${title(caption(name))}>${icon(name===inbox?'inbox':name?'folder':'library',17)}<span>${q?pathLabel(name):text(childName(tree,name))}</span>${icon('check',16)}</button>`
   choices.innerHTML=(q?'':option(''))+tree.flat.filter(({g})=>normalize(g.name).includes(q)).map(({g,depth})=>option(g.name,q?0:depth+1)).join('')+(!q||'待整理'.includes(q)?option(inbox):'')||'<p class="empty">没有匹配的文件夹</p>'
   highlight()
  }
  input.oninput=populate
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();choices.querySelector('button')?.click()}}
  choices.onclick=e=>{
   const item=e.target.closest('[data-dest]');if(!item)return
   target=item.dataset.dest
   if(target===inbox)creating=false
   highlight()
  }
  newBtn.onclick=()=>{
   creating=!creating
   if(creating&&target===inbox)target=''
   highlight()
   if(creating)field.focus()
  }
  populate();input.focus()
 }


 function dismiss(focus=false){
  if(!activeMenu)return
  const {popup,trigger}=activeMenu;activeMenu=null
  popup.remove();trigger?.closest('article,.df-card,.df-node')?.classList.remove('df-menu-active')
  window.removeEventListener('resize',dismiss);app.removeEventListener('scroll',onScroll,true)
  if(focus===true)trigger?.focus({preventScroll:true})
 }
 function onScroll(e){if(!activeMenu?.popup.contains(e.target))dismiss()}
 function menu(trigger,e){
  dismiss()
  const item=trigger.closest('article'),node=trigger.closest('[data-folder]'),g=tree.byName.get(node?.dataset.folder)
  const id=item?.dataset.id,ids=chosenIds(id)
  const options=[]
  const add=(caption,ico,action)=>options.push({caption,ico,action})
  if(item){
   const multi=ids.size>1
   add(multi?'移动 '+ids.size+' 份文档到…':'移动到…','folder-open',()=>pickTarget(ids))
   if(!multi){
    add('查看详情','file-text',()=>runAction('detail',id))
    add('在所属文件夹中查看','locate',()=>navigate(browse,tree.owner.get(id)||inbox,id))
    add('复制文件路径','copy',()=>runAction('copy',id))
    add('编辑文档信息','pencil',()=>runAction('edit',id))
   }else add('取消选择','x',()=>{clear();syncSelection()})
  }else if(g){
   add('新建子文件夹','plus',()=>editFolder(g.name))
   add('重命名','pencil',()=>editFolder(g.parent||'',g))
   add('自定义侧栏','settings-2',()=>customizeDocs('docs',g.name))
   if(!tree.count(g.name)&&!tree.under(g.name).length)add('删除空文件夹','trash-2',()=>removeFolder(g))
  }else add('新建文件夹','plus',()=>editFolder(dest()))
  const popup=document.createElement('div')
  popup.popover='auto';popup.className='df-menu';popup.setAttribute('role','menu')
  popup.innerHTML=options.map(({caption,ico},i)=>`<button role="menuitem" data-index="${i}">${icon(ico,16)}${caption}</button>`).join('')
  app.append(popup);popup.showPopover()
  const rect=trigger.getBoundingClientRect()
  const point=e&&(e.clientX||e.clientY)
  const x=point?e.clientX:rect.right-popup.offsetWidth,y=point?e.clientY:rect.bottom+3
  popup.style.left=Math.max(8,Math.min(x,innerWidth-popup.offsetWidth-8))+'px'
  popup.style.top=Math.max(8,Math.min(y,innerHeight-popup.offsetHeight-8))+'px'
  activeMenu={popup,trigger}
  trigger.closest('article,.df-card,.df-node')?.classList.add('df-menu-active')
  window.addEventListener('resize',dismiss);app.addEventListener('scroll',onScroll,true)
  popup.ontoggle=()=>{if(!popup.matches(':popover-open')&&activeMenu?.popup===popup)dismiss()}
  popup.onclick=e=>{
   const b=e.target.closest('[data-index]');if(!b)return
   dismiss(true);Promise.resolve().then(options[b.dataset.index].action).catch(err=>toast(err.message))
  }
  popup.onkeydown=e=>{
   if(e.key==='Escape'||e.key==='Tab'){dismiss(true);e.preventDefault();e.stopPropagation();return}
   if(['ArrowDown','ArrowUp','End','Home'].includes(e.key)){
    e.preventDefault();const n=options.length
    popup.children[e.key==='Home'?0:e.key==='End'?n-1:(+e.target.dataset.index+n+(e.key==='ArrowDown'?1:-1))%n].focus()
   }
  }
  popup.firstElementChild.focus({preventScroll:true})
 }
 app.oncontextmenu=e=>{
  if(e.target.closest('input,textarea,select,.df-menu,.li-detail'))return
  const area=e.target.closest('article,.df-card,.df-node,.li-list')
  if(!area)return
  e.preventDefault()
  const trigger=area===list?list:area.querySelector('button.li-body,button[data-df=enter]')
  menu(trigger,e)
 }
 app.addEventListener('keydown',e=>{
  if(e.isComposing||e.defaultPrevented||e.target.closest('.df-menu'))return
  if((e.shiftKey&&e.key==='F10'||e.key==='ContextMenu')&&e.target.closest('article,.df-node,.df-card')){
   e.preventDefault();menu(e.target);return
  }
  if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='n'){
   e.preventDefault();editFolder(dest());return
  }
  if(e.target.closest('input:not([type=checkbox]),textarea,select'))return
  if(e.ctrlKey&&e.key.toLowerCase()==='a'&&shown.length){
   e.preventDefault();for(const r of shown)selection.add(r.id);syncSelection()
  }else if(e.key==='Escape'&&selection.size){
   e.preventDefault();e.stopImmediatePropagation();clear();syncSelection()
  }
 })
 app.addEventListener('click',async e=>{
  const b=e.target.closest('[data-df]'),box=e.target.closest('[data-check],[data-all-docs]')
  if(busy)return
  if(box){
   if(box.hasAttribute('data-all-docs')){
    clear();if(box.checked)for(const r of shown)selection.add(r.id)
   }else{
    const id=box.dataset.check,start=shown.findIndex(r=>r.id===lastPick),end=shown.findIndex(r=>r.id===id)
    const range=e.shiftKey&&start>=0?shown.slice(Math.min(start,end),Math.max(start,end)+1):[{id}]
    for(const r of range)selection[box.checked?'add':'delete'](r.id)
    lastPick=id
   }
   syncSelection();return
  }
  if(!b)return
  const name=b.closest('[data-folder]')?.dataset.folder,id=b.closest('[data-id]')?.dataset.id
  try{
   switch(b.dataset.df){
    case 'fold':{
     expanded[expanded.has(name)?'delete':'add'](name);sidebar()
     ;[...rail.querySelectorAll('[data-df=fold]')].find(el=>el.parentElement.dataset.folder===name)?.focus({preventScroll:true})
     break
    }
    case 'enter':navigate(browse,name);break
    case 'tab':navigate(b.dataset.tab);break
    case 'skip':list.querySelector('.li-body')?.focus({preventScroll:true});list.querySelector('.df-cols')?.scrollIntoView({block:'start'});break
    case 'up':navigate(browse,tree.parent(s.category));break
    case 'reset-q':search.value='';search.oninput();search.focus();break
    case 'new':editFolder(dest());break
    case 'new-root':editFolder('');break
    case 'options':case 'folder-options':menu(b);break
    case 'move':pickTarget(new Set(selection));break
    case 'move-one':pickTarget(new Set([id]));break
    case 'deselect':clear();syncSelection();break
    case 'undo':await revert();break
    case 'show-dest':if(undo)navigate(browse,undo.dest);break
    case 'locate':navigate(browse,name,id);break
   }
  }catch(err){toast(err.message)}
 })
 function unmark(){marked?.classList.remove('df-drop');marked=null}
 function endDrag(){drag=null;unmark();app.classList.remove('df-dragging')}
 app.addEventListener('dragstart',e=>{
  const row=e.target.closest('article')
  if(!row||busy)return
  drag={ids:chosenIds(row.dataset.id),source:groups()};app.classList.add('df-dragging')
  e.dataTransfer.effectAllowed='copyMove'
 })
 app.addEventListener('dragover',e=>{
  if(!drag)return
  const hit=e.target.closest('[data-folder]')
  if(!hit?.dataset.folder||hit.closest('article,.li-detail')||busy){unmark();return}
  e.preventDefault();e.dataTransfer.dropEffect='move'
  if(marked!==hit){unmark();marked=hit;hit.classList.add('df-drop')}
 })
 app.addEventListener('dragleave',e=>{if(marked&&!marked.contains(e.relatedTarget))unmark()})
 app.addEventListener('dragend',endDrag)
 app.addEventListener('drop',async e=>{
  const hit=e.target.closest('[data-folder]')
  if(!drag||!hit||hit!==marked)return
  e.preventDefault();e.stopPropagation()
  const {ids,source}=drag;endDrag()
  try{const done=await move(ids,source,hit.dataset.folder);done()}catch(ex){toast(ex.message)}
 })
 root.addEventListener('leaving',()=>{dismiss();endDrag()})
 return {render,previous,clear,hasHistory:()=>!!history.length||!!query(),folder}
}

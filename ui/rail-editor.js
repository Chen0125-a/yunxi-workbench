import * as core from './core.js'
import {makeDraft,saveDraft} from './rail-model.js'
import {leaf,indexTree} from './doc-tree.js'

const {db,icon}=core
const e=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[c])
export const customize=()=>`<div class="side-tools"><button type="button" data-customize aria-haspopup="dialog">${icon('settings-2',16)}自定义侧栏</button></div>`
export function bindSidebar(rail,open,locate){
 rail.addEventListener('click',ev=>{
  if(ev.target.closest('[data-customize]')){ev.stopPropagation();open()}
 })
 rail.addEventListener('contextmenu',ev=>{
  const where=locate(ev.target)
  if(where){ev.preventDefault();ev.stopPropagation();open(...where)}
 })
}

export function editSidebar(type,context,after,key,name){
 const draft=makeDraft(db,type,context)
 const {sections}=draft
 let active=sections.find(x=>x.key===key)||sections[0]
 let parent='',rows=[],pending=null,busy=false,drag=null
 const docs=()=>active.key==='docs',quick=()=>active.key==='quick'
 const title=item=>docs()?leaf(item):item.name
 const label={docs:'知识库',resources:'资源库',sites:'资源网站',prompts:'提示词库',skills:'技能库',flows:'工作流'}[type]
 const el=core.modal(label+' · 自定义侧栏',`<section class="side-edit">
 <header><nav aria-label="侧栏分区"></nav><div class="side-add"></div></header>
 <div class="side-tip"></div><div class="side-list"></div>
 <div class="side-panel" hidden></div>
 <footer><span role="status" aria-live="polite"></span><button type="button" class="btn" data-side="cancel">取消</button><button type="button" class="btn primary" data-side="save">保存</button></footer>
 </section>`,610)
 const dlg=el.closest('dialog'),$=q=>el.querySelector(q),list=$('.side-list'),tip=$('.side-tip'),panel=$('.side-panel'),status=$('[role=status]')
 dlg.classList.add('side-modal')
 const button=(id,text,glyph='',cls='',disabled=false)=>`<button type="button" data-side="${id}" class="${cls}" title="${e(text)}" aria-label="${e(text)}" ${disabled?'disabled':''}>${glyph?icon(glyph,16):''}${cls.includes('side-icon')?'':e(text)}</button>`
 const dirty=()=>sections.some(x=>x.dirty)
 function message(text,bad=false){status.textContent=text;status.classList.toggle('side-err',bad)}
 function paint(focus,scroll=list.scrollTop){
  pending=null;panel.hidden=true;panel.replaceChildren()
  dlg.dataset.dirty=String(dirty())
  $('header').inert=tip.inert=list.inert=false
  $('[data-side=save]').disabled=!dirty()
  message(dirty()?'保存后生效':'拖动排序，也可点上下箭头')
  $('nav').innerHTML=sections.map(s=>`<button type="button" data-section="${s.key}" aria-pressed="${s===active}">${s.title}</button>`).join('')
  $('.side-add').innerHTML=quick()?button('reset','恢复默认','undo'):button('add','新建'+active.noun,'plus')
  const tree=docs()?indexTree(active.items,db.docs):null
  rows=docs()?tree.under(parent):active.items
  tip.innerHTML=parent?button('parent','上一级','arrow-left')+'<b title="'+e(parent)+'">'+e(parent)+'</b>':e(active.help)
  list.innerHTML=rows.map((item,i)=>{
   const text=title(item),label=quick()&&item.base!==item.name?item.base:''
   const count=docs()?tree.count(item.name):item.count
   const link=docs()?'inside':'rename'
   return `<div class="side-row" data-i="${i}" data-hidden="${!!item.hidden}">
    <span class="side-grip" draggable="true" title="拖动排序">${icon('grip-vertical',16)}</span>
    <button type="button" class="side-title" data-side="${link}" title="${e((docs()?'进入文件夹 · ':'重命名 · ')+text)}">${docs()?icon('folder',16):''}<b>${e(text)}</b>${label?'<small>'+e(label)+'</small>':''}${docs()?icon('chevron-right',14):''}</button>
    ${!quick()?'<small>'+count+' 项</small>':''}
    <div class="side-ops">${button('up','上移','chevron-up','side-icon',!i)}${button('down','下移','chevron-down','side-icon',i===rows.length-1)}
    ${button('rename','重命名','pencil','side-icon')}
    ${quick()?button('visibility',item.hidden?'显示':'隐藏','','side-switch'):button('remove','删除'+active.noun,'trash-2','side-icon side-remove')}</div></div>`
  }).join('')||'<div class="side-none">这里还没有'+active.noun+'。'+button('add','新建'+active.noun,'plus')+'</div>'
  list.scrollTop=scroll
  const row=focus&&list.querySelector('[data-i="'+rows.indexOf(focus)+'"]')
  if(row){
   row.classList.add('side-current')
   row.querySelector('.side-title').focus({preventScroll:true})
   row.scrollIntoView({block:'nearest'})
  }
 }
 function begin(mode,item){
  const remove=mode==='remove',editing=mode==='rename',word=active.noun
  pending={mode,item}
  const amount=docs()?item?.items.length:item?.count
  const to=['scene','category','flows','resources','sites'].includes(active.key)
  const info={
   scene:'条提示词会保留，原文和历史版本仍可查看。',category:'条提示词只移除这项分类。其他分类不受影响。',
   sites:'个网站会保留。可移到其他分类或留在待整理。',resources:'项内容会保留，磁盘上的文件不会改动。',flows:'个模板会保留，项目画布不变。',
   docs:'份直属文档会回到待整理，子文件夹移到上一级。磁盘原件不变。',
   skills:'项技能会保留。保存后可在「管理场景与资料」中恢复场景。'
  }[active.key]
  const option=active.key==='flows'?'其他':active.key==='category'?'移除这项分类':'待整理'
  panel.innerHTML=`<form>
  <strong>${remove?'删除'+word+'「'+e(title(item))+'」？':editing?'重命名'+word:'新建'+word}</strong>
  ${remove?'<p>'+amount+' '+info+'</p>'+(to&&amount?'<label>内容去向<select name="destination"><option value="">'+option+'</option>'+rows.map((r,i)=>r===item?'':'<option value="'+i+'">'+e(r.name)+'</option>').join('')+'</select></label>':''):'<input name="title" aria-label="'+word+'名称" required maxlength="'+(docs()?96:quick()?18:active.key==='skills'?36:32)+'" placeholder="输入'+word+'名称" value="'+(editing?e(title(item)):'')+'" autocomplete="off">'}
  <div>${button('abort','返回','','btn')}<button type="submit" class="btn ${remove?'side-danger':'primary'}">${remove?'确认删除':editing?'确认改名':'添加'}</button></div>
  </form>`
  panel.hidden=false
  $('header').inert=tip.inert=list.inert=true
  $('[data-side=save]').disabled=true
  message('最后点击保存，一起应用修改')
  panel.querySelector('input,select,button')?.focus()
  panel.querySelector('input')?.select()
  panel.querySelector('form').onsubmit=ev=>{
   ev.preventDefault()
   try{
    const form=ev.currentTarget.elements,previousIndex=rows.indexOf(item)
    if(remove){
     const idx=form.destination?.value
     draft.erase(active,item,idx?rows[+idx]:null)
    }else draft.edit(active,item,form.title.value,parent)
    const next=docs()?draft.children(parent):active.items
    paint(remove?next[Math.min(previousIndex,next.length-1)]:item||next.at(-1))
   }catch(error){message(error.message,true)}
  }
 }
 function move(from,to){
  if(from===to||from<0||to<0||to>=rows.length)return
  const ordered=[...rows],item=ordered.splice(from,1)[0]
  ordered.splice(to,0,item);draft.order(active,ordered,parent);paint(item)
 }
 el.onclick=async ev=>{
  const b=ev.target.closest('button')
  if(!b||busy)return
  const {side,section}=b.dataset
  if(side==='cancel'){dlg.requestClose();return}
  if(side==='abort'){paint(pending.item);return}
  if(pending)return
  if(section){active=sections.find(s=>s.key===section);parent='';paint(null,0);return}
  const i=Number(b.closest('[data-i]')?.dataset.i),item=rows[i]
  if(side==='add'||side==='rename'||side==='remove'){begin(side,item);return}
  if(side==='up'||side==='down'){move(i,side==='up'?i-1:i+1);return}
  if(side==='inside'){parent=item.name;paint(null,0);return}
  if(side==='parent'){
   const prev=active.items.find(g=>g.name===parent)
   parent=prev?.parent||'';paint(prev);return
  }
  if(side==='reset'){draft.reset(active);paint(null,0);return}
  if(side==='visibility'){item.hidden=!item.hidden;active.dirty=true;paint(item);return}
  if(side==='save'){
   busy=true;el.inert=true;message('正在保存…')
   const close=dlg.querySelector('.modal-top button')
   if(close)close.disabled=true
   try{await saveDraft(db,draft,core.uid,core.save,core.flush)}
   catch(err){message(err.message,true);return}
   finally{busy=false;el.inert=false;if(close)close.disabled=false}
   core.closeModal()
   after(draft);core.toast('侧栏已保存')
  }
 }
 dlg.addEventListener('cancel',ev=>{
  if(busy){ev.stopImmediatePropagation();ev.preventDefault()}
 },true)
 el.onkeydown=ev=>{
  if(ev.isComposing||ev.keyCode===229||busy)return
  if(ev.key==='Escape'&&pending){ev.preventDefault();ev.stopPropagation();paint(pending.item)}
 }
 list.ondragstart=ev=>{
  const grip=ev.target.closest('.side-grip')
  if(!grip)return
  drag=+grip.closest('[data-i]').dataset.i
  ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('text/plain',String(drag))
 }
 function clear(){for(const r of list.querySelectorAll('[data-drop]'))delete r.dataset.drop}
 list.ondragover=ev=>{
  if(drag===null)return
  ev.preventDefault();clear()
  const row=ev.target.closest('[data-i]')
  if(row&&+row.dataset.i!==drag)row.dataset.drop=+row.dataset.i>drag?'after':'before'
 }
 list.ondrop=ev=>{
  if(drag===null)return
  ev.preventDefault();clear()
  const row=ev.target.closest('[data-i]')
  if(row)move(drag,+row.dataset.i)
  drag=null
 }
 list.ondragend=()=>{drag=null;clear()}
 const focus=name&&active.items.find(r=>r.id===name||r.name===name)
 if(focus&&docs())parent=focus.parent||''
 paint(focus,0)
}

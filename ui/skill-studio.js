import {customize,bindSidebar,editSidebar} from './rail-editor.js'
import {shortcuts,labelFor} from './rail-model.js'
import {db,icon,esc as e,go,save,flush,uid,copy,toast,modal,closeModal,confirmBox,revealPanel,pick,rpc,openPath} from './core.js'
import {catalogue,normalize,section,copyNames,types,place} from './skill-scenes.js'
import {preview} from './skill-demo.js'

const I=(name,n=17)=>icon(name,n)
const attr=(op,id='')=>'data-sk="'+op+'" data-value="'+e(id)+'"'
const action=(op,ic,title,id='',cl='btn')=>`<button type="button" class="${cl}" ${attr(op,id)}>${I(ic)}${e(title)}</button>`
const dot=(op,ic,title,id='',cl='iconbtn')=>`<button type="button" class="${cl}" ${attr(op,id)} title="${e(title)}" aria-label="${e(title)}">${I(ic)}</button>`
const field=(name,title,value='',extras='')=>`<label>${title}<input name="${name}" value="${e(value)}" ${extras}></label>`
const enabled=on=>on?'checked':''
const blocks={'代码仓库':'git-branch','开发库与接口':'layers','软件与插件':'box','语言':'code','Skill':'blocks','设计术语':'palette'}
const rowItem=x=>`<b>${e(x.name)}</b>${x.handle!==x.name?'<span>'+e(x.handle)+'</span>':''}`
const answer=(x)=>x.desc||'还没有用途说明，可以点编辑补充。'
const selectable=(a,selected)=>`<label title="${e(a.desc)}"><input type="checkbox" value="${e(a.id)}" ${enabled(selected)}><span>${rowItem(a)}</span><small>${e(a.role)}${!a.proof&&!a.personal&&!a.method?' · 待试用':''}</small></label>`
function ordered(rows,first){
 const sets=new Map()
 for(const item of rows){
  const k=section(item)
  if(!sets.has(k))sets.set(k,[])
  sets.get(k).push(item)
 }
 const order=first?['开发库与接口','代码仓库','软件与插件','语言','Skill']:['Skill','设计术语','开发库与接口','代码仓库','软件与插件','语言']
 return [...new Set([...order,...sets.keys()])].filter(k=>sets.has(k)).map(k=>[k,sets.get(k)])
}

export function renderStudio(root,arg={}){
 const target=arg.pickFor,pref=()=>db.settings.skillStudio
 let includePending=false,cat,scene,selected,rows=[],q=arg.q||target?.query||'',timer,stop=()=>{},paused=false
 const checks=new Set()
 const findScene=id=>id==='fav'?cat.fav:cat.scenes.find(s=>s.id===id)
 const app=document.createElement('div')
 app.className='sk-studio'
 root.replaceChildren(app)
 app.innerHTML=`<nav class="sk-rail" aria-label="使用场景"></nav><section class="sk-work">
 <header class="sk-toolbar"><label class="sk-search">${I('search',18)}<input type="search" aria-label="搜索所有场景" placeholder="搜索场景、技能名称或想要的效果"></label>
 <label class="sk-extra" title="默认列出实际试用和自己添加的项目"><input type="checkbox" data-pending>含待试用</label>${action('new','plus','新增技能') }${dot('settings','settings-2','管理场景与资料')}</header>
 <div class="sk-split"><section class="sk-chooser">
 <header class="sk-heading"></header><div class="sk-list" tabindex="-1"></div><footer class="sk-collect"></footer>
 </section><aside aria-label="技能详情" class="sk-view"></aside></div></section>`
 const $=s=>app.querySelector(s),rail=$('.sk-rail'),search=$('input'),heading=$('.sk-heading'),list=$('.sk-list'),bar=$('.sk-collect'),view=$('.sk-view')
 search.value=q
 const pending=app.querySelector('[data-pending]')
 const visible=x=>includePending||x.proof||x.personal
 pending.onchange=()=>{includePending=pending.checked;checks.clear();selected=null;draw(true)}
 if(!target)bindSidebar(rail,(key,id)=>editSidebar('skills',{catalogue:cat},()=>{
  checks.clear()
  const keep=scene?.id==='fav'&&!shortcuts(db,'skills').length?'':scene?.id
  refresh(keep,selected?.id)
 },key,id),el=>{
  const b=el.closest('[data-sk=scene]')
  return b?[b.dataset.value==='fav'?'quick':'skills',b.dataset.value]:null
 })
 function sidebar(){
  const top=rail.scrollTop
  const cell=s=>`<button type="button" ${attr('scene',s.id)} aria-pressed="${!q&&s===scene}" title="${e(s.name)}">${I(s.ic,18)}<span>${e(s.name)}</span><small>${s.rows.filter(visible).length}</small></button>`
  rail.innerHTML=`<div class="sk-caption">使用场景${dot('create','plus','新建场景')}</div>${cat.scenes.map(cell).join('')}${target||shortcuts(db,'skills').length?'<hr>'+cell(cat.fav):''}${target?'':customize()}`
  rail.scrollTop=top
 }
 function refresh(sid=scene?.id,xid=selected?.id,jump=false){
  cat=catalogue(db)
  cat.fav.name=labelFor(db,'skills','fav')
  selected=cat.byId.get(xid)
  if(jump&&selected&&!visible(selected))includePending=pending.checked=true
  scene=findScene(sid)||cat.scenes.find(s=>selected?s.rows.includes(selected):s.rows.length)||cat.scenes[0]||cat.fav
  if(jump&&selected&&!q&&!scene.rows.includes(selected)){
   scene=cat.scenes.find(s=>s.rows.includes(selected))||scene
   if(!scene.rows.includes(selected))q=search.value=selected.name
  }
  draw(jump)
 }
 function choose(s){
  clearTimeout(timer);checks.clear();scene=s;q=search.value='';selected=null;draw(true)
 }
 function build(){
  const result=q?cat.search(q,selected&&q===selected.name&&cat.other.includes(selected)):scene.rows
  const shown=result.filter(visible)
  const data=ordered(shown,q?result[0]?.id==='studio-three':scene.id==='model')
  if(q&&!selected&&shown.length)selected=shown[0]
  rows=data.flatMap(a=>a[1])
  for(const id of checks)if(!rows.some(x=>x.id===id))checks.delete(id)
  if(!rows.includes(selected))selected=rows[0]
  const canEdit=!q&&scene!==cat.fav
  heading.innerHTML=`<h2>${q?'搜索结果':e(scene.name)}</h2><span>${rows.length} 项</span>${q?action('clear','x','清除','','sk-link'):canEdit?action('edit','pencil','编辑场景','','sk-link'):''}`
  list.innerHTML=data.map(([title,xs])=>`<section class="sk-set"><h3>${I(blocks[title]||'blocks',16)}${e(title)}</h3>${xs.map(x=>`<div class="sk-row" data-id="${e(x.id)}">
  <label title="选择${e(x.name)}"><input type="checkbox" aria-label="选择${e(x.name)}" ${enabled(checks.has(x.id))}></label>
  <button type="button" ${attr('focus',x.id)} aria-pressed="${x===selected}"><span>${rowItem(x)}</span>${!x.proof&&!x.personal?'<small>待试用</small>':''}${I('chevron-right',15)}</button></div>`).join('')}</section>`).join('')||
   `<div class="sk-empty">${result.length?'有匹配的待试用资料，勾选上方「含待试用」查看。':q?'没有找到匹配项':canEdit?'这个场景还没有技能':'点技能旁的星标即可收藏'}${canEdit?action('edit','plus','从库中添加'):q?action('clear','x','返回场景'):''}</div>`
  collect()
 }
 function collect(){
  const n=checks.size
  const label=target?(n?'添加所选 '+n+' 项到步骤':'选择要添加的技能'):n?'复制已选 '+n+' 项名称':q?'复制结果名称':scene===cat.fav?'复制收藏名称':'复制本场景名称'
  bar.hidden=!rows.length
  bar.innerHTML=`<label><input type="checkbox" aria-label="全选" ${enabled(n&&n===rows.length)}>全选</label>${action('many',target?'plus':'copy',label)}`
  bar.querySelector('input').indeterminate=n>0&&n<rows.length
  bar.querySelector('button').disabled=!!target&&!n
 }
 function detail(x,animate=false){
  stop();stop=()=>{};selected=x
  if(!x){
   view.innerHTML='';view.hidden=true;return
  }
  const {id,r,repo,handle,name,role}=x,star=r.favorite
  view.hidden=false
  const link=repo||r.url
  const custom=r.showcase?.mode
  const media=custom==='file'||custom!=='text'&&x.demo
  const places=cat.scenes.filter(s=>s.rows.includes(x))
  view.innerHTML=`<article class="sk-detail ${media?'':'sk-text'}">
  <div class="sk-demo" ${media?'':'hidden'}></div>
  <div class="sk-intro"><header><h2>${e(name)}</h2><small>${e(role)}</small>
  ${dot('fav','star',star?'取消收藏':'收藏',id,'iconbtn'+(star?' sk-liked':''))}${action('modify','pencil','编辑',id,'sk-link')}</header>
  <p>${e(answer(x))}</p>
  ${custom?custom==='file'?'<div class="sk-proof">自选文件 · 由你指定</div>':'':x.proof?'<div class="sk-proof">'+I('check',15)+e(x.proof)+'</div>':!x.personal?'<div class="sk-proof pending">尚未实际试用，使用前请核对环境和效果。</div>':''}
  <div class="sk-actions">${handle!==name?'<code title="复制时使用这个名字">'+e(handle)+'</code>':''}
  ${action('copy','copy','复制名称',id,target?'btn':'btn primary')}${target?action('choose','plus','添加到步骤',id,'btn primary'):''}</div>
  ${link?`<div class="sk-source">${repo?`<span>仓库</span><button type="button" ${attr('link',id)} title="打开仓库">${e(repo)} ${I('external-link',14)}</button>${dot('repo','copy','复制仓库名',id)}`:action('link','external-link','查看资料',id,'sk-link')}</div>`:''}
  ${q||scene===cat.fav?`<div class="sk-belong">${places.map(s=>action('scene',s.ic,s.name,s.id,'sk-link')).join('')}</div>`:''}
  </div></article>`
  if(media)stop=preview($('.sk-demo'),x,paused,p=>paused=p)
  if(animate)revealPanel($('.sk-intro'))
  view.scrollTop=0
 }
 function draw(reset=false){
  const scroll=reset?0:list.scrollTop
  sidebar();build();detail(selected)
  list.scrollTop=scroll
  if(reset&&selected)list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 }
 const runSearch=()=>{
  clearTimeout(timer);checks.clear();q=search.value.trim();selected=null;draw(true)
 }
 search.oninput=ev=>{clearTimeout(timer);if(!ev.isComposing)timer=setTimeout(runSearch,135)}
 search.onkeydown=ev=>{if(!ev.isComposing&&ev.key==='Enter')runSearch();if(ev.key==='Escape'){ev.preventDefault();choose(scene)}}
 list.onchange=ev=>{
  const id=ev.target.closest('[data-id]').dataset.id
  if(ev.target.checked)checks.add(id);else checks.delete(id)
  collect()
 }
 bar.onchange=ev=>{
  checks.clear();if(ev.target.checked)for(const x of rows)checks.add(x.id)
  for(const input of list.querySelectorAll('input'))input.checked=ev.target.checked
  collect()
 }
 function attach(ids){
  if(!target||!ids.length)return
  go('flows',{id:target.flowId,nodeId:target.nodeId,attach:{type:'skills',id:ids[0],ids}})
 }
 function editor(title,html,width=610){
  const body=modal(title,`<form class="sk-form">${html}<div role="alert"></div></form>`,width)
  const form=body.querySelector('form'),message=form.querySelector('[role=alert]')
  const fail=t=>{message.textContent=t;message.scrollIntoView({block:'nearest'})}
  let busy=false
  async function commit(work,success){
   if(busy)return
   busy=true;form.inert=true
   const prefs=structuredClone(pref()),previous=db.skills.slice(),shelves=db.settings.shelves?.skills,recent=db.recent
   try{
    work();save();await flush()
   }catch(err){
    db.settings.skillStudio=prefs;db.skills.splice(0,db.skills.length,...previous)
    if(shelves)db.settings.shelves.skills=shelves
    db.recent=recent;save();form.inert=false;busy=false;fail(err.message);return
   }
   if(body.isConnected)closeModal()
   checks.clear();clearTimeout(timer)
   success()
  }
  return {form,commit,fail}
 }
 function editScene(s){
  const ids=new Set(s?.rows.map(x=>x.id))
  const {form,fail,commit}=editor(s?'编辑场景':'新建场景',`
  ${field('title','场景名称',s?.name,'required maxlength="36" placeholder="例如 产品宣传片"')}
  <label>场景里的技能 <span data-count></span><input type="search" aria-label="搜索已有技能" placeholder="按名称或效果查找已有技能"></label>
  <div class="sk-choices"></div>
  <footer>${s?action('delete','trash-2','删除场景','','sk-link danger'):''}<button class="btn primary">${s?'保存修改':'创建场景'}</button></footer>`)
  const name=form.elements.title,query=form.querySelector('[type=search]'),holder=form.querySelector('.sk-choices')
  const available=[...cat.entries].sort((a,b)=>Number(ids.has(b.id))-Number(ids.has(a.id))||Number(cat.other.includes(a))-Number(cat.other.includes(b))||Number(a.method)-Number(b.method))
  const count=()=>form.querySelector('[data-count]').textContent='已选 '+ids.size+' 项'
  const show=()=>{
   const choices=query.value.trim()?cat.search(query.value,true):available
   holder.innerHTML=choices.map(x=>selectable(x,ids.has(x.id))).join('')||'<div class="sk-empty">没有匹配的技能</div>'
   count()
  }
  query.oninput=show
  query.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.isComposing)ev.preventDefault()}
  holder.onchange=ev=>{const c=ev.target;c.checked?ids.add(c.value):ids.delete(c.value);count()}
  const finish=id=>{q=search.value='';refresh(id,undefined,true)}
  form.onsubmit=ev=>{
   ev.preventDefault()
   const title=name.value.trim(),id=s?.id||uid()
   if(!normalize(title))return fail('请填写场景名称。')
   if([...cat.all,cat.fav].some(o=>o!==s&&normalize(o.name)===normalize(title)))return fail('已有同名场景，请换一个名字，或从管理中恢复场景。')
   commit(()=>{
    if(!s)pref().custom.push({id,name:title,items:[...ids],manual:true})
    else{
     if(s.custom)pref().custom.find(o=>o.id===s.id).name=title
     else (pref().adjust[s.id]??={}).name=title
     for(const x of cat.entries)if(s.rows.includes(x)!==ids.has(x.id))place(pref(),s,x,ids.has(x.id))
     if(s.custom)Object.assign(pref().custom.find(o=>o.id===s.id),{items:[...ids],manual:true})
    }
   },()=>finish(id))
  }
  if(s)form.querySelector('[data-sk=delete]').onclick=async()=>{
   if(!await confirmBox('只删除这个场景，技能和项目引用都保留。可在「管理场景与资料」中恢复。','删除「'+s.name+'」？','删除场景'))return
   commit(()=>{if(s.custom)pref().custom.find(c=>c.id===s.id).removed=true
    else (pref().adjust[s.id]??={}).removed=true},()=>finish(null))
  }
  show();(s?query:name).focus()
 }
 function settings(){
  const removed=cat.all.filter(s=>s.removed)
  const {form,commit}=editor('管理场景与资料',`<div class="sk-manage">
   ${action('admin','files','管理全部资料 · '+cat.entries.length+' 项')}
   <p>默认显示实测试例和手动添加的技能。旧项目、检查记录保留在资料里，不会自动用作演示。</p>
   ${removed.length?'<h3>已删除的场景</h3>':''}${removed.map(s=>`<div>${e(s.name)} ${action('restore','undo','恢复',s.id,'sk-link')}</div>`).join('')}</div>`,460)
  form.onclick=ev=>{
   const b=ev.target.closest('[data-sk]')
   if(!b)return
   if(b.dataset.sk==='admin'){closeModal();go('skills',{manage:true});return}
   const s=removed.find(a=>a.id===b.dataset.value)
   if(s)commit(()=>{(s.custom?pref().custom.find(a=>a.id===s.id):pref().adjust[s.id]).removed=false},()=>{q=search.value='';refresh(s.id,null,true)})
  }
  form.onsubmit=ev=>ev.preventDefault()
 }
 function editItem(x){
  const r=x?.r,saved=r?.showcase,initial=x?cat.scenes.filter(s=>s.rows.includes(x)):scene!==cat.fav?[scene]:[]
  let filepath=saved?.path||''
  const roles=[...new Set([...types.slice(0,9),x?.role].filter(Boolean))]
  const {form,commit,fail}=editor(x?'编辑技能':'新增技能',`<div class="sk-fields">
   ${field('title','显示名称',x?.name,'required maxlength="140" placeholder="例如 字幕动画"')}
   <label>类型<select name="role">${roles.map(t=>`<option ${x?.role===t?'selected':''}>${e(t)}</option>`).join('')}</select></label>
   </div>
   ${field('handle','复制给 AI 的名称',x&&x.handle!==x.name?x.handle:'','maxlength="160" placeholder="留空就复制显示名称，例如 Three.js"')}
   <label>有什么用<textarea name="desc" rows="2" placeholder="用一句话说清楚能做出什么效果">${e(x?.desc)}</textarea></label>
   <fieldset><legend>使用场景</legend><div class="sk-members">${cat.scenes.map(s=>`<label><input type="checkbox" name="scene" value="${e(s.id)}" ${enabled(initial.includes(s))}><span>${e(s.name)}</span></label>`).join('')||'请先创建一个场景。'}</div></fieldset>
   <div class="sk-format"><label>效果演示<select name="mode">${x&&x.demo?'<option value="auto">内置实测演示</option>':''}<option value="text">只显示文字</option><option value="file">自选视频或图片</option></select></label>
   <div data-file>${action('file','folder','选择文件')}<small></small></div></div>
   ${field('url','仓库或资料链接（选填）',r?.url,'type="url" placeholder="https://"')}
   <footer>${x?action('delete','trash-2','删除技能','','sk-link danger')+action('source','files','完整资料','','sk-link'):''}<button type="submit" class="btn primary">${x?'保存修改':'添加技能'}</button></footer>`,620)
  const fields=form.elements,mode=fields.mode,file=form.querySelector('[data-file]')
  if(saved?.mode)mode.value=saved.mode
  const showFile=()=>{
   file.hidden=mode.value!=='file'
   file.querySelector('small').textContent=filepath.split(/[\\/]/).pop()||'保留原位置'
   file.title=filepath
  }
  mode.onchange=showFile;showFile()
  form.querySelector('[data-sk=file]').onclick=async()=>{
   const [p]=await pick('file')
   if(!p)return
   if(!/\.(mp4|m4v|webm|jpg|jpeg|png|webp|bmp|gif|avif)$/i.test(p))return fail('请选择 MP4、WebM 或常见图片文件。')
   filepath=p;form.closest('dialog').dataset.dirty='true';showFile()
  }
  if(x){
   form.querySelector('[data-sk=source]').onclick=async()=>{
    const d=form.closest('dialog')
    if(d.dataset.dirty&&!(await confirmBox('打开完整资料会放弃这次未保存的修改。','打开完整资料？','继续')))return
    closeModal();go('skills',{manage:true,id:x.id})
   }
   form.querySelector('[data-sk=delete]').onclick=async()=>{
    const used=[...db.projects,...db.flows.flatMap(f=>f.nodes||[])].some(o=>o.refs?.some(a=>a.type==='skills'&&a.id===x.id))
    const elsewhere=initial.map(s=>s.name).join('、')
    const msg=(elsewhere?'将从「'+elsewhere+'」和技能库中删除这条记录。':'将删除这条记录。')+'保留磁盘原件。'+(used?'已有项目或画布引用它，删除后可能无法找到。':'')+'只想移出当前场景，可以取消勾选场景并保存。'
    if(!await confirmBox(msg,'删除「'+x.name+'」？','删除记录'))return
    const {assign}=await import('./shelves.js')
    commit(()=>{
     for(const s of cat.all)if(s.rows.includes(x))place(pref(),s,x,false)
     pref().kit=(pref().kit||[]).filter(id=>id!==x.id)
     db.recent=(db.recent||[]).filter(o=>o.type!=='skills'||o.id!==x.id)
     assign('skills',[x.id],'')
     const i=db.skills.indexOf(r);if(i<0)throw Error('这条记录已经改变。')
     db.skills.splice(i,1)
    },()=>refresh(scene.id,null))
   }
  }
  form.onsubmit=async ev=>{
   ev.preventDefault()
   const data=new FormData(form),val=k=>String(data.get(k)||'').trim(),title=val('title'),handle=val('handle'),role=val('role'),url=val('url'),desc=val('desc')
   const chosen=data.getAll('scene')
   if(!normalize(title))return fail('请填写显示名称。')
   if(!x&&cat.entries.some(a=>normalize(a.name)===normalize(title)&&a.role===role))return fail('已有同名记录。可以在编辑场景时勾选它。')
   if(!chosen.length&&!x)return fail('请勾选一个使用场景。')
   if(!desc&&mode.value==='text')return fail('请写一句用途，让人知道它能做什么。')
   if(url&&!/^https?:\/\//i.test(url))return fail('链接需要以 https:// 或 http:// 开头。')
   if(mode.value==='file'){
    if(!filepath)return fail('请选择演示视频或图片。')
    try{
     const [stat]=await rpc('stat',{paths:[filepath]})
     if(!stat?.exists||stat.isDir)return fail('找不到这个文件，请重新选择。')
    }catch(err){return fail(err.message)}
   }
   const id=x?.id||uid(),now=Date.now()
   const next=r?{...r}:{id,created:now,manualScenes:true,category:findScene(chosen[0])?.name,examples:[],verified:false,used:false,shared:false,origin:'待核实'}
   if(!x||title!==x.name)next.title=title
   if(!x||desc!==x.desc||title!==x.name){next.desc=desc;next.studioEdited=true}
   if(!x||role!==x.role){
    next.skillType=role
    next.kind=['软件','插件','工具'].includes(role)?'工具':['Skill','技能包'].includes(role)?role:'技术'
   }
   if(handle)next.copyName=handle
   else if(r?.copyName||x&&x.handle!==x.name)next.copyName=title
   if(url||r?.url)next.url=url
   if(mode.value==='auto')delete next.showcase
   else next.showcase=mode.value==='file'?{mode:'file',path:filepath}:{mode:'text'}
   next.updated=now
   commit(()=>{
    if(x){const i=db.skills.indexOf(r);if(i<0)throw Error('这条记录已经改变。');db.skills[i]=next}
    else db.skills.unshift(next)
    const edited=catalogue(db).byId.get(id)
    for(const s of cat.scenes)if(s.rows.includes(x)!==chosen.includes(s.id))place(pref(),s,edited,chosen.includes(s.id))
   },()=>{
    q=search.value=''
    refresh(chosen.includes(scene.id)?scene.id:chosen[0]||scene.id,chosen.length?id:null,true)
    if(!chosen.length)toast('已移出场景，记录还在全部资料里')
   })
  }
  fields.title.focus()
 }
 app.onclick=async ev=>{
  const btn=ev.target.closest('[data-sk]')
  if(!btn)return
  const {sk:op,value:id}=btn.dataset,x=cat.byId.get(id)
  switch(op){
   case 'scene':return choose(findScene(id))
   case 'clear':return choose(scene)
   case 'create':return editScene()
   case 'edit':return editScene(scene)
   case 'settings':return settings()
   case 'new':return cat.scenes.length?editItem():editScene()
   case 'modify':return editItem(x)
   case 'choose':return attach([id])
   case 'copy':return copy(x.handle)
   case 'repo':return copy(x.repo)
   case 'link':{
    if(x.repo){
     const site=x.r.url?.match(/^https:\/\/(github\.com|gitlab\.com|gitee\.com)\//i)?.[1]||'github.com'
     return openPath('https://'+site+'/'+x.repo)
    }
    if(/^https?:\/\//i.test(x.r.url))return openPath(x.r.url)
    return toast('请先检查资料链接。')
   }
   case 'many':{
    const items=checks.size?rows.filter(a=>checks.has(a.id)):rows
    if(target)return attach(items.map(a=>a.id))
    return copy(copyNames(items))
   }
   case 'fav':
    x.r.favorite=!x.r.favorite;save()
    if(scene===cat.fav&&!q)refresh()
    else{
     cat.fav.rows=cat.entries.filter(o=>o.r.favorite)
     sidebar()
     btn.classList.toggle('sk-liked',x.r.favorite)
     btn.ariaLabel=btn.title=x.r.favorite?'取消收藏':'收藏'
    }
    break
   case 'focus':
    if(x!==selected){
     list.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false')
     btn.setAttribute('aria-pressed','true')
     detail(x,true)
    }
    break
  }
 }
 root.addEventListener('leaving',()=>{clearTimeout(timer);stop()})
 root.addEventListener('returning',()=>refresh())
 refresh(null,arg.id,true)
}

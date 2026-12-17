import {customize,bindSidebar,editSidebar} from './rail-editor.js'
import {shortcuts,labelFor,sortedBy,categories} from './rail-model.js'
import * as core from './core.js'
import {normal,sceneOf,moveToScene,unfiled,titleParts,groupByScene,matchesPrompt,blanks,filled,revise,promptContext} from './prompt-index.js'
import {art,symbol} from './prompt-art.js'

const {db,icon,go,toast}=core
const limit=60
const names={home:'场景概览',all:'全部提示词',star:'我的星标',recent:'最近使用',templates:'工作流模板',trash:'回收站'}
const scenes=()=>db.settings.promptScenes||[]
const bin=()=>db.settings.promptTrash||[]
const recent=()=>db.settings.promptRecent||[]
const initial=()=>({zone:'home',scope:'',q:'',id:'',kind:'',limit,scroll:0})
const flag=r=>r.kind==='模板'
const byDate=(a,b)=>(b.updated||0)-(a.updated||0)
const todo=r=>{
 const [what,when]=titleParts(r)
 return when||r.desc||r.stage||(!r.title?'':r.body?.slice(0,120))||what
}
export function mountPrompts(root,arg,{t,words,form,field,tick,introMark,associations}){
 const pick=arg.pickFor,context=promptContext(db,pick)
 const s={...initial(),...(pick?{zone:'templates',relevant:!!context.text&&!pick.allPrompts,q:pick.query||''}:arg.id||arg.q?{zone:bin().some(entry=>entry.record.id===arg.id)?'trash':'all',q:arg.q||'',id:arg.id||''}:{})}
 let busy=false,arranging=false,explicit=false,records=[],memo=[],origin=null,selected=new Set()
 const trash=()=>s.zone==='trash',home=()=>s.zone==='home'&&!s.q.trim()&&!s.kind,lookup=id=>trash()?bin().find(x=>x.record.id===id)?.record:db.prompts.find(x=>x.id===id)
 const categoryRows=()=>categories(db)
 const bySize=entries=>[...entries].sort((a,b)=>b[1].length-a[1].length)
 const groups=()=>new Map(sortedBy(bySize(groupByScene(db.prompts,scenes())),scenes(),x=>x[0]))
 const btn=(action,caption,glyph='',style='',value='',on=null)=>`<button type="button" data-action="${action}" data-value="${t(value)}" title="${t(caption)}" aria-label="${t(caption)}" class="li-btn ${style}"${on===null?'':' aria-pressed="'+on+'"'}>${glyph?icon(glyph,16):''}${style.includes('li-icon')?'':t(caption)}</button>`
 const star=r=>btn('fav',r.favorite?'取消星标':'加星标','star','li-icon pt-star','',!!r.favorite)
 const label=()=>s.scope||(s.zone==='home'?'搜索结果':labelFor(db,'prompts',s.zone))
 const sceneLimit=()=>11+Math.max(0,s.limit-limit)
 const sceneGrid=()=>[...groups()]
 const app=document.createElement('section')
 app.className='lib2 pt-library'
 app.setAttribute('aria-label','提示词库')
 app.innerHTML=`<aside class="pt-rail" aria-label="提示词导航"></aside>
 <header class="li-head"><label class="li-search">${icon('search',18)}<input type="search" aria-label="搜索提示词" autocomplete="off"></label>
 <div class="li-head-ops">${btn('new',pick?'新建模板':'新建提示词','plus','li-primary')}</div></header>
 <section class="pt-pane">
 <div class="pt-tools"></div>
 <div class="pt-content"><div class="li-list pt-list" tabindex="0" aria-label="提示词列表"></div>
 <aside class="li-detail pt-reader" aria-label="提示词正文" hidden></aside></div></section>`
 root.replaceChildren(app)
 const $=q=>app.querySelector(q),list=$('.pt-list'),rail=$('.pt-rail'),tools=$('.pt-tools'),reader=$('.pt-reader'),search=$('.li-search input')
 const renderRows=rows=>'<div class="pt-rows">'+rows.map(row).join('')+'</div>'
 function customizePrompts(key,name){
  if(busy||pick)return
  editSidebar('prompts',{groups:sceneGrid()},draft=>{
   stop();origin=null;memo=[]
   if(s.zone==='scene'||s.zone==='category'){
    s.scope=draft.target(s.zone,s.scope)
    if(!s.scope){s.zone='all';s.id=''}
   }else if(!shortcuts(db,'prompts').some(x=>x.id===s.zone)){s.zone='home';s.id=''}
   paint(list.scrollTop)
  },key,name)
 }
 if(!pick){
  bindSidebar(rail,customizePrompts,el=>{
   const b=el.closest('[data-zone]')
   return b&&(['scene','category'].includes(b.dataset.zone)?[b.dataset.zone,b.dataset.value]:['quick',b.dataset.zone])
  })
  list.addEventListener('contextmenu',ev=>{
   const tile=ev.target.closest('.pt-tile')
   if(tile){ev.preventDefault();customizePrompts('scene',tile.dataset.value)}
  })
 }
 function nav(){
  const data=pick?db.prompts.filter(flag):db.prompts
  const touched=new Set(recent()),pos=rail.querySelector('.pt-rail-scroll')?.scrollTop||0
  const glyphFor=(key,glyph)=>key==='recent'?'<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>':icon(glyph,17)
  const item=(key,name,glyph,count,scope='')=>`<button type="button" class="pt-nav" data-action="nav" data-zone="${key}" data-value="${t(scope)}" aria-pressed="${s.zone===key&&s.scope===scope&&!(s.zone==='home'&&!home())}" title="${t(name)}">${glyphFor(key,glyph)}<span>${t(name)}</span>${count==null?'':'<small>'+count+'</small>'}</button>`
  const counts=new Map()
  for(const r of data)for(const c of new Set(words(r.category)))counts.set(c,(counts.get(c)||0)+1)
  const links={home:['layout-grid'],all:['files',data.length],recent:['undo',data.filter(r=>touched.has(r.id)).length],star:['star',data.filter(r=>r.favorite).length],templates:['layout-template',data.filter(flag).length],trash:['trash-2',bin().length]}
  const main=pick?item('templates','工作流模板','layout-template',data.length):
   shortcuts(db,'prompts').map(x=>item(x.id,x.name,...links[x.id])).join('')
  const sceneRows=pick?[...groupByScene(data)]:sceneGrid()
  const cats=pick?[...counts.keys()]:categoryRows()
  rail.innerHTML=`<div class="pt-rail-scroll"><nav>${main}</nav>
   ${!home()&&sceneRows.length?'<div class="pt-rail-title">使用场景</div><nav>'+sceneRows.map(([g,items])=>item('scene',g,'layers',items.length,g)).join('')+'</nav>':''}
   ${cats.length?'<div class="pt-rail-title">分类</div><nav>'+cats.map(key=>item('category',key,'folder',counts.get(key)||0,key)).join('')+'</nav>':''}
   </div>${pick?'':customize()}`
  rail.querySelector('.pt-rail-scroll').scrollTop=pos
  search.placeholder=trash()?'搜索回收站':pick?'搜索工作流模板':s.scope?'在「'+s.scope+'」中搜索':s.zone==='home'||s.zone==='all'?'搜索想做的事、提示词正文或编号':'在「'+label()+'」中搜索'
 }
 function query(){
  if(home())return []
  const recently=new Map(recent().map((id,i)=>[id,i]))
  const data=trash()?bin().map(entry=>entry.record):db.prompts
  const result=data.filter(r=>{
   if((pick||s.zone==='templates')&&!flag(r))return false
   if(s.zone==='star'&&!r.favorite||s.zone==='recent'&&!recently.has(r.id))return false
   if(s.zone==='scene'&&sceneOf(r)!==s.scope||s.zone==='category'&&!words(r.category).includes(s.scope))return false
   if(s.kind==='plain'&&flag(r)||s.kind==='template'&&!flag(r))return false
   if(pick&&s.relevant&&!s.q.trim()&&!context.applicable(r))return false
   return matchesPrompt(r,s.q)
  })
  return trash()?result:result.sort(s.zone==='recent'?(a,b)=>recently.get(a.id)-recently.get(b.id):byDate)
 }
 function row(r){
  const [title]=titleParts(r),group=sceneOf(r),sub=todo(r),tag=flag(r)?'<em>模板</em>':''
  const buttons=arranging?'':trash()?btn('restore','恢复','undo'):pick?btn('choose','引用','check')+btn('copy','复制全文','copy','li-icon'):
   star(r)+btn('copy','复制全文','copy','li-icon pt-copy')+btn('remove','删除','trash-2','li-icon pt-delete')
  return `<article data-id="${t(r.id)}" class="pt-entry" draggable="${!trash()&&!arranging}" data-checked="${selected.has(r.id)}">
   <button type="button" class="li-body" data-action="${arranging?'toggle':'detail'}" title="${t(r.title||title)}"${arranging?' aria-pressed="'+selected.has(r.id)+'"':''}>
    <span class="pt-mark" data-symbol="${symbol(group)}">${arranging?icon('check',14):icon(flag(r)?'layout-template':'quote',16)}</span>
    <span class="pt-rowtext"><b>${t(title)}</b>${tag}<small>${t(sub)}</small></span>
    ${s.zone==='scene'?'':'<span class="pt-group">'+t(group)+'</span>'}
   </button><div class="pt-actions">${buttons}</div></article>`
 }
 function overview(){
  if(!db.prompts.length&&!scenes().length)return empty()
  const cards=sceneGrid(),used=recent().map(lookup).filter(Boolean),last=used.length?used:db.prompts.slice().sort((a,b)=>(b.created||b.updated||0)-(a.created||a.updated||0))
  const tiles=cards.slice(0,sceneLimit()).map(([key,items])=>{
   const examples=items.map(r=>{
    const stage=r.stage?.trim(),name=titleParts(r)[0].replace(/^[a-z]\d+\s*·\s*/i,'')
    return stage&&stage.length<=12?stage:name
   }).filter(v=>v&&v.length<=16)
   const sample=[...new Set(examples)].slice(0,2).join(' · ')||items[0]?.desc||items[0]?.title||'从库中添加提示词'
   return `<button type="button" class="pt-tile" data-symbol="${symbol(key)}" data-action="nav" data-zone="scene" data-value="${t(key)}" title="${t(key)} · ${items.length} 条">${art(key)}<b>${t(key)}</b><small>${items.length} 条</small><span>${t(sample)}</span></button>`
  }).join('')
  return `<div class="pt-overview"><div class="pt-heading"><h2>按场景查找</h2><small>${cards.length} 个场景</small></div>
   <div class="pt-grid">${tiles}<button type="button" class="pt-add" data-action="scene-new">${icon('plus',20)}新建场景</button></div>
   ${cards.length>sceneLimit()?btn('more','查看更多场景','chevron-down','li-more'):''}
   ${last.length?'<div class="pt-heading"><h2>'+(used.length?'最近使用':'最近添加')+'</h2><button type="button" class="pt-link" data-action="nav" data-zone="'+(used.length?'recent':'all')+'">查看全部'+icon('chevron-right',15)+'</button></div>'+renderRows(last.slice(0,4)):''}</div>`
 }
 function empty(){
  const starting=!db.prompts.length&&!trash(),filtered=!!s.q.trim()||s.kind
  const scene=['scene','category'].includes(s.zone)&&!filtered&&!pick
  const [name,info]=filtered?['没有匹配的提示词','试试其他关键词，或清除筛选。']:starting?['保存第一条提示词','点击右上角新建，填写正文和使用场景。']:pick?['暂无匹配的模板','可查看全部模板，或直接为当前步骤新建。']:
   trash()?['回收站是空的','删除的提示词可以在这里恢复。']:s.zone==='star'?['还没有星标','在常用提示词旁点击星星，方便下次找到。']:
   s.zone==='recent'?['还没有使用记录','复制或引用过的提示词会出现在这里。']:s.zone==='templates'?['还没有工作流模板','打开一条提示词，选择「整理成模板」。']:[s.zone==='category'?'这个分类里还没有提示词':'这个场景里还没有提示词',s.zone==='category'?'点击右上角新建，或在编辑提示词时选择该分类。':'可以从库里选择，也可以直接新建。']
  return `<div class="li-empty">${introMark('prompts',false)}<h2>${name}</h2><p>${info}</p><div>
   ${filtered?btn('clear','清除筛选'):''}${s.q.trim()&&!trash()&&!['home','all'].includes(s.zone)?btn('global',pick?'搜索全部模板':'搜索全部提示词','search'):''}
   ${scene&&s.zone==='scene'&&db.prompts.length?btn('gather','从库中选择','plus','li-primary'):''}</div></div>`
 }
 function controls(){
  tools.hidden=home()
  if(home()){tools.replaceChildren();return}
  const scope=pick?'给「'+context.title+'」选模板':label()
  const bulk=arranging?`<label><input type="checkbox" data-all> 全选结果</label><span class="pt-count"></span>${btn('move',s.target?'移到「'+s.target+'」':'移到场景','folder','li-primary')+btn('done','取消')}`:''
  tools.innerHTML=`<div class="pt-heading">${btn('back','返回上一层','arrow-left','li-icon')}<h2 title="${t(scope)}">${t(scope)}</h2><small role="status">${records.length} 条</small>
   <div class="pt-end">${arranging?'':pick?(context.text&&!s.q?btn('relevant',s.relevant?'查看全部模板':'只看相关模板'):''):trash()?'':(s.zone==='scene'&&s.scope!==unfiled?(scenes().includes(s.scope)&&!groups().get(s.scope)?.length?btn('scene-delete','删除空场景','trash-2','pt-delete'):btn('manage-group','编辑场景','pencil')):s.zone==='category'?btn('manage-group','编辑分类','pencil'):'')+
   (s.zone!=='templates'?' <select data-kind aria-label="提示词类型"><option value="">全部类型</option><option value="plain"'+(s.kind==='plain'?' selected':'')+'>普通提示词</option><option value="template"'+(s.kind==='template'?' selected':'')+'>工作流模板</option></select>':'')+
   (records.length?btn('arrange','批量整理','group'):'')}</div></div>
   ${arranging?'<div class="pt-bulk">'+bulk+'</div>':''}
   ${trash()?'<small>恢复后会回到原场景，正文和历史版本一并保留。</small>':''}`
 }
 function details(r){
  const [title,when]=titleParts(r),data=blanks(r.body),isDeleted=trash()
  const item=(name,text)=>text?'<div><dt>'+name+'</dt><dd>'+t(text)+'</dd></div>':''
  const info=item('适用场景',r.scene)+item('环节',r.stage)+item('分类',r.category)+item('标签',r.tags)+item('来源',r.source)+item('备注',r.notes)+item('实测',r.verified?'已实测':'')
  const existing=[...(associations('prompts').get(r.id)||[])].map(([id])=>btn('project',db.projects.find(p=>p.id===id)?.title||'项目','arrow-up-right','',id)).join('')
  const versions=[...(r.history||[])].reverse().map(h=>`<details><summary>版本 ${t(h.version)} · ${t(h.title)}</summary><p>${t(h.body)}</p>${btn('copy-old','复制此版本','copy','',h.version)}</details>`).join('')
  const prose=data.parts.map(p=>typeof p==='string'?t(p):'<button type="button" data-action="fill" data-value="'+p+'" class="pt-blank" title="填写'+t(data.fields[p].label)+'">'+t(data.fields[p].key)+'</button>').join('')
  return `<div class="pt-readbar">${btn('close','关闭详情','x','li-icon')}
    <span class="pt-byline">${t(sceneOf(r))}${flag(r)?' · 模板 v'+t(r.version||1):''}</span>
    ${isDeleted?btn('restore','恢复','undo','li-primary'):star(r)+btn('edit','编辑','pencil')+btn('remove','删除','trash-2','li-icon pt-delete')}</div>
   <div class="li-reading">
    <h2>${t(title)}</h2>${when?'<div class="pt-when">'+t(when)+'</div>':''}
    <div class="pt-use">
     ${pick?btn('choose','引用到当前步骤','check','li-primary'):''}
     ${btn('copy','复制全文','copy',!pick?'li-primary':'')}
     ${!isDeleted&&data.fields.length?btn('fill','填空使用','pen-line'):''}
     ${!isDeleted&&!flag(r)?btn('as-template','整理成模板','layout-template','pt-text'):''}
    </div>
    ${r.desc&&r.desc!==when&&r.desc!==r.body?'<p class="pt-desc">'+t(r.desc)+'</p>':''}
    <div class="pt-prose li-vars">${isDeleted?t(r.body):prose}</div>
    ${r.example?'<details><summary>使用示例</summary><p>'+t(r.example)+'</p></details>':''}
    ${info||existing?'<details><summary>来源与分类</summary><dl class="li-info">'+info+'</dl><div class="pt-links">'+existing+'</div></details>':''}
    ${r.original&&r.original!==r.body&&!r.history?.some(h=>h.body===r.original)?'<details><summary>最初原文</summary><p>'+t(r.original)+'</p>'+btn('original','复制最初原文','copy')+'</details>':''}${versions}
   </div>`
 }
 function signal(){
  root.dispatchEvent(new CustomEvent('depth',{detail:!!(!pick&&(explicit||!arg.id&&!home()))}))
 }
 function reveal(id,focus=false){
  const item=id&&lookup(id)
  s.id=item?.id||''
  app.classList.toggle('pt-split',!!item)
  reader.hidden=!item
  reader.dataset.id=s.id
  reader.innerHTML=item?details(item):''
  reader.scrollTop=0
  let active=null
  for(const row of list.querySelectorAll('article')){
   const on=row.dataset.id===s.id
   row.querySelector('.li-body').setAttribute('aria-current',String(on))
   if(on)active=row
  }
  if(item){
   if(focus){
    explicit=true
    core.revealPanel(reader)
    reader.querySelector('[data-action=choose],[data-action=copy],[data-action=restore]')?.focus({preventScroll:true})
   }
   if(!trash()&&!pick&&focus)core.remember('prompts',id)
   active?.scrollIntoView({block:'nearest'})
  }
  signal()
 }
 function paint(scroll=0){
  if((s.zone==='scene'&&!groups().has(s.scope))||(s.zone==='category'&&!categoryRows().includes(s.scope))){s.zone='all';s.scope=''}
  if(home()&&arranging)stop()
  records=query()
  if(arranging){
   const ids=new Set(records.map(r=>r.id))
   selected=new Set([...selected].filter(id=>ids.has(id)))
  }
  const index=records.findIndex(r=>r.id===s.id)
  if(index>=s.limit)s.limit=(Math.floor(index/limit)+1)*limit
  if(index<0){s.id='';explicit=false}
  nav();controls()
  app.classList.toggle('pt-arranging',arranging)
  list.innerHTML=home()?overview():records.length?renderRows(records.slice(0,s.limit))+(records.length>s.limit?btn('more','再显示 '+Math.min(limit,records.length-s.limit)+' 条','chevron-down','li-more'):''):empty()
  list.scrollTop=scroll
  reveal(s.id)
  if(arranging)sync()
 }
 function stop(){arranging=false;selected.clear();s.target=''}
 function navigate(zone,scope='',q='',push=true){
  if(zone==='home'&&!q)memo=[]
  else if(push){
   memo.push({...s,id:'',scroll:list.scrollTop,target:''})
   if(memo.length>16)memo.shift()
  }
  stop();explicit=false;origin=null
  Object.assign(s,initial(),{zone,scope,q,relevant:false})
  search.value=q
  paint()
  core.revealPanel(list)
 }
 function close(){
  const id=s.id
  explicit=false
  if(origin){
   const old=origin;origin=null
   Object.assign(s,old,{id:''});search.value=s.q;paint(old.scroll)
  }else reveal('')
  const row=[...list.querySelectorAll('article')].find(el=>el.dataset.id===id)
  const target=row?.querySelector('button')||list
  target.focus({preventScroll:true})
  target.scrollIntoView({block:'nearest'})
 }
 function previous(){
  if(home())return false
  if(s.id){close();return true}
  if(arranging){done();return true}
  if(s.q||s.kind){s.q=s.kind=search.value='';paint();return true}
  if(memo.length){
   const old=memo.pop();Object.assign(s,old);search.value=s.q
   paint(old.scroll);return true
  }
  if(!home()&&!pick){navigate('home','','',false);return true}
  return false
 }
 function open(id){
  if(home()){
   origin={...s,scroll:list.scrollTop}
   const r=lookup(id)
   s.zone='scene';s.scope=sceneOf(r);s.id=id
   paint()
  }
  reveal(id,true)
 }
 function sync(){
  const all=$('[data-all]'),n=selected.size
  all.checked=n>0&&n===records.length;all.indeterminate=n>0&&n<records.length
  $('.pt-count').textContent='已选 '+n+' 条'
  $('[data-action=move]').disabled=!n
  for(const row of list.querySelectorAll('article')){
   row.dataset.checked=String(selected.has(row.dataset.id))
   row.querySelector('button').setAttribute('aria-pressed',row.dataset.checked)
  }
 }
 function done(){
  const gather=!!s.target
  stop()
  if(gather){s.q=s.kind='';previous()}
  else paint(list.scrollTop)
 }
 // All mutations are synchronous and replace only changed rows. A failed save can restore
 // both the contents and their view preferences without throwing away the form.
 async function change(patch,settings={},message='',rememberId=''){
  if(busy)throw Error('正在保存上一次修改，请稍候。')
  const before={prompts:db.prompts,recent:db.recent},prior=new Map(Object.keys(settings).map(k=>[k,db.settings[k]]))
  busy=app.inert=true
  try{
   if(patch)db.prompts=patch
   Object.assign(db.settings,settings)
   if(rememberId)core.remember('prompts',rememberId)
   core.save();await core.flush()
  }catch(e){
   Object.assign(db,before)
   for(const [k,v] of prior)if(v===undefined)delete db.settings[k];else db.settings[k]=v
   core.save()
   throw Error('未能保存。'+e.message)
  }finally{busy=app.inert=false}
  if(message)toast(message)
 }
 function noteUse(r){
  if(trash()||!db.prompts.some(x=>x.id===r.id))return
  db.settings.promptRecent=[r.id,...recent().filter(id=>id!==r.id)].slice(0,40)
  core.save()
  if(app.isConnected){
   if(home()||s.zone==='recent'&&!s.id)paint(list.scrollTop)
   else nav()
  }
 }
 async function copyText(r,text){
  if(!text){toast('这条提示词没有正文。');return false}
  if(await core.copy(text)===false)return false
  noteUse(r)
  return true
 }
 function fill(r,index){
  const data=blanks(r.body)
  const samples=r.example?.match(/^填空示例（整理补充）\s*(.+)/)?.[1].split(/\s+／\s+/)||[]
  const fields=data.fields.map((f,i)=>field('slot'+i,t(f.label),{},'WT!',samples[i]?'例如，'+samples[i]:'只用于本次复制')).join('')
  const el=form('填空使用',fields+'<div class="li-wide pt-preview"><b>复制预览</b><p></p><small>填写内容只用于本次复制，原文保持不变。</small></div>',async()=>{
   const values=read()
   if(values.some(v=>!v.trim()))throw Error('请填完标出的位置。')
   return await copyText(r,filled(data,values))
  },'复制填好的提示词')
  const read=()=>data.fields.map((f,i)=>el.elements.namedItem('slot'+i).value)
  const update=()=>{el.querySelector('.pt-preview p').textContent=filled(data,read())}
  update();el.addEventListener('input',update)
  el.elements.namedItem('slot'+(Number(index)||0))?.focus()
 }
 const suggestions=(el,key,choices)=>{
  const dl=document.createElement('datalist');dl.id='pt-options-'+key
  dl.innerHTML=choices.map(name=>'<option value="'+t(name)+'"></option>').join('')
  el.append(dl);el.elements.namedItem(key).setAttribute('list',dl.id)
 }
 function edit(original,convert=false){
  const template=convert||pick||flag(original||{})||!original&&(s.zone==='templates'||s.kind==='template')
  const draft=original?{...original}:{version:1,scene:s.zone==='scene'?s.scope:'',category:s.zone==='category'?s.scope:'',favorite:s.zone==='star'}
  if(draft.scene)draft.scene=sceneOf(draft)===unfiled?'':sceneOf(draft)
  draft.kind=template?'模板':'收藏'
  const f=(k,n,flags='',hint='',choices=[])=>field(k,n,draft,flags,hint,choices)
  const html=f('title','标题','W','留空时使用正文第一行')+f('scene','使用场景','','选择已有场景或直接输入')+f('kind','类型','','',template?[['模板','工作流模板']]:[['收藏','普通提示词'],['模板','工作流模板']])+
   f('body','提示词正文','WTB!','需要临时替换的地方可以写成 {{主题}}')+
   '<details class="li-wide pt-extra"><summary>用途、分类与来源</summary><div class="li-grid">'+
   f('desc','一句话用途','WT')+f('category','分类','','选择已有分类或输入新名称')+f('stage','适用环节')+f('tags','标签','','用逗号分隔')+f('source','来源')+f('example','使用示例','WT')+f('notes','备注','WT')+tick('verified','已实测',draft)+'</div></details>'
  const el=form(convert?'整理成工作流模板':original?'编辑提示词':pick?'新建工作流模板':'新建提示词',html,async data=>{
   if(!data.body.trim())throw Error('请填写提示词正文。')
   if(original&&!db.prompts.includes(original))throw Error('这条记录已更新。请先保留你的修改，再重新打开。')
   if(data.scene!==draft.scene&&/\s+·\s+/.test(data.scene))throw Error('场景名请勿包含「 · 」，编号和说明可以放入标签和备注。')
   const now=Date.now()
   Object.assign(data,moveToScene({...original,tags:data.tags,notes:data.notes},data.scene))
   if(original&&original.body?.replaceAll('\r\n','\n')===data.body)data.body=original.body
   data.title=data.title||data.body.trim().split('\n')[0].slice(0,70)
   const item=revise(original,{id:core.uid(),created:now,...draft,...data,updated:now})
   const rows=original?db.prompts.map(x=>x===original?item:x):[item,...db.prompts]
   await change(rows,{},'已保存到提示词库',item.id)
   return ()=>{
    stop();origin=null
    if(home()||!query().some(x=>x.id===item.id)){
     const group=sceneOf(item)
     navigate(pick?'templates':'scene',pick?'':group)
    }
    s.id=item.id;explicit=true;paint(list.scrollTop)
   }
  })
  if(original)el.elements.body.value=original.body||''
  suggestions(el,'scene',[...groups().keys()].filter(g=>g!==unfiled))
  suggestions(el,'category',categoryRows())
  el.markClean()
  if(!original)el.elements.body.focus()
 }
 function newScene(){
  form('新建场景',field('name','场景名称',{},'W!','例如，写方案、做分镜'),async({name})=>{
   if(!name||name.length>32||/\s+·\s+/.test(name)||name===unfiled)throw Error('请用 1 到 32 个字符填写场景名，不含场景编号。')
   if([...groups().keys()].some(k=>normal(k)===normal(name)))throw Error('已有同名场景。')
   await change(null,{promptScenes:[...scenes(),name]},'已新建「'+name+'」')
   return ()=>navigate('scene',name)
  },'新建')
 }
 function move(ids,target){
  const options=[...groups().keys()].filter(k=>k!==s.scope||s.zone!=='scene')
  if(!options.includes(unfiled))options.push(unfiled)
  const body=field('dest','将 '+ids.length+' 条提示词移到',{dest:target||''},'W','',[['','选择目标场景'],...options])+
    field('fresh','或新建场景',{},'W','填写后移到新场景')+'<p class="li-wide">只调整场景归属，正文和项目中的引用保持原样。</p>'
  const el=form('移到场景',body,async({dest,fresh})=>{
   const key=fresh||dest
   if(!key)throw Error('请选择或填写一个场景。')
   if(fresh&&(key.length>32||/\s+·\s+/.test(key)))throw Error('请用 1 到 32 个字符填写场景名，不含场景编号。')
   const g=[...groups().keys()].find(k=>normal(k)===normal(key))||key
   const picked=new Set(ids)
   if(db.prompts.filter(r=>picked.has(r.id)).length!==picked.size)throw Error('选中的提示词已变化，请重新选择。')
   const updated=db.prompts.map(r=>picked.has(r.id)&&sceneOf(r)!==g?revise(r,{...r,...moveToScene(r,g),updated:Date.now()}):r)
   const prefs=fresh&&g!==unfiled&&!groups().has(g)?{promptScenes:[...scenes(),g]}:{}
   await change(updated,prefs,'已移到「'+g+'」')
   return ()=>{if(s.target)memo.pop();navigate('scene',g,'',!s.target)}
  },'移动')
  el.markClean()
 }
 async function remove(item){
  const n=associations('prompts').get(item.id)?.size
  if(!await core.confirmBox('「'+(item.title||'未命名')+'」将移入提示词回收站，可恢复正文和历史版本。'+(n?'\n'+n+' 个项目中的已有引用会保留。':''),'删除这条提示词？','移到回收站')||!root.isConnected)return
  if(!db.prompts.includes(item))throw Error('记录已变化，请重新打开。')
  const pos=list.scrollTop,oldRecent=db.recent
  db.recent=(oldRecent||[]).filter(x=>x.type!=='prompts'||x.id!==item.id)
  try{
   await change(db.prompts.filter(x=>x!==item),{promptTrash:[{record:item,at:Date.now()},...bin()],promptRecent:recent().filter(id=>id!==item.id)},'已移到提示词回收站')
  }catch(e){db.recent=oldRecent;throw e}
  if(s.id===item.id)origin=null
  paint(pos)
 }
 async function restore(item){
  if(db.prompts.some(x=>x.id===item.id))throw Error('已存在相同编号的记录，原记录仍在回收站。')
  await change([item,...db.prompts],{promptTrash:bin().filter(e=>e.record!==item)},'已恢复到「'+sceneOf(item)+'」')
  paint(list.scrollTop)
 }
 function use(id){
  const r=lookup(id)
  if(!pick||!r||!flag(r)||trash())return
  noteUse(r)
  go('flows',{id:pick.flowId,nodeId:pick.nodeId,attach:{type:'prompts',id}})
 }
 app.onclick=async event=>{
  const b=event.target.closest('[data-action]')
  if(!b||busy)return
  const {action,value,zone}=b.dataset,id=b.closest('[data-id]')?.dataset.id||s.id,r=lookup(id)
  try{
   switch(action){
    case 'nav':origin=null;navigate(zone,value);break
    case 'new':edit(null);break
    case 'manage-group':customizePrompts(s.zone,s.scope);break
    case 'scene-new':newScene();break
    case 'scene-delete':{
     const name=s.scope
     if(!groups().get(name)?.length&&scenes().includes(name)&&await core.confirmBox('删除空场景「'+name+'」？','删除场景','删除')){
      await change(null,{promptScenes:scenes().filter(g=>g!==name)},'已删除空场景')
      memo=[];navigate('home','','',false)
     }
     break
    }
    case 'detail':open(id);break
    case 'back':if(!previous())core.back();break
    case 'close':close();break
    case 'global':navigate(pick?'templates':'all','',s.q);break
    case 'clear':s.q=search.value=s.kind='';paint();break
    case 'relevant':s.relevant=!s.relevant;s.id='';paint();break
    case 'more':{const n=home()?sceneLimit():s.limit;s.limit+=limit;paint(list.scrollTop);list.querySelectorAll(home()?'.pt-tile':'article button.li-body')[n]?.focus();break}
    case 'gather':{
     const target=s.scope
     navigate('all');s.target=target;arranging=true;paint();break
    }
    case 'arrange':arranging=true;origin=null;s.id='';paint(list.scrollTop);break
    case 'toggle':selected.has(id)?selected.delete(id):selected.add(id);sync();break
    case 'done':done();break
    case 'move':if(selected.size)move([...selected],s.target);break
    case 'fav':{
     const pos=reader.scrollTop
     await change(db.prompts.map(x=>x===r?{...x,favorite:!r.favorite}:x))
     if(s.zone==='star')paint(list.scrollTop)
     else{
      nav()
      for(const el of app.querySelectorAll('[data-id]'))if(el.dataset.id===id){
       const star=el.querySelector('[data-action=fav]')
       if(star){star.setAttribute('aria-pressed',String(!r.favorite));star.ariaLabel=star.title=r.favorite?'加星标':'取消星标'}
      }
     }
     if(s.id===id)reader.scrollTop=pos
     break
    }
    case 'choose':use(id);break
    case 'remove':await remove(r);break
    case 'restore':await restore(r);break
    case 'fill':fill(r,value);break
    case 'copy':await copyText(r,r.body);break
    case 'original':await copyText(r,r.original);break
    case 'copy-old':await copyText(r,r.history.find(x=>String(x.version)===value)?.body);break
    case 'edit':edit(r);break
    case 'as-template':edit(r,true);break
    case 'project':go('projects',{id:value});break
   }
  }catch(error){toast(error.message)}
 }
 const filter=()=>{
  if(search.value===s.q)return
  origin=null;s.q=search.value;s.id='';s.limit=limit
  selected.clear();paint()
 }
 search.oninput=e=>{if(!e.isComposing)filter()}
 search.oncompositionend=filter
 app.onchange=e=>{
  if(e.target.matches('[data-all]')){selected=e.target.checked?new Set(records.map(r=>r.id)):new Set();sync()}
  if(e.target.matches('[data-kind]')){s.kind=e.target.value;s.id='';s.limit=limit;origin=null;paint()}
 }
 app.ondragstart=e=>{
  const id=e.target.closest('article')?.dataset.id
  if(!id||trash()||arranging){e.preventDefault();return}
  e.dataTransfer.setData('application/x-yunxi-ref',JSON.stringify({type:'prompts',id}))
 }
 app.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229||busy)return
  if(e.key==='Escape'){
   if(e.target===search&&s.q){search.value='';filter()}
   else if(!previous())return
   e.stopPropagation();e.preventDefault();return
  }
  if(e.target===search&&['Enter','ArrowDown'].includes(e.key)){
   e.preventDefault()
   const first=list.querySelector('article .li-body')
   if(e.key==='Enter'&&!arranging)first?.click()
   else first?.focus()
  }
  if(e.target.matches('article .li-body')&&['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault()
   const row=e.target.closest('article')
   const next=e.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling
   ;(next?.querySelector('.li-body')||(e.key==='ArrowUp'?search:list.querySelector('[data-action=more]')))?.focus()
  }
 }
 function lookupKey(e){
  if(!root.isConnected||document.querySelector('dialog[open]')||e.defaultPrevented||e.isComposing)return
  if(e.ctrlKey&&!e.altKey&&e.key.toLowerCase()==='f'){e.preventDefault();search.focus();search.select()}
 }
 root.addEventListener('beforeback',e=>{
  if(busy||!pick&&(!arg.id||explicit)&&previous())e.preventDefault()
 })
 root.addEventListener('leaving',()=>{document.removeEventListener('keydown',lookupKey);s.scroll=list.scrollTop;s.readScroll=reader.scrollTop})
 root.addEventListener('returning',()=>{document.addEventListener('keydown',lookupKey);paint(s.scroll);reader.scrollTop=s.readScroll||0})
 document.addEventListener('keydown',lookupKey)
 search.value=s.q
 paint()
 if(arg.id&&!s.id)toast('这条提示词已移除，可重新搜索。')
 else if(s.id&&!trash())core.remember('prompts',s.id)
}

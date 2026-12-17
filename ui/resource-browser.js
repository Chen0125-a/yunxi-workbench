import {groupSites,websiteCard,paintMarks,importIcons} from './site-browser.js'
import {isSite} from './resource-folders.js'
import {customize,bindSidebar,editSidebar} from './rail-editor.js'
import {shortcuts,labelFor} from './rail-model.js'
import * as core from './core.js'
import {shelves,filed,assign,resolveName,organize} from './shelves.js'
import {archived,collections,formatOf,seriesOf,topicOf,recycle,recover} from './resource-index.js'

const {db,icon}=core
const symbols={'图片':'image','视频':'video','音频':'audio-lines','文件':'files','链接':'link','灵感':'gem','网站':'globe'}
const counts=items=>{
 const m=new Map()
 for(const key of items)m.set(key,(m.get(key)||0)+1)
 return m
}
const bin=()=>db.settings.resourceTrash||[]
const category=r=>filed('resources',r)
const order=(a,b)=>(b.created||b.updated||0)-(a.created||a.updated||0)
export const resourceDefaults=()=>({zone:'home',album:'',topic:'',format:'',layout:'grid'})
export function mountResources({root,app,list,s,search,t,btn,media,label,fav,chosen,form,commit,redraw,filters,related}){
 const get=q=>app.querySelector(q),rail=get('.rx-rail'),bar=get('.li-controls')
 const selected=new Set(),deletedAt=new Map()
 let arranging=false,busy=false,history=[],visible=[],series=[],home=false,albumLimit=24
 const inBin=()=>s.zone==='trash',web=()=>s.tab==='资源网站'
 const scope=()=>web()?'sites':'resources'
 const atHome=()=>s.zone==='home'&&!s.q.trim()&&!web()&&!s.filter&&!s.format&&!s.project&&!s.category
 const hasHistory=()=>history.length>0||!!(s.q||s.format||s.topic||s.filter||s.project||web())
 const lookup=id=>inBin()?archived(db,id):db.resources.find(o=>o.id===id)
 const quickName=id=>labelFor(db,scope(),id)
 const title=()=>s.category==='未分类'?quickName('waiting'):s.category||s.album||({albums:'素材系列',home:'搜索结果'})[s.zone]||quickName(s.zone)
 const groupView=()=>web()&&s.zone==='web'&&!s.q.trim()&&!arranging&&!chosen
 const folderTitle=r=>category(r)==='未分类'?quickName('waiting'):category(r)
 const act=(key,text,glyph,value='',cl='',selected=null)=>`<button type="button" class="rx-btn ${cl}" data-rx="${key}" data-value="${t(value)}" aria-label="${t(text)}" title="${t(text)}"${selected===null?'':' aria-pressed="'+!!selected+'"'}>${glyph?icon(glyph,16):''}${cl.includes('rx-icon')?'':t(text)}</button>`
 const folderButton=r=>r.path?btn('reveal','打开所在文件夹','folder','li-icon'):''
 const del=r=>`<button type="button" class="li-btn li-icon rx-delete" data-action="remove" title="${r.kind==='网站'?'删除网站':'删除素材'}" aria-label="${r.kind==='网站'?'删除网站':'删除素材'}">${icon('trash-2',16)}</button>`
 function card(r){
  if(isSite(r))return websiteCard(r,{arranging,marked:selected.has(r.id),chosen,trash:inBin(),when:deletedAt.get(r.id),btn,fav,act,del,group:s.category||groupView()?'':folderTitle(r)})
  const kind=formatOf(r),cover=media(r.path)
  const stamp=r.path?String(r.path).match(/\.([a-zA-Z0-9]{1,6})$/)?.[1].toUpperCase()||kind:kind
  const full=label(r),prefix=seriesOf(r)
  const caption=prefix&&(s.album||home&&series.some(([key])=>key===prefix))?full.trim().slice(prefix.length).replace(/^[\s｜|·]+/,'')||full:full
  const origin=s.zone==='waiting'&&r.category&&r.category!=='未分类'?r.category:''
  const subtitle=inBin()?new Date(deletedAt.get(r.id)).toLocaleDateString('zh-CN')+' 删除':category(r)==='未分类'?'待整理'+(r.category&&r.category!=='未分类'?' · 原分类 '+r.category:''):category(r)
  const picture=cover||`<span class="rx-placeholder">${icon(symbols[kind],32)}<span>${t(stamp)}</span></span>`
  const actions=inBin()?folderButton(r)+act('restore','恢复','undo',r.id):arranging?'':chosen?btn('choose','选择','check')+folderButton(r):fav(r)+folderButton(r)+del(r)
  return `<article class="li-item rx-item" data-id="${t(r.id)}" draggable="${!inBin()&&!arranging}" data-checked="${selected.has(r.id)}">
   <button type="button" class="li-body" ${arranging?'data-rx="toggle" aria-pressed="'+selected.has(r.id)+'"':'data-action="detail"'} title="${t(label(r))}">
    <span class="rx-frame">${picture}${arranging?'<span class="rx-check">'+icon('check',15)+'</span>':''}</span>
    <span class="rx-caption"><b>${t(caption)}</b><small${origin?' class="rx-origin" title="'+t('原分类 · '+origin)+'"':''}>${t(origin?'原分类 · '+origin:subtitle)}</small></span>
    <span class="rx-stamp">${t(stamp)}</span>
   </button><div class="li-rowactions">${actions}</div></article>`
 }
 if(!chosen)bindSidebar(rail,(key,name)=>{
  if(busy)return
  editSidebar(scope(),{},draft=>{
   exitArrange();history=[]
   if(s.category&&s.category!=='未分类'){
    s.category=draft.target(scope(),s.category)
    if(!s.category)s.zone=web()?'web':'all'
   }
   redraw(list.scrollTop)
  },key,name)
 },el=>{
  const b=el.closest('[data-rx]')
  if(b?.dataset.rx==='category')return [scope(),b.dataset.value]
  if(b?.dataset.rx==='zone')return ['quick',b.dataset.value]
 })
 function nav(){
  const rows=db.resources.filter(r=>isSite(r)===web()),webCount=web()?rows.length:db.resources.length-rows.length
  const totals=counts(rows.map(category))
  const item=(id,title,ic,n,on=s.zone===id,extra='')=>`<button type="button" data-rx="${id==='category'?'category':'zone'}" data-value="${t(id==='category'?title:id)}" ${extra} aria-pressed="${on}" title="${t(title)}" class="rx-nav">${icon(ic,17)}<span>${t(title)}</span>${n==null?'':'<small>'+n+'</small>'}</button>`
  const folders=shelves(scope())
  const offset=rail.dataset.scope===scope()?rail.querySelector('.rx-scroll')?.scrollTop||0:0
  rail.dataset.scope=scope()
  const buttons={home:['layout-grid',null,atHome()],all:['images',rows.length,s.zone==='all'||s.zone==='home'&&!atHome(),'data-tab="灵感与素材"'],star:['star',rows.filter(r=>r.favorite).length],waiting:['inbox',totals.get('未分类')||0],web:['globe',webCount,s.zone==='web','data-tab="资源网站"'],trash:['trash-2',bin().filter(x=>isSite(x.record)===web()).length]}
  const menu=shortcuts(db,scope(),!!chosen).filter(x=>!chosen||x.id!=='trash').map(x=>item(x.id,x.name,...buttons[x.id]))
  const heading=web()?'网站分类':'我的分类'
  rail.innerHTML=`${web()?'<button type="button" class="ws-return" data-rx="materials">'+icon('arrow-left',16)+'返回素材库</button>':''}
   <div class="rx-scroll"><nav aria-label="${web()?'浏览网站':'浏览素材'}">${menu.join('')}</nav>
   <div class="rx-label">${heading}${chosen?'':act('create','新建分类','plus','','rx-icon')}</div>
   <nav aria-label="${heading}">${folders.map(g=>item('category',g.name,'folder',totals.get(g.name)||0,g.name===s.category)).join('')}</nav></div>${chosen?'':customize()}`
  rail.querySelector('.rx-scroll').scrollTop=offset
  const current=rail.querySelector('[aria-pressed=true]'),scroller=rail.querySelector('.rx-scroll')
  if(current&&rail.dataset.current!==current.dataset.value){
   const r=current.getBoundingClientRect(),box=scroller.getBoundingClientRect()
   if(r.bottom>box.bottom||r.top<box.top)current.scrollIntoView({block:'nearest'})
  }
  rail.dataset.current=current?.dataset.value||''
  search.placeholder=inBin()?'搜索回收站':web()?s.zone==='web'?'搜索网站名称、用途、分类或域名':'在「'+title()+'」中搜索网站':s.zone==='home'||s.zone==='all'||s.zone==='albums'?'搜索素材名称、文件名、标签或来源':'在「'+title()+'」中搜索'
  search.setAttribute('aria-label',search.placeholder)
 }
 function albums(entries){
  return '<div class="rx-albums">'+entries.map(([name,items])=>{
   const previews=items.filter(r=>r.path&&/\\|\//.test(r.path)&&/\.(png|jpg|jpeg|bmp|webp|avif|mp4|mov|webm|m4v)$/i.test(r.path))
   // A composite sheet is usually less legible on a small cover than a single image.
   const weight=r=>Number(/总览|对照|搭配|拼图/.test(r.title))*2+Number(formatOf(r)==='视频')
   previews.sort((a,b)=>weight(a)-weight(b))
   const stack=previews.slice(0,3)
   return `<button type="button" class="rx-album" data-rx="album" data-value="${t(name)}" title="${t(name)} · ${items.length} 份素材"><span class="rx-art" data-size="${stack.length}">${stack.map(r=>'<span>'+media(r.path)+'</span>').join('')||icon('images',35)}</span>
   <span class="rx-title"><b>${t(name)}</b><small>${items.length} 份</small>${icon('chevron-right',15)}</span></button>`
  }).join('')+'</div>'
 }
 function overview(records){
  const freq=counts(records.map(formatOf))
  const types=Object.keys(symbols).filter(k=>freq.has(k))
  const all=records.slice().sort(order)
  const recent=all.slice(0,6)
  const heading=(name,more='')=>'<div class="rx-heading"><h2>'+name+'</h2>'+more+'</div>'
  return `<div class="rx-overview">
  <div class="rx-kinds">${types.map(k=>`<button data-rx="format" data-value="${k}" data-kind="${k}" type="button"><span>${icon(symbols[k],21)}</span><b>${k}</b><small>${freq.get(k)}</small>${icon('chevron-right',16)}</button>`).join('')}</div>
  ${series.length?heading('素材系列',series.length>4?act('zone','查看全部 '+series.length+' 个','chevron-right','albums','rx-link'):'')+albums(series.slice(0,4)):''}
  ${heading('最近添加',act('zone','全部素材','chevron-right','all','rx-link'))}
  <div class="rx-grid rx-recent">${recent.map(card).join('')}</div></div>`
 }
 function controls(records){
  const topics=s.album?counts((series.find(([key])=>key===s.album)?.[1]||[]).map(topicOf).filter(Boolean)):new Map()
  const topicButtons=topics.size>8?'<select aria-label="系列内分组" data-field="topic"><option value="">全部分组</option>'+[...topics].map(([name,n])=>'<option value="'+t(name)+'"'+(s.topic===name?' selected':'')+'>'+t(name)+' ('+n+')</option>').join('')+'</select>':''
  const n=selected.size
  const tools=web()?'':arranging?act('done','完成','check'):!inBin()&&!chosen&&records.length&&s.zone!=='albums'?act('arrange','批量整理','group'):''
  const toggle=web()?'':`<div class="rx-mode">${act('layout','缩略图','layout-grid','grid','rx-icon',s.layout==='grid')}${act('layout','列表','list','list','rx-icon',s.layout==='list')}</div>`
  const clear=s.q||s.filter||s.project||s.format||s.topic?act('clean','清除筛选','','','rx-link'):''
  const from=s.zone==='albums'&&!s.q.trim()
  const toolbar=arranging?`<div class="rx-bulk"><label><input type="checkbox" data-rx-all ${n&&n===records.length?'checked':''}> 全选结果</label><span>已选 ${n} 份</span><button type="button" class="li-btn li-primary" data-rx="move" ${n?'':'disabled'}>${icon('folder',16)}移到分类</button></div>`:
    from||web()?'':`<div class="li-filters">${filters()}${topicButtons}${clear}</div>`
  bar.innerHTML=`<div class="rx-bar">
   ${web()&&s.zone==='web'?'':act('previous','返回上一层','arrow-left','','rx-icon')}<h2 title="${t(title())}">${t(title())}</h2><small>${from?series.length+' 个':records.length+' 条'}</small><span class="li-spacer"></span>${web()&&!arranging?clear:''}${from?'':tools+toggle}</div>
   ${toolbar}
   ${!arranging&&topics.size&&!topicButtons?'<div class="rx-topics">'+act('topic','全部','','','',!s.topic)+[...topics].map(([key,n])=>act('topic',key+' '+n,'',key,'',s.topic===key)).join('')+'</div>':''}
   ${inBin()?'<p class="rx-hint">'+(web()?'恢复后可在原网站分类中找到，保留原有星标。':'原文件仍在原处，可以随时恢复记录。')+'</p>':''}`
 }

 let lastColumns=0
 const columnsForView=()=>Math.max(1,Math.min(4,Math.floor((list.clientWidth+8)/312)))
 const resize=new ResizeObserver(()=>{
  if(!root.isConnected||!groupView()||!visible.length||!list.clientWidth||lastColumns===columnsForView())return
  const anchor=[...list.querySelectorAll('.ws-section')].find(el=>el.getBoundingClientRect().bottom>list.getBoundingClientRect().top)
  const top=anchor?.getBoundingClientRect().top,n=anchor&&[...list.children].indexOf(anchor)
  const focus=document.activeElement?.closest('.ws-card')?.dataset.id
  siteOverview(visible)
  if(n>=0&&list.children[n])list.scrollTop+=list.children[n].getBoundingClientRect().top-top
  for(const el of list.querySelectorAll('article')){
   if(el.dataset.id===s.id){el.classList.add('li-selected');el.querySelector('.li-body').ariaCurrent='true'}
   if(el.dataset.id===focus)el.querySelector('.li-body').focus({preventScroll:true})
  }
 })
 resize.observe(list)
 root.addEventListener('leaving',()=>resize.disconnect())
 root.addEventListener('returning',()=>resize.observe(list))
 function siteOverview(records){
  const groups=groupSites(records,shelves('sites'),category)
  const columns=lastColumns=columnsForView()
  const preview=groups.slice(0,s.limit)
  list.innerHTML=preview.map(([name,items])=>{
   const caption=name==='未分类'?quickName('waiting'):name
   const to=name==='未分类'?'zone':'category',value=name==='未分类'?'waiting':name
   const more=items.length>columns?act(to,'查看全部','chevron-right',value,'rx-link'):''
   const cards=items.slice(0,columns)
   const selected=items.find(r=>r.id===s.id)
   if(selected&&!cards.includes(selected))cards[cards.length-1]=selected
   return `<section class="ws-section"><header><button data-rx="${to}" data-value="${t(value)}"><b>${t(caption)}</b><small>${items.length}</small></button>${more}</header><div class="ws-grid">${cards.map(card).join('')}</div></section>`
  }).join('')+(groups.length>s.limit?btn('more','显示更多分类','down','li-more'):'')
  paintMarks(list)
  return groups.length+' 个分类 · '+records.length+' 个网站'
 }
 function paint(records,empty){
  visible=records
  const organizeSites=get('.li-head-ops [data-rx=arrange]')
  if(web()&&organizeSites)organizeSites.hidden=!records.length
  deletedAt.clear()
  if(inBin())for(const entry of bin())deletedAt.set(entry.record.id,entry.at)
  if(arranging){
   const ids=new Set(records.map(x=>x.id))
   for(const id of selected)if(!ids.has(id))selected.delete(id)
  }
  home=atHome()
  series=home||s.zone==='albums'||s.album?collections(db.resources.slice().sort(order)):[]
  const allAlbums=s.zone==='albums'&&!s.q.trim()
  bar.hidden=home||groupView()
  nav()
  if(!bar.hidden)controls(records)
  else bar.replaceChildren()
  list.dataset.topic=s.topic||''
  list.dataset.view=home?'home':web()?'web':s.layout
  list.classList.toggle('rx-catalog',!web())
  if(!records.length){
   const filtered=s.q||s.format||s.filter||s.project||s.topic
   const noun=web()?'网站':'素材'
   const copy=filtered?'没有匹配的记录':inBin()?'回收站是空的':s.zone==='star'?'还没有星标'+noun:s.zone==='waiting'?'没有待整理的'+noun:s.zone==='category'?'这个分类还没有'+noun:web()?'添加第一个网站':'收藏第一份灵感'
   const extra=filtered?act('clean','清除筛选','x'):inBin()?'删除的'+noun+'会保存在这里。':s.zone==='star'?'在'+noun+'旁点星星，方便下次找到。':s.zone==='waiting'?'新加入且没有分类的'+noun+'会出现在这里。':web()?'添加网址和一句话用途，之后可以按用途查找。':'可以拖入本机文件，或点击上方按钮添加。'
   list.innerHTML=`<div class="li-empty">${empty}<h2>${copy}</h2><p>${extra}</p>${!filtered&&s.zone==='category'&&!chosen?act('fill','从库中选择',web()?'globe':'images'):''}${s.q&&!['home','all','web'].includes(s.zone)&&!inBin()?act('global','在全部'+noun+'中查找','search'):''}</div>`
  }else if(groupView()){
   return siteOverview(records)
  }else if(home)list.innerHTML=overview(records)
  else if(allAlbums)list.innerHTML=albums(series.slice(0,albumLimit))+(series.length>albumLimit?act('more-albums','显示更多系列','chevron-down','','li-more'):'')
  else{
   const mode=web()?'ws-grid':s.layout==='list'?'rx-rows':'rx-grid'
   list.innerHTML=`<div class="${mode}">${records.slice(0,s.limit).map(card).join('')}</div>${s.limit<records.length?btn('more','再显示 '+Math.min(60,records.length-s.limit)+' 条','down','li-more'):''}`
  }
  if(web())paintMarks(list)
  if(arranging)syncSelection()
  return home?'共 '+records.length+' 份素材':allAlbums?'按标题归集的系列 · '+series.length+' 个':null
 }
 function test(r,ignoreFormat=false){
  if(s.zone==='star'&&!r.favorite||!ignoreFormat&&s.format&&formatOf(r)!==s.format)return false
  if(s.album&&s.album!==seriesOf(r)||s.topic&&s.topic!==topicOf(r))return false
  return web()===isSite(r)
 }
 function exitArrange(){arranging=false;selected.clear();app.classList.remove('rx-arranging')}
 function navigate(patch,save=true){
  if(save&&(s.zone!==patch.zone||s.category!==(patch.category||'')||s.tab!==(patch.tab||'灵感与素材'))){
   history.push({...s,scroll:list.scrollTop,id:''});if(history.length>24)history.shift()
  }
  exitArrange()
  Object.assign(s,resourceDefaults(),{layout:s.layout,zone:'all',category:'',id:'',q:'',filter:'',project:'',tab:'灵感与素材',limit:60,scroll:0},patch)
  search.value=s.q
  redraw(s.scroll||0)
  if(document.documentElement.dataset.input==='keys'){
   ;(list.querySelector('.li-body,button')||search).focus({preventScroll:true})
  }
 }
 function previous(){
  if(arranging){exitArrange();redraw(list.scrollTop);return true}
  if(s.q||s.topic||s.filter||s.project||s.format&&history.at(-1)?.zone!=='home'){clean();return true}
  if(history.length){navigate(history.pop(),false);return true}
  if(web()&&s.zone!=='web'){navigate({zone:'web',tab:'资源网站'},false);return true}
  if(!atHome()&&!chosen){navigate({zone:'home'},false);return true}
  return false
 }
 function clean(){
  Object.assign(s,{q:'',topic:'',format:'',filter:'',project:'',id:'',limit:60})
  search.value=''
  exitArrange();redraw(0)
 }
 function syncSelection(){
  const n=selected.size,all=get('[data-rx-all]')
  if(!all)return
  all.indeterminate=n>0&&n<visible.length
  all.checked=!!n&&n===visible.length
  get('.rx-bulk span').textContent='已选 '+n+(web()?' 个网站':' 份')
  get('[data-rx=move]').disabled=!n
  for(const row of list.querySelectorAll('article')){
   const marked=selected.has(row.dataset.id)
   row.dataset.checked=String(marked)
   row.querySelector('.li-body').setAttribute('aria-pressed',String(marked))
  }
 }
 function move(ids){
  if(!ids.length)return
  const choices=[...shelves(scope()).map(g=>g.name),'未分类']
  const body=`<label class="li-field li-wide">将 ${ids.length} 份${web()?'网站':'素材'}移到<select name="dest">${choices.map(k=>'<option value="'+t(k)+'">'+t(k==='未分类'?'待整理':k)+'</option>').join('')}</select></label>
   <label class="li-field li-wide">或新建分类<input name="fresh" maxlength="32" placeholder="填写后将使用新分类"></label>
   <p class="li-wide">${web()?'只调整网站分类，网址和用途保持不变。':'只修改库内分类，磁盘上的文件保持原位。'}</p>`
  form('移到分类',body,async data=>{
   const target=resolveName(scope(),data.fresh||data.dest)
   const active=new Set(db.resources.map(r=>r.id))
   if(ids.some(id=>!active.has(id)||!visible.some(r=>r.id===id&&web()===isSite(r))))throw Error('有记录发生变化，请重新选择。')
   await commit('已将 '+ids.length+' '+(web()?'个网站':'份素材')+'移到「'+(target==='未分类'?'待整理':target)+'」',assign(scope(),ids,target))
   return ()=>{exitArrange();redraw(list.scrollTop)}
  },'移动')
 }
 function createGroup(){
  form('新建分类','<label class="li-field li-wide">分类名称<input name="title" required maxlength="32" placeholder="填写分类名称"></label>',async data=>{
   const name=resolveName(scope(),data.title)
   if(!name||name==='未分类'||shelves(scope()).some(g=>g.name===name))throw Error('请填写一个新的分类名称。')
   await commit('已新建「'+name+'」',assign(scope(),[],name))
   return ()=>navigate({zone:'category',category:name,tab:s.tab})
  },'新建')
 }
 async function remove(r){
  if(busy||inBin())return
  busy=true
  const count=related(r).size
  try{
   if(!await core.confirmBox('「'+label(r)+'」将移到'+(isSite(r)?'网站':'素材')+'回收站，可随时恢复。'+(r.path?'\n磁盘上的原文件会保留。':'')+(count?'\n'+count+' 个项目中的已有引用仍可使用。':''),r.kind==='网站'?'删除网站记录？':'删除这份素材？','移到回收站')||!root.isConnected)return
   app.inert=true
   await commit('已移到'+(isSite(r)?'网站':'素材')+'回收站',recycle(db,r,category(r),assign))
   if(s.id===r.id)s.id=''
   redraw(list.scrollTop)
  }finally{busy=false;app.inert=false}
 }
 async function restore(id){
  if(!inBin()||busy)return
  const record=archived(db,id)
  if(!record)return
  busy=app.inert=true
  try{
   const undo=recover(db,record,assign)
   await commit('已恢复「'+label(record)+'」'+'到「'+folderTitle(record)+'」',undo)
   if(s.id===id)s.id=''
   redraw(list.scrollTop)
  }finally{busy=false;app.inert=false}
 }
 function deletedDetail(r){
  return `<div class="li-detailbar">${btn('close','关闭详情','close','li-icon')}<span class="li-spacer"></span>${act('restore','恢复记录','undo',r.id)}</div>
  <div class="li-reading"><h2>${t(label(r))}</h2><div class="li-actions">${r.path?btn('reveal','打开所在文件夹','folder'):''}</div>${media(r.path,true)}<p>${t(r.desc)}</p><p>${t(r.path||r.url)}</p></div>`
 }
 app.addEventListener('change',e=>{
  if(!e.target.matches('[data-rx-all]'))return
  selected.clear()
  if(e.target.checked)for(const r of visible)selected.add(r.id)
  syncSelection()
 })
 app.addEventListener('click',async e=>{
  const b=e.target.closest('[data-rx]')
  if(!b||busy)return
  const {rx,value}=b.dataset
  const id=b.closest('article')?.dataset.id
  try{
   switch(rx){
    case 'materials':{
     const i=history.findLastIndex(h=>h.tab!=='资源网站')
     navigate(i<0?{zone:'home'}:history.splice(i)[0],false);break
    }
    case 'import-icons':
     busy=b.disabled=true
     try{await importIcons(root)}finally{busy=b.disabled=false}
     break
    case 'zone':navigate({zone:value,tab:web()||value==='web'?'资源网站':'灵感与素材',category:value==='waiting'?'未分类':''});break
    case 'more-albums':albumLimit+=24;redraw(list.scrollTop);break
    case 'fill':organize(scope(),web()?'资源网站':'资源库',{target:s.category},map=>{s.category=map(s.category);redraw(0)});break
    case 'category':navigate({zone:'category',category:value,tab:s.tab});break
    case 'album':navigate({zone:'album',album:value});break
    case 'format':navigate({format:value});break
    case 'topic':s.topic=value;s.id='';s.limit=60;exitArrange();redraw(0);break
    case 'global':navigate(web()?{zone:'web',tab:s.tab,q:s.q}:{q:s.q});break
    case 'clean':clean();break
    case 'layout':s.layout=value;redraw(list.scrollTop);break
    case 'previous':if(!previous())navigate({zone:'home'},false);break
    case 'arrange':if(!visible.length)return;arranging=true;s.id='';app.classList.add('rx-arranging');redraw(list.scrollTop);break
    case 'toggle':selected.has(id)?selected.delete(id):selected.add(id);syncSelection();break
    case 'done':exitArrange();redraw(list.scrollTop);break
    case 'create':createGroup();break
    case 'move':move([...selected]);break
    case 'restore':await restore(value);break
   }
  }catch(err){core.toast(err.message)}
 })
 let dragged=null,over=null
 function unmark(){over?.classList.remove('rx-drop');over=null}
 function done(){unmark();dragged=null}
 list.addEventListener('dragstart',e=>{
  const row=e.target.closest('article')
  if(!row||inBin()||arranging||chosen){e.preventDefault();return}
  dragged=lookup(row.dataset.id)
 })
 app.addEventListener('dragend',done)
 root.addEventListener('leaving',done)
 const dest=e=>e.target.closest('[data-rx=category],[data-rx=zone][data-value=waiting]')
 rail.addEventListener('dragover',e=>{
  const b=dest(e);if(!b||!dragged||busy){unmark();return}
  e.preventDefault();e.stopPropagation()
  if(over!==b){unmark();over=b;b.classList.add('rx-drop')}
 })
 rail.addEventListener('dragleave',e=>{if(over&&!over.contains(e.relatedTarget))unmark()})
 rail.addEventListener('drop',async e=>{
  const b=dest(e),r=dragged
  done()
  if(!b||!r||busy||!db.resources.includes(r))return
  e.preventDefault();e.stopPropagation()
  const group=b.dataset.rx==='category'?b.dataset.value:'未分类'
  if(group===category(r))return
  try{
   app.inert=busy=true
   await commit('已移到「'+(group==='未分类'?'待整理':group)+'」',assign(scope(),[r.id],group))
   redraw(list.scrollTop)
  }catch(error){core.toast(error.message)}
  finally{app.inert=busy=false}
 })
 return {paint,test,nav,lookup,inBin,remove,previous,deletedDetail,
  clear:()=>{history=[];exitArrange()},
  changing:()=>exitArrange(),
  rows:()=>inBin()?bin().map(x=>x.record):db.resources,
  overview:atHome,
  canBack:()=>hasHistory()||!atHome(),
  hasRows:()=>visible.length>0,isArranging:()=>arranging
 }
}

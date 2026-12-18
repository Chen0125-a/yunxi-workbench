import {isSite,siteHost} from './resource-folders.js'
import {filed} from './shelves.js'
import {siteMark,paintMarks} from './site-browser.js'
import {resolveRecord} from './resource-index.js'

// Project retrospectives use immutable, plain-data snapshots. Live flows stay editable.
import {handoff as projectBrief} from './platform.js'
import {revealPanel,db,uid,rpc,meta,save,flush,go,toast,copy,pick,openPath,mediaURL,remember,modal,closeModal,confirmBox,icon} from './core.js'
import {summaryView,mountParts} from './project-view.js'
import {composition,resolveRef} from './project-parts.js'
const uses=['实际使用','参考','候选','已替换']
const labels={skills:'技能',docs:'文档',resources:'素材',prompts:'提示词',notes:'便签',url:'网站',file:'本地文件'}
const tabs={overview:'项目概览',graph:'项目构成',versions:'版本记录'}
const rep={issue:'原问题',why:'调整原因',change:'改动内容',verification:'验证方法与结果',remaining:'遗留与待验证'}
const e=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const iconFor=t=>({skills:'layers',prompts:'quote',resources:'image',docs:'file-text',file:'file-text',url:'globe',notes:'notebook'})[t]||'box'
const date=n=>n?new Date(n).toLocaleDateString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit'}):'日期未记录'
const archive=p=>p.status==='已归档'||!!p.archived
const base=path=>String(path||'').split(/[\\/]/).at(-1)
const isURL=s=>/^https?:\/\//i.test(s)
const image=p=>p&&!isURL(p)&&/\.(?:png|jpe?g|jfif|gif|bmp|webp|avif)$/i.test(p)
const movie=p=>p&&!isURL(p)&&/\.(?:mp4|m4v|webm)$/i.test(p)
const find=(type,id)=>resolveRecord(db,type,id)
const filter=(terms,q)=>!q||q.toLowerCase().trim().split(/\s+/).every(text=>terms.join(' ').toLowerCase().includes(text))
const act=(a,label,sym='',cls='',data='')=>`<button type="button" class="pj-btn ${cls}" data-pj="${a}" ${data} title="${e(label)}" aria-label="${e(label)}">${sym?icon(sym,16):''}${cls.includes('pj-icon')?'':e(label)}</button>`
const flag=(name,on=false)=>`<span class="pj-flag ${on?'pj-on':''}">${e(name)}</span>`
const selected=(x,y)=>x===y?' selected':''
const option=(key,title,v)=>`<option value="${e(key)}"${selected(key,v)}>${e(title)}</option>`
const optionList=(arr,value)=>arr.map(x=>option(x,x,value)).join('')
const category=r=>r.type==='file'&&r.kind?r.kind:r.type==='skills'?r.kind==='技术'?'语言与技术':r.kind==='工具'?'工具':'技能':r.type==='resources'&&r.kind==='网站'?'网站':labels[r.type]||'其他'
const direct=v=>v.path||v.url||''
const noteTitle=n=>n?.title?.trim()||n?.body?.trim().split(/\r?\n/)[0].slice(0,110)||n?.refs?.[0]?.title||''
const linkBtn=(v,label,style='')=>v?act('open',label,'external-link',style,`data-path="${e(v)}"`):''
function info(label,v,blank='未记录'){
 return `<div class="pj-info"><h3>${e(label)}</h3><p class="${!v?'pj-mute':''}">${e(v||blank)}</p></div>`
}
export function recordRefs(p){
 const all=[],seen=new Map()
 function add(ref,flowName='',manual=-1){
  if(!ref||!ref.id)return
  const current=['file','url'].includes(ref.type)?null:find(ref.type,ref.id)
  const use=uses.includes(ref.use)?ref.use:'候选'
  const key=[ref.type,ref.id,ref.version,ref.body,use].join('|')
  if(seen.has(key)){
   const old=seen.get(key)
   if(flowName&&!old.from.includes(flowName))old.from.push(flowName)
   if(ref.reason&&!old.reason?.includes(ref.reason))old.reason=[old.reason,ref.reason].filter(Boolean).join('\n')
   return
  }
  const item={
   id:ref.id,type:ref.type,title:(ref.type==='notes'?noteTitle(current)||noteTitle(ref):current?.title||ref.title)||base(direct(ref))||'未命名',
   path:current?current.path:ref.path,url:current?current.url:ref.url,...ref.pendingPath?{pendingPath:ref.pendingPath}:{},
   kind:current?.kind||ref.kind,skillType:ref.type==='skills'?resolveRef(ref,db).skillType:undefined,desc:current?.desc||ref.desc||'',source:current?.source||ref.source,
   reason:ref.reason||'',version:ref.version||current?.version,
   // Notes follow the linked ID until snapshot time. Prompt versions are fixed at link time.
   body:ref.type==='notes'?current?.body??ref.body:ref.type==='prompts'?ref.body??current?.body:undefined,
   use,from:flowName?[flowName]:[],manual,
   missing:!current&&!['file','url'].includes(ref.type)
  }
  seen.set(key,item);all.push(item)
 }
 ;(p.refs||[]).forEach((ref,i)=>add(ref,'',i))
 for(const f of db.flows.filter(f=>f.projectId===p.id)){
  for(const node of f.nodes||[])for(const ref of node.refs||[])add(ref,f.title+' / '+node.title)
 }
 return all
}
function snapshot(p,live=false){
 const {title,output,workspace,cover,demo,design,handoff}=p
 return {
  title,output,workspace,cover,demo,design,handoff,archiveFiles:structuredClone(p.archiveFiles||[]),
  refs:live?recordRefs(p):recordRefs(p).map(({manual,...rest})=>rest),
  flows:db.flows.filter(f=>f.projectId===p.id).map(f=>{
   const part=f.sections?.findLast(s=>s.iteration&&s.nodeIds.some(id=>f.nodes.some(n=>n.id===id)))
   return {id:f.id,title:f.title,...(!live&&part&&part===f.sections.at(-1)?{sectionId:part.id}:{})}
  })
 }
}
// Build once per visit to the list. A project inherits search terms from
// its boards and the actual names of linked entries, including renamed ones.
function projectIndex(){
 const titles=new Map()
 for(const type of Object.keys(labels))for(const row of db[type]||[])titles.set(type+'/'+row.id,type==='notes'?noteTitle(row):row.title)
 const terms=new Map()
 const refs=(rows,live=true)=>(rows||[]).flatMap(r=>[r.title,r.reason,live?titles.get(r.type+'/'+r.id):''])
 for(const p of db.projects){
  const words=[p.title,p.design,p.workspace,p.output,p.handoff,p.demo,...(p.archiveFiles||[]).map(x=>x.title),...refs(p.refs)]
  for(const item of p.versions||[])words.push(item.title,item.issue,item.why,item.change,item.verification,item.remaining,item.commit,...refs(item.snapshot?.refs,false))
  terms.set(p.id,words)
 }
 for(const f of db.flows){
  const words=terms.get(f.projectId);if(!words)continue
  words.push(f.title,f.domain)
  for(const n of f.nodes||[])words.push(n.title,...refs(n.refs))
 }
 for(const [id,words] of terms)terms.set(id,[words.join(' ').toLowerCase()])
 return terms
}
function illustration(seed){
 const phase=Array.from(seed||'').reduce((n,char)=>n+char.charCodeAt(0),10)%13
 if(terrains.has(phase))return terrains.get(phase)
 const layers=[]
 for(let j=0;j<21;j++){
  const a=j/20,pts=[]
  for(let i=0;i<=54;i++){
   const x=i/54
   const y=120+88*a+(52*Math.sin(x*5.8+phase+a*1.6)+24*Math.cos(x*8.6+phase*.42-a*1.7))*(1.32-.65*a)
   pts.push(`${(x*648-24).toFixed(1)} ${y.toFixed(1)}`)
  }
  layers.push(`<path d="M${pts.join('L')}" stroke="currentColor" opacity="${.48-.26*a}" fill="none" stroke-width="1.35"/>`)
 }
 const svg=`<svg class="pj-terrain" viewBox="0 0 600 270" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><circle cx="412" cy="92" r="52" fill="currentColor" opacity=".06"/><circle cx="412" cy="92" r="43" fill="currentColor" opacity=".11"/><circle cx="412" cy="92" r="33" fill="var(--surface)" opacity=".92"/>${layers.join('')}</svg>`
 terrains.set(phase,svg)
 return svg
}
const terrains=new Map()
function poster(s,full=false){
 const p=image(s.cover)?s.cover:s.output
 const play=movie(s.demo)?s.demo:movie(s.output)?s.output:''
 if(full&&play){
  const cover=image(s.cover)
  const attrs=cover?'preload="none" poster="'+e(mediaURL(s.cover))+'"':'controls preload="metadata"'
  const video='<video '+attrs+' src="'+e(mediaURL(play))+'"></video>'
  return cover?video+'<button type="button" data-pj="play" class="pj-watch" aria-label="播放项目演示"><i>'+icon('play',23)+'</i></button>':video
 }
 if(image(p))return `<img alt="项目封面" decoding="async" loading="lazy" src="${e(mediaURL(p))}">`
 if(play)return `<video muted playsinline preload="metadata" src="${e(mediaURL(play))}#t=0.12"></video>`
 return illustration(s.title)
}
function input(name,label,v='',opts=''){
 const field=`name="${name}" ${opts.includes('!')?'required':''}`
 return `<label class="pj-field"><span>${e(label)}${opts.includes('!')?' *':''}</span>${opts.includes('t')?`<textarea rows="3" ${field}>${e(v)}</textarea>`:`<input ${field} value="${e(v)}">`}</label>`
}
function browse(name,label,v,kind='file'){
 return `<div class="pj-browse">${input(name,label,v)}${act('browse','选择','folder','',`data-field="${name}" data-kind="${kind}"`)}</div>`
}
function editor(title,html,handler,primary='保存'){
 const panel=modal(title,`<form class="pj-editor">${html}<div class="pj-submit"><span role="alert"></span>${act('cancel','取消')}<button type="submit" class="pj-btn pj-primary">${primary}</button></div></form>`,642)
 const el=panel.querySelector('form.pj-editor'),err=el.querySelector('[role=alert]'),submit=el.querySelector('[type=submit]')
 el.addEventListener('click',async ev=>{
  const b=ev.target.closest('button')
  if(!b)return
   if(b.dataset.pj==='cancel'&&!submit.disabled)return el.closest('dialog').requestClose()
  if(b.dataset.pj==='browse'){
   try{
    const field=el.elements.namedItem(b.dataset.field),values=await pick(b.dataset.kind)
    if(values.length&&el.isConnected){
     field.value=b.dataset.kind==='files'?[field.value,...values].filter(Boolean).join('\n'):values[0]
     field.dispatchEvent(new Event('input',{bubbles:true}))
    }
   }catch(ex){err.textContent=ex.message}
  }
 })
 el.onsubmit=async ev=>{
  ev.preventDefault()
  if(submit.disabled)return
  const data=Object.fromEntries([...new FormData(el)].map(([k,v])=>[k,v.trim()]))
  const caption=submit.textContent
  submit.disabled=true;submit.textContent='保存中…'
  try{
   const after=await handler(data)
   if(after===false)return
   if(el.isConnected)closeModal()
   if(typeof after==='function')after()
  }catch(ex){err.textContent=ex.message||String(ex)}
  finally{submit.disabled=false;submit.textContent=caption}
 }
 return el
}
function sectionHead(title,extra=''){
 return `<div class="pj-heading"><h2>${e(title)}</h2><div class="pj-actions">${extra}</div></div>`
}
function slots(s){
 return linkBtn(s.workspace,'工作区')+linkBtn(s.output,/\.html?$/i.test(s.output)?'定位作品':'查看成果')
}
function featured(x){
 const target=`data-id="${e(x.id)}"`
 const recent=x.versions?.[0]
 const actual=recordRefs(x).filter(r=>r.use==='实际使用')
 const nodes=db.flows.filter(f=>f.projectId===x.id).flatMap(f=>f.nodes||[])
 const done=nodes.filter(n=>n.status==='通过'&&!n.review).length
 const progress=nodes.length?`<span>已通过 ${done} / ${nodes.length} 步</span>`:''
 const name=e(x.title||'未命名项目')
 const facts=recent?['issue','change','verification','remaining'].filter(k=>recent[k]).slice(0,3):[]
 return `<article class="pj-feature">
  <button class="pj-hero" data-pj="project" ${target} aria-label="打开项目 ${name}">
   <div class="pj-stage">${poster(x)}</div>
  </button>
  <div class="pj-abstract">
   <div class="pj-mark">${flag(archive(x)?'已归档':'进行中',!archive(x))}${progress}${x.updated?`<span>${date(x.updated)} 更新</span>`:''}</div>
   <h2 title="${name}">${name}</h2>
   <p>${e(x.design||x.handoff||'打开项目，记录设计思路、工作目录与成果。')}</p>
   ${actual.length?`<button class="pj-cross" data-pj="project" ${target} data-start="graph">${icon('git-branch',16)}<span>项目构成 · 已关联 ${actual.length} 项</span>${icon('chevron-right',15)}</button>`:''}
   <div class="pj-actions">${act('project','打开项目','arrow-right','pj-primary',target)}${slots(x)}</div>
  </div>
 </article>
 <section class="pj-proof">
  <button class="pj-latest" data-pj="project" ${target} data-start="versions" data-version="${e(recent?.id)}">
   <span>${icon('target',16)} ${recent?`最新${e(recent.kind||'变更')}`:'版本与修复'}</span>
   ${recent?`<strong>${e(recent.title)}</strong>`:''}
   <span>${recent?`查看记录 · ${x.versions.length}`:'记录第一个检查点'} ${icon('chevron-right',16)}</span>
  </button>
  <div class="pj-notes">${facts.length?facts.map(k=>info(rep[k],recent[k])).join(''):info('接手说明',x.handoff,'记录改了什么、如何验证，方便下次从这里接着做。')}</div>
 </section>`
}
function report(p,v,search){
 const links=v?.evidence||[]
 return `<div class="pj-history">
 <section class="pj-dates">
 <div class="pj-datehead">${sectionHead('变更记录',flag(p.versions.length+' 条'))}
 <label class="pj-search">${icon('search',16)}<input type="search" aria-label="查找版本" placeholder="版本、问题或证据" value="${e(search)}"></label></div>
 <p class="pj-mute" hidden>没有匹配的版本，请更换关键词。</p>
 ${p.versions.map(item=>`<button class="pj-when" data-pj="version" data-id="${e(item.id)}" aria-pressed="${item.id===v?.id}">
 <small>${item.created?date(item.created)+'　·　':''}${e(item.kind||'版本')}</small><b>${e(item.title)}</b></button>`).join('')}
 </section>
 <article class="pj-report">
 ${v?`<div class="pj-mark">${flag(v.kind||'版本',true)} ${v.snapshot?date(v.created)+' · 历史快照':'根据项目原始档案整理 · 未保留当时的快照'}</div>
 ${sectionHead(v.title,act('graph',v.snapshot?'追溯当时构成':'查看当前构成','git-branch'))}
 ${Object.entries(rep).filter(([key])=>v[key]).map(([key,label])=>info(v.retrospective&&key==='issue'?'当时的需求与判断':label,v[key])).join('')}
 ${sectionHead('证据与入口')}
 ${links.map(a=>typeof a==='string'?linkBtn(a,base(a)):`<button class="pj-file" data-pj="open" data-path="${e(direct(a))}">${icon('external-link',15)}<span>${e(a.title||base(direct(a)))}<small>${e(direct(a))}</small></span></button>`).join('')}
 ${v.commit?`<div class="pj-actions"><code>${e(v.commit)}</code>${act('copy-commit','复制提交','copy')}${isURL(v.commit)?linkBtn(v.commit,'打开提交'):''}</div>`:''}
 ${!v.commit&&!links.length?'<p class="pj-mute">本次未附证据文件。</p>':''}
 <div class="pj-actions">${slots(v.snapshot||{})}</div>`:
 '<div class="pj-none">尚未记录版本或检查点。每次记录都会保留当时的项目构成。</div>'}
 </article></div>`
}
export function renderProjects(root,arg={}){
 let term=arg.q||'',status='全部',id=arg.id||'',tab=arg.relation?'graph':'overview',version=arg.versionId||'',versionQuery='',limit=36,offset=0
 let p,s,v,ordered=[],index,fromList=!id,trigger
 const mediaPositions=new Map()
 root.innerHTML='<section class="pj"></section>'
 const view=root.firstElementChild,$=q=>view.querySelector(q)
 function pauseMedia(){
  const video=$('video')
  if(!video)return
  video.pause()
  if(video.readyState)mediaPositions.set(video.src,video.ended?0:video.currentTime)
 }
 view.addEventListener('loadedmetadata',ev=>{
  const video=ev.target
  if(video.tagName!=='VIDEO')return
  const t=mediaPositions.get(video.src)
  if(t>0&&t<video.duration)video.currentTime=t
 },true)
 function cards(){
  if(term&&!index)index=projectIndex()
  ordered=db.projects.filter(x=>(status==='全部'||(archive(x)?'已归档':'进行中')===status)&&(!term||filter(index.get(x.id)||[],term))).sort((a,b)=>Number(archive(a))-Number(archive(b))||b.updated-a.updated)
  $('.pj-grid').classList.toggle('pj-single',ordered.length===1)
  $('.pj-grid').innerHTML=ordered.length===1?featured(ordered[0]):ordered.slice(0,limit).map(x=>`<button class="pj-tile" data-pj="project" data-id="${e(x.id)}">
   <div class="pj-stage">${poster(x)}</div>
   <div class="pj-caption"><div class="pj-mark">${flag(archive(x)?'已归档':'进行中',!archive(x))}${x.versions?.length?`<small>${x.versions.length} 条变更</small>`:''}</div>
   <strong>${e(x.title)}</strong><p>${e(x.summary||x.handoff||x.design||'查看项目详情')}</p></div>
  </button>`).join('')+(ordered.length>limit?act('more','显示更多','chevron-down'):'')||`<div class="pj-none">${db.projects.length?'没找到匹配的项目。':'点击右上角「新建项目」，登记工作区和成果。'}${db.projects.length?act('clear','清除筛选'):''}</div>`
  $('.pj-total').textContent=ordered.length+' 个项目'
 }
 function hub(){
  pauseMedia()
  id='';p=s=v=index=null;fromList=true
  root.dispatchEvent(new CustomEvent('depth',{detail:false}))
  view.innerHTML=`<header class="pj-lead pj-hubbar">
   <nav class="pj-nav" aria-label="按项目状态浏览">${['全部','进行中','已归档'].map(k=>`<button data-pj="filter" data-key="${k}" aria-pressed="${k===status}">${k}</button>`).join('')}<span class="pj-total"></span></nav>
   <label class="pj-search">${icon('search',17)}<input type="search" aria-label="搜索项目" value="${e(term)}" placeholder="搜索项目、变更或选用的资料"></label>${act('new','新建项目','plus','pj-primary')}</header>
   <div class="pj-grid"></div>`
  $('.pj-search input').oninput=ev=>{term=ev.target.value;offset=0;limit=36;cards();$('.pj-grid').scrollTop=0}
  $('.pj-search input').onkeydown=ev=>{
   if(ev.isComposing||ev.key!=='Enter')return
   ev.preventDefault();$('.pj-grid [data-pj=project]')?.click()
  }
  cards();$('.pj-grid').scrollTop=offset
 }
 function returnToList(){
  const key=id
  hub();revealPanel($(".pj-grid"))
  const cards=[...view.querySelectorAll('[data-pj=project]')].filter(el=>el.dataset.id===key)
  const target=cards.find(el=>el.dataset.start===trigger)||cards[0]
  if(target)target.scrollIntoView({block:'nearest'})
  ;(target||$('.pj-search input')).focus({preventScroll:true})
 }
 root.addEventListener('beforeback',ev=>{
  if(id&&fromList){ev.preventDefault();returnToList()}
 })
 let browseState={key:'',page:0,q:''}
 function show(){
  if(!id)return hub()
  p=find('projects',id)
  if(!p){toast('这个项目已移除。');return hub()}
  pauseMedia()
  root.dispatchEvent(new CustomEvent('depth',{detail:fromList}))
  p.versions??=[]
  if(tab==='versions'&&!version&&p.versions.length)version=p.versions[0].id
  v=p.versions.find(item=>item.id===version)
  if(!v?.snapshot&&tab!=='versions'){
   v=null
  }
  version=v?.id||''
  s=v?.snapshot?{title:p.title,refs:[],flows:[],...v.snapshot}:snapshot(p,true)
  const board=!v?db.flows.find(b=>b.projectId===id):null
  const rows=composition(s,db,board)
  if(!tabs[tab])tab='graph'
  view.innerHTML=`<header class="pj-lead">
  ${fromList?'':act('hub','项目列表','layers','pj-icon')}
  <h1 title="${e(s.title)}">${e(s.title)}</h1>${flag(archive(p)?'已归档':'进行中',!archive(p))}
  <div class="pj-actions">${!v?act('copy-brief','复制给 AI','copy')+act('edit','编辑项目','pencil'):act('current','回到当前','arrow-left')}
  ${tab==='versions'?act('version-new','记录变更','plus','pj-primary'):!v?act('flows',board?'打开制作画布':'创建制作画布','workflow','pj-primary'):''}${!v?act('manage','项目管理','settings','pj-icon'):''}</div></header>
  <nav class="pj-nav">${Object.entries(tabs).map(([key,name])=>`<button type="button" data-pj="tab" data-key="${key}" aria-pressed="${tab===key}">${name}</button>`).join('')}
  ${tab==='versions'?'':`<label class="pj-version">${v?flag('历史快照'):''}<select aria-label="项目版本">${option('','当前项目',version)}${p.versions.map(it=>option(it.id,it.title,version)).join('')}</select></label>`}</nav>
  <div class="pj-space">
  ${tab==='overview'?summaryView(s,!!v,board,rows,{act,poster,slots,linkBtn}):tab==='versions'?report(p,v,versionQuery):
  `<div class="pc-catalog"><nav aria-label="按用途筛选"></nav><div class="pc-body">
  <div class="pc-search"><label class="pj-search">${icon('search',16)}<input type="search" aria-label="搜索项目资料" placeholder="搜技能、文件名、用途或步骤"></label>${v?'':act('link','关联资料','plus')}</div>
  <div class="pc-controls"></div><div class="pc-results"></div></div></div>`}
  </div>`
  mountParts($('.pj-space'),rows,browseState,board,!!v,act,(pj,i)=>perform({pj,i}))
  const player=$('.pj-story video')
  if(player?.poster){
   const watch=$('.pj-watch')
   const reveal=()=>{player.controls=true;watch.remove()}
   if(mediaPositions.has(player.src)){reveal();player.preload='metadata'}
   else player.addEventListener('play',reveal,{once:true})
  }
  if($('.pj-version select'))$('.pj-version select').onchange=ev=>{version=ev.target.value;if(version&&!p.versions.find(r=>r.id===version)?.snapshot)tab='versions';browseState={key:'',page:0,q:''};show()}
  if(tab==='versions'){
   const pick=$('.pj-datehead input')
   function matchVersions(){
    versionQuery=pick.value
    let count=0
    view.querySelectorAll('.pj-when').forEach((b,i)=>{
     const item=p.versions[i]
     b.hidden=!filter([item.title,item.kind,item.issue,item.why,item.change,item.verification,item.remaining,item.commit,date(item.created),...(item.evidence||[]).map(a=>typeof a==='string'?a:a.title+' '+direct(a))],versionQuery)
     if(!b.hidden)count++
    })
    $('.pj-dates>.pj-mute').hidden=!versionQuery||count>0
   }
   pick.oninput=matchVersions;matchVersions()
   $('.pj-when[aria-pressed=true]:not([hidden])')?.scrollIntoView({block:'nearest'})
  }
 }
 async function store(note){
  if(p)p.updated=Date.now()
  save()
  try{await flush();if(note)toast(note)}
  catch(ex){toast('尚未写入磁盘。'+ex.message)}
 }


 function editProject(orig){
  const baseRecord=orig||{}
  const html=input('title','项目名称',baseRecord.title,'!')+
    browse('workspace','工作区、源码目录或仓库链接',baseRecord.workspace,'folder')+
    browse('output','成果文件、演示或链接',baseRecord.output)+
    browse('cover','项目封面 · 本机图片',baseRecord.cover)+
    browse('demo','演示视频 · 可与成果文件分开',baseRecord.demo)+
    input('design','设计思路 · 为什么这样做',baseRecord.design,'t')+
    input('handoff','接手说明 · 下一步从哪里开始',baseRecord.handoff,'t')+
    '<p class="pj-mute">这里只登记位置，文件仍保存在原来的地方。</p>'
  editor(orig?'编辑项目':'新建项目',html,async d=>{
   if(!d.title)throw Error('请填写项目名称。')
   if(d.cover&&!image(d.cover))throw Error('封面请选择一张本机图片。')
   if(d.demo&&!movie(d.demo))throw Error('请选择本机 MP4、M4V 或 WebM 演示视频。')
   if(!orig){
    const item={id:uid(),status:'进行中',created:Date.now(),refs:[],versions:[],...d}
    db.projects.unshift(item);p=item
   }else Object.assign(orig,d)
   id=p.id;tab='overview';version=''
   remember('projects',id);await store(orig?'已保存项目':'项目已创建')
   return show
  })
 }
 function versionEditor(){
  const title='记录当前项目的变更'
  const html=`<p class="pj-callout">取自「${e(p.title)}」当前项目。保存后固定当时的入口、资料与说明。旧记录不会被改写，外部文件内容不会另存。</p>
   <div class="pj-col"><label class="pj-field">类型<select name="kind">${optionList(['版本','检查点'])}</select></label>${input('title','版本名称或检查点','','!')}</div>`+
   Object.entries(rep).map(([key,label])=>input(key,label,'',key==='change'?'t!':'t')).join('')+
   input('commit','提交编号或链接')+
   `<div class="pj-browse">${input('evidence','验证证据 · 截图、录屏或链接，每行一条','','t')}${act('browse','选文件','folder','', 'data-kind="files" data-field="evidence"')}</div>`
  editor(title,html,async d=>{
   if(!d.change||!d.title)throw Error('请填写名称和改动内容。')
   d.evidence=d.evidence.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(path=>({title:base(path),...(isURL(path)?{url:path}:{path})}))
   version=uid();tab='versions';versionQuery=''
   const item={id:version,created:Date.now(),...d,snapshot:snapshot(p)}
   p.versions.unshift(item);await store('已保存独立快照')
   return show
  },'保存快照')
 }
 function linkEditor(existing,skillOnly=false){
  const current=existing&&p.refs[existing.manual]
  const choices=skillOnly?{skills:'Skill'}:{skills:'技能与工具',docs:'文档',resources:'素材',sites:'资源网站',prompts:'提示词',notes:'便签',url:'手动输入网址',file:'本地文件'}
  const start=current?.type==='resources'&&isSite(find('resources',current.id)||current)?'sites':current?.type||'skills'
  const html=`<label class="pj-field">资料库<select name="type" ${existing?'disabled':''}>${Object.entries(choices).map(([k,name])=>option(k,name,start)).join('')}</select></label>
  <div class="pj-picklist"><label class="pj-field">查找<input type="search" placeholder="名称、用途、标签" class="pj-find"></label>
  <label class="pj-field">选择条目<select name="id" required size="5" ${existing?'disabled':''}></select></label><div class="pj-site" hidden></div></div>
  <div class="pj-path">${browse('path','文件位置或网址',direct(current||{}))}${input('title','显示名称',current?.title)}</div>
  <label class="pj-field">使用状态<select name="use">${optionList(uses,current?.use||(skillOnly?'实际使用':'候选'))}</select></label>
  ${input('reason','选择理由、具体用途或替换原因',current?.reason,'t')}
  <p class="pj-mute">标记「实际使用」后会归入对应类别。其余条目保留在「参考与备选」。原件留在原位置。</p>`
  const form=editor(existing?'编辑引用':'关联资料',html,async d=>{
   const type=current?.type||(d.type==='sites'?'resources':d.type),custom=['file','url'].includes(type)
   const row=current||find(type,d.id)
   if(!custom&&!row)throw Error('请先在相应资料库建立条目。')
   if(custom&&(!d.path||type==='url'&&(!isURL(d.path)||!siteHost(d.path))))throw Error('请补充有效的文件位置或网页地址。')
   const previous=p.refs,updated=p.updated
   if(!current&&!custom&&p.refs?.some(ref=>ref.type===type&&ref.id===row.id))throw Error('已有这条关联，请在项目构成中编辑。')
   const ref={type,id:row?.id||uid(),use:d.use,reason:d.reason,
     title:custom?d.title||base(d.path):type==='notes'?noteTitle(find('notes',row.id))||noteTitle(row):row.title,
    path:custom?(type==='file'?d.path:''):row.path,url:custom?(type==='url'?d.path:''):row.url}
   if(type==='prompts'){ref.version=row.version||1;ref.body=row.body}
   const linked=[]
   if(current?.pendingPath){
    await flush()
    if(!await rpc('checkReference',{project:p.id,ref:current.id,path:ref.path,rev:meta.rev}))throw Error('请检查原件。')
    for(const board of db.flows.filter(f=>f.projectId===p.id))for(const step of board.nodes||[]){
     for(const r of step.refs||[])if(r.type==='file'&&r.id===current.id&&r.pendingPath===current.pendingPath){
      linked.push([r,r.path,r.pendingPath])
      r.path=ref.path;delete r.pendingPath
     }
    }
   }
   p.refs=[...(previous||[])]
   if(existing){
    const entry={...current,...ref}
    delete entry.pendingPath
    p.refs[existing.manual]=entry
   }else p.refs.push(ref)
   p.updated=Date.now();save()
   try{await flush()}catch(ex){
    for(const [r,path,pendingPath] of linked)Object.assign(r,{path,pendingPath})
    p.refs=previous;p.updated=updated;save();throw Error('关联未保存。'+ex.message)
   }
   tab='graph';version='';browseState={key:'',page:0,q:ref.title||''}
   toast('已更新项目关联');return show
  })
  const f=q=>form.querySelector(q)
  const populate=()=>{
   const choice=f('[name=type]').value,type=choice==='sites'?'resources':choice,custom=['file','url'].includes(type)
   const info=f('.pj-site')
   info.hidden=true;info.replaceChildren()
   f('.pj-find').placeholder=choice==='sites'?'查找网站名称、用途、分类或域名':'名称、用途、标签'
   f('[name=id]').disabled=!!existing||custom
   f('.pj-picklist').hidden=custom;f('.pj-path').hidden=!custom;f('[name=id]').required=!custom&&!existing
   f('.pj-path [data-pj=browse]').hidden=type==='url'
   f('.pj-find').hidden=!!existing
   const term=f('.pj-find').value
   if(!custom){
    const rows=current?[current]:(db[type]||[]).filter(r=>(type!=='resources'||isSite(r)===(choice==='sites'))&&(!skillOnly||r.kind==='Skill')&&filter([r.title,r.id,filed(type,r),r.category,r.tags,r.desc,r.usage,r.body,r.url],term))
    f('[name=id]').innerHTML=rows.map(r=>option(r.id,(type==='notes'?noteTitle(current&&find('notes',r.id))||noteTitle(r):r.title||(r.body||'').split('\n')[0])||'未命名',current?.id||rows[0]?.id)).join('')||'<option value="">暂无匹配条目</option>'
    const update=()=>{
     const r=choice==='sites'&&find('resources',f('[name=id]').value)
     info.hidden=!r
     info.innerHTML=r?siteMark(r)+'<div><b>'+e(siteHost(r.url))+' · '+e(filed('resources',r))+'</b><p>'+e(r.desc||'未填写用途')+'</p></div>':''
     if(r)paintMarks(info)
    }
    f('[name=id]').onchange=update;update()
   }
  }
  f('[name=type]').onchange=()=>{f('.pj-find').value='';populate()}
  f('.pj-find').oninput=populate;populate()
 }
 function manage(){
  const dialog=modal('项目管理',`<section class="pj-editor">
    <p>${archive(p)?'恢复后会在进行中显示。':'归档后仍可查阅版本、所有引用和画布。'}</p>
    ${act('archive',archive(p)?'恢复项目':'归档项目','archive')}
    <p>移除项目会一并移除其版本记录。画布会解除关联，资料库和外部文件都保留。</p>
    ${act('delete','移除项目及全部版本','trash-2','pj-danger')}</section>`)
  dialog.querySelector('[data-pj=archive]').onclick=async()=>{
   const was=archive(p)
   p.archived=!was;p.status=was?'进行中':'已归档';await store(was?'已恢复':'已归档')
   closeModal();status='全部';show()
  }
  dialog.querySelector('[data-pj=delete]').onclick=async()=>{
   if(!await confirmBox('「'+p.title+'」和 '+p.versions.length+' 条版本记录将被移除，无法撤销。文件和画布保留。','确认移除项目？'))return
   db.projects.splice(db.projects.indexOf(p),1)
   for(const board of db.flows.filter(f=>f.projectId===id))board.projectId=''
   await store('项目已移除');closeModal();hub()
  }
 }
 view.onclick=async ev=>{
  const b=ev.target.closest('[data-pj]')
  if(b)return perform(b.dataset,b)
 }
 async function perform(d,b){
  const action=d.pj
  try{
   if(action==='play'){
    const player=b.parentElement.querySelector('video')
    const keyboard=b.matches(':focus-visible')
    await player.play()
    if(keyboard&&player.isConnected)player.focus({preventScroll:true})
    return
   }
   if(action==='open')return await openPath(d.path)
   if(action==='hub')return returnToList()
   if(action==='clear'){term='';status='全部';offset=0;return hub()}
   if(action==='filter'){
    if(status===d.key)return
    status=d.key;limit=36;offset=0;hub()
    $('.pj-nav [aria-pressed=true]').focus({preventScroll:true});return
   }
   if(action==='more'){
    const first=limit,y=$('.pj-grid').scrollTop
    limit+=36;cards();$('.pj-grid').scrollTop=y
    view.querySelectorAll('.pj-tile')[first]?.focus({preventScroll:true});return
   }
   if(action==='new')return editProject()
   if(action==='project'){
    offset=$('.pj-grid').scrollTop;id=d.id;trigger=d.start
    browseState={key:'',page:0,q:''};tab=d.start||'overview';version=d.version||'';versionQuery=''
    remember('projects',id);show();revealPanel($('.pj-space'))
    if(d.start==='versions'&&!d.version&&p&&!p.versions.length)versionEditor()
    return
   }
   if(!p)return
   if(action==='add-files'&&!v){
    const files=await pick('files')
    if(!files.length||!view.isConnected)return
    const key=path=>path.replaceAll('/','\\').toLowerCase()
    p.archiveFiles??=[]
    const seen=new Set(p.archiveFiles.map(f=>key(f.path)))
    let count=0
    for(const path of files)if(!seen.has(key(path))){p.archiveFiles.push({title:base(path),path});seen.add(key(path));count++}
    if(!count)return toast('已关联所选文件')
    await store('新增 '+count+' 个档案索引');browseState={key:'archive',page:0,q:''};return show()
   }
   if(action==='copy-brief'&&!v){await flush();return copy(projectBrief(p))}
   if(action==='manage'&&!v)return manage()
   if(action==='edit'&&!v)return editProject(p)
   if(action==='tab'){
    if(tab===d.key)return
    if(tab==='versions'){version=''}
    tab=d.key;show()
    revealPanel($('.pj-space'))
    $('.pj-nav [aria-pressed=true]').focus({preventScroll:true});return
   }
   if(action==='current'){tab='overview';version='';return show()}
   if(action==='version-new')return versionEditor()
   if(action==='version'){version=d.id;show();$('.pj-when[aria-pressed=true]')?.focus({preventScroll:true});return}
   if(action==='copy-commit')return await copy(v.commit)
   if(action==='start-step'&&!v)return go('flows',{id:db.flows.find(b=>b.projectId===id)?.id,nodeId:d.node})
   if(action==='graph'){tab='graph';browseState={key:d.cat||'',page:0,q:''};return show()}
   if(action==='flows'){
    const b=db.flows.find(b=>b.projectId===id)
    return go('flows',b?{id:b.id}:{projectId:id,create:true})
   }
   if(action==='board'){
    const board=db.flows.find(b=>b.id===d.id||b.sections?.some(s=>s.id===d.id))
    return board?go('flows',{id:board.id,sectionId:v?d.phase||d.id:''}):toast('画布已移除。')
   }
   const r=s.refs[d.i]
   if(action==='source'&&r)return go(r.type,{id:r.id})
   if(action==='copy'&&r)return await copy(r.body||r.source)
   if(action==='link'&&!v)return linkEditor(null,d.cat==='skill')
   if(action==='ref-edit'&&!v)return linkEditor(r)
   if(action==='ref-detach'&&!v&&await confirmBox('仅解除项目当前的直接引用。画布中使用的条目、旧版本和原件都保留。','解除引用？')){
    p.refs.splice(r.manual,1);await store('已解除直接引用');show()
   }
  }catch(ex){toast(ex.message||String(ex))}
 }
 view.addEventListener('error',ev=>{
  if(!ev.target.matches('.pj-stage img,.pj-stage video'))return
  const panel=ev.target.parentElement
  if(!panel)return
  if(ev.target.poster){
   const still=new Image();still.alt='演示暂不可用 · 项目封面';still.src=ev.target.poster
   panel.replaceChildren(still)
   const msg=document.createElement('span')
   msg.textContent='演示无法播放，已显示封面';msg.className='pj-fallback'
   panel.append(msg);return
  }
  panel.innerHTML='<span class="pj-mute">暂时无法预览，请检查文件位置或格式。</span>'
 },true)
 root.addEventListener('leaving',()=>{
  pauseMedia()
  for(const pane of view.querySelectorAll('.pj-space,.pc-results,.pj-grid,.pj-report,.pj-dates'))pane.dataset.returnY=pane.scrollTop
 })
 root.addEventListener('returning',()=>{
  const positions=[...view.querySelectorAll('[data-return-y]')].map(el=>[el.className,el.dataset.returnY])
  show()
  for(const [key,n] of positions){const el=view.getElementsByClassName(key)[0];if(el)el.scrollTop=+n}
 })
 if(id&&find('projects',id))remember('projects',id)
 show()
}

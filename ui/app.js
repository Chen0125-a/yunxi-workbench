import {db,meta,save,flush,go,back,applyTheme,closeModal,shut,rpc,routes,icon,esc,toast} from './core.js'
import {initial} from './seed.js'
import {prepareSky} from './sky.js'
import {renderHome} from './home.js'
import {renderNotes} from './notes.js'
import {renderFlows} from './flows.js'
import {renderLibrary} from './library.js'
import {renderStudio} from './skill-studio.js'
import {initStudio} from './skill-scenes.js'
import {renderProjects} from './projects.js'
import {renderSettings,renderObsidian} from './settings.js'

import './feedback.js'
const $=x=>document.getElementById(x), renderers={notes:renderNotes,projects:renderProjects,flows:renderFlows,obsidian:renderObsidian,settings:renderSettings}
let active,trail=[],homeReturn
const button=(id,title,ic,other='')=>`<button id="${id}" title="${title}" aria-label="${title}" class="iconbtn ${other}">${icon(ic,other?14:18)}</button>`
$('bar').innerHTML=`<div id="brand"><svg viewBox="0 0 50 50"><defs><linearGradient id="river" x1=".16" x2=".82" y2="1"><stop stop-color="#5debff"/><stop offset=".4" stop-color="#198cff"/><stop offset="1" stop-color="#2850d9"/></linearGradient></defs><g fill="url(#river)" transform="rotate(-16 25 25)"><path d="M3 26 Q6 2 30 7Q41 9 44 19Q35 8 22 21Q8 36 3 26"/><path d="M6 32Q12 37 23 26Q34 14 43 21Q49 28 38 39Q25 50 10 39Q23 44 33 31Q23 39 12 37Q8 36 6 32"/></g></svg>云汐<span>个人工作台</span></div>
<div id="crumb">${button('prev','返回上一步 · Alt + ←','arrow-left')}${button('home','回到首页 · Alt + Home','orbit')}<button id="sections"></button></div>
<div class="spacing"></div>
<button id="jump">${icon('search',16)} 搜索工作台 <kbd>Ctrl K</kbd></button>
${button('fold','收起速记和最近打开','panel-right')}${button('config','设置','settings')}
<span class="sep"></span>${button('winmin','最小化','minus','window')}${button('winmax','最大化或还原','square','window')}${button('winclose','关闭','x','window')}`
for(const o of ['min','max','close'])$('win'+o).onclick=()=>o==='close'?shut():rpc(o)
$('bar').onmousedown=e=>{if(e.button===0&&!e.target.closest('button'))rpc('drag')}
$('bar').ondblclick=e=>{if(!e.target.closest('button'))rpc('max')}
$('home').onclick=()=>go('home')
$('prev').onclick=back;$('config').onclick=()=>go('settings')
async function pendingCount(){
 if(document.hidden||!active||active.type==='settings')return
 try{
  const {count}=await rpc('mcpStatus',{countOnly:true})
  const b=$('config')
  b.classList.toggle('has-pending',count>0)
  b.ariaLabel=b.title=count?'设置 · '+count+' 条待审建议':'设置'
 }catch{} // Opening the settings page surfaces any service errors.
}
setInterval(pendingCount,30000)

$('fault').querySelector('button').onclick=()=>active?flush().catch(()=>{}):location.reload()

const menu=document.createElement('div')
menu.id='menu';menu.popover='auto';menu.setAttribute('role','menu')
menu.setAttribute('aria-label','切换功能区')
document.body.append(menu)
const sections=$('sections')
sections.setAttribute('aria-haspopup','menu')
sections.setAttribute('aria-controls','menu')
sections.setAttribute('aria-expanded','false')
menu.ontoggle=()=>sections.setAttribute('aria-expanded',String(menu.matches(':popover-open')))
function hideMenu(){if(menu.matches(':popover-open'))menu.hidePopover()}
function pop(){
 if(menu.matches(':popover-open'))return hideMenu()
 menu.innerHTML=Object.entries(routes).slice(0,8).filter(([k])=>k!==active.type).map(([k,[txt,sym]])=>`<button role="menuitem" data-route="${k}">${icon(sym,17)} ${txt}</button>`).join('')
 menu.showPopover()
 const b=sections.getBoundingClientRect()
 menu.style.left=Math.min(innerWidth-menu.offsetWidth-15,b.left)+'px'
 menu.style.top=b.bottom+6+'px'
 menu.querySelector('button').focus({preventScroll:true})
}
menu.onclick=e=>{const k=e.target.closest('[data-route]')?.dataset.route;if(k){hideMenu();sections.focus();go(k)}}
menu.onkeydown=e=>{
 const opts=[...menu.querySelectorAll('button')],i=opts.indexOf(document.activeElement)
 if(e.key==='Escape'){e.preventDefault();hideMenu();sections.focus();return}
 const move={ArrowUp:i-1,ArrowDown:i+1,Home:0,End:opts.length-1}
 if(Object.hasOwn(move,e.key)){e.preventDefault();opts[(move[e.key]+opts.length)%opts.length].focus()}
 if(e.key==='Tab'){hideMenu();sections.focus()}
}
let expandedOnPress=false
sections.onpointerdown=()=>{expandedOnPress=menu.matches(':popover-open')}
sections.onclick=e=>{if(!e.detail||!expandedOnPress)pop();expandedOnPress=false}
sections.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();pop()}}
window.addEventListener('resize',hideMenu)

import {syncStar,photoEditor} from './photo.js'
function capture(a){
 const he=document.activeElement
 const field=a.root.contains(he)?he:a.focused
 a.returnTo=field
 a.selection=field&&typeof field.selectionStart==='number'?[field.selectionStart,field.selectionEnd]:null
 a.pos=[...a.scrolls].filter(([el])=>a.root.contains(el)).map(([el])=>[el,el.scrollLeft,el.scrollTop])
}
function restore(a){
 if(a!==active||!a.root.isConnected)return
 const to=a.returnTo
 if(to?.isConnected&&!to.disabled&&to.getClientRects().length){
  to.focus({preventScroll:true})
  if(a.selection&&to.setSelectionRange)to.setSelectionRange(...a.selection)
 }
 for(const [el,x,y] of a.pos||[])if(el.isConnected)el.scrollTo(x,y)
}
function header(){
 const home=active.type==='home'
 $('brand').hidden=!home;$('crumb').hidden=home
 $('fold').hidden=!home;$('config').hidden=active.type==='settings'
 $('home').hidden=!active.depth&&!trail.length&&!active.arg.id&&!active.arg.templateId&&!active.arg.noteId
 const target=active.depth?null:trail.at(-1)
 $('prev').ariaLabel=$('prev').title=active.originSearch&&!active.depth?'返回搜索结果 · Alt + ←':target?'返回'+routes[target.type][0]+' · Alt + ←':active.depth?'返回列表 · Alt + ←':'返回首页 · Alt + ←'
 if(!home)sections.innerHTML=routes[active.type][0]+icon('chevron-down',14)
 $('view').setAttribute('aria-labelledby',home?'brand':'sections')
}
function show(type,arg={},replace=false,record=null){
 if(document.querySelector('.yn-confirm[open]')||!db.settings||!['home',...Object.keys(routes)].includes(type))return false
 const prev=active
 const preview=type==='home'&&arg.wallpaper&&prev?.type==='settings'
 if(prev&&prev.type===type&&!record&&type==='home'&&!arg.wallpaper)return false
 if(prev&&!prev.root.dispatchEvent(new CustomEvent('beforeleave',{cancelable:true,detail:{type,arg}})))return false
 hideMenu();closeModal()
 if(prev){
  capture(prev)
  if(prev.type==='home'&&!prev.arg.wallpaper){
   const el=prev.returnTo
   // Opening a completed scratch note clears its slot. Do not resurrect its floating editor.
   homeReturn=type==='notes'&&arg.fromScratch?null:{...prev.rememberLayout?.(),area:el?.dataset.open,
    recent:el?.matches('.hist')?{kind:el.dataset.kind,key:el.dataset.key,keyboard:el.matches(':focus-visible')}:null,
    scratch:el?.matches('.scratch textarea'),id:db.settings.scratchId,selection:prev.selection}
  }
  prev.root.dispatchEvent(new Event('leaving'))
  prev.root.querySelectorAll('video,audio').forEach(v=>v.pause())
  if(!replace&&prev.type!=='home'&&type!=='home'){trail.push(prev);if(trail.length>14)trail.shift()}
 }
 if(type==='home'&&!preview)trail=[]
 const a=active=record||{type,arg,root:document.createElement('main'),scrolls:new Map()}
 document.body.dataset.page=type
 header()
 if(type==='home'||prev?.type==='settings')pendingCount()
 if(!record){
  a.root.addEventListener('scroll',ev=>{if(a.scrolls.size>36)a.scrolls.delete(a.scrolls.keys().next().value);a.scrolls.set(ev.target,true)},true)
  a.root.addEventListener('focusin',e=>a.focused=e.target)
  a.root.addEventListener('depth',e=>{a.depth=e.detail;if(a===active)header()})
 }
 a.root.id='main'
 a.root.setAttribute('aria-label',routes[type]?.[0]||'首页')
 $('view').replaceChildren(a.root)
 if(record){
  a.root.dispatchEvent(new Event('returning'))
  restore(a)
 }else{
  try{
   if(type==='home')a.rememberLayout=renderHome(a.root,arg,preview?null:homeReturn)
   else if(type==='skills'&&!arg.manage)renderStudio(a.root,arg)
   else if(renderers[type])renderers[type](a.root,arg)
   else renderLibrary(a.root,type,arg)
  }
  catch(e){a.root.innerHTML='<div class="empty">打开失败 · '+esc(e.message)+'</div>';throw e}
 }
 // A wallpaper preview uses the real scene, but does not end the current task.
 if(preview){
  if(db.settings.homeView==='map')photoEditor(a.root)
  const editor=document.querySelector('#wall-editor[open],#photo-editor[open]')
  if(!editor)show('settings',prev.arg,true,prev)
  else editor.addEventListener('wallend',e=>{
   if(a!==active)return
   if(e.detail&&!trail.length&&!prev.originSearch){a.arg.wallpaper=false;homeReturn=null;return}
   if(show('settings',prev.arg,true,prev)){
    prev.root.querySelector('[data-st=wallpaper],[data-st=star-photo]')?.focus({preventScroll:true})
   }
  },{once:true})
 }else if(type==='home'&&homeReturn){
  const {area,recent,scratch,id,selection,editorScroll}=homeReturn
  homeReturn=null
  if(area)a.root.querySelector('[data-open="'+CSS.escape(area)+'"]')?.focus({preventScroll:true})
  if(recent&&!db.settings.fold){
   const row=a.root.querySelector('.hist[data-kind="'+CSS.escape(recent.kind)+'"][data-key="'+CSS.escape(recent.key)+'"]')
   if(row){
    const list=row.parentElement.getBoundingClientRect(),box=row.getBoundingClientRect()
    if(recent.keyboard||box.bottom>list.top&&box.top<list.bottom)row.focus({preventScroll:true})
    if(recent.keyboard)row.scrollIntoView({block:'nearest'})
   }
  }
  if(!db.settings.fold&&db.settings.scratchId===id){
   const input=a.root.querySelector('.scratch textarea')
   if(scratch){
    input.focus({preventScroll:true})
    if(selection)input.setSelectionRange(...selection)
   }
   input.scrollTop=editorScroll||0
  }
 }
 return true
}
document.addEventListener('invalidate',()=>{trail=[];header()})
// The old view is a snapshot only. The next view is live from its first frame.
// Never change the outgoing DOM to start a reveal, or reapply a CSS animation at cleanup.
let flight=null,reveal=null,serial=0
function interrupt(){
 ++serial
 const prev=flight
 flight=null
 document.documentElement.classList.remove('capturing')
 prev?.skipTransition()
 reveal?.cancel();reveal=null
}
function glide(run,backwards=false,instant=false,local=false){
 interrupt()
 const html=document.documentElement,n=serial,before=active
 const animate=!instant&&html.dataset.motion==='on'&&!document.hidden&&
   !document.querySelector('dialog[open]')&&!before?.originSearch
 function swap(){
  if(n!==serial)return
  html.classList.remove('capturing')
  run()
  if(before===active&&n===serial)flight?.skipTransition()
  if(n!==serial||!animate||before===active||!active||html.dataset.motion!=='on'||document.querySelector('dialog[open]'))return
  const next=reveal=active.root.animate([{opacity:local ? .58 : .12},{opacity:1}],{
   duration:local?155:backwards?190:215,easing:'cubic-bezier(.24,.56,.24,1)'
  })
  const release=()=>{if(reveal===next)reveal=null}
  next.finished.then(release,release)
 }
 // Dialogs and hotkeys rely on immediate focus. Same-area editors also open synchronously.
 if(!animate||local||!document.startViewTransition){swap();return}
 html.classList.add('capturing')
 const current=flight=document.startViewTransition(swap)
 current.ready.catch(()=>{})
 const done=()=>{if(current===flight){flight=null;html.classList.remove('capturing')}}
 current.finished.then(done,done)
}
document.addEventListener('theme',()=>{
 if(document.documentElement.dataset.motion==='off'){
  flight?.skipTransition();reveal?.cancel()
 }
})
document.addEventListener('page',({detail:d})=>{
 if(d.type==='home'&&!d.arg.wallpaper&&active?.type==='home'){
  if(document.documentElement.classList.contains('capturing'))interrupt()
  return
 }
 const last=trail.at(-1)
 if(d.type==='flows'&&d.arg.attach&&last?.type==='flows'){
   interrupt();trail.pop();Object.assign(last.arg,d.arg);if(!show('flows',last.arg,true,last))trail.push(last);return
 }
 glide(()=>show(d.type,d.arg),d.type==='home',d.arg.wallpaper||d.arg.pickFor||d.arg.create||d.arg.noteId||!!active?.searching,d.type===active?.type)
})
document.addEventListener('goback',()=>{
 if(active?.type==='home'&&!active.arg.wallpaper){
  if(document.documentElement.classList.contains('capturing'))interrupt()
  return
 }
 if(!active||document.querySelector('.yn-confirm[open]'))return
 if(!active.root.dispatchEvent(new CustomEvent('beforeback',{cancelable:true,detail:{previous:!!trail.length,search:!!active.originSearch}})))return
 glide(()=>{
 const r=trail.pop(),returnSearch=active.originSearch
 if(r){if(!show(r.type,r.arg,true,r)){trail.push(r);return}}
 else if(!show('home'))return
 if(returnSearch)search(returnSearch)
 },true)
})
import {openFinder} from './finder.js'
function search(state){
 if(!active||document.querySelector('dialog[open]'))return
 hideMenu()
 openFinder(state,(type,arg,context)=>{
  const prev=active
  if(type===active.type&&!arg.id&&!arg.templateId)return
  prev.searching=true
  try{go(type,arg)}finally{delete prev.searching}
  if(prev!==active){active.originSearch=context;header()}
 })
}
$('jump').onclick=()=>search()
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.defaultPrevented||document.querySelector('dialog[open]')||!active)return
 const k=e.key.toLowerCase()
 if(e.ctrlKey&&!e.altKey&&!e.shiftKey&&['k','n','s'].includes(k)){
  e.preventDefault();if(e.repeat)return
  if(k==='k')search()
  else if(k==='n'){
   hideMenu()
   if(['notes','home'].includes(active.type))active.root.dispatchEvent(new Event('newnote'))
   else go('notes',{create:true})
  }else flush().then(()=>toast('已保存到本机')).catch(()=>{})
 }
 if(e.altKey&&['arrowleft','home'].includes(k)){e.preventDefault();if(!e.repeat)k==='home'?go('home'):back()}
})
document.addEventListener('auxclick',e=>{if(e.button===3&&!document.querySelector('dialog[open]')){e.preventDefault();back()}})
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush().catch(()=>{})})
import {initAtlas} from './atlas.js'
import {initScenes} from './flow-kit.js'
import {initShelves} from './shelves.js'
async function boot(){
 const opening=window.yunxiOpening
 delete window.yunxiOpening
 if(opening)prepareSky()
 const res=opening?await opening:null
 if(res?.error)throw Error(res.error)
 const {state,...m}=opening?res.result:await rpc('load');Object.assign(meta,m);Object.assign(db,state||initial())
 let normalize=initShelves()
 if(initStudio(db))normalize=true
 if(initAtlas(db))normalize=true
 if(initScenes(db))normalize=true
 if(db.settings.scratchId){db.settings.scratchId='';normalize=true}
 if(!['map','alpine'].includes(db.settings.homeView)){db.settings.homeView='map';normalize=true}
 if(!state||normalize){save();await flush()}
 applyTheme();syncStar();show(window.yunxiInitialRoute==='projects'?'projects':'home')
 if(!db.settings.fold)document.querySelector('.scratch textarea')?.focus({preventScroll:true})
 if(m.knowledgeError)toast(m.knowledgeError)
}
boot().catch(e=>{$('view').innerHTML='<div class="startup">启动失败 · '+esc(e.message)+'</div>'}).finally(()=>{
 // Wait for a painted view. A hidden tray launch cannot count on animation frames.
 let done=false
 function present(){
  if(done)return
  done=true
  window.chrome?.webview?.postMessage({op:'firstView'})
  if(active&&document.documentElement.dataset.motion==='on'&&!document.hidden){
   active.root.animate([{opacity:.78},{opacity:1}],{duration:155,easing:'ease-out'})
  }
 }
 if(document.hidden)present()
 else {requestAnimationFrame(()=>requestAnimationFrame(present));setTimeout(present,350)}
})

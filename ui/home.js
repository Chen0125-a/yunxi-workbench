import {siteMark,paintMarks} from './site-browser.js'
import {isSite} from './resource-folders.js'
import {initBackdrop} from './wallpaper.js'
import {pasteImages} from './paste.js'
import {routes,icon,db,go,save,saveState,remember,uid,esc,label,toast,rpc} from './core.js'
import {initSky} from './sky.js'
import {bindSheet} from './sheet.js'
const stations=['notes','flows','projects','obsidian','docs','skills','resources','prompts']
const colors=[['#ffbf53','#f08023'],['#4fcaff','#2362ef'],['#8d9aff','#5353d9'],['#bd96fa','#7651cc'],['#45d6ce','#008bad'],['#56a2ff','#2d63db'],['#f88aa7','#dd4e7b'],['#6edcbe','#159674']]
const topics=[
 [[1],'把选中的便签带入工作流，保留原文与附件。'],
 [[0,2,5,6,7],'从便签开始，挑选技能、素材和模板，再把画布关联到项目。'],
 [[1,5,6,7],'项目串起画布和采用的资料，版本保留当时的选择。'],
 [[], 'AI 记忆库独立保管，仅在这里打开或备份。'],
 [[1],'文档保留原格式，可以在工作流中引用。'],
 [[1,2],'按场景查找工具，实际采用后再计入项目。'],
 [[1,2],'同一份素材可以用于多个项目，参考和采用分开记录。'],
 [[1,2],'工作流只挑模板，项目内改稿不影响原文。']]
const glyph=['11111101101110111111','010110010010010111','111001001111100100111','111001001111001001111','101101101111001001001','111100100111001001111','111100100111101101111','111001001010010010010','111101101111101101111','111101101111001001111']
glyph[0]='111101101101101101111';glyph[1]='010110010010010010111'
function clock(el){
 const now=new Date(),s=now.toTimeString().slice(0,5)
 if(el.dataset.time===s)return
 el.dataset.time=s
 let marks=''
 Array.from(s).forEach((ch,j)=>{
 const a=ch===':'?'000000010000010000000':glyph[ch]
 for(let q=0;q<21;q++)if(a[q]==='1')marks+=`<circle cx="${2+j*18+4*(q%3)}" cy="${2+4*Math.floor(q/3)}" r="1.45"/>`
 })
 el.innerHTML=`<div>${now.getMonth()+1}月${now.getDate()}日<span>星期${'日一二三四五六'[now.getDay()]}</span></div><svg role="img" aria-label="${s}" viewBox="0 0 85 28" width="94" fill="currentColor">${marks}</svg>`
}
function waves(){
 return `<svg class="seawash" preserveAspectRatio="none" viewBox="0 0 1500 450" aria-hidden="true"><defs><linearGradient id="waveink" x1="0" y1=".4" x2="1" y2=".2"><stop stop-color="currentColor" stop-opacity=".45"/><stop offset=".29" stop-color="currentColor" stop-opacity=".88"/><stop offset=".68" stop-color="currentColor" stop-opacity=".56"/><stop offset="1" stop-color="currentColor" stop-opacity=".24"/></linearGradient></defs>${[0,1].map(q=>`<g fill="none" stroke="url(#waveink)" stroke-width="1.06" class="wash-${q}">${Array.from({length:64},(_,i)=>`<path d="M -30 ${q?150+i*2:34+i*4} C 290 ${q?54+i*3.7:374+i*1.3} 572 ${q?514-i*.3:334-i*2.9} 926 ${q?290-i*1.1:194-i*.48} S 1400 ${q?120+i*.6:-53+i*2.7} 1550 ${q?230+i*.75:120+i*4}"/>`).join('')}</g>`).join('')}</svg>`
}
const plane=`<svg viewBox="0 0 125 113" fill="none" class="fold-paper"><defs><linearGradient id="pt"><stop stop-color="white"/><stop offset="1" stop-color="#70baff"/></linearGradient><linearGradient id="pc" x2=".8" y2="1"><stop stop-color="#1d85ef"/><stop offset="1" stop-color="#f2fcff"/></linearGradient></defs><path d="M4 37L116 7 76 102 48 64Z" fill="url(#pt)" stroke="white"/><path d="M48 64L116 7 73 89 41 90Z" fill="#3376db"/><path d="M6 37L116 7 47 58Z" fill="url(#pt)" stroke="#fff"/><path d="M41 90L47 58 116 7 55 68Z" fill="url(#pc)"/><path d="M54 68L116 7 76 102Z" fill="url(#pt)" stroke="white"/></svg>`
const badge=i=>`<i class="orb-icon" style="--a:${colors[i][0]};--b:${colors[i][1]}">${icon(routes[stations[i]][1],21)}</i>`
function when(time){
 const mins=Math.floor((Date.now()-time)/60000)
 if(mins<1)return '刚刚';if(mins<60)return mins+' 分钟前';if(mins<1440)return Math.floor(mins/60)+' 小时前'
 const d=new Date(time);return d.getMonth()+1+'月'+d.getDate()+'日'
}
function aside(panel){
 const input=panel.querySelector('textarea'),jump=panel.querySelector('.to-pad'),msg=panel.querySelector('.instant-state')
 let seq=0,disposed=false,composing=false,note=db.notes.find(n=>n.id===db.settings.scratchId)
 input.value=note?.body||''
 function sync(){
  msg.disabled=!note?.refs?.length
  msg.title=note?.refs?.length?'在便签中查看附件':''
  msg.hidden=!note
  msg.textContent=!note?'':saveState()==='error'?'尚未保存':saveState()==='pending'?'保存中…':note.refs?.length?'已保存 · '+note.refs.length+' 个附件':'已保存'
  input.parentElement.classList.toggle('hasText',!!input.value)
 }
 sync()
 function recent(){
 const list=(db.recent||[]).filter(x=>!(x.type==='notes'&&x.id===note?.id)&&routes[x.type]).map(x=>({...x,rec:db[x.type]?.find(o=>o.id===x.id)})).filter(x=>x.rec)
 const box=panel.querySelector('.last')
 const row=(item,first)=>{
  const site=item.type==='resources'&&isSite(item.rec),name=label(item.rec)
  const mark=site?siteMark(item.rec):'<i>'+icon(routes[item.type][1],first?19:16)+'</i>'
  return `<button data-key="${esc(item.id)}" data-kind="${item.type}" class="hist ${first?'first':''}"${site?' title="'+esc(item.rec.desc||name)+'"':''}>${mark}<span><b>${esc(name)}</b><small>${site?'资源网站':routes[item.type][0]} · ${when(item.time)}</small></span>${icon('chevron-right',15)}</button>`
 }
 const html=list.length?`<h3>继续上次</h3>${row(list[0],true)}${list.length>1?'<h3 class="recent-title">最近打开</h3>'+list.slice(1,11).map(x=>row(x,false)).join(''):''}`:`<h3>最近打开</h3><p class="virgin">打开过的便签、画布和资料会留在这里。</p>`
 if(box.rendered!==html){
  const old=box.contains(document.activeElement)?document.activeElement.dataset:null
  const y=box.scrollTop
  box.rendered=html;box.innerHTML=html
  if(box.querySelector('[data-mark]'))paintMarks(box)
  if(old)[...box.querySelectorAll('.hist')].find(b=>b.dataset.key===old.key&&b.dataset.kind===old.kind)?.focus({preventScroll:true})
  box.scrollTop=y
 }
 box.onclick=e=>{
 const b=e.target.closest('[data-kind]');if(!b)return
 go(b.dataset.kind,{id:b.dataset.key})
 }
 }
 recent()
 function compose(force=false){
 if(!note&&!input.value.trim()&&!force)return
 if(!note){
 const t=Date.now()
 note={id:uid(),title:'',body:'',created:t,updated:t,refs:[]}
 db.notes.unshift(note);db.settings.scratchId=note.id;db.settings.noteOrder=[note.id,...(db.settings.noteOrder||[])]
 }
 note.body=input.value;note.updated=Date.now();remember('notes',note.id)
 sync()
 }
 input.addEventListener('compositionstart',()=>{composing=true})
 input.addEventListener('compositionend',()=>{composing=false;compose()})
 input.oninput=e=>{if(!e.isComposing&&!composing)compose()}
 input.title='可粘贴截图，按 Ctrl + Enter 在便签中查看'
 input.addEventListener('paste',async e=>{
  const before=note,ticket=seq
  const refs=await pasteImages(e)
  if(!refs.length)return
  if(refs.warning)toast(refs.warning)
  const same=ticket===seq&&!disposed
  let target=before
  if(!target&&same){if(!note)compose(true);target=note}
  if(!target){
   const t=Date.now()
   target={id:uid(),title:'',body:'',created:t,updated:t,refs:[]}
   db.notes.unshift(target);db.settings.noteOrder=[target.id,...(db.settings.noteOrder||[])]
  }
  if(!db.notes.includes(target)){toast('原便签已移除，图片未关联。');return}
  target.refs??=[]
  for(const r of refs)if(!target.refs.some(o=>o.path===r.path))target.refs.push(r)
  if(!target.title&&!target.body.trim())target.title=refs[0].title
  target.updated=Date.now()
  if(same)msg.textContent='正在保存…'
  else toast('图片已附到原速记')
  remember('notes',target.id)
 })
 const done=()=>{sync();recent()},fail=()=>msg.textContent='尚未保存'
 document.addEventListener('saved',done);document.addEventListener('saveerror',fail)
 panel.querySelector('.fresh').onclick=()=>{seq++;if(note){db.settings.scratchId='';save();note=null;input.value='';sync();recent()}input.focus()}
 jump.onclick=()=>{const selection=[input.selectionStart,input.selectionEnd];if(note){db.settings.scratchId='';save()}go('notes',note?{id:note.id,selection,fromScratch:true}:{create:true})}
 msg.onclick=()=>jump.click()
 input.onkeydown=e=>{if(e.ctrlKey&&e.key==='Enter'&&!e.isComposing&&!composing){e.preventDefault();jump.click()}}
 return ()=>{disposed=true;document.removeEventListener('saved',done);document.removeEventListener('saveerror',fail)}
}
export function renderHome(root,arg={},resume=null){
 const alpine=db.settings.homeView==='alpine'
 try{localStorage.setItem('lastHomeScene',alpine?'alpine':'map')}catch{}
 const layout=alpine?'alpine':'map'
 const order=[0,1,2,4,5,6,7,3]
 const card=(k,i)=>`<button class="station st-open" data-index="${i}" data-open="${k}">${badge(i)}<span>${routes[k][0]}<small>${routes[k][2]}</small></span></button>`
 const gal=()=>`<div id="galaxy"><div class="sky-body"><div class="mist"></div><canvas id="ball" aria-hidden="true"></canvas><canvas id="rays" aria-hidden="true"></canvas><button type="button" class="sky-hit" aria-expanded="true" aria-controls="home-doors" aria-describedby="globe-help"></button></div><div id="home-doors">${stations.map(card).join("")}</div></div><div id="legend"><span></span><span class="globe-hint" id="globe-help"></span></div>`
 const lake=()=>`<div id="gallery"><canvas id="scene-canvas" aria-hidden="true"></canvas>
  <div class="land-clock"></div><div class="scene-nav">${order.map(i=>`<button data-door="${i}" data-open="${stations[i]}">${badge(i)}<span>${routes[stations[i]][0]}</span></button>`).join('')}</div><div class="scene-hint"></div></div>`
 root.dataset.scene=layout
 root.innerHTML=`${alpine?'':'<div class="sky-glow"></div><div class="sea-limit">'+waves()+'</div>'}
 <div id="dashboard" data-scene="${layout}" class="${db.settings.fold?'wide':''}">
 <nav id="chart" aria-label="工作台">${alpine?lake():gal()}</nav>
 <aside id="overview"><div class="mytime"></div>
 <div class="scratch"><div class="row"><button class="to-pad" title="在便签中展开 · Ctrl + Enter">${icon('pen-line',17)}速记 ${icon('arrow-up-right',15)}</button>
 <button class="fresh iconbtn" title="另写一条 · Ctrl + N" aria-label="另写一条">${icon('plus',18)}</button></div>
 <textarea aria-label="随手记" spellcheck="false" placeholder="写下此刻的想法…"></textarea>${plane}<button class="instant-state" disabled></button></div>
 <div class="last"></div></aside></div>`
 const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)],desk=$('#dashboard')
 const art=alpine?initBackdrop($('#gallery')):initSky($('#galaxy'),all('.station'),colors,resume?.phase)
 const hint=$(alpine?'.scene-hint':'#legend span')
 let selected=-1
 function select(i){
  if(i===selected)return
  selected=i
  if(!alpine){
   const which=i<0?[]:[i,...topics[i][0]]
   art.select(which)
   $('#galaxy').classList.toggle('looking',i>=0)
   all('.station').forEach((b,k)=>{
    b.classList.toggle('linked',which.includes(k));b.classList.toggle('chosen',k===i)
   })
  }
  if(i>=0)hint.textContent=topics[i][1]
  hint.classList.toggle('hint-on',i>=0)
 }
 all('[data-open]').forEach(b=>{
  const i=stations.indexOf(b.dataset.open)
  b.onclick=()=>go(b.dataset.open)
  b.onpointerenter=()=>select(i)
  b.onpointerleave=()=>select(-1)
  b.onfocus=()=>{if(b.matches(':focus-visible'))select(i)}
  b.onblur=()=>select(-1)
 })
 function updateClock(){
  const el=$('.land-clock')
  if(!el||el.dataset.minute===String(Math.floor(Date.now()/60000)))return
  el.dataset.minute=String(Math.floor(Date.now()/60000))
  const d=new Date()
  el.innerHTML='<div>'+d.toTimeString().slice(0,5)+'</div><span>'+d.getFullYear()+' 年 '+(d.getMonth()+1)+' 月 '+d.getDate()+' 日　星期'+'日一二三四五六'[d.getDay()]+'</span>'
 }
 const sheet=alpine?null:bindSheet(desk,art.globe)
 const fold=document.getElementById('fold')
 function mark(){
  fold.setAttribute('aria-expanded',String(!db.settings.fold))
  fold.ariaLabel=fold.title=db.settings.fold?'展开速记和最近打开':'收起速记和最近打开'
 }
 mark()
 let moving=[]
 fold.onclick=()=>{
  sheet?.reset()
  for(const anim of moving)anim.cancel()
  moving=[]
  const chart=$('#chart'),side=$('#overview')
  const before=chart.offsetWidth
  db.settings.fold=desk.classList.toggle('wide')
  mark();save();art.size()
  if(document.documentElement.dataset.motion==='on'){
   const delta=(before-chart.offsetWidth)/2
   const timing={duration:315,easing:'cubic-bezier(.2,.76,.19,1)'}
   moving.push(chart.animate([{translate:delta+'px 0',opacity:.76},{translate:'none',opacity:1}],timing))
   if(!db.settings.fold) moving.push(side.animate([{opacity:0,translate:'24px 0'},{opacity:1,translate:'none'}],timing))
  }
  if(!db.settings.fold)$('.scratch textarea').focus({preventScroll:true})
 }
 const myClock=$('.mytime'),syncTime=()=>{clock(myClock);updateClock()}
 syncTime()
 const tick=setInterval(syncTime,5000)
 const clean=aside($('#overview'))
 if(resume){
  if(!db.settings.fold)sheet?.resume(resume.sheet)
  art.globe?.resume(resume.orbit)
  $('.last').scrollTop=resume.lastScroll
 }
 root.addEventListener('newnote',()=>{if(db.settings.fold)fold.click();$('.fresh').click()})
 root.addEventListener('leaving',()=>{clearInterval(tick);fold.onclick=null;sheet?.dispose();art.stop();clean()},{once:true})
 if(alpine&&arg.wallpaper)art.open()
 // Keep only transient geometry, never a second copy of the note or a detached page.
 return ()=>({lastScroll:$('.last').scrollTop,editorScroll:$('.scratch textarea').scrollTop,
  sheet:sheet?.snapshot(),orbit:art.globe?.snapshot(),phase:art.phase})
}

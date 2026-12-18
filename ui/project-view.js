import {siteMark,paintMarks} from './site-browser.js'
import {siteHost} from './resource-folders.js'
import {categories,mediaKind,ext,where,clean,skillName,classify} from './project-parts.js'
import {icon,mediaURL,modal,closeModal,go,copy,openPath} from './core.js'
const e=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const cut=(s,n=94)=>String(s||'').length>n?s.slice(0,n-1)+'…':s||''
const cat=k=>categories[k][0]
const domain=r=>r?.url&&!r.path&&classify(r)==='site'?siteHost(r.url):''
const info=(o)=>o.r?.pendingPath?'原件待补':o.group==='other'?o.r.use:o.group==='tech'?o.r?'项目登记':o.evidence.some(s=>s.startsWith('文件'))?'源文件':'步骤提及':o.group==='skill'?'Skill':mediaKind(o.r?.path)||ext(o.r?.path).toUpperCase()||cat(o.group)
const photo=(r,full=false)=>{
 const path=r?.path,kind=mediaKind(path)
 if(!path||/^https?:/i.test(path))return ''
 const src=e(mediaURL(path))
 if(kind==='图片')return `<img src="${src}" alt="${e(r.title)}" loading="lazy">`
 if(kind==='视频')return `<video ${full?'controls playsinline':'muted playsinline tabindex="-1"'} preload="metadata" src="${src}#t=0.15"></video>`
 if(full&&kind==='音频')return `<audio controls preload="metadata" src="${src}"></audio>`
 return ''
}
const iconBox=(k,size=18)=>`<span class="pc-glyph" data-kind="${k}">${icon(categories[k][1],size)}</span>`
const byGroup=(rows,group)=>rows.filter(o=>o.group===group)
const line=(group,title,sub)=>`<button class="pc-line" data-pj="graph" data-cat="${group}">${iconBox(group)}<span><b>${e(title)}</b><small>${e(sub)}</small></span>${icon('chevron-right',16)}</button>`
export function summaryView(s,history,board,rows,{poster,act,slots,linkBtn}){
 const first=board?.nodes.find(n=>!board.edges?.some(t=>t.to===n.id))||board?.nodes[0],skills=byGroup(rows,'skill'),tools=byGroup(rows,'tech'),media=byGroup(rows,'media'),methods=byGroup(rows,'method')
 const names=list=>list.slice(0,4).map(o=>o.name).join('、')+(list.length>4?' 等 '+list.length+' 项':'')
 const visuals=media.filter(o=>mediaKind(o.r.path)!=='音频').slice(0,4)
 return `<div class="pc-summary"><div class="pj-story">
 <div class="pj-stage${s.demo&&mediaKind(s.demo)==='视频'?' pj-player':''}">${poster(s,true)}</div>
 <div class="pc-design"><h2>设计思路</h2><p>${e(s.design||'编辑项目，写下你想做什么、为什么这样设计。')}</p>
 ${s.handoff?`<details><summary>怎么打开与操作</summary><p>${e(s.handoff)}</p></details>`:''}
 <div class="pj-actions">${slots(s)}${s.demo&&s.demo!==s.output?linkBtn(s.demo,'演示文件'):''}</div></div></div>
 <div class="pc-context">
 ${!history&&first?`<div class="pc-start"><div><span>从第一步看起</span><small>共 ${board.nodes.length} 步</small></div>
 <button data-pj="start-step" data-node="${e(first.id)}"><strong>${e(clean(first.title))}</strong>${icon('arrow-right',18)}</button><p>${e(cut(first.goal||first.action,80))}</p></div>`:''}
 <header><h2>${history?'这个版本用到了什么':'用到了什么'}</h2>${act('graph','查看全部','chevron-right','pj-text')}</header>
 ${skills.length?line('skill','AI 技能 · Skill',names(skills)):''}
 ${tools.length?line('tech','开发语言与工具',names(tools)):''}
 ${methods.length?line('method','制作方法',names(methods)):''}
 ${!skills.length&&!history?`<button data-pj="link" data-cat="skill" class="pc-add">${icon('plus',15)}补记用过的 Skill</button>`:''}
 ${media.length?`<header><h2>图片与影音</h2><button class="pc-text" data-pj="graph" data-cat="media">查看 ${media.length} 项 ${icon('chevron-right',15)}</button></header>
 <div class="pc-thumbs">${visuals.map(o=>`<button data-part="${o.index}" title="${e(o.name)}" aria-label="${e(o.name)}">${photo(o.r)}${mediaKind(o.r.path)==='视频'?icon('play',14):''}</button>`).join('')}</div>`:''}
 ${!media.length&&!tools.length&&!methods.length&&!skills.length?'<p class="pj-mute">暂无选用记录，可从「项目构成」关联技能、文件或素材。</p>':''}
 </div></div>`
}
export function mountParts(root,rows,state,board,history,act,manageRef){
 const jump=id=>{closeModal();go('flows',{id:board.id,nodeId:id})}
 function showOne(o){
  const r=o.r,thumb=photo(r,true),src=where(r),i=r?.i
  const local=!history&&r&&i!=null&&!r.missing&&!['file','url','idea'].includes(r.type)
  const canEdit=!history&&i!=null&&r?.manual>=0
  const steps=o.steps,site=domain(r)
  const box=modal(o.name,`<section class="pc-detail">
   ${site?'<div class="ws-heading">'+siteMark(r)+'<b>'+e(siteHost(r.url))+'</b></div>':''}
   ${r?.pendingPath?`<details><summary>原件待补 · ${e(r.pendingPath.split(/[\\/]/).pop())}</summary><p>原位置　${e(r.pendingPath)}</p></details>`:''}
   ${thumb?`<div class="pc-movie">${thumb}</div>`:''}
   <small>${e(cat(o.group))} · ${e(r?.use||info(o))}</small>
   ${site&&r.desc&&r.desc!==o.sub?`<p>${e(r.desc)}</p><h3>在这个项目里</h3>`:''}
   ${o.sub?`<p>${e(o.sub)}</p>`:''}
   ${o.group==='skill'&&skillName(r)?`<code>${e(skillName(r))}</code>`:''}
   ${r?.title&&r.title!==o.name&&o.group!=='archive'?`<small>原名　${e(r.title)}</small>`:''}
   ${r?.reason&&o.sub!==r.reason&&r.type==='skills'?`<h3>在这个项目里</h3><p>${e(r.reason)}</p>`:''}
   ${r?.body?`<details><summary>查看原文</summary><p>${e(r.body)}</p></details>`:''}
   ${steps.length?`<h3>关联步骤</h3><div class="pc-jumps">${steps.map(t=>`<button data-step="${e(t.id)}">${e(t.label)} ${icon('arrow-up-right',15)}</button>`).join('')}</div>`:history&&r?.from?.length?`<small>${e(r.from.join('、'))}</small>`:''}
   ${o.evidence.length?`<details open><summary>判断依据</summary><div class="pc-evidence">${o.evidence.map(t=>`<p>${e(t)}</p>`).join('')}</div></details>`:''}
   ${src?`<details><summary>${site?'完整网址':'文件位置或链接'}</summary><p>${e(src)}</p></details>`:''}
   <footer>${src?act('file',r?.url&&!r.path?'打开网站':'打开或定位','external-link'):''}${local?act('entry','查看原条目','book-open'):''}
    ${site?act('copy-link','复制链接','copy'):r?.body||r?.source?act('copy','复制'+(r.body?'原文':'来源'),'copy'):''}
    ${canEdit?act('ref-edit',r.pendingPath?'补选原件':'编辑关联','pencil')+act('ref-detach','解除关联','unlink','pj-icon'):''}</footer>
   </section>`,thumb?795:600)
  if(r?.url)paintMarks(box)
  box.addEventListener('error',ev=>{if(!ev.target.closest?.('[data-mark]')&&ev.target.matches('img,video,audio'))ev.target.parentNode.textContent='预览不可用，可检查文件位置。'},true)
  box.onclick=ev=>{
   const button=ev.target.closest('button')
   if(!button)return
   if(button.dataset.step)return jump(button.dataset.step)
   switch(button.dataset.pj){
    case 'file':return openPath(src)
    case 'entry':closeModal();return go(r.type,{id:r.id})
    case 'copy-link':return copy(src)
    case 'copy':return copy(r.body||r.source)
    case 'ref-edit':case 'ref-detach':closeModal();return manageRef(button.dataset.pj,i)
   }
  }
 }
 const space=root.querySelector('.pc-catalog')
 root.onclick=ev=>{
  const b=ev.target.closest('[data-part]')
  if(b)showOne(rows[+b.dataset.part])
 }
 root.addEventListener('error',ev=>{
  if(!ev.target.matches('.pc-preview img,.pc-preview video,.pc-thumbs img,.pc-thumbs video'))return
  ev.target.outerHTML=icon('image',24)
 },true)
 if(!space)return
 const groups=Object.keys(categories).filter(k=>byGroup(rows,k).length||k==='archive')
 if(!groups.includes(state.key))state.key=groups[0]
 const rail=space.querySelector('nav'),list=space.querySelector('.pc-results'),input=space.querySelector('input'),tools=space.querySelector('.pc-controls')
 input.value=state.q
 const render=()=>{
  const k=state.key,terms=state.q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const match=o=>{const text=[o.name,o.r?.title,o.sub,o.r?.desc,where(o.r),o.r?.reason,o.r?.pendingPath,info(o),o.r?.use,o.r?.id,cat(o.group),o.steps.map(t=>t.label),o.evidence].join(' ').toLowerCase();return terms.every(t=>text.includes(t))}
  const filtered=terms.length?rows.filter(o=>match(o)):rows
  const found=terms.length&&!state.narrow?filtered.filter(o=>o.group!=='archive'||!rows.some(r=>r.group!=='archive'&&r.r===o.r)):filtered.filter(o=>o.group===k)
  const global=terms.length&&!state.narrow
  const total=Math.max(1,Math.ceil(found.length/8))
  state.page=Math.min(Math.max(0,state.page),total-1)
  const nav=(id,name,num)=>`<button data-group="${id}" aria-pressed="${id===(global?'all':k)}">${icon(categories[id]?.[1]||'search',17)}<span>${e(name)}</span><small>${num}</small></button>`
  const y=rail.scrollTop
  rail.innerHTML=(terms.length?nav('all','全部匹配',filtered.filter(o=>o.group!=='archive'||!rows.some(r=>r.group!=='archive'&&r.r===o.r)).length):'')+groups.filter(g=>!terms.length||byGroup(filtered,g).length||!global&&g===k).map(g=>nav(g,cat(g),byGroup(filtered,g).length)).join('')
  rail.scrollTop=y
  const page=found.slice(state.page*8,state.page*8+8)
  tools.innerHTML=`<div><b>${global?'搜索结果':cat(k)}</b><small>${global?found.length+' 项':categories[k][2]}</small></div>${!history&&!global&&k==='archive'?act('add-files','关联档案','plus'):''}
  ${total>1?`<div class="pc-pager"><button aria-label="上一页" data-skip="-1" ${state.page===0?'disabled':''}>${icon('chevron-left',16)}</button>${state.page+1} / ${total}<button aria-label="下一页" data-skip="1" ${state.page+1===total?'disabled':''}>${icon('chevron-right',16)}</button></div>`:''}`
  list.innerHTML=page.map(o=>{
   const img=photo(o.r),host=domain(o.r)
   return `<article class="pc-row"><button data-part="${o.index}" class="pc-main">
   ${img?`<span class="pc-preview">${img}</span>`:host?siteMark(o.r):iconBox(o.group)}
   <span><strong>${e(o.name)}</strong><small>${o.group==='skill'&&skillName(o.r)?e(skillName(o.r))+' · ':''}${e(cut(host&&o.r.desc||o.sub||o.evidence[0]||o.r?.title||info(o),105))}</small></span>
   <em${host?' class="pc-domain" title="'+e(host)+'"':''}>${e(host?(o.group==='other'?info(o)+' · ':'')+host:info(o))}</em></button>
   ${o.steps.length?`<button class="pc-step" data-part="${o.index}" title="查看关联步骤">${icon('workflow',15)}${o.steps.length} 步</button>`:`<button class="pc-step" data-part="${o.index}" aria-label="查看详情">${icon('chevron-right',16)}</button>`}</article>`
  }).join('')||`<div class="pj-none">${terms.length?'没有匹配项，请试试其他名称或用途。':'还没有相关记录。'}</div>`
  if(list.querySelector('[data-mark]'))paintMarks(list)
  list.scrollTop=0
 }
 input.oninput=()=>{state.q=input.value;state.page=0;state.narrow=false;render()}
 space.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-group],[data-skip]');if(!b)return
  if(b.dataset.group){state.key=b.dataset.group==='all'?groups[0]:b.dataset.group;state.narrow=b.dataset.group!=='all';state.page=0}
  else state.page+=+b.dataset.skip
  render()
 })
 render()
}

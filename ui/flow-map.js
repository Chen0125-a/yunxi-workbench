import {siteMark} from './site-browser.js'
import {esc,icon,db,mediaURL} from './core.js'
import {topic,sectionFor,stageReferenceLabels} from './atlas.js'
import {classify,skillName,shortSkill,resolveRef,where,mediaKind,stepTools} from './project-parts.js'
import {seq,cardName} from './flow-layout.js'

const e=v=>esc(String(v??''))
export function phaseTitle(s){
 const text=s.title||'未命名阶段'
 const pieces=text.split(/\s+·\s+/)
 const version=pieces[0].match(/\b\d+\.\d+(?:\.\d+)?\b/)?.[0]
 return pieces.length<2?text:(version?version+'　':'')+pieces.at(-1)
}
const act=(op,label,attrs='')=>`<button type="button" data-act="${op}" ${attrs}>${label}</button>`
const pos=o=>`style="left:${o.x}px;top:${o.y}px" data-key="${e(o.key)}"`
const glyph={构思:'target',制作:'box',优化:'settings-2',修复:'refresh-cw',视频:'video',文案:'pen-line',检查:'check',交付:'package'}
export function preview(path,full=false,defer=false){
 const kind=mediaKind(path)
 if(!kind||/^https?:/i.test(path))return ''
 const src=e(mediaURL(path)),attr=defer?'data-src':'src'
 if(kind==='图片')return `<img draggable="false" alt="" ${attr}="${src}">`
 if(kind==='视频')return `<video ${full?'controls':'muted tabindex="-1"'} playsinline preload="metadata" ${attr}="${src}${full?'':'#t=0.12'}"></video>`
 return full?`<audio controls src="${src}"></audio>`:icon('music',24)
}
export function mediaHTML(a,focus){
 const kind=mediaKind(a.path),op=kind==='图片'?'查看大图':'播放'+kind
 return `<div class="wf-node wc-file ${a.key===focus?'wf-focus':''}" data-asset="${e(a.key)}" ${pos(a)}>
  <button class="wc-file-thumb" aria-label="${op} · ${e(a.title)}" title="${op} · ${e(a.title)}" type="button">${preview(a.path,false,true)}<span>${kind}</span><i>${icon(kind==='图片'?'maximize-2':'play',17)}</i></button>
  <button class="wc-caption" type="button" title="管理连接 · ${e(a.title)}"><strong>${e(a.title)}</strong>${icon('link',14)}<small>${a.links.length}</small></button>
  <button type="button" class="wf-port wf-output" data-port="media" aria-label="把素材连到步骤" title="拖到步骤，或单击选择"></button></div>`
}
export function cardsHTML(b,plan,selected,current,focus){
 const nodes=plan.cards.map(c=>{
  const {n,i,kind}=c,linked=current&&(current.next.includes(c)||current.prev.includes(c))
  const hint=n.prompt?icon('message-square',14)+'提示词':n.groupId?'已编组':''
  const lead=[n.branch,kind].filter(Boolean).join(' · ')
  return `<div class="wf-node wc-step ${current===c||selected.size>1&&selected.has(n.id)?'wf-focus':linked?'wc-near':''}"
    data-node="${e(n.id)}" ${pos(c)} data-kind="${e(kind)}">
    ${port('in','连接前一步')}
    <button type="button" class="wc-body" title="${e(c.title)}">
     <span class="wc-line"><b>${icon(glyph[kind]||'box',15)}${e(lead)}</b><em>${seq(i)}</em></span>
     <strong>${e(c.title)}</strong>
     <span class="wc-line wc-bottom"><small>${hint}</small><b>${c.media.length?icon('link',14)+c.media.length:''}${icon('chevron-right',15)}</b></span>
    </button>
    ${port('out','拖到下一步，或单击选择')}
   </div>`
 }).join('')
 const idea=plan.idea
 const origin=idea?`<div class="wf-node wc-idea" data-idea ${pos(idea)}><button class="wc-body" type="button" title="${e(idea.title)}"><span class="wc-line"><b>${icon('target',16)}${idea.label}</b></span><strong>${e(idea.title)}</strong></button></div>`:''
 const outcomes=plan.results.map((t,i)=>{
  const last=i===plan.results.length-1
  return `<div class="wf-node wc-outcome" data-outcome="${i}" ${pos(t)}>
    <button class="wc-body" type="button" title="${e(t.title||t.project)}">
    <span class="wc-line"><b>${icon('package',16)}${t.draft?'迭代草稿':last?'项目成果':'阶段成果'}</b><em>${t.label==='项目成果'?'':e(t.label)}</em></span>
    <strong>${e(t.project)}</strong>
    <span class="wc-result-sub">${e(t.title.replace(/^(?:v?\d+\.\d+(?:\.\d+)?)\s*[·\-]?\s*/i,'')||'查看项目')}</span></button>
    ${last?act('iterate',icon('plus',15)+'接着做下一版','class="wc-continue"'):''}
   </div>`
 }).join('')
 return origin+nodes+outcomes
}
export function routeHTML(plan){
 if(!plan.results.length)return ''
 const taken=new Set()
 return act('begin',icon('target',14)+'起点')+plan.results.map((t,i)=>{
  const duplicate=taken.has(t.label);taken.add(t.label)
  return act('milestone',icon('arrow-right',14)+e(duplicate?t.label+' · '+(i+1):t.label),'data-to="'+i+'" title="'+e(t.title||t.project)+'"')
 }).join('')
}
const port=(k,txt)=>`<button class="wf-port wf-${k==='in'?'input':'output'}" type="button" data-port="${k}" aria-label="${txt}" title="${txt}"></button>`
const jump=(b,n,hint)=>act('jump',`<small>${e(hint)} ${seq(b.nodes.indexOf(n))}</small><span>${e(cardName(n))}</span>${icon('chevron-right',15)}`,'class="wc-jump" data-id="'+e(n.id)+'"')
export function fileReader(b,a){
 return `<div class="wf-panehead"><div class="wf-line"><strong class="fm-title">${e(a.title)}</strong>${act('toggle',icon('x',17),'aria-label="收起详情"')}</div></div>
 <div class="wf-scroll wc-read">${act('view-media',icon('maximize-2',16)+(mediaKind(a.path)==='图片'?'查看大图':'播放'+mediaKind(a.path)))}
  <div class="wc-line"><h3>关联步骤</h3>${act('link-file',icon('plus',15)+'连接步骤')}</div>
  ${a.links.map(({n,r})=>`<div class="wc-link">${jump(b,n,r.use||'参考')}${act('unlink-file',icon('unlink',16),'data-id="'+e(n.id)+'" title="断开素材连接"')}</div>`).join('')||'<p>把素材右侧的圆点拖到步骤上，也可以点「连接步骤」选择。</p>'}
  <details><summary>文件位置</summary><p>${e(a.path)}</p>${act('open-file','打开原件')}</details>
  ${a.pin?act('unpin',a.links.length?'恢复自动排布':'从画布移除','class="wf-b"'):act('pin','固定当前位置','class="wf-b"')}
 </div>`
}
export function stepReader(b,n,plan,template,preferred){
 const refs=n.refs.map(r=>resolveRef(r,db)),phase=sectionFor(b,n.id,preferred)
 const tags=stageReferenceLabels(b,n)
 const sites=refs.filter(r=>classify(r)==='site'),assets=refs.filter(r=>!sites.includes(r)&&mediaKind(where(r))),skills=refs.filter(r=>classify(r)==='skill')
 const tools=[...stepTools(n,refs)],rest=refs.filter(r=>!assets.includes(r)&&!skills.includes(r)&&!sites.includes(r))
 const list=rows=>rows.map(r=>{
  const i=refs.indexOf(r),t=shortSkill(r)||where(r)||r.type,op=!sites.includes(r)&&mediaKind(where(r))?'show-file':db[r.type]?.some?.(o=>r.id===o.id)?'goto-ref':where(r)?'view-ref':''
  const body=`${sites.includes(r)?siteMark(r):''}<span><b>${e(t)}</b><small>${e([skillName(r),r.use,r.reason||sites.includes(r)&&r.desc,tags[i]].filter(Boolean).join(' · '))}</small></span>`
  return `<div class="wc-source" data-index="${i}">${op?act(op,body+icon('arrow-up-right',14)):body}${r.body&&r.body!==n.prompt?'<details><summary>原文</summary><p>'+e(r.body)+'</p></details>':''}</div>`
 }).join('')
 const related=(k,other,title)=>b.edges.filter(r=>r[k]===n.id).map(r=>b.nodes.find(o=>o.id===r[other])).filter(Boolean).map(o=>jump(b,o,title)).join('')
 const mark=n.origin==='复建'?'复建稿':n.origin||'来源未标注'
 const text=(label,value)=>value?`<section><h3>${label}</h3><p>${e(value)}</p></section>`:''
 return `<div class="wc-read">
  <div class="wc-trail">${seq(b.nodes.indexOf(n))} · ${e(topic(n))}　${e(n.branch||n.fromTemplate?.title||(phase&&phaseTitle(phase)))}</div>
  ${n.goal&&n.goal!==n.title?'<p>'+e(n.goal)+'</p>':''}
  <section class="wc-prompt"><div class="wc-line"><h3>提示词 ${n.prompt?'<small>· '+e(mark)+'</small>':''}</h3>${n.prompt?act('copy-prompt',icon('copy',14)+'复制','aria-label="复制提示词"'):act('tab','补充提示词','data-tab="step"')}</div>
   ${n.prompt?'<p>'+e(n.prompt)+'</p>':''}</section>
  ${text('具体怎么做',n.action)}
  ${tools.length?`<section><h3>这一步涉及的语言和工具</h3><div class="wc-tools">${tools.map(([name,why])=>`<span title="${e(why)}">${e(name)}</span>`).join('')}</div></section>`:''}
  ${text('改了什么，为什么改',n.intervention)}
  ${skills.length?'<section><h3>AI 技能 · Skill</h3>'+list(skills)+'</section>':''}
  ${sites.length?'<section><h3>资源网站</h3>'+list(sites)+'</section>':''}
  ${assets.length?act('locate-media',icon('images',16)+'定位画布上的素材 · '+plan.lookup.get(n.id).media.length):''}
  ${text('做出了什么',n.output)}
  ${rest.length||n.input?`<details><summary>其他资料与准备 ${rest.length||''}</summary>${n.input?'<p>'+e(n.input)+'</p>':''}${list(rest)}</details>`:''}
  ${!template?act('tab',icon('link',15)+'添加或管理资料','data-tab="refs"'):''}
  <section>${related('to','from','上一步')}${related('from','to','下一步')}</section>
 </div>`
}

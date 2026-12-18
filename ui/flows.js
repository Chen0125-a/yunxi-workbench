import {isSite} from './resource-folders.js'
import {siteMark,paintMarks} from './site-browser.js'
import {filed} from './shelves.js'
import {customize,bindSidebar,editSidebar} from './rail-editor.js'
import {shortcuts,templateScenes} from './rail-model.js'
import {resolveRecord} from './resource-index.js'
import {icon,mediaURL,db,save,go,confirmBox,esc,uid,toast,copy,pick,openPath,remember} from './core.js'

import {matchesBoard,resolveStep,sectionFor,parts,topic,topics,appendBoard,stageReferenceLabels} from './atlas.js'
import {scene,reusable,fragment,stitch,instruction} from './flow-kit.js'
import {stepReader,phaseTitle,cardsHTML,routeHTML,mediaHTML,fileReader,preview} from './flow-map.js'
import {W,H,X,Y,layout,projectMedia,seq,openSpot} from './flow-layout.js'
import {resolveRef,mediaKind,canonicalPath,where} from './project-parts.js'
const e=v=>esc(String(v??'')), clone=v=>structuredClone(v)
const refKey=r=>canonicalPath(where(resolveRef(r,db)))
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const states=['未开始','进行中','需修改','通过']
const kinds={skills:'技能与工具',resources:'素材',sites:'资源网站',prompts:'提示词',notes:'便签',docs:'知识库',file:'文件',url:'链接',idea:'想法'}
const roles=['候选','参考','实际使用']
const marks={候选:'◇',参考:'◌',实际使用:'◆'}
const fields={goal:'要解决什么',input:'准备什么',action:'怎么做 · 技术与参数',output:'做出了什么',accept:'怎么检查'}
const first=s=>String(s||'').trim().split(/\r?\n/)[0]
const label=o=>o?.title||first(o?.body)||'未命名'
const fmt=t=>t?new Date(t).toLocaleDateString('zh-CN',{month:'short',day:'numeric'}):''
const btn=(op,t,c='',attrs='')=>'<button type="button" class="wf-b '+c+'" data-act="'+op+'" '+attrs+'>'+t+'</button>'
const paths={
 plus:'M12 4v16M4 12h16',minus:'M4 12h16',center:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M10 10h4v4h-4z',
 undo:'M4 11h10a6 6 0 0 1 0 12M4 11l6-6M4 11l6 6',redo:'M20 11H10a6 6 0 0 0 0 12M20 11l-6-6M20 11l-6 6',
 close:'M6 6l12 12M6 18L18 6',back:'M20 12H4l7-7m-7 7 7 7',copy:'M9 8h11v13H9z M5 16H3V3h12v2',
 group:'M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4M8 8h8v8H8z',select:'M6 3l14 10-7 1-3 6z',
 check:'M4 13l5 5L20 6',link:'M9 15l6-6m-3-3 2-2a5 5 0 0 1 7 7l-3 3m-6 4-2 2a5 5 0 0 1-7-7l3-3',
 board:'M3 5h7v6H3zM14 13h7v6h-7z M10 8q3 0 3 4t3 4',
 panel:'M3 4h18v16H3zM14 4v16',list:'M4 6h2m-2 6h2m-2 6h2M10 6h10M10 12h10M10 18h10',
 more:'M4 12h1m6 0h1m6 0h1',right:'M9 5l7 7-7 7',target:'M9 3h6M9 21h6M3 9v6m18-6v6M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0'
}
const ico=k=>'<svg class="wf-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const tool=(op,k,title,c='')=>btn(op,ico(k),'wf-square '+c,'aria-label="'+title+'" title="'+title+'"')
const option=(v,t,selected=false)=>'<option value="'+e(v)+'" '+(selected?'selected':'')+'>'+e(t)+'</option>'
const node=(title,x,y)=>({id:uid(),title,x,y,status:states[0],refs:[],history:[],checks:[]})
const base=(title,domain='通用')=>({id:uid(),title,domain,nodes:[],edges:[],groups:[],view:{},version:1,updated:Date.now()})
const templateSpecs=[
 ['建筑建模','空间设计',[
 ['读图与定尺度','让平面与立面在同一组尺度下对齐','平面图、立面图、已知尺寸','标出开间、进深与层高，列出冲突尺寸和待确认项。','标尺图与疑点清单','至少两条已知尺寸对得上，未确认的尺寸明确标出。'],
 ['搭主体白模','检查体量、空间和视线','已核对尺寸与参考图','先外墙与楼板，再开洞口，保留可替换构件。','正交三视图','从基准轴量取外轮廓，核对洞口与楼板没有冲突。'],
 ['校准镜头','锁定主要视角和视野','白模、参考视角','固定镜头高度、焦距与朝向，对照两组消失线。','机位截图','前后对照主轮廓，比例与取景一致。'],
 ['补构造细节','把真实连接关系交代清楚','白模、局部照片','使用可复用组件补檐口、门窗和收边，记录推测部位。','细部对照图','沿接缝检查，无明显穿插或悬空。'],
 ['模型交接','让下一位使用者能接着渲染','机位与细节核对结果','检查命名、单位、法线和外部路径，在干净环境重开。','工作区链接与交接说明','重开能看到指定机位与完整模型，无丢失引用。']]],
 ['参考视频拆解','影像分析',[
 ['转写与校时','保留作者原话和上下文','视频路径与来源','逐段转写，核对总时长、缺帧和听不清的专名。','附时码的转写','片尾和音画时长一致，存疑内容有标注。'],
 ['追踪关键帧','分清触发、变化与落点','转写和片段','截取动作前、中、后和完成后的连续帧，记录视线锚点与层级。','关键帧序列','能指认哪里移动、哪里保持不动、是否只是剪辑。'],
 ['提炼可迁移方法','将观察和技术推断分开','时码、关键帧、原话','做单变量小样，给出速度、尺寸和减弱动作的替代。','对照演示与结论','标出原片证据和未验证推断，实测常用窗口与窄窗。']]],
 ['材质与灯光','空间渲染',[
 ['整理材质','确认色彩与实际比例','模型、材质样本','核准纹理尺寸与色彩空间，检查贴图丢失。','材质试片','灰卡与材质在基准光下可辨。'],
 ['布光试渲','建立光线方向和层次','场景、机位和目标氛围','先主光后补光，锁定曝光，对比同机位渲染。','布光对照片','亮部有细节，阴影层次符合参考。'],
 ['输出复核','按用途决定交付规格','试片和发布尺寸','核对噪点、接缝、裁切和色彩。','成图位置与设置','原尺寸和缩略图均可读。']]],
 ['图生动画','动态影像',[
 ['准备首帧','明确信息主体','图片与使用许可','记录主体外观、光源和不可改变的区域。','首帧和限制清单','构图与目标画幅一致。'],
 ['规划镜头','控制动作和机位','首帧、目标时长','拆出起点、关键动作与收尾，注明遮挡和视差。','镜头脚本','动作方向一致，时长足够。'],
 ['逐帧复核','找出漂移和突变','输出短片','检查起中末帧，复查运动最快和遮挡区域。','成片链接和修订列表','身份与光照稳定，问题有具体时码。']]],
 ['文档整理','信息管理',[
 ['盘点原件','明确范围与用途','文件引用和读者','辨别重复版本，记录原路径、来源和权限。','范围清单','原件未变更，版本可追溯。'],
 ['拟定结构','按读者任务组织','范围清单','整理目录与互相引用，标出缺失信息。','整理草稿','能从目录找到证据和原文。'],
 ['核对差异','避免漏项与误改','原件与草稿','抽查数字、链接与版式，列出待确认变动。','对照表与交接位置','结论能回查且未覆盖原件。']]]
]
export function defaultTemplates(){
 return templateSpecs.map(([title,domain,rows])=>{
  const board=base(title,domain)
  board.builtin=true
  const split=rows.length===5
  board.nodes=rows.map(([name,goal,input,action,output,accept],i)=>{
   const pos=split?[[0,0],[296,0],[592,-108],[592,108],[888,0]][i]:[i*306,0]
   const n={...node(name,...pos),goal,input,action,output,accept,origin:'按模板整理'};return {...n,prompt:instruction(n)}
  })
  board.edges=(split?[[0,1],[1,2],[1,3],[2,4],[3,4]]:[[0,1],[1,2]]).map(([a,b])=>({from:board.nodes[a].id,to:board.nodes[b].id}))
  return board
 })
}
function replicate(src,title,sanitize=false) {
 const out=base(title,src.domain),ids=new Map()
 for(const g of src.groups||[]){const id=uid();ids.set(g.id,id);out.groups.push({id,title:g.title})}
 for(const n of src.nodes){
   const next=node(n.title,n.x,n.y);ids.set(n.id,next.id)
   for(const k of [...Object.keys(fields),'prompt','origin','intervention','topic','branch'])next[k]=n[k]||''
   if(!next.branch)delete next.branch
   if(n.groupId)next.groupId=ids.get(n.groupId)
   next.checks=(n.checks||[]).map(c=>({text:c.text,done:false}))
   if(!sanitize)next.refs=clone(n.refs||[])
   out.nodes.push(next)
 }
 out.edges=src.edges.map(({from,to})=>({from:ids.get(from),to:ids.get(to)}))
 return out
}
function descendants(b,source){
 const seen=new Set([source]),edges=new Map()
 for(const r of b.edges){if(!edges.has(r.from))edges.set(r.from,[]);edges.get(r.from).push(r.to)}
 for(const n of seen)for(const id of edges.get(n)||[])seen.add(id)
 seen.delete(source);return seen
}
function archive(n,why){
 if(!n||!n.result&&!n.evidence&&n.status!=='通过')return
 n.history??=[]
 const prev=n.history.at(-1)
 if(prev&&prev.result===n.result&&prev.evidence===n.evidence&&prev.status===n.status&&prev.accept===n.accept)return
 n.history.push({why,date:Date.now(),result:n.result,evidence:n.evidence,status:n.status,accept:n.accept,goal:n.goal})
}
function invalidate(b,n,why){
 for(const id of [n.id,...descendants(b,n.id)]){
  const m=b.nodes.find(x=>x.id===id)
  if(!m||m.status===states[0]&&!m.result&&!m.evidence)continue
  if(!m.review){archive(m,why);m.review=true;m.reviewReason=why}
 }
}
function drawPath(x,y,u,v) {
 if(u-x>=24){const d=(u-x)*.46;return 'M'+x+','+y+' C'+(x+d)+','+y+' '+(u-d)+','+v+' '+u+','+v}
 const mid=y+((v-y)/2||H*.73),t=(x+u)/2
 return 'M'+x+','+y+' C'+(x+74)+','+y+' '+(x+74)+','+mid+' '+t+','+mid+' S'+(u-74)+','+v+' '+u+','+v
}

function diagram(b){
 // Preview the actual graph. Limit the thumbnail to its first landmarks for very large boards.
 const nodes=b.nodes.slice(0,38)
 if(!nodes.length)return '<div class="wf-sketch wf-blank">'+ico('board')+'</div>'
 const x0=Math.min(...nodes.map(n=>n.x)),y0=Math.min(...nodes.map(n=>n.y))
 const sx=220/Math.max(1,Math.max(...nodes.map(n=>n.x))-x0),sy=45/Math.max(1,Math.max(...nodes.map(n=>n.y))-y0)
 const pos=new Map(nodes.map(n=>[n.id,[nodes.length>1?27+(n.x-x0)*sx:138,sy===45?47:25+(n.y-y0)*sy]]))
 return '<svg aria-hidden="true" viewBox="0 0 275 96" class="wf-sketch">'+b.edges.filter(r=>pos.has(r.from)&&pos.has(r.to)).map(r=>{
  const [x,y]=pos.get(r.from),[u,v]=pos.get(r.to)
  return '<path d="M'+x+' '+y+'C'+(x+38)+' '+y+' '+(u-38)+' '+v+' '+u+' '+v+'" stroke-width="1.7" fill="none" stroke="currentColor" opacity=".63"/>'
 }).join('')+Array.from(pos.values()).map(([x,y],i)=>'<g transform="translate('+x+' '+y+')"><rect x="-15" y="-12" width="30" height="24" rx="7" fill="var(--wf-card)" stroke="currentColor"/><rect x="-11" y="-8" width="22" height="16" rx="5" fill="currentColor" opacity="'+(i===0?'1':'.2')+'"/><path d="M-6 -2h12m-12 4h7" fill="none" stroke="'+(i===0?'var(--wf-card)':'currentColor')+'" stroke-linecap="round"/></g>').join('')+'</svg>'
}
function popup(root,title,body,onSubmit,label='确定',sub=''){
 root.querySelector('dialog')?.remove()
 const box=document.createElement('dialog')
 box.className='wf-dlg'
 box.innerHTML='<form><header><strong>'+e(title)+'</strong>'+tool('cancel','close','取消')+'</header><div class="wf-fields">'+(sub?'<p>'+e(sub)+'</p>':'')+body+'</div><footer>'+btn('cancel','取消')+'<button class="wf-b wf-primary" type="submit">'+e(label)+'</button></footer></form>'
 root.append(box);box.showModal()
 const form=box.querySelector('form')
 // Save dialogs can open another action. Preserve the first form until
 // the user explicitly agrees to discard it. Search-only pickers are transient.
 const state=()=>JSON.stringify([...new FormData(form)])
 const initial=state()
 let asking=false
 function dismiss(next){
  const exit=()=>{if(box.open){box.close();next?.()}}
  if(asking||!box.open)return
  if(form.elements.namedItem('choice')||state()===initial)return exit()
  asking=true
  confirmBox('「'+title+'」中有尚未保存的内容。继续会丢弃这些改动。','放弃未保存的改动？').then(ok=>{
   asking=false
   if(ok)exit()
  })
 }
 box.continueWith=dismiss
 box.onclose=()=>box.remove()
 box.addEventListener('cancel',ev=>{ev.preventDefault();dismiss()})
 box.addEventListener('click',ev=>{ev.stopPropagation();if(ev.target.closest('[data-act=cancel]'))dismiss()})
 form.onsubmit=ev=>{ev.preventDefault();const values=Object.fromEntries(new FormData(form));if(onSubmit(values)!==false)box.close()}
 return box
}
const input=(k,title,value='',hint='',extra='')=>'<label>'+e(title)+'<input name="'+k+'" placeholder="'+e(hint)+'" value="'+e(value)+'" '+extra+'></label>'
function projectTitle(id){return db.projects.find(p=>p.id===id)?.title||'未关联项目'}
function projectOptions(id=''){return '<label>所属项目<select name="projectId">'+option('','暂不关联')+db.projects.map(p=>option(p.id,p.title+(p.status==='已归档'?' · 已归档':''),p.id===id)).join('')+'</select></label>'}
function reference(type,o){
 const r={id:o.id,type,title:label(o),use:'候选'}
 if(type==='resources'&&isSite(o))r.kind='网站'
 if(type==='prompts')Object.assign(r,{version:o.version||1,body:o.body||''})
 if(type==='file'||type==='url')Object.assign(r,{path:o.path,url:o.url})
 if(type==='idea'||type==='notes')r.body=o.body
 return r
}
function resolve(r){return resolveRecord(db,r.type,r.id)}
const libraryTypes=['resources','skills','prompts','docs','notes']
const pickSource=type=>type==='sites'?'resources':type
const createSpec=(t,name='',projectId='')=>projectOptions(projectId)+input('title','名称',name,'选已有项目可直接打开，或在这里输入新名称','autofocus')+input('newProject','同时新建项目（可选）','','填写后将关联到新项目')+input('domain','领域或场景',t?.domain||'通用')
function newFlow(root,t,projectId=''){
 const p=db.projects.find(o=>o.id===projectId)
 const dialog=popup(root,t?'使用「'+t.title+'」':'新建画布',createSpec(t,p?p.title+(t?' · '+t.title:''):'',projectId),d=>{
  const existing=!d.newProject.trim()&&d.projectId&&db.flows.find(b=>b.projectId===d.projectId)
  if(existing){go('flows',{id:existing.id,compose:t?.id,fromHub:root.classList.contains('wf-hub')});return}
  const title=d.title.trim()||d.newProject.trim()||(d.projectId&&projectTitle(d.projectId))||t?.title
  if(!title){toast('请填写画布名称');return false}
  const b=t?replicate(reusable(t),title):base(title)
  b.domain=d.domain.trim()||'通用';b.projectId=d.projectId
  if(d.newProject.trim()){
    const project={id:uid(),title:d.newProject.trim(),versions:[],refs:[],created:Date.now(),updated:Date.now(),status:'进行中'}
    db.projects.unshift(project);b.projectId=project.id
  }
  if(t?.production)b.production=true
  if(t){b.templateId=t.id;b.templateTitle=t.title;b.templateVersion=t.version}
  db.flows.unshift(b);save();go('flows',{id:b.id,fromHub:root.classList.contains('wf-hub')})
 },'继续',t?'已有项目会打开原图供你选择拼接位置。新画布会复制此模板的步骤和连线。':'已有流程的项目会直接打开原图。留空所属项目可创建独立草稿。')
 const f=dialog.querySelector('form').elements
 function refresh(){
  const has=f.projectId.value&&db.flows.some(o=>o.projectId===f.projectId.value)
  f.title.parentElement.hidden=!!has
  f.newProject.parentElement.hidden=!!f.projectId.value
  if(f.projectId.value)f.newProject.value=''
  f.domain.parentElement.hidden=!!has
  dialog.querySelector('[type=submit]').textContent=has?t?'选择拼接位置':'打开项目图':f.projectId.value||f.newProject.value.trim()?'创建项目图':'创建独立草稿'
 }
 f.projectId.onchange=refresh;f.newProject.oninput=refresh;refresh()
}
function templateDialog(root,t,fromBoard=false,category=''){
 const src=t&&replicate(t,t.title,fromBoard)
 const [cat,dir]=t?scene(t):[category,'']
 popup(root,fromBoard?'把结构另存为模板':t?'复制模板':'新建模板',input('title','模板名称',t?t.title+(fromBoard?' · 模板':' · 副本'):'','','required autofocus')+input('scene','场景',cat,'例如 建模')+input('domain','细分方向',dir,'例如 人物建模'),d=>{
  if(!d.title.trim()){toast('名称不能为空');return false}
  const out=src||base(d.title)
  if(src&&t.production)out.production=true
  out.title=d.title.trim();out.domain=d.domain.trim()||'通用'
  out.scene=d.scene.trim()||'其他';out.direction=out.domain
  db.templates.unshift(out);save();go('flows',{templateId:out.id,fromHub:root.classList.contains('wf-hub')})
 },'保存模板',fromBoard?'保留步骤说明、提示词、人工判断、检查项和连线。移除项目、进度、原始想法、结果与全部引用。请先确认步骤文字没有私人信息。':'模板可复用。今后修改不影响已有项目画布。')
}
function hub(root,arg){
 const host=document.createElement('div')
 host.className='wf wf-hub'
 root.replaceChildren(host)
 let templates=!!arg.templates,term='',project=arg.projectId||'',category=arg.templates?null:'',direction='',status=project?'项目':db.flows.some(b=>b.projectId)?'项目':'草稿',lastFocus
 const projectOf=b=>db.projects.find(p=>p.id===b.projectId)
 const group=b=>!projectOf(b)?'草稿':projectOf(b).status==='已归档'?'归档':'项目'
 const projectNames=()=>Object.fromEntries(shortcuts(db,'flows').map(x=>[x.id,x.name]))
 const glyph={建模:'box',视频制作:'video',绘图:'palette',文案:'message-square-quote',文档整理:'files',项目交付:'package',项目:'layers',归档:'archive',草稿:'notebook-pen'}
 const groups=()=>templateScenes(db,scene)
 const searchNode=n=>[n.title,n.goal,n.prompt,n.intervention,n.input,n.action,n.output,n.branch,topic(n),...(n.refs||[]).map(r=>r.title)].join(' ').toLowerCase().includes(term)
 const includes=(...txt)=>txt.join(' ').toLowerCase().includes(term)
 const found=b=>includes(b.title,b.domain,projectOf(b)?.title,...(db.templates.includes(b)?scene(b):[]),...(b.sections||[]).map(s=>s.title))||b.nodes.some(searchNode)
 host.innerHTML=`<div class="wf-home">
  <nav class="fm-menu" aria-label="工作流导航"></nav>
  <section class="fm-collection">
   <header class="fm-tools"><label class="fm-search">${icon('search',17)}<input type="search" aria-label="搜索工作流"></label>
    <select aria-label="按项目筛选" title="直接定位到指定项目"></select>
    ${btn('new-t',ico('plus')+'新建模板','wf-primary')}${btn('new',ico('plus')+'新建画布','wf-primary')}
   </header>
   <div class="fm-context"></div>
   <div class="wf-hubbody"></div>
  </section></div>`
 const $=s=>host.querySelector(s),select=$('select'),search=$('input'),rail=$('.fm-menu'),results=$('.wf-hubbody')
 const refresh=()=>{select.innerHTML=option('','定位项目')+db.projects.map(p=>option(p.id,p.title,p.id===project)).join('')}
 const templateCard=t=>`<article data-template="${e(t.id)}"><button class="wf-preview" data-act="edit" type="button" title="预览步骤与提示词">${diagram(reusable(t))}<span class="wf-rowtitle">${e(t.title)}</span><small>${e(!term&&category?scene(t)[1]:scene(t).join(' / '))} · ${reusable(t).nodes.length} 步</small></button><div class="wf-line">${btn('use','使用模板 '+ico('right'),'wf-text')}${tool('dup','copy','复制模板')}</div></article>`
 function projectCard(b){
  const p=projectOf(b),title=p?.title||b.title,cover=p?.cover
  const newest=b.sections?.at(-1),hit=term&&b.nodes.find(searchNode)
  const phase=term&&b.sections?.find(s=>includes(s.title))
  const line=hit?hit.title:phase?phase.title:b.atlasTitle&&b.title!==title?b.title:newest?phaseTitle(newest):b.title!==title?b.title:b.nodes.at(-1)?.title||b.domain
  const n=b.nodes.length,count=b.nodes.filter(n=>n.prompt).length
  return `<button type="button" class="fm-project" data-act="open" data-board="${e(b.id)}" data-step="${e(hit?.id)}" data-phase="${e(phase?.id)}">
    <span class="fm-cover">${icon('workflow',26)}${cover&&/\.(png|jpg|jpeg|webp|gif|avif)$/i.test(cover)?'<img alt="" loading="lazy" src="'+e(mediaURL(cover))+'">':''}</span>
    <span class="fm-info"><strong>${e(title)}</strong><span>${e(line)}</span><small>${n} 步　${count} 条提示词</small></span>
    <span class="fm-date">${fmt(b.updated)}${ico('right')}</span></button>`
 }
 const paint=()=>{
  const boards=db.flows.slice().sort((a,b)=>b.updated-a.updated)
  const models=db.templates,cats=groups(),names=projectNames()
  if(status&&!Object.hasOwn(names,status)&&!project)status=''
  if(category===null)category=cats[0]||''
  if(category&&!cats.includes(category))category=''
  select.hidden=templates
  $('[data-act=new]').hidden=templates
  $('[data-act=new-t]').hidden=!templates
  search.placeholder=templates?'搜索所有场景、模板或步骤':'搜索项目、步骤或提示词'
  const directions=[...new Set(models.filter(t=>scene(t)[0]===category).map(t=>scene(t)[1]))]
  if(direction&&!directions.includes(direction))direction=''
  const section=(type,label,count,keys)=>{
   const sceneGroup=type==='models',on=sceneGroup===templates,all=sceneGroup?!category:!status
   const items=keys.map(k=>{
    const current=on&&!term&&(sceneGroup?category===k:!project&&status===k)
    const total=sceneGroup?models.filter(t=>scene(t)[0]===k).length:boards.filter(b=>group(b)===k).length
    return `<button data-act="filter" data-family="${type}" type="button" data-key="${e(k)}" aria-pressed="${current}">${icon(Object.hasOwn(glyph,k)?glyph[k]:'folder',17)}<span>${e(sceneGroup?k:names[k])}</span><small>${total}</small></button>`
   }).join('')
   return `<div class="fm-section" role="group" aria-label="${label}"><button type="button" class="fm-family" data-act="${type}" aria-pressed="${on&&all&&!term&&(sceneGroup||!project)}" title="${sceneGroup?'查看全部 '+count+' 个场景模板':'查看全部 '+count+' 个项目，不含独立草稿'}"><span>${label}</span><small>全部${on&&all&&!term&&(sceneGroup||!project)?' '+count:''}</small>${icon('chevron-right',14)}</button>${items}</div>`
  }
  const pos=rail.scrollTop
  rail.innerHTML=section('mine','项目管理',boards.filter(projectOf).length,Object.keys(names))+section('models','场景模板',models.length,cats)+customize()
  rail.scrollTop=pos
  const list=templates?
   models.filter(t=>term?found(t):(!category||scene(t)[0]===category)&&(!direction||scene(t)[1]===direction)):
   boards.filter(b=>term?found(b):project?b.projectId===project:status?group(b)===status:projectOf(b))
  const subnav=templates&&category&&directions.length>1?`<div class="fm-tags" role="group" aria-label="模板方向">${['',...directions].map(k=>btn('direction',e(k||'全部方向'),k===direction?'wf-on':'','data-dir="'+e(k)+'" aria-pressed="'+(k===direction)+'"')).join('')}</div>`:''
  const heading=term?'搜索结果':templates?category||'所有模板':project?projectTitle(project):names[status]||'所有项目'
  results.setAttribute('aria-label',heading)
  const context=$('.fm-context')
  context.innerHTML=term?'<div class="fm-matches"><span role="status">找到 '+list.length+(templates?' 个模板':' 张流程图')+'</span>'+btn('clear','清除搜索','wf-text')+'</div>':subnav
  context.hidden=!context.childElementCount
  const blank=term?'没有匹配项':templates?'这里还没有模板，可以通过右上角新建。':project?'还没有项目流程，可以通过右上角新建。':status==='归档'?'还没有归档项目':status==='草稿'?'还没有独立草稿':'还没有项目流程，可以新建画布或选择左侧的场景模板。'
  results.innerHTML=list.length?'<div class="'+(templates?'wf-cards':'fm-projects')+'">'+list.map(templates?templateCard:projectCard).join('')+'</div>':'<div class="wf-empty">'+blank+'</div>'
 }
 bindSidebar(rail,(key,k)=>editSidebar('flows',{scene},draft=>{
  if(category)category=draft.target('flows',category)||''
  const scroll=results.scrollTop
  paint()
  results.scrollTop=scroll
 },key,k),el=>{
  const b=el.closest('[data-act=filter]')
  return b?[b.dataset.family==='models'?'flows':'quick',b.dataset.key]:null
 })
 host.addEventListener('error',ev=>{if(ev.target.matches?.('.fm-cover img'))ev.target.hidden=true},true)
 refresh();paint()
 if(arg.create&&project){arg.create=false;newFlow(host,null,project)}
 root.addEventListener('returning',()=>{
  if(!host.isConnected)return
  const scroll=results.scrollTop
  if(!db.projects.some(p=>p.id===project))project=''
  refresh();paint();results.scrollTop=scroll
  if(!lastFocus)return
  const match=[...host.querySelectorAll('[data-act]')].find(el=>el.dataset.act===lastFocus.act&&el.dataset.board===lastFocus.board&&el.closest('[data-template]')?.dataset.template===lastFocus.template)
  ;(match||search).focus({preventScroll:true})
 })
 function clear(){term='';search.value=''}
 function changeView(button){
  const menu=rail.contains(button),{act,family,key,dir}=button.dataset
  paint();results.scrollTop=0
  const same=[...(menu?rail:host).querySelectorAll('[data-act]')].find(el=>el.dataset.act===act&&el.dataset.family===family&&el.dataset.key===key&&el.dataset.dir===dir)
  same?.focus({preventScroll:true})
 }
 search.onkeydown=ev=>{
  if(ev.isComposing)return
  if(ev.key==='Escape'){ev.preventDefault();clear();paint()}
  if(ev.key==='Enter'){ev.preventDefault();$(templates?'.wf-preview':'[data-act=open]')?.click()}
 }
 search.oninput=ev=>{term=ev.target.value.trim().toLowerCase();if(term&&!templates){project='';select.value=''}paint();results.scrollTop=0}
 select.onchange=ev=>{project=ev.target.value;clear();paint();results.scrollTop=0}
 host.onclick=ev=>{
  if(ev.target.closest('dialog'))return
  const b=ev.target.closest('[data-act]');if(!b)return
  const t=db.templates.find(t=>t.id===b.closest('article')?.dataset.template)
  lastFocus={act:b.dataset.act,board:b.dataset.board,template:t?.id}
  switch(b.dataset.act){
   case 'mine':case 'models':case 'filter':{
    const {family,act,key}=b.dataset
    templates=(family||act)==='models';clear();direction=''
    if(templates)category=key||''
    else {status=key||'';project='';select.value=''}
    changeView(b);break
   }
   case 'direction':direction=b.dataset.dir;changeView(b);break
   case 'new':newFlow(host,null,project);break
   case 'new-t':templateDialog(host,null,false,category);break
   case 'open':go('flows',{id:b.dataset.board,nodeId:b.dataset.step,sectionId:b.dataset.phase,fromHub:true});break
   case 'edit':go('flows',{templateId:t.id,fromHub:true});break
   case 'dup':templateDialog(host,t);break
   case 'use':newFlow(host,t,project);break
   case 'clear':clear();paint();search.focus();break
  }
 }
}

function makeNoteFlow(note){
 const b=base(label(note).slice(0,56)||'便签草稿')
 b.noteId=note.id;b.original=note.body||'';b.originalTitle=note.title||''
 const n=node('核对原始想法',0,0)
 n.goal='整理目标、边界和待确认的细节';n.accept='原话与推测分别记录，约定可检查的结果。'
 n.refs=clone(note.refs||[]).map(r=>({...r,use:'参考',id:r.id||uid()}))
 b.originalRefs=clone(n.refs);b.nodes.push(n);db.flows.unshift(b);save();return b
}
export function renderFlows(root,arg={}){
 if(!db.templates.length){db.templates.push(...defaultTemplates());save()}
 const note=arg.noteId&&db.notes.find(n=>n.id===arg.noteId)
 const template=!!arg.templateId
 const board=template?db.templates.find(t=>t.id===arg.templateId):note?(db.flows.find(b=>b.noteId===note.id||b.sections?.some(s=>s.noteId===note.id))||makeNoteFlow(note)):db.flows.find(b=>matchesBoard(b,arg.id))
 if(!board){if(arg.id||arg.templateId)toast('画布不存在或已移除');return hub(root,arg)}
 if(!template&&arg.id&&arg.id!==board.id){arg.sectionId=arg.id;arg.id=board.id}
 if(arg.nodeId) arg.nodeId=resolveStep(board,arg.nodeId)||arg.nodeId
 if(board.noteId&&!board.originalRefs){
  const from=note||db.notes.find(o=>o.id===board.noteId)
  board.originalTitle??=from?.title||''
  board.originalRefs=clone(board.nodes[0]?.refs?.length?board.nodes[0].refs:from?.refs||[]).map(r=>({...r,use:'参考',id:r.id||uid()}))
 }
 editor(root,board,template,arg)
}
function editor(root,board,template,arg){
 const host=document.createElement('div')
 host.className='wf wf-editor'
 root.replaceChildren(host)
 const $=s=>host.querySelector(s)
 let b=board,v,active,selected,tab='step',pickType='resources',allPrompts=false,query='',selectMode=false
 let panelHidden=false,drag=null,undo=[],redo=[],lastEdit=null,versionDirty=false,req=0,leftAt=0
 const motion=()=>document.documentElement.dataset.motion!=='off'&&!matchMedia('(prefers-reduced-motion:reduce)').matches
 const byId=id=>b.nodes.find(n=>n.id===id)
 const predecessors=id=>b.edges.filter(r=>r.to===id).map(r=>byId(r.from)).filter(Boolean)
 const blocked=n=>predecessors(n.id).filter(p=>p.status!=='通过'||p.review)
 function reset(nodeId){
  b.nodes??=[];b.edges??=[];b.groups??=[]
  for(const n of b.nodes){n.refs??=[];n.history??=[];n.checks??=[];n.status??=states[0]}
  v=b.view??={};v.z??=1
  active=byId(nodeId||v.nodeId)||b.nodes[0];selected=new Set(active?[active.id]:[])
  tab=v.tab||'step';panelHidden=!!v.hidden
 }
 const phases=parts(b),origin=phases.find(p=>p.section.id===arg.sectionId)||phases.find(p=>p.nodes.some(n=>n.id===b.sections?.find(s=>s.id===arg.sectionId)?.nodeIds.at(-1)))
 reset(arg.nodeId||origin?.nodes[0]?.id)
 let plan,fileKey='',follow=false
 const file=()=>plan?.files.find(a=>a.key===fileKey)
 tab=arg.attach?'refs':b.nodes.length?'read':'step'
 panelHidden=!arg.nodeId&&!origin&&!arg.attach&&!arg.noteId
 if(arg.nodeId||origin||arg.attach)v.scroll=0
 host.innerHTML='<div class="wf-line wf-head">'+(arg.fromHub?'':tool('home','board','画布与模板'))+'<button data-act="properties" class="wf-headname" title="编辑名称、领域与所属项目"><strong></strong><small></small></button>'+tool('switch','list','切换画布或模板')+'<div class="wf-fill"></div>'+(template?'':btn('media',icon('image',16)+'添加素材','', 'title="从项目、素材库或电脑添加图片和视频"'))+''+tool('undo','undo','撤销 Ctrl + Z')+tool('redo','redo','重做 Ctrl + Y')+btn('template',icon('blocks',16)+'拼接模板')+btn('add',ico('plus')+'新增步骤','wf-primary')+(template?btn('use','使用模板'):tool('library','link','添加资料'))+(template?'':btn('project-shortcut','','wf-text'))+tool('toggle','panel','切换详情侧栏')+'</div>'+
 '<div class="wf-work"><div class="wf-stage" tabindex="0" role="region" aria-label="创作画布。拖空白平移，滚轮缩放，按 Shift 框选。">'+
 '<div class="wf-world"><div class="wf-groups"></div><svg class="wf-arcs" width="1" height="1" aria-hidden="true"><g></g><path class="wf-future"/></svg><div class="wf-nodes"></div></div><div class="wf-marquee" hidden></div>'+
 '<div class="wf-hud wf-line">'+btn('outline',ico('list')+'定位节点')+btn('arrange',icon('git-branch',16)+'整理布局')+btn('group',ico('group')+'分组')+btn('ungroup','解组')+'</div><nav class="wc-route" aria-label="起点和各版成果"></nav><div class="wf-nothing" hidden>'+ico('board')+'<b>从想法或素材开始</b><span>双击空白处添加步骤'+(template?'':'，或拖入文件、链接和文字')+'</span></div>'+
 '<div class="wf-hints"></div><div class="wc-map" hidden title="拖动浏览整条流程，保持当前比例"><svg viewBox="0 0 500 54" preserveAspectRatio="none" aria-hidden="true"></svg><input type="range" min="0" max="1000" aria-label="左右浏览整张画布"></div><div class="wf-toolbar wf-line">'+tool('select','select','切换拖拽框选，或按住 Shift')+tool('out','minus','缩小')+btn('reset','100%')+tool('in','plus','放大')+tool('fit','center','适应全图')+tool('locate','target','回到当前步骤')+'</div></div><aside class="wf-inspect"></aside></div>'
 const stage=$('.wf-stage'),world=$('.wf-world'),side=$('.wf-inspect')
 host.addEventListener('error',ev=>{
  const target=ev.target
  if(target.matches?.('img,video,audio')){
   target.hidden=true
   if(target.closest('.wc-player'))target.parentElement.textContent='暂时无法预览，可以打开原件或检查文件位置。'
   if(target.closest('.wc-file-thumb'))target.parentElement.classList.add('wc-missing')
  }
 },true)
 function readStep(n){choose(n,false,false,true)}
 function selectFile(a){
  if(!a)return
  fileKey=a.key;tab='read';panelHidden=false;lastEdit=null;selected.clear()
  highlight()
 }
 function addMedia(paths,at,n=null,ref=null){
  const images=paths.filter(path=>mediaKind(path))
  if(!images.length){toast('请选择图片、视频或音频');return}
  const occupied=[...plan.all]
  let first=null
  const duplicate=path=>plan.media.some(a=>canonicalPath(a.path)===canonicalPath(path))
  if(images.every(t=>duplicate(t)&&(!n||n.refs.some(r=>refKey(r)===canonicalPath(t))))){
   selectFile(plan.media.find(a=>canonicalPath(a.path)===canonicalPath(images[0])));panTo(file())
   toast('已定位到画布上的素材');return
  }
  checkpoint()
  for(const [i,path] of [...new Set(images)].entries()){
   const pathKey=canonicalPath(path),old=plan.files.find(a=>canonicalPath(a.path)===pathKey)
   const r=ref||old?.ref||reference('file',{id:uid(),title:path.split(/[\\/]/).pop(),path})
   const pins=v.media??=[]
   let pin=pins.find(o=>refKey(o.ref)===pathKey)
   if(!pin){
    const point={x:at.x+(i%3)*253,y:at.y+Math.floor(i/3)*Y}
    if(old){point.x=old.x;point.y=old.y}
    else {
     let k=0
     while(occupied.some(o=>Math.abs(o.x-point.x)<W+20&&Math.abs(o.y-point.y)<H+18)){
      k++;point.x=at.x+([0,1,-1][k%3])*253;point.y=at.y+Math.floor(k/3)*Y*(n?-1:1)
     }
    }
    pin={id:'media:'+uid(),ref:{...r,use:'参考'},...point}
    pins.push(pin);occupied.push(pin)
   }
   first??=pin.id
   if(n&&!n.refs.some(o=>refKey(o)===pathKey)){
    if(n.status==='通过')invalidate(b,n,'添加素材')
    n.refs.push({...pin.ref,reason:''})
   }
  }
  if(n){touch();choose(n)}
  else {fileKey=first;selected.clear();panelHidden=true;touch();paint();fit(images.length===1)}
 }
 function materialPicker(){
  const n=panelHidden||fileKey?null:active,c=plan.lookup.get(n?.id)
  const project=db.projects.find(o=>o.id===b.projectId)
  const choices=[],paths=new Set()
  const include=r=>{
   const path=where(resolveRef(r,db)),key=canonicalPath(path)
   if(!mediaKind(path)||paths.has(key)||/^https?:/i.test(path))return
   paths.add(key);choices.push({r,path})
  }
  for(const a of plan.files)include(a.ref)
  for(const r of project?.refs||[])include(r)
  for(const raw of [project?.demo,project?.cover,...(project?.archiveFiles||[])]){
   const path=typeof raw==='string'?raw:raw?.path
   if(path)include(reference('file',{id:uid(),title:raw.title||path.split(/[\\/]/).pop(),path}))
  }
  const box=popup(host,'添加素材',`<div class="wc-filter"><input type="search" placeholder="按文件名搜索" aria-label="搜索素材"><button type="button" class="wf-b" data-computer>${icon('folder-open',15)}从电脑选择</button></div>
   <div class="wc-scope"><button type="button" data-list="project">本项目</button><button type="button" data-list="all">全部素材</button><span></span></div>
   <div class="wc-options"></div>
   ${n?`<label class="wc-bind"><input type="checkbox" name="bind" checked>同时连接到「${e(label(n))}」</label>`:'<small>放到画布后，拖动素材右侧圆点连接步骤。</small>'}`,
   d=>{
    const item=options[Number(d.choice)]
    if(!item)return false
    place([item.path],item.r)
   },'放到画布')
  box.classList.add('wc-picker')
  const search=box.querySelector('input[type=search]'),grid=box.querySelector('.wc-options'),submit=box.querySelector('[type=submit]')
  const projectCount=choices.length
  for(const o of db.resources||[])include(reference('resources',o))
  function place(files,r){
   const target=box.querySelector('[name=bind]')?.checked?n:null
   const coords=target?{x:c.x,y:c.y-Y}:{x:(stage.clientWidth/2-v.x)/v.z-W/2,y:(stage.clientHeight/2-v.y)/v.z-H/2}
   addMedia(files,coords,target,r)
  }
  let options,scope=projectCount?'project':'all',limit=12
  function render(){
   box.querySelectorAll('[data-list]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.list===scope)))
   options=choices.filter(({r,path},i)=>(scope==='all'||i<projectCount)&&(r.title+' '+path).toLowerCase().includes(search.value.trim().toLowerCase()))
   box.querySelector('.wc-scope span').textContent=options.length+' 项'
   grid.innerHTML=options.slice(0,limit).map(({r,path},i)=>`<label title="${e(r.title)}"><input type="radio" name="choice" value="${i}"><span>${preview(path)}<em>${mediaKind(path)}</em></span><b>${e(r.title)}</b></label>`).join('')||'<p>没有找到素材，可以从电脑选择图片、视频或音频。</p>'
   if(options.length>limit)grid.innerHTML+='<button type="button" class="wf-b" data-more>继续显示</button>'
   submit.disabled=true
  }
  box.querySelector('.wc-filter button').onclick=async()=>{
   const files=await pick('files')
   if(!files.length||!box.isConnected)return
   if(!files.some(mediaKind)){toast('请选择图片、视频或音频');return}
   place(files);box.close()
  }
  for(const btn of box.querySelectorAll('[data-list]'))btn.onclick=()=>{scope=btn.dataset.list;limit=12;render()}
  grid.onchange=()=>{submit.disabled=!grid.querySelector('input:checked')}
  grid.onclick=ev=>{if(ev.target.closest('[data-more]')){limit+=12;render()}}
  search.oninput=()=>{limit=12;render()}
  render()
 }
 function bindFile(a,n){
  if(!a||!n)return
  if(n.refs.some(o=>refKey(o)===canonicalPath(a.path))){toast('这一步已关联该素材');return}
  checkpoint()
  if(n.status==='通过')invalidate(b,n,'连接素材')
  n.refs.push({...clone(a.ref),use:'参考',reason:''})
  touch();choose(n);toast('已连为参考素材，可在「管理资料」里改为实际使用')
 }
 function pickStep(a,subset=b.nodes){
  if(!a)return
  const list=subset.filter(n=>!a.links.some(l=>l.n===n)).map(n=>[n.id,seq(b.nodes.indexOf(n))+'  '+label(n)])
  const start=()=>extraStep(null,{x:a.x+X,y:a.y},false,a)
  if(!list.length){start();return}
  list.unshift(['__start__','＋ 用这份素材新建步骤'])
  chooseFrom('连接「'+a.title+'」',list,id=>id==='__start__'?start():bindFile(a,byId(id)),'搜索步骤','连接')
 }
 function disconnectFile(a,id){
  const l=a?.links.find(l=>l.n.id===id)
  if(!l)return
  popup(host,'断开素材连接','<p>'+e(a.ref.title)+' → '+e(l.n.title)+'</p>保留原文件和其他步骤的引用。',()=>{
   checkpoint();if(l.n.status==='通过')invalidate(b,l.n,'断开素材')
   l.n.refs=l.n.refs.filter(o=>refKey(o)!==canonicalPath(a.path))
   if(!a.pin&&a.links.length===1){pinAt(a);fileKey=a.pin.id}
   touch();paint()
  },'断开')
 }
 function viewMedia(a){
  if(!a)return
  const box=document.createElement('dialog'),kind=mediaKind(a.path)
  box.className='wc-lightbox'
  box.setAttribute('aria-label',a.title)
  box.innerHTML=`<header>${icon(kind==='图片'?'image':'play',17)}<strong>${e(a.title)}</strong>
   <button type="button" data-open>${icon('external-link',15)}打开原件</button>
   <button type="button" autofocus data-close aria-label="关闭预览">${icon('x',20)}</button></header>
   <div class="wc-player">${preview(a.path,true)||'请从原件查看此素材'}</div>`
  host.append(box)
  const player=box.querySelector('video,audio'),img=box.querySelector('img')
  box.onclose=()=>{player?.pause();box.remove()}
  box.onclick=ev=>{
   if(ev.target.closest('[data-open]'))openPath(a.path)
   else if(ev.target===box||ev.target.closest('[data-close]'))box.close()
   else if(img&&ev.target===img){
    const frame=img.parentElement,rx=ev.offsetX/img.width,ry=ev.offsetY/img.height
    frame.classList.toggle('wc-enlarge')
    frame.scrollTo(rx*img.width-frame.clientWidth/2,ry*img.height-frame.clientHeight/2)
   }
  }
  box.showModal()
  if(player)player.play().catch(()=>{})
 }
 function iterate(){
  const last=plan.results.at(-1)
  if(!last)return
  popup(host,'接着做下一版',input('name','这一版叫什么','','例如 1.2 · 调整场景','autofocus required maxlength="60"')+
   input('step','先做哪件事','','例如 调整镜头高度','required maxlength="100"'),d=>{
   if(!d.name.trim()||!d.step.trim()){toast('请填版本名称和第一步');return false}
   const n=node(d.step.trim(),last.x+X,last.y)
   checkpoint()
   b.sections??=[{id:b.id,title:b.title,production:b.production,nodeIds:b.nodes.map(n=>n.id)}]
   const assigned=new Set(b.sections.flatMap(s=>s.nodeIds))
   const rest=b.nodes.filter(n=>!assigned.has(n.id))
   if(rest.length)b.sections.at(-1).nodeIds.push(...rest.map(n=>n.id))
   b.sections.push({id:uid(),title:d.name.trim(),iteration:d.name.trim(),nodeIds:[n.id]})
   b.nodes.push(n)
   touch();choose(n,false,true);panTo(plan.lookup.get(n.id))
   side.querySelector('[data-field="goal"]')?.focus({preventScroll:true})
  },'添加到画布','从「'+e(last.title||last.project)+'」继续。先在画布上起草，不改项目版本记录。')
 }
 function inspectResult(t){
  if(!t)return
  fileKey='';selected.clear();panelHidden=false;lastEdit=null;tab='outcome';resultKey=t.key;highlight()
 }
 function resultPanel(t){
  const v=t.version,next=plan.results[t.index+1]
  const links=(rows,title)=>rows.map(c=>btn('jump',title+' '+seq(c.i)+'　'+e(c.title),'wf-text','data-id="'+e(c.n.id)+'"')).join('')
  side.innerHTML=`<div class="wf-panehead"><div class="wf-line"><strong class="fm-title">${e(t.project)}</strong>${tool('toggle','close','收起详情')}</div></div>
   <div class="wf-scroll wc-read wc-summary">
    <div class="wc-trail">${t.draft?'画布草稿':next?'阶段成果':'项目成果'}</div>
    ${t.title?'<strong>'+e(t.title)+'</strong>':''}
    ${v?.change?'<p>'+e(v.change)+'</p>':''}
    ${links(t.tails,'来自')}
    ${next?links(next.starts,'继续') : btn('iterate',icon('plus',16)+'接着做下一版','wf-b')}
    ${btn('open-result',icon('external-link',15)+(v?.snapshot?'在项目中查看这一版':'查看项目'),'wf-text')}
   </div>`
 }
 let resultKey=''
 const outcome=()=>tab==='outcome'&&!fileKey&&plan?.results.find(t=>t.key===resultKey)
 const control=op=>$('[data-act="'+op+'"]')
 function touch(version=true){
  if(template&&version&&!versionDirty){b.version=(b.version||1)+1;versionDirty=true}
  if(version)b.updated=Date.now()
  if(active)v.nodeId=active.id
  v.tab=tab;v.hidden=panelHidden
  save()
 }
 const capture=()=>clone(b)
 function checkpoint(edit=null){
  if(edit&&lastEdit===edit)return
  lastEdit=edit
  undo.push(capture());if(undo.length>40)undo.shift()
  redo.length=0;syncHead()
 }
 function rewind(backwards=true){
  const src=backwards?undo:redo,dst=backwards?redo:undo
  if(!src.length)return
  const version=b.version;dst.push(capture())
  const prev=src.pop()
  // Rewind the graph, keeping the current reader and viewport when that step survives.
  if(active&&prev.nodes.some(n=>n.id===active.id))prev.view={...prev.view,x:v.x,y:v.y,z:v.z,nodeId:active.id,hidden:panelHidden,tab}
  for(const key of Object.keys(b))delete b[key]
  Object.assign(b,prev)
  if(template)b.version=Math.max(b.version,version)
  lastEdit=null;fileKey='';reset();touch();paint()
  if(v.autofit)fit()
  else if(!panelHidden&&follow)fit(true)
 }
 function syncHead(){
  $('.wf-headname strong').textContent=b.title
  $('.wf-headname small').textContent=(template?'模板 v'+b.version+' · '+b.domain:(b.title===projectTitle(b.projectId)?(plan?.media.length||0)+' 份素材':projectTitle(b.projectId))+(b.templateVersion?'  /  模板 v'+b.templateVersion:''))+'  ·  '+b.nodes.length+' 步'
  control('undo').disabled=!undo.length;control('redo').disabled=!redo.length
  control('group').hidden=selected.size<2;control('ungroup').hidden=!active?.groupId
  control('toggle').classList.toggle('wf-on',!panelHidden)
  control('toggle').setAttribute('aria-expanded',String(!panelHidden))
  if(!template){
   const link=control('project-shortcut'),p=db.projects.find(o=>o.id===b.projectId)
   link.textContent=p?'查看项目':'关联项目'
   link.title=p?p.title:'关联已有项目或新建项目'
   control('library').disabled=!b.nodes.length
  }
  side.hidden=panelHidden
 }
 // A narrow overview lets long boards stay legible at normal scale.
 const overviewBar=$('.wc-map'),rail=overviewBar.querySelector('input')
 let track
 function drawTrack(){
  if(plan.cards.length<8){track=null;overviewBar.hidden=true;return}
  const box=bounds(plan.all),sx=490/box.w,sy=42/Math.max(box.h,560)
  const x=o=>5+(o.x+W/2-box.x)*sx,y=o=>27+(o.y+H/2-box.y-box.h/2)*sy
  const line=(a,c)=>`M${x(a)},${y(a)}L${x(c)},${y(c)}`
  const path=[...plan.timeline,...plan.wires].map(w=>line(w.via||w.a,w.c)).join('')
  const bars=plan.all.map(o=>{
   const w=Math.max(2,Math.min(21,W*sx)),h=o.outcome?12:7
   return `<rect x="${x(o)-w/2}" y="${y(o)-h/2}" width="${w}" height="${h}" rx="2" fill="${o.outcome?'var(--accent)':o.links?'var(--good)':'var(--muted)'}"/>`
  }).join('')
  overviewBar.querySelector('svg').innerHTML=`<path fill="none" stroke="var(--muted)" opacity=".6" stroke-width="1.25" d="${path}"/>${bars}<rect class="wc-range" x="0" y="1" height="52" rx="6"/>`
  track={...box,sx,frame:overviewBar.querySelector('.wc-range')}
 }
 function syncTrack(){
  const w=stage.clientWidth/v.z
  overviewBar.hidden=!track||track.w<=w
  if(overviewBar.hidden)return
  const rel=(-v.x/v.z-track.x)/track.w
  rail.value=String(Math.round(1000*(rel+w/(2*track.w))))
  track.frame.setAttribute('x',clamp(5+rel*490,0,490))
  track.frame.setAttribute('width',Math.max(10,w*track.sx))
 }
 rail.oninput=()=>{
  if(!track)return
  follow=false;v.autofit=false
  v.x=stage.clientWidth/2-(track.x+track.w*rail.valueAsNumber/1000)*v.z
  position()
 }
 function position(){
  stage.style.setProperty('--wf-i',clamp(1/v.z,1,2.9).toFixed(4))
  world.style.transform='translate3d('+v.x+'px,'+v.y+'px,0) scale('+v.z+')'
  stage.style.backgroundPosition=v.x+'px '+v.y+'px,center'
  const gap=Math.max(16,v.z*(v.z<.3?84:v.z<.65?44:22))
  stage.style.backgroundSize=gap+'px '+gap+'px,100% 100%'
  stage.classList.toggle('wf-detail',v.z<.88);stage.classList.toggle('wf-tiny',v.z<.66);stage.classList.toggle('wf-far',v.z<.36)
  control('reset').textContent=Math.round(v.z*100)+'%'
  syncTrack()
 }
 const bounds=nodes=>{
  const x=Math.min(...nodes.map(n=>n.x)),y=Math.min(...nodes.map(n=>n.y))
  return {x,y,w:Math.max(...nodes.map(n=>n.x+(n.w||W)))-x,h:Math.max(...nodes.map(n=>n.y+(n.h||H)))-y}
 }
 function fit(focus=false){
  const current=fileKey?file():outcome()||plan.lookup.get(active?.id)
  const targets=Array.isArray(focus)?focus:focus&&current?[current]:plan.all
  const box=bounds(targets.length?targets:[{x:0,y:0}])
  const w=stage.clientWidth,h=stage.clientHeight
  if(!w||!h)return
  follow=focus===true;v.autofit=!focus
  v.z=focus===true?clamp((h-151)/310,.83,1.02):clamp(Math.min((w-80)/box.w,(h-149)/box.h),.035,1.14)
  v.x=(w-box.w*v.z)/2-box.x*v.z;v.y=(h-box.h*v.z)/2-box.y*v.z+3
  if(focus===true&&current){
   const nearMedia=plan.media.find(a=>a.links.some(l=>l.n===active)&&Math.abs(a.y-current.y)===Y)
   if(!fileKey&&nearMedia)v.y+=(current.y-nearMedia.y)*v.z/2
   if(fileKey&&current.links?.some(l=>l.c.y===current.y+Y))v.y-=Y*v.z/2
   if(!fileKey&&current.next?.length&&w>670)v.x-=Math.min(90,w*.1)
  }
  position()
 }
 function panTo(o,left=false){
  if(!o)return
  follow=false;v.autofit=false
  v.x=(left?Math.min(70,stage.clientWidth*.09):(stage.clientWidth-W*v.z)/2)-o.x*v.z
  v.y=(stage.clientHeight-H*v.z)/2-o.y*v.z
  position()
 }
 function overview(){
  fit()
  if(plan.start&&v.z<.61){
   v.z=clamp((stage.clientWidth-100)/(4*X),.72,.94)
   panTo(plan.start,true)
  }
 }
 function zoom(z,x=stage.clientWidth/2,y=stage.clientHeight/2){
  follow=false;v.autofit=false;z=clamp(z,.035,2.2)
  v.x=x-(x-v.x)*z/v.z;v.y=y-(y-v.y)*z/v.z;v.z=z;position();save()
 }
 function connect(from,to){
  if(!from||!to||from===to||!byId(from)||!byId(to)){toast('请连接两个不同步骤');return}
  if(b.edges.some(r=>r.from===from&&r.to===to)){toast('这条连接已存在');return}
  if(descendants(b,to).has(from)){toast('连接会形成循环。返工请标为「需修改」。');return}
  checkpoint();b.edges.push({from,to});invalidate(b,byId(to),'新增前置步骤');touch();paint()
 }
 function curve(a,c){
  const x=a.x+W,y=a.y+H/2,u=c.x-6,t=c.y+H/2
  if(u-x<X)return drawPath(x,y,u,t)
  // Carry long bypasses clear of the intervening nodes, rejoining at the input.
  const middle=plan.cards.filter(o=>o.x>=x&&o.x+W<u)
  if(!middle.length)return drawPath(x,y,u,t)
  const above=Math.min(...middle.map(o=>o.y))-24,below=Math.max(...middle.map(o=>o.y))+H+24
  const h=Math.abs(above-y)+Math.abs(above-t)<Math.abs(below-y)+Math.abs(below-t)?above:below
  return `M${x},${y} C${x+40},${y} ${x+20},${h} ${x+56},${h} H${u-56} C${u-20},${h} ${u-40},${t} ${u},${t}`
 }
 // Keep direction legible on a still frame. The moving highlight follows the same
 // path as the arrow and click target, including manually reversed material links.
 let links=[]
 const onScreen=new IntersectionObserver(entries=>{
  for(const x of entries)x.target.classList.toggle('wf-in-view',x.isIntersecting)
 },{root:stage,rootMargin:'40px'})
 function emphasizeLinks(current){
  const target=panelHidden?null:fileKey?file():outcome()||current
  for(const l of links){
   const {el,a,c,source}=l
   if(!el)continue
   const into=target===c,from=target===a||target===source
   const lit=!!target&&(into||from)
   const flag=lit?(into?'wf-prev':'wf-next'):target?'wf-dim':''
   if(l.flag===flag)continue
   l.flag=flag
   for(const name of ['wf-prev','wf-next','wf-dim'])el.classList.toggle(name,name===flag)
   el.classList.toggle('wf-connected',lit)
   if(l.media)el.firstElementChild.classList.toggle('active',lit)
  }
 }
 function wires(){
  const current=fileKey||panelHidden||outcome()?null:plan.lookup.get(active?.id)
  const root=$('.wf-arcs g')
  onScreen.disconnect()
  links=[]
  function link(a,c,d,kind,attrs='',caption='',source=a){
   const media=kind==='wc-cable'
   links.push({a,c,source,media})
   const hit=caption?`<path class="wf-hit" d="${d}"><title>${caption}</title></path>`:''
   return `<g class="wc-flow-edge" ${attrs}><path class="${kind}" d="${d}"/><path class="wf-beam" pathLength="100" d="${d}"/><g class="wc-heading"><path class="wc-tip" d="M-4 -4.5 L2 0 L-4 4.5"/></g>${hit}</g>`
  }
  root.innerHTML=plan.timeline.map(({a,c})=>link(a,c,curve(a,c),'wc-continuation')).join('')+
   plan.wires.map(({a,c,index,via})=>link(via||a,c,curve(via||a,c),'wf-wire',`data-edge="${index}"`,'点击断开步骤连接',a)).join('')+
   cables(link)
  // Read geometry in one batch, once per layout. Panning and selection never
  // measure paths. Drag redraws get their final direction markers on release.
  if(!drag){
   const children=root.children
   for(let i=0;i<links.length;i++){
    const l=links[i],el=l.el=children[i],p=el.firstElementChild
    const length=p.getTotalLength(),distance=length*.55
    const a=p.getPointAtLength(distance-1),c=p.getPointAtLength(distance+1)
    l.heading=`translate(${(a.x+c.x)/2} ${(a.y+c.y)/2}) rotate(${Math.atan2(c.y-a.y,c.x-a.x)*180/Math.PI})`
    l.time=Math.max(1.35,Math.min(4.2,length/62))
   }
   for(const l of links){
    l.el.children[2].setAttribute('transform',l.heading)
    l.el.style.setProperty('--wc-time',l.time.toFixed(2)+'s')
    onScreen.observe(l.el)
   }
   emphasizeLinks(current)
  }else for(const g of root.children)g.classList.add('wc-relink')
  groups()
 }
 function cables(link){
  return plan.media.map(a=>[...new Set(a.links.map(l=>l.c))].map(c=>{
    const up=a.y<c.y,from=a.y+(up?H:0),to=c.y+(up?0:H),mid=(from+to)/2
    const ax=a.x+W/2,bx=c.x+W/2
    let path=Math.abs(a.y-c.y)<H?(a.x<c.x?curve(a,c):`M${a.x},${a.y+H/2} C${(ax+bx)/2},${a.y+H/2} ${(ax+bx)/2},${c.y+H/2} ${c.x+W},${c.y+H/2}`):`M${ax},${from} C${ax},${mid} ${bx},${mid} ${bx},${to}`
    if(Math.abs(ax-bx)>X*1.32){
     // Run shared material links in the gap beside the step row.
     const under=a.y>=c.y,sy=a.y+(under?H:0),ey=c.y+(under?H:0),rail=ey+(under?29:-29)
     const r=Math.sign(bx-ax)*19
     path=`M${ax},${sy} Q${ax},${rail} ${ax+r},${rail} H${bx-r} Q${bx},${rail} ${bx},${ey}`
    }
    return link(a,c,path,'wc-cable',`data-cable="${e(a.key)}" data-step="${e(c.key)}"`,'查看关联素材')
   }).join('')).join('')
 }
 function groups(){
  $('.wf-groups').innerHTML=b.groups.map(g=>{
   const children=plan.cards.filter(c=>c.n.groupId===g.id)
   if(!children.length)return ''
   const q=bounds(children)
   return '<div class="wf-box" style="left:'+(q.x-20)+'px;top:'+(q.y-46)+'px;width:'+(q.w+40)+'px;height:'+(q.h+64)+'px"><button type="button" data-group="'+e(g.id)+'">'+ico('group')+e(g.title)+'</button></div>'
  }).join('')
 }
 // Keep decoded previews alive on edits. Long boards should not open every film on entry.
 const previews=new IntersectionObserver(events=>{
  for(const {target,isIntersecting} of events){
   if(!isIntersecting||!target.isConnected)continue
   previews.unobserve(target)
   if(!target.hasAttribute('src'))target.src=target.dataset.src
  }
 },{root:stage,rootMargin:'110px'})
 function renderNodes(current){
  const list=$('.wf-nodes'),previous=new Map()
  previews.disconnect()
  for(const el of [...list.children]){
   if(el.dataset.asset)previous.set(el.dataset.asset,el)
   else el.remove()
  }
  list.insertAdjacentHTML('afterbegin',cardsHTML(b,plan,selected,plan.lookup.get(current),fileKey))
  for(const a of plan.media){
   let el=previous.get(a.key)
   if(el?.dataset.path!==a.path||el?.dataset.title!==a.title){
    el?.remove();list.insertAdjacentHTML('beforeend',mediaHTML(a,fileKey))
    el=list.lastElementChild;el.dataset.path=a.path;el.dataset.title=a.title
   }
   previous.delete(a.key)
   el.style.left=a.x+'px';el.style.top=a.y+'px'
   el.classList.toggle('wf-focus',a.key===fileKey)
   el.querySelector('small').textContent=a.links.length
   const preview=el.querySelector('[data-src]:not([src])')
   if(preview)previews.observe(preview)
  }
  for(const el of previous.values())el.remove()
 }
 function graph(arrange=false){
  plan=layout(b,db.projects.find(p=>p.id===b.projectId))
  projectMedia(b,plan,db,arrange)
  if(fileKey&&!file()){fileKey='';panelHidden=true}
  if(tab==='outcome'&&!fileKey&&!outcome()){tab='read';panelHidden=true}
  const current=panelHidden||fileKey||outcome()?'':active?.id
  renderNodes(current)
  if(!panelHidden&&outcome())$('.wf-nodes [data-outcome="'+outcome().index+'"]')?.classList.add('wf-focus')
  $('.wf-nothing').hidden=!!plan.all.length
  $('.wc-route').innerHTML=routeHTML(plan)
  drawTrack();syncTrack()
  syncHints();wires();syncHead()
 }
 function syncHints(){
  $('.wf-hints').hidden=!panelHidden&&!selectMode&&selected.size<=1
  $('.wf-hints').textContent=selectMode?'拖出矩形框选步骤':selected.size>1?'已选 '+selected.size+' 步 · 拖动可一起移动':plan.media.length?'箭头指向下一步 · 绿虚线连接素材 · 滚轮缩放':'拖圆点连线 · 拖空白平移 · 滚轮缩放'
 }
 function paint(){
  graph();inspect()
  if(!Number.isFinite(v.x)||!Number.isFinite(v.y))fit();else position()
 }
 // Reading a visible card never runs layout, restarts the cover video or writes a database revision.
 function highlight(){
  follow=false;v.autofit=false
  const current=fileKey||panelHidden||outcome()?null:plan.lookup.get(active?.id)
  for(const el of $('.wf-nodes').children){
   if(el.hasAttribute('data-asset'))el.classList.toggle('wf-focus',el.dataset.asset===fileKey)
   else if(el.hasAttribute('data-outcome'))el.classList.toggle('wf-focus',!panelHidden&&el.dataset.key===outcome()?.key)
   else if(el.classList.contains('wc-step')){
    const c=plan.lookup.get(el.dataset.node)
    el.classList.toggle('wf-focus',!!current&&current===c)
    el.classList.toggle('wc-near',!!current&&(current.next.includes(c)||current.prev.includes(c)))
   }
  }
  emphasizeLinks(current)
  syncHints();syncHead();inspect()
 }
 function dismiss(){
  fileKey='';panelHidden=true;selected.clear();highlight()
 }
 function choose(n,focus=false,editing=false,read=false){
  if(!n)return
  fileKey='';tab=editing?'step':'read';v.scroll=0;query='';lastEdit=null
  active=n;selected=new Set([n.id]);panelHidden=false;v.autofit=false
  const visible=plan.lookup.get(n.id)
  if(read&&visible){highlight();return}
  if(!read)touch(false)
  follow=false;paint()
  if(focus)fit(true)
 }
 function navigate(n){
  if(!n)return
  readStep(n)
  const target=plan.lookup.get(n.id)
  if(!target)return
  const x=v.x+target.x*v.z,y=v.y+target.y*v.z
  if(x<0||x+W*v.z>stage.clientWidth)v.x=(stage.clientWidth-W*v.z)/2-target.x*v.z
  if(y<50||y+H*v.z>stage.clientHeight-54)v.y=(stage.clientHeight-H*v.z)/2-target.y*v.z
  position()
 }
 function extraStep(from=null,at=null,incoming=false,media=null){
  const src=from&&plan.lookup.get(from.id)
  const p=openSpot(at||{x:src?src.x+(incoming?-1:1)*X:(stage.clientWidth/2-v.x)/v.z-W/2,y:src?src.y:(stage.clientHeight/2-v.y)/v.z-H/2},plan.all)
  const idea=!b.nodes.length&&!media&&!template
  const n=node(idea?'最初想法':'新步骤',p.x,p.y)
  if(idea)n.topic='构思'
  if(media)n.refs.push({...clone(media.ref),use:'参考',reason:''})
  checkpoint();b.nodes.push(n);(v.spots??={})[n.id]=p
  if(from){b.edges.push(incoming?{from:n.id,to:from.id}:{from:from.id,to:n.id});if(incoming)invalidate(b,from,'新增前置步骤')}
  if(from?.branch)n.branch=from.branch
  const section=from&&b.sections?.find(s=>s.nodeIds.includes(from.id))
  if(section)section.nodeIds.push(n.id)
  touch();choose(n,true,true)
  side.querySelector('[data-field="title"]')?.select()
  return n
 }
 const textField=(k,title,content,hint='',rows=2,extra='')=>'<label class="wf-field">'+e(title)+'<textarea data-field="'+k+'" rows="'+rows+'" placeholder="'+e(hint)+'" '+extra+'>'+e(content)+'</textarea></label>'
 function edit(n){
  const checked=n.checks.filter(c=>c.done).length
  return (b.noteId&&!b.templateId?'<div class="wf-start-note"><b>来自便签</b><span>'+e(b.originalTitle||first(b.original)||b.title)+'</span>'+btn('template','选择现有模板 →','wf-text')+'</div>':'')+
   textField('prompt','本步提示词 · '+(n.origin||'待填写'),n.prompt,'发给 AI 的完整原话',5)+
   textField('action','具体怎么做',n.action,'用了什么技术，按什么顺序做？',3)+
   textField('intervention','改了什么，为什么改',n.intervention,'这次做了什么取舍？',2)+
   textField('output','做出了什么',n.output,'这一步的成果',2)+
   '<details><summary>步骤类型、分支与准备</summary><div class="wf-fields"><label>步骤类型<select data-topic>'+option('','自动识别',!n.topic)+topics.map(k=>option(k,k,n.topic===k)).join('')+'</select></label>'+
   textField('branch','功能分支',n.branch,'例如 相机控制、人物建模',1)+
   textField('goal','这一步要做什么',n.goal)+textField('input','要准备什么',n.input)+'</div></details>'+
   '<details class="fm-checks"><summary>进度与检查 '+(n.checks.length&&!template?checked+'/'+n.checks.length:'')+'</summary><div class="wf-fields">'+
   (!template?'<label class="wf-field">进度<select data-status>'+states.map(s=>option(s,s,n.status===s)).join('')+'</select></label>':'')+
   (n.review?'<p class="wf-warn">待复查 · '+e(n.reviewReason)+'</p>':'')+
   textField('accept','怎么检查',n.accept)+btn('check-add','＋ 添加检查项','wf-text')+
   n.checks.map((item,i)=>'<div class="wf-line" data-check="'+i+'">'+(template?'':'<input type="checkbox" aria-label="已检查" '+(item.done?'checked':'')+'>')+'<input aria-label="检查事项" value="'+e(item.text)+'" placeholder="检查事项">'+tool('check-remove','close','移除检查项')+'</div>').join('')+
   '</div></details><div class="wf-line"><b>下一步</b>'+btn('connect','连接已有','wf-text')+'</div>'+
   b.edges.map((r,i)=>r.from===n.id?'<div data-index="'+i+'" class="wf-line">'+btn('jump',e(byId(r.to)?.title),'wf-ellipsis','data-id="'+e(r.to)+'"')+tool('disconnect','close','断开此连接')+'</div>':'').join('')+
   btn('branch','＋ 新建并连接')+btn('delete','删除步骤','wf-remove')
 }
 function result(n){
  return (n.review?'<p class="wf-warn">待复审 · '+e(n.reviewReason)+'</p>':'')+
  textField('result','结论',n.result,'记录本次实际结果与遗留问题',4)+
  textField('evidence','成果或证据路径',n.evidence,'本地文件路径或网页地址')+
  '<div class="wf-line">'+btn('evidence','选择文件','wf-text')+btn('view-evidence','打开证据','wf-text')+'</div>'+
  (blocked(n).length?'<p class="wf-warn">还不能通过。请先复核 '+blocked(n).map(label).map(e).join('、')+'。</p>':'')+
  '<div class="wf-line">'+btn('revise','需修改')+btn('pass',ico('check')+'确认通过','wf-primary')+'</div><small>仅记录当前步骤，不发布或发送文件。</small>'+
  (n.history.length?'<h3>历次结果</h3>'+[...n.history].reverse().map(h=>'<details><summary>'+e(fmt(h.date)+' · '+h.status+' · '+h.why)+'</summary><p>'+e([h.goal,h.accept,h.result,h.evidence].filter(Boolean).join('\n'))+'</p></details>').join(''):'')
 }
 function context(){
  const sources=(b.originalRefs||[]).filter(r=>!active.refs.some(t=>r.id===t.id&&t.type===r.type))
  return (b.noteId?'<small>来自便签的快照，编辑原便签不改变本次记录</small>'+(db.notes.some(o=>o.id===b.noteId)?btn('open-note','查看原便签','wf-text'):''):'')+
   textField('original','原始想法',b.original,'原话与背景',4,b.noteId?'readonly':'')+
   (sources.length?'<b>从原便签引用到本步</b>'+sources.map(r=>btn('from-note','＋ '+e(r.title),'wf-ellipsis','data-source="'+b.originalRefs.indexOf(r)+'"')).join(''):'')+
   textField('confirmed','已确认需求',b.confirmed,'写下确认过的范围与边界',4)+
   textField('hypothesis','推断与待确认',b.hypothesis,'不要当作已确认要求',3)+
   btn('template','从模板追加步骤')
 }


 function refsPanel(n){
  const group=template?['prompts']:['resources','sites',...libraryTypes.slice(1)]
  if(template)pickType='prompts'
  return '<div class="wf-line wf-refselect"><select aria-label="引用类型" data-reftype>'+group.map(k=>option(k,kinds[k],k===pickType)).join('')+'</select>'+
   (!template&&pickType!=='notes'?btn('browse','打开库 →','wf-text'):'')+'</div>'+
   '<input data-search placeholder="搜索'+kinds[pickType]+'" aria-label="搜索引用" value="'+e(query)+'">'+
   (pickType==='prompts'?btn('more-prompts',allPrompts?'只看相关模板':'查看全部模板','wf-text'):'')+
   '<div class="wf-picks"></div>'+
   (!template?'<div class="wf-line">'+btn('attach-file','本地文件','wf-text')+btn('attach-url','手填网址','wf-text')+btn('attach-idea','文字','wf-text')+'</div>':'')+
   '<div class="wf-line"><b>引用 · '+n.refs.length+'</b><small>不复制原件</small></div>'+
   n.refs.map((r,i)=>{
    const o=resolve(r)
    const lost=!o&&libraryTypes.includes(r.type)
    const note=r.type==='prompts'?' · v'+(r.version||1)+(o&&o.version!==r.version?' · 已保留引用版本':''):''
    return '<section class="wf-ref" data-index="'+i+'"><div class="wf-line"><small>'+e(isSite(o||r)?'资源网站':kinds[r.type]||'引用')+e(note)+(r.pendingPath?' · 原件待补，可前往项目构成补选':'')+(lost?' · 原入口已移除':'')+'</small>'+tool('remove-ref','close','移除引用，不删除文件')+'</div>'+(isSite(o||r)?'<div class="ws-heading">'+siteMark(o||r)+'<strong>'+e(o?.title||r.title)+'</strong></div>':'<strong>'+e(r.title)+'</strong>')+
      (!template?'<select data-use aria-label="使用情况">'+roles.map(s=>option(s,marks[s]+' '+s,r.use===s)).join('')+'</select><input data-reason placeholder="选用理由或用途" aria-label="选用理由" value="'+e(r.reason)+'">':'')+
      (r.type==='prompts'?'<label class="wf-field">'+(template?'模板版本快照':'仅改此项目')+'<textarea rows="5" data-prompt '+(template?'readonly':'')+'>'+e(r.body)+'</textarea></label>':
        r.type==='idea'?'<p>'+e(r.body)+'</p>':(o?.path||o?.url||r.path||r.url?btn('view-ref','打开引用','wf-text'):'')+(o?btn('goto-ref','查看条目','wf-text'):''))+
     '</section>'
   }).join('')
 }
 function picks(){
  const box=$('.wf-picks')
  if(!box||!active)return
  const tokens=((b.templateTitle||db.templates.find(t=>t.id===b.templateId)?.title||'')+' '+b.domain+' '+b.title+' '+active.title+' '+(active.goal||'')).toLowerCase()
  const matches=o=>{
   const key=[o.title,o.scene,o.stage,o.category,o.tags].filter(Boolean).join(' ').toLowerCase()
   return key.split(/[\s,，、]+/).filter(Boolean).some(t=>tokens.includes(t)||t.length>=2&&Array.from({length:t.length-1},(_,i)=>t.slice(i,i+2)).some(pair=>tokens.includes(pair)))
  }
  const source=pickSource(pickType)
  const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const list=(db[source]||[]).filter(o=>{
   if(source==='resources'&&isSite(o)!==(pickType==='sites'))return false
   if(pickType==='prompts'&&(o.kind!=='模板'||!allPrompts&&!query&&!matches(o)))return false
   const text=[o.title,o.body,o.scene,o.stage,o.usage,o.desc,filed(source,o),o.category,o.tags,o.url].join(' ').toLowerCase()
   return terms.every(t=>text.includes(t))
  })
  box.innerHTML=list.map(o=>'<button type="button" data-act="pick" data-id="'+e(o.id)+'" draggable="true" title="'+e(isSite(o)?o.desc||o.title:'单击加入，或拖到画布上的步骤')+'">'+(isSite(o)?siteMark(o):'')+'<span>'+e(label(o))+(isSite(o)?'<em>'+e(o.desc||o.url)+'</em>':'')+'</span><small>'+(active.refs.some(r=>r.id===o.id&&r.type===source)?'已加':'＋')+'</small></button>').join('')||'<small>'+(query?'未找到，试试清除搜索。':pickType==='prompts'&&!allPrompts?'暂无相关模板，可查看全部模板。':'这里还没有可选条目。')+'</small>'
  if(pickType==='sites')paintMarks(box)
 }
 function inspect(keep=false){
  const n=active
  if(panelHidden){side.replaceChildren();return}
  if(fileKey&&file()){side.innerHTML=fileReader(b,file());return}
  if(outcome()){resultPanel(outcome());return}
  const prevScroll=keep?$('.wf-scroll')?.scrollTop||0:0
  const checkedOpen=keep&&$('.fm-checks')?.open
  if(!n){
   side.innerHTML='<div class="wf-empty">选择或新建步骤后，在这里补充说明。</div>'
   return
  }
  const tabs=template?{step:'编辑步骤',refs:'提示词库'}:{step:'编辑步骤',refs:'添加资料',source:'项目背景',result:'记录结果'}
  const reading=tab==='read'
  const shift=(dir,label)=>{
   const choices=dir==='prev'?predecessors(n.id):b.edges.filter(r=>r.from===n.id).map(r=>byId(r.to)).filter(Boolean)
   if(!choices.length){
    const c=plan.lookup.get(n.id),t=plan.results[c.group-(dir==='prev'?1:0)]
    if(t)return btn('show-result',dir==='prev'?'← 上版成果':'查看成果 →','wf-text','data-dir="'+dir+'" data-to="'+t.index+'"')
    const next=dir==='next'&&plan.roots.find(c=>c.i>b.nodes.indexOf(n))
    return next?btn('jump','下一分支 ↗','wf-text','data-dir="next" data-id="'+e(next.n.id)+'" title="转到独立分支 · '+e(next.title)+'"'):''
   }
   const group=choices.length>1
   return btn(group?'fork':'jump',label+(group?' '+choices.length:''),'wf-text','data-dir="'+dir+'" data-id="'+e(choices[0].id)+'" title="'+e(choices.map(o=>o.title).join('、'))+'"')
  }
  if(!tabs[tab]&&!reading)tab='step'
  const change=(key,text)=>btn('tab',text,tab===key?'wf-on':'wf-text','data-tab="'+key+'"')
  side.innerHTML='<div class="wf-panehead"><div class="wf-line">'+(reading?'<strong class="fm-title">'+e(n.title||'未命名步骤')+'</strong>'+change('step',icon('pencil',14)+'编辑'):'<input data-field="title" aria-label="步骤标题" placeholder="步骤标题" value="'+e(n.title)+'">')+tool('toggle','close','收起详情')+'</div>'+
   (reading?'':'<div class="wf-line wf-tabs">'+Object.entries(tabs).map(([k,t])=>change(k,t)).join('')+'</div>')+'</div>'+
   '<div class="wf-scroll">'+(reading?stepReader(b,n,plan,template,arg.sectionId):tab==='step'?edit(n):tab==='refs'?refsPanel(n):tab==='result'?result(n):context())+'</div>'+
   '<div class="wf-foot">'+(reading?'<div class="wc-turn">'+shift('prev','← 上一步')+btn('branch',ico('plus')+'接一步','wf-text')+shift('next','下一步 →')+'</div>'+(template?btn('use','使用这个模板','wf-primary'):btn('handoff',ico('copy')+'复制完整指令给 AI','wf-primary','title="含本步提示词、技术、改动、材料路径和检查方法"')):btn('tab',ico('check')+'完成编辑','wf-primary','data-tab="read"'))+'</div>'
  if(checkedOpen&&$('.fm-checks'))$('.fm-checks').open=true
  if(prevScroll)$('.wf-scroll').scrollTop=prevScroll
  $('.wf-scroll').onscroll=ev=>{v.scroll=ev.target.scrollTop}
  if(side.querySelector('[data-mark]'))paintMarks(side)
  picks()
 }
 function handoff(n,preview=false){
  const labels=stageReferenceLabels(b,n)
  const refs=n.refs.map((r,i)=>{
   const origin=resolve(r)
   const path=origin?.url||origin?.path||r.url||r.path||origin?.source||origin?.install
   return ['['+(r.use||'候选')+'] '+(isSite(origin||r)?'资源网站':kinds[r.type]||'引用')+' · '+(isSite(origin)?origin.title:r.title)+(r.version?' · v'+r.version:''),labels[i],r.reason,r.pendingPath?'原件待补':path,r.body].filter(Boolean).join('\n')
  })
  const phase=sectionFor(b,n.id,arg.sectionId)
  const sections={'当前任务':b.title+' / '+n.title,'所属阶段':phase?.title,'原始想法':[phase?.originalTitle||b.originalTitle,phase?.original||b.original].filter(Boolean).join('\n'),'项目背景':b.confirmed||phase?.confirmed,'待确认':b.hypothesis,
   ...Object.fromEntries(Object.entries(fields).map(([k,t])=>[t,n[k]])),
   ['本步提示词 · '+(n.origin||'未标来源')]:n.prompt,'人工干预':n.intervention,'检查清单':n.checks.filter(c=>c.text!==n.accept).map(c=>(c.done?'[x] ':'[ ] ')+c.text).join('\n'),
   '当前步骤引用':refs.join('\n\n'),'已有结果':n.result,'证据':n.evidence}
  const data=Object.entries(sections).filter(([,v])=>v).map(([k,v])=>'【'+k+'】\n'+v).join('\n\n')
  const text=data+'\n\n请只处理当前步骤。推断需核对，候选尚未采用。先核对路径与权限，外发、发布、付费另行确认。'
  if(!preview)return copy(text)
  const box=popup(host,'本步完整指令','<div class="fm-instruction">'+e(text)+'</div>',()=>copy(text),'复制完整指令','包含操作说明和相关资料，可能带有本地路径。对外分享前请检查。')
  box.classList.add('fm-dlg')
 }
 function addReferences(n,entries){
  if(!n||!entries.length)return
  const fresh=[]
  for(const r of entries){
   if(template&&r.type!=='prompts')continue
   if([...n.refs,...fresh].some(a=>r.type===a.type&&(r.id===a.id||r.path&&r.path===a.path||r.url&&r.url===a.url)))continue
   fresh.push(r)
  }
  if(!fresh.length){toast('未加入，引用已存在或类型不适用');return}
  checkpoint();if(n.status==='通过')invalidate(b,n,'步骤引用变化')
  n.refs.push(...fresh);fileKey='';active=n;selected=new Set([n.id]);panelHidden=false;tab='refs'
  follow=false;v.autofit=false;touch();graph();inspect();toast('已加入 '+fresh.length+' 条引用')
 }
 function attachItem(n,type,id){
  if(!libraryTypes.includes(type))return
  const o=db[type].find(t=>t.id===id)
  if(!o||type==='prompts'&&o.kind!=='模板'){toast('该条目已移除，或尚未整理为模板');return}
  addReferences(n,[reference(type,o)])
 }
 function addFiles(n,paths){
  if(!n||!paths.length)return
  addReferences(n,paths.map(path=>{
   for(const type of ['resources','docs']){
    const o=db[type].find(r=>r.path?.toLowerCase()===path.toLowerCase())
    if(o)return reference(type,o)
   }
   return reference('file',{id:uid(),title:path.split(/[\\/]/).pop(),path})
  }))
 }
 function setStatus(n,next){
  if(!n||template)return
  if(next==='通过'){
   let reason=''
   if(blocked(n).length)reason='先通过前置步骤'
   else if(n.checks.some(c=>!c.done||!c.text.trim()))reason='请完成未勾选或未命名的检查项'
   else if(!n.result?.trim()&&!n.evidence?.trim())reason='请先填写结论或附上证据'
   if(reason){toast(reason);tab='result';touch(false);inspect();return}
  }
  checkpoint()
  if(n.status==='通过'&&next!=='通过'||next==='需修改')invalidate(b,n,'上游步骤退回')
  if(n.status!==next)archive(n,'进度调整')
  n.status=next;n.review=false;n.reviewReason=''
  touch();paint()
  if(next==='通过')toast('已通过，后续步骤仍需各自核对')
 }
 function editProps(){
  const dlg=popup(host,template?'模板设置':'画布设置',input('title',template?'模板名称':'画布名称',b.title,'','required autofocus')+(template?input('scene','场景',scene(b)[0])+input('domain','细分方向',scene(b)[1]):input('domain','领域或场景',b.domain))+(template?'':projectOptions(b.projectId)+(!b.projectId?input('newProject','或同时创建新项目','','填入名称即可关联新项目'):''))+
   '<div class="wf-line">'+btn('derive',template?'复制到新模板':'另存为模板','wf-text')+'</div>'+
   (!template?btn('apply','从模板追加步骤','wf-text'):'')+
   '<small>点「保存设置」生效。画布正文会自动保存。</small>',
   d=>{
    if(!d.title.trim()){toast('名称不能为空');return false}
    const existing=!template&&d.projectId&&!d.newProject?.trim()&&db.flows.find(t=>t!==b&&t.projectId===d.projectId)
    if(existing){
     if(b.projectId){toast('目标项目已有流程图。请先解除当前项目关联，再决定是否合并。');return false}
     const project=db.projects.find(p=>p.id===d.projectId)
     confirmBox('把这份独立草稿的全部步骤和连线加入「'+project.title+'」？原稿将成为图中的一个阶段。','合并到已有项目图？','合并').then(ok=>{
      if(!ok||!dlg.open||!host.isConnected)return
      const dest=clone(existing)
      appendBoard(dest,{...b,title:d.title.trim(),domain:d.domain.trim()||'通用',updated:Date.now()},project)
      Object.assign(existing,dest)
      db.flows.splice(db.flows.indexOf(b),1)
      db.recent=(db.recent||[]).filter(r=>r.type!=='flows'||r.id!==b.id)
      dlg.close();save();go('flows',{id:dest.id,sectionId:b.id})
     })
     return false
    }
    checkpoint();b.title=d.title.trim();b.domain=d.domain.trim()||'通用'
    if(template){b.scene=d.scene.trim()||'其他';b.direction=b.domain}
    else if(b.sections)b.atlasTitle=true
    if(!template){
     b.projectId=d.projectId
     if(d.newProject?.trim()){
      const project={id:uid(),title:d.newProject.trim(),versions:[],refs:[],created:Date.now(),updated:Date.now(),status:'进行中'}
      db.projects.unshift(project);b.projectId=project.id
     }
    }
    touch();paint()
   },'保存设置')
  dlg.querySelector('[data-act=derive]').onclick=()=>dlg.continueWith(()=>templateDialog(host,b,!template))
  const append=dlg.querySelector('[data-act=apply]')
  if(append)append.onclick=()=>dlg.continueWith(appendTemplate)
  return dlg
 }
 function appendTemplate(initial=''){
  const choices=db.templates.filter(t=>t!==b).map(reusable).filter(t=>t.nodes.length)
  if(!choices.length){toast('还没有可供拼接的模板');return}
  const start=choices.find(t=>t.id===initial)||choices[0]
  const cats=[...new Set(choices.map(t=>scene(t)[0]))]
  const dlg=popup(host,'拼接模板',`<div class="fm-combine">
   <label>场景<select name="scene">${cats.map(k=>option(k,k,k===scene(start)[0])).join('')}</select></label>
   <label>细分方向与模板<select name="templateId"></select></label></div>
   <div class="wf-line"><strong>选取步骤</strong>${btn('check-all','全选','wf-text')+btn('uncheck','清空','wf-text')}</div>
   <section class="fm-checklist"></section>
   <label>从哪一步接入<select name="anchor">${option('','作为独立分支',!active)}${b.nodes.map((n,i)=>option(n.id,(i+1)+' · '+n.title,(panelHidden?b.nodes.at(-1):active)===n)).join('')}</select></label>
   <label>连接方式<select name="target"></select></label><p class="fm-preview" aria-live="polite"></p>`,d=>{
    const t=choices.find(t=>t.id===d.templateId),anchor=byId(d.anchor),next=byId(d.target)
    let out
    try{
     const src=fragment(t,new Set(new FormData(dlg.querySelector('form')).getAll('chosen')))
     out=replicate(src,t.title)
    }catch(err){toast(err.message);return false}
    checkpoint()
    if(next)invalidate(b,next,'改为从拼接的模板接续')
    stitch(b,anchor,next,out,t)
    touch()
    choose(out.nodes[0],true)
    toast('已拼接 '+out.nodes.length+' 步，可撤销')
   },'拼接到当前图')
  dlg.classList.add('fm-dlg')
  const f=dlg.querySelector('form').elements
  const preview=()=>{
   const count=dlg.querySelectorAll('[name=chosen]:checked').length
   const selected=choices.find(t=>t.id===f.templateId.value)
   const anchor=byId(f.anchor.value),next=byId(f.target.value)
   dlg.querySelector('.fm-preview').textContent=(anchor?anchor.title+' → ':'')+selected.title+'（'+count+' 步）'+(next?' → '+next.title:'')+'。'+(next?'只替换这条连接，后续结果需复查。':'保留现有连线。')+'可撤销。'
   dlg.querySelector('[type=submit]').disabled=!count
  }
  const steps=()=>{
   const t=choices.find(t=>t.id===f.templateId.value)
   dlg.querySelector('.fm-checklist').innerHTML=t.nodes.map((n,i)=>`<label><input type="checkbox" name="chosen" value="${e(n.id)}" checked><span><strong>${i+1}　${e(n.title)}</strong><small>${e(n.goal||n.action||n.output)}</small></span></label>`).join('')
  }
  const models=()=>{
   f.templateId.innerHTML=choices.filter(t=>scene(t)[0]===f.scene.value).map(t=>option(t.id,scene(t)[1]+' / '+t.title,t===start)).join('')
   steps()
  }
  const links=()=>{
   const n=byId(f.anchor.value),next=n?b.edges.filter(r=>r.from===n.id).map(r=>byId(r.to)).filter(Boolean):[]
   f.target.innerHTML=option('',next.length?'新开分支，保留原来的下一步':n?'接在这一步之后':'独立起点')+next.map(t=>option(t.id,'插到「'+t.title+'」之前')).join('')
   f.target.parentElement.hidden=!next.length
  }
  dlg.onchange=ev=>{
   if(ev.target===f.scene)models()
   if(ev.target===f.templateId)steps()
   if(ev.target===f.anchor)links()
   preview()
  }
  for(const act of ['check-all','uncheck'])dlg.querySelector('[data-act='+act+']').onclick=()=>{
   for(const input of dlg.querySelectorAll('[name=chosen]'))input.checked=act==='check-all'
   preview()
  }
  models();links();preview()
 }
 function chooseFrom(title,data,onPick,hint='输入关键词',ok='定位'){
  if(!data.length){toast('没有可选项');return}
  const dlg=popup(host,title,'<input type="search" aria-label="筛选" placeholder="'+e(hint)+'" autofocus><select size="8" name="choice" aria-label="'+e(title)+'"></select>',d=>{
   if(!d.choice){toast('请先选择');return false}
   onPick(d.choice)
  },ok)
  const box=dlg.querySelector('select'),filter=dlg.querySelector('input')
  const paint=()=>{
   box.innerHTML=data.filter(([,s])=>String(s).toLowerCase().includes(filter.value.trim().toLowerCase())).map(([id,s])=>option(id,s)).join('')
   if(box.options.length)box.selectedIndex=0
   else box.innerHTML='<option disabled>没有匹配结果</option>'
   dlg.querySelector('[type=submit]').disabled=box.selectedIndex<0
  }
  filter.oninput=paint;box.ondblclick=()=>box.form.requestSubmit();paint()
 }
 function removeEdge(i){
  const r=b.edges[i]
  if(!r)return
  popup(host,'断开连接','<p>'+e(byId(r.from)?.title)+' → '+e(byId(r.to)?.title)+'</p><small>保留两个步骤。已开始的后续结果将提示复审。</small>',()=>{
   checkpoint();invalidate(b,byId(r.to),'前置关系改变');b.edges.splice(i,1);touch();paint()
  },'断开')
 }
 function group(name=''){
  if(selected.size<2){toast('按住 Shift 框选至少两个步骤');return}
  popup(host,'将 '+selected.size+' 步编组',input('title','分组名称',name||'分组 '+(b.groups.length+1),'','required autofocus'),d=>{
   checkpoint();const g={id:uid(),title:d.title};b.groups.push(g)
   for(const n of b.nodes)if(selected.has(n.id))n.groupId=g.id
   b.groups=b.groups.filter(g=>b.nodes.some(n=>n.groupId===g.id));touch();paint()
  },'编组','拖动组内任一步骤即可一起移动。按住 Alt 可单独移动。')
 }
 function clearSelection(){
  selected=new Set(active?[active.id]:[]);selectMode=false;control('select').classList.remove('wf-on');graph()
 }


 function chooseConnection(n,incoming=false){
  if(b.nodes.length===1){extraStep(n,null,incoming);return}
  const reversed={edges:b.edges.map(({from,to})=>({from:to,to:from}))}
  const invalid=descendants(incoming?b:reversed,n.id)
  for(const edge of (incoming?reversed:b).edges)if(edge.from===n.id)invalid.add(edge.to)
  const options=b.nodes.flatMap((o,i)=>o===n||invalid.has(o.id)?[]:[[o.id,String(i+1).padStart(2,'0')+'   '+label(o)]])
  options.push(['__wf_new__',incoming?'＋ 新建前置步骤':'＋ 新建后续步骤'])
  chooseFrom(incoming?'选择前置步骤':'选择下一步',options,id=>id==='__wf_new__'?extraStep(n,null,incoming):incoming?connect(id,n.id):connect(n.id,id),'搜索可连接的步骤','连接')
 }
 host.onclick=async ev=>{
  if(ev.target.closest('dialog'))return
  const target=ev.target,act=target.closest('[data-act]'),entry=target.closest('[data-node]'),n=active
  const i=Number(target.closest('[data-index]')?.dataset.index)
  const cable=target.closest('[data-cable]'),edge=target.closest('[data-edge]')
  if(cable)return selectFile(plan.files.find(t=>t.key===cable.dataset.cable))
  if(edge){
   const wire=plan.wires.find(t=>t.index===+edge.dataset.edge)
   if(wire)removeEdge(wire.index)
   return
  }
  if(!act){
   if(ev.detail!==0)return
   const data=target.closest('[data-key]')?.dataset,port=target.closest('[data-port]')?.dataset.port
   if(entry){const o=byId(data.node);port?chooseConnection(o,port==='in'):readStep(o)}
   else if(data?.outcome!=null)inspectResult(plan.results[+data.outcome])
   else if(data?.idea!=null)navigate(plan.idea.source.n)
   else if(data?.asset){const a=plan.files.find(t=>t.key===data.asset);port?pickStep(a):target.closest('.wc-file-thumb')?viewMedia(a):selectFile(a)}
   return
  }
  switch(act.dataset.act){
   case 'read':navigate(byId(act.dataset.id));break
   case 'begin':
   case 'milestone':{
    const first=act.dataset.act==='begin'
    dismiss()
    if(v.z<.61)v.z=.83
    panTo(first?plan.start:plan.results[+act.dataset.to],first);break
   }
   case 'iterate':iterate();break
   case 'show-result':{const t=plan.results[+act.dataset.to];inspectResult(t);panTo(t);break}
   case 'open-result':go('projects',{id:b.projectId,versionId:outcome()?.version?.snapshot?outcome().version.id:''});break
   case 'view-media':viewMedia(file());break
   case 'locate-media':{
    const list=plan.lookup.get(n.id).media,locate=a=>{selectFile(a);panTo(a)}
    if(list.length===1)locate(list[0])
    else chooseFrom('定位关联素材',list.map(a=>[a.key,a.title]),id=>locate(list.find(a=>a.key===id)))
    break
   }
   case 'arrange':{
    checkpoint();v.auto=true;v.spots={}
    const saved=v.media||[],pins=saved.map(a=>[a.x,a.y])
    for(const a of saved){delete a.x;delete a.y}
    graph(true)
    saved.forEach((pin,i)=>{if(!Number.isFinite(pin.x))[pin.x,pin.y]=pins[i]})
    touch(false);inspect();overview();break
   }
   case 'media':materialPicker();break
   case 'link-file':pickStep(file());break
   case 'open-file':if(file())openPath(file().path);break
   case 'unlink-file':disconnectFile(file(),act.dataset.id);break
   case 'pin':{
    const a=file();if(!a)break
    checkpoint();pinAt(a);fileKey=a.pin.id;touch(false);paint();break
   }
   case 'unpin':{
    const a=file();if(!a?.pin)break
    checkpoint();v.media=v.media.filter(p=>p.id!==a.key)
    fileKey='';panelHidden=true;touch(false);paint();break
   }
   case 'copy-prompt':copy(n.prompt);break
   case 'home':go('flows',template?{templates:true}:{projectId:b.projectId});break
   case 'undo':rewind();break
   case 'redo':rewind(false);break
   case 'out':zoom(v.z/1.2);break
   case 'in':zoom(v.z*1.2);break
   case 'fit':fit();break
   case 'locate':fit(true);break
   case 'reset':zoom(1);break
   case 'group':group();break
   case 'ungroup':if(n?.groupId){
    const id=n.groupId;checkpoint();b.groups=b.groups.filter(g=>g.id!==id);for(const o of b.nodes)if(o.groupId===id)delete o.groupId
    selected=new Set([n.id]);touch();graph()
   }break
   case 'select':selectMode=!selectMode;act.classList.toggle('wf-on',selectMode);graph();break
   case 'outline':{
    const entries=[...plan.cards.map(c=>[c.key,seq(c.i)+'  '+c.title]),...plan.media.map(a=>[a.key,mediaKind(a.path)+'　'+a.title]),...plan.results.map(t=>[t.key,'成果　'+(t.title||t.project)])]
    chooseFrom('定位节点',entries,id=>{
     const o=plan.all.find(c=>c.key===id)
     if(o?.links)selectFile(o)
     else if(o?.outcome)inspectResult(o)
     else if(o?.n){choose(o.n,true);return}
     panTo(o)
    },'搜步骤、素材或版本')
    break
   }
   case 'switch':chooseFrom(template?'切换模板':'切换画布',(template?db.templates:db.flows).map(t=>[t.id,[...new Set([template?t.domain:projectTitle(t.projectId),t.title].filter(Boolean))].join(' · ')]),id=>go('flows',template?{templateId:id}:{id}),'按名称或项目查找','打开');break
   case 'properties':editProps();break
   case 'project-shortcut':
    if(db.projects.some(p=>p.id===b.projectId))go('projects',{id:b.projectId})
    else editProps().querySelector('[name=projectId]')?.focus()
    break
   case 'use':newFlow(host,b);break
   case 'toggle':
    if(panelHidden&&n){readStep(n);break}
    dismiss()
    break
   case 'add':extraStep();break
   case 'branch':extraStep(n);break
   case 'connect':chooseConnection(n);break
   case 'fork':{
    const prev=act.dataset.dir==='prev',nodes=prev?predecessors(n.id):b.edges.filter(r=>r.from===n.id).map(r=>byId(r.to)).filter(Boolean)
    chooseFrom(prev?'选择上一步':'选择下一步',nodes.map(o=>[o.id,label(o)]),id=>navigate(byId(id)));break
   }
   case 'jump':navigate(byId(act.dataset.id));break
   case 'disconnect':removeEdge(i);break
   case 'template':appendTemplate();break
   case 'open-note':go('notes',{id:b.noteId});break
   case 'from-note':addReferences(n,[clone(b.originalRefs[+act.dataset.source])]);break
   case 'library':fileKey='';if(!n){toast('请先新建步骤');break}panelHidden=false;tab='refs';follow=false;v.autofit=false;touch(false);paint();break
   case 'tab':
    if(tab===act.dataset.tab)break
    tab=act.dataset.tab;v.scroll=0;touch(false);inspect()
    side.querySelector('.wf-on[data-tab]')?.focus({preventScroll:true})
    break
   case 'preview-instruction':handoff(n,true);break
   case 'handoff':handoff(n);break
   case 'check-add':checkpoint();invalidate(b,n,'检查项变化');n.checks.push({text:'',done:false});touch();graph();inspect(true);$('.fm-checks').open=true;side.querySelector('[data-check="'+(n.checks.length-1)+'"] input:not([type=checkbox])').focus();break
   case 'check-remove':checkpoint();invalidate(b,n,'检查项变化');n.checks.splice(+act.closest('[data-check]').dataset.check,1);touch();graph();inspect(true);break
   case 'evidence':{const paths=await pick('file');if(paths.length&&host.isConnected&&n===active){checkpoint();invalidate(b,n,'证据变化');n.evidence=paths[0];touch();graph();inspect(true)}}break
   case 'view-evidence':if(n.evidence)openPath(n.evidence);else toast('请填写路径或链接');break
   case 'pass':setStatus(n,'通过');break
   case 'revise':setStatus(n,'需修改');break
   case 'more-prompts':allPrompts=!allPrompts;query='';inspect();break
   case 'pick':attachItem(n,pickSource(pickType),act.dataset.id);break
   case 'browse':go(pickSource(pickType),{web:pickType==='sites',pickFor:{flowId:b.id,nodeId:n.id,scene:b.domain,stage:n.title,query,allPrompts}});break
   case 'attach-file':{const files=await pick('files');if(host.isConnected&&n===active)addFiles(n,files)}break
   case 'attach-url':
   case 'attach-idea':{
    const link=act.dataset.act==='attach-url'
    popup(host,link?'引用网页':'附上文字',link?input('url','网页地址','','https://','autofocus required type="url"')+input('title','名称'):'<textarea name="body" required autofocus></textarea>',d=>{
     if(link&&!/^https?:\/\//i.test(d.url)){toast('仅支持 HTTP 或 HTTPS 地址');return false}
     const data=link?{id:uid(),title:d.title||d.url,url:d.url}:{id:uid(),title:first(d.body).slice(0,48),body:d.body}
     addReferences(n,[reference(link?'url':'idea',data)])
    },'加入引用')
   }break
   case 'remove-ref':{
    checkpoint()
    const a=plan.files.find(a=>!a.pin&&a.links.length===1&&a.links[0].r===n.refs[i])
    if(a)pinAt(a)
    invalidate(b,n,'步骤引用变化');n.refs.splice(i,1);touch();graph();inspect(true);break
   }
   case 'view-ref':{
    const r=n.refs[i],src=resolve(r)||r
    if(src.path||src.url)openPath(src.path||src.url)
   }break
   case 'goto-ref':go(n.refs[i].type,{id:n.refs[i].id});break
   case 'delete':popup(host,'移除「'+n.title+'」','<p>此画布将移除步骤和它的连接，源文件和其他画布不变。可在当前页面撤销。</p>',()=>{
    checkpoint()
    for(const a of plan.lookup.get(n.id).media)if(!a.pin&&a.links.length===1)pinAt(a)
    invalidate(b,n,'移除上游步骤');b.edges=b.edges.filter(r=>r.from!==n.id&&r.to!==n.id);b.nodes.splice(b.nodes.indexOf(n),1)
    active=b.nodes[0];selected=new Set(active?[active.id]:[]);tab='read';panelHidden=true;touch();paint();fit()
   },'移除步骤');break
  }
 }
 side.onfocusout=()=>{lastEdit=null}
 side.oninput=ev=>{
  const t=ev.target,n=active
  if(!n)return
  if(t.hasAttribute('data-search')){query=t.value;picks();return}
  if(t.matches('select,[type=checkbox]'))return
  const k=t.dataset.field
  checkpoint(t)
  if(k){
   const shared=['original','hypothesis','confirmed'].includes(k)
   if(shared){if(k!=='hypothesis')for(const o of b.nodes)if(!predecessors(o.id).length)invalidate(b,o,'画布需求变化');b[k]=t.value}
   else{
    if(!['title','branch'].includes(k)&&(!['result','evidence'].includes(k)||n.status==='通过'))invalidate(b,n,'步骤内容变化')
    if(k==='prompt'){n.origin='本次编写';t.parentElement.firstChild.textContent='本步提示词 · 本次编写'}
    if(b.production&&n[k]!==t.value&&!['title','branch'].includes(k))n.verification='待验证'
    n[k]=t.value
   }
  }else if(t.closest('[data-check]')){
   invalidate(b,n,'检查项调整')
   n.checks[+t.closest('[data-check]').dataset.check].text=t.value
  }else if(t.closest('[data-index]')){
   const r=n.refs[+t.closest('[data-index]').dataset.index]
   if(t.hasAttribute('data-reason'))r.reason=t.value
   else if(t.hasAttribute('data-prompt')){invalidate(b,n,'本步提示词调整');r.body=t.value}
  }
  touch()
  if(!req)req=requestAnimationFrame(()=>{req=0;if(host.isConnected)graph()})
 }
 side.onchange=ev=>{
  const t=ev.target,n=active
  if(t.hasAttribute('data-topic')){
   checkpoint();n.topic=t.value;touch();graph()
  }else if(t.hasAttribute('data-status'))setStatus(n,t.value)
  else if(t.hasAttribute('data-reftype')){pickType=t.value;query='';allPrompts=false;inspect()}
  else if(t.hasAttribute('data-use')){
   checkpoint();invalidate(b,n,'引用用途调整');n.refs[+t.closest('[data-index]').dataset.index].use=t.value;touch();graph()
  }else if(t.matches('[type=checkbox]')){
   checkpoint()
   if(n.status==='通过')invalidate(b,n,'检查状态调整')
   n.checks[+t.closest('[data-check]').dataset.check].done=t.checked;touch();graph()
  }
 }
 const local=(x,y)=>{
  const r=stage.getBoundingClientRect()
  return {x:(x-r.left-v.x)/v.z,y:(y-r.top-v.y)/v.z}
 }
 const point=ev=>local(ev.clientX,ev.clientY)
 function nodeAt(x,y){return byId(document.elementFromPoint(x,y)?.closest('[data-node]')?.dataset.node)}
 function finishPointer(){
  drag=null;$('.wf-future').removeAttribute('d');$('.wf-marquee').hidden=true;stage.classList.remove('wf-moving','wf-linking')
 }
 stage.onwheel=ev=>{
  ev.preventDefault();const r=stage.getBoundingClientRect()
  if(ev.target.closest('.wc-route')){ev.target.closest('.wc-route').scrollLeft+=ev.deltaY;return}
  if(ev.shiftKey&&!drag){v.autofit=false;follow=false;v.x-=ev.deltaY||ev.deltaX;position();return}
  if(!drag)zoom(v.z*Math.exp(-clamp(ev.deltaY,-160,160)*.0018),ev.clientX-r.left,ev.clientY-r.top)
 }
 function pinAt(a){
  if(!a.pin){
   a.pin={id:'media:'+uid(),ref:clone(a.ref),x:a.x,y:a.y}
   ;(v.media??=[]).push(a.pin)
  }
  a.pin.x=a.x;a.pin.y=a.y
 }
 const cardAt=(x,y)=>document.elementFromPoint(x,y)?.closest('.wf-node')
 let blankPresses=0
 stage.onpointerdown=ev=>{
  blankPresses=ev.target===stage?blankPresses+1:0
  if((ev.button!==0&&ev.button!==1)||drag||ev.target.closest('[data-act],[data-edge],[data-cable],.wf-toolbar,.wf-hud,.wc-route,.wc-map'))return
  const el=ev.target.closest('[data-key]'),group=ev.target.closest('[data-group]')?.dataset.group
  const item=el&&plan.all.find(o=>o.key===el.dataset.key),port=ev.target.closest('[data-port]')?.dataset.port
  const start=point(ev),tag=group||(!ev.altKey&&item?.n?.groupId)
  const mode=ev.button===1?'pan':port?'link':item||group?'move':ev.shiftKey||selectMode?'box':'pan'
  const choices=mode!=='move'?[]:tag?plan.cards.filter(c=>c.n.groupId===tag)
     :item.n&&selected.size>1&&selected.has(item.n.id)?plan.cards.filter(c=>selected.has(c.n.id)):[item]
  const els=new Map([...$('.wf-nodes').children].map(el=>[el.dataset.key,el]))
  drag={id:ev.pointerId,mode,port,item,group,start,thumb:!!ev.target.closest('.wc-file-thumb'),left:ev.clientX,top:ev.clientY,x:v.x,y:v.y,
    list:choices.map(o=>({o,x:o.x,y:o.y,el:els.get(o.key)}))}
  stage.setPointerCapture(ev.pointerId)
 }
 stage.onpointermove=ev=>{
  const d=drag
  if(!d||d.id!==ev.pointerId)return
  const dx=ev.clientX-d.left,dy=ev.clientY-d.top
  if(!d.started&&Math.hypot(dx,dy)<4)return
  if(!d.started){
   d.started=true
   if(d.mode==='move')checkpoint()
   if(d.mode==='move'||d.mode==='pan')stage.classList.add('wf-moving')
   follow=false;v.autofit=false
  }
  const p=point(ev)
  if(d.mode==='move'){
   for(const {o,x,y,el}of d.list){
    o.x=x+dx/v.z;o.y=y+dy/v.z
    el.style.left=o.x+'px';el.style.top=o.y+'px'
   }
   wires()
  }else if(d.mode==='pan'){
   v.x=d.x+dx;v.y=d.y+dy;position()
  }else if(d.mode==='link'){
   const o=d.item,path=d.port==='in'?drawPath(p.x,p.y,o.x,o.y+H/2):drawPath(o.x+W,o.y+H/2,p.x,p.y)
   $('.wf-future').setAttribute('d',path);stage.classList.add('wf-linking')
   $('.wf-drop')?.classList.remove('wf-drop')
   cardAt(ev.clientX,ev.clientY)?.classList.add('wf-drop')
  }else{
   const r=stage.getBoundingClientRect(),box=$('.wf-marquee')
   box.hidden=false;box.style.cssText=`left:${Math.min(ev.clientX,d.left)-r.left}px;top:${Math.min(ev.clientY,d.top)-r.top}px;width:${Math.abs(dx)}px;height:${Math.abs(dy)}px`
  }
 }
 stage.onpointerup=ev=>{
  const d=drag
  if(!d||d.id!==ev.pointerId)return
  const p=point(ev),o=d.item,n=o?.n,hit=cardAt(ev.clientX,ev.clientY)?.dataset
  finishPointer();$('.wf-drop')?.classList.remove('wf-drop')
  if(!d.started){
   if(d.port==='media')pickStep(o)
   else if(d.port)chooseConnection(n,d.port==='in')
   else if(o?.idea)navigate(o.source.n)
   else if(o?.outcome)inspectResult(o)
   else if(o?.links)d.thumb?viewMedia(o):selectFile(o)
   else if(n&&(ev.shiftKey||selectMode)){
    if(selected.has(n.id))selected.delete(n.id);else selected.add(n.id)
    graph()
   }else if(n)readStep(n)
   else if(d.mode==='pan'&&ev.button===0){
    dismiss()
   }
   return
  }
  if(d.mode==='move'){
   for(const {o}of d.list){
    if(o.links){pinAt(o);if(fileKey===o.key)fileKey=o.pin.id}
    else{
     ;(v.spots??={})[o.key]={x:o.x,y:o.y}
     if(o.n)Object.assign(o.n,{x:o.x,y:o.y})
    }
   }
   touch(false);graph()
  }else if(d.mode==='link'){
   const other=byId(hit?.node)
   if(d.port==='media'){
    if(other)bindFile(o,other)
    else if(!hit)extraStep(null,{x:p.x-W/2,y:p.y-H/2},false,o)
    else toast('请连到步骤，或拖到空白处新建步骤')
   }else if(hit?.asset)bindFile(plan.files.find(a=>a.key===hit.asset),n)
   else if(other)d.port==='in'?connect(other.id,n.id):connect(n.id,other.id)
   else if(!hit)extraStep(n,{x:p.x-W/2,y:p.y-H/2},d.port==='in')
  }else if(d.mode==='box'){
   const a=d.start
   const subset=plan.cards.filter(c=>c.x+W>=Math.min(a.x,p.x)&&c.x<=Math.max(a.x,p.x)&&c.y+H>=Math.min(a.y,p.y)&&c.y<=Math.max(a.y,p.y))
   selected=new Set(subset.map(c=>c.n.id))
   active=subset[0]?.n||active;panelHidden=true;fileKey=''
   selectMode=false;control('select').classList.remove('wf-on');paint()
  }
 }
 stage.onlostpointercapture=()=>{if(drag){finishPointer();paint()}}
 stage.ondblclick=ev=>{if(blankPresses>=2&&ev.target===stage){const p=point(ev);extraStep(null,{x:p.x-W/2,y:p.y-H/2})}}
 side.ondragstart=ev=>{
  const item=ev.target.closest('[data-act=pick]')
  if(!item)return
  ev.dataTransfer.setData('application/x-yunxi-ref',JSON.stringify({id:item.dataset.id,type:pickSource(pickType)}))
  ev.dataTransfer.effectAllowed='copy'
 }
 stage.ondragover=ev=>{
  ev.preventDefault();ev.dataTransfer.dropEffect='copy'
  $('.wf-drop')?.classList.remove('wf-drop');ev.target.closest('[data-node]')?.classList.add('wf-drop')
 }
 stage.ondragleave=ev=>{if(!stage.contains(ev.relatedTarget))$('.wf-drop')?.classList.remove('wf-drop')}
 function targetFor(x,y){

  const p=local(x,y)
  return nodeAt(x,y)||(!panelHidden&&!fileKey&&active)||extraStep(null,{x:p.x-W/2,y:p.y-H/2})
 }
 stage.ondrop=ev=>{
  ev.preventDefault();$('.wf-drop')?.classList.remove('wf-drop')
  const d=ev.dataTransfer,raw=d.getData('application/x-yunxi-ref')
  if(raw){
   try{
    const data=JSON.parse(raw),obj=resolve(data),path=obj?.path
    if(path&&mediaKind(path)&&!template){const p=point(ev);addMedia([path],{x:p.x-W/2,y:p.y-H/2},nodeAt(ev.clientX,ev.clientY),reference(data.type,obj))}
    else attachItem(targetFor(ev.clientX,ev.clientY),data.type,data.id)
   }catch{toast('无法读取引用')}
   return
  }
  if(d.files.length)return
  const text=(d.getData('text/uri-list')||d.getData('text/plain')).trim()
  if(!text||template)return
  const link=/^https?:\/\//i.test(text)
  addReferences(targetFor(ev.clientX,ev.clientY),[reference(link?'url':'idea',{id:uid(),title:first(text).slice(0,48),body:text,url:text})])
 }
 root.addEventListener('nativefiles',ev=>{
  if(template||!host.isConnected||host.querySelector('dialog'))return
  const {x,y,paths}=ev.detail
  if(!paths?.length)return
  const p=local(x,y),hit=nodeAt(x,y),rest=paths.filter(t=>!mediaKind(t))
  if(rest.length<paths.length)addMedia(paths,{x:p.x-W/2,y:p.y-H/2},hit)
  if(rest.length)addFiles(hit||targetFor(x,y),rest)
 })
 host.onkeydown=ev=>{
  if(ev.isComposing||ev.target.closest('input,textarea,select,dialog'))return
  const k=ev.key.toLowerCase()
  if(ev.ctrlKey&&['z','y'].includes(k)){ev.preventDefault();rewind(k==='z'&&!ev.shiftKey)}
  if(ev.key==='Escape'&&!drag&&selected.size<=1&&!panelHidden){ev.preventDefault();ev.stopPropagation();dismiss();return}
  if(ev.key==='Escape'&&drag){ev.preventDefault();ev.stopPropagation();if(drag.mode==='move'&&drag.started)rewind();finishPointer();return}
  if(ev.key==='Escape'&&selected.size>1){ev.preventDefault();ev.stopPropagation();clearSelection()}
 }
 stage.addEventListener('focusin',ev=>{
  const el=ev.target.closest('[data-key]');if(!el||!ev.target.matches(':focus-visible'))return
  const n=plan.all.find(o=>o.key===el.dataset.key),w=stage.clientWidth,h=stage.clientHeight
  if(!n)return
  const x=n.x*v.z+v.x,y=n.y*v.z+v.y
  if(x<20||x+W*v.z>w-20||y<62||y+H*v.z>h-75){v.autofit=false;v.x=w/2-(n.x+W/2)*v.z;v.y=h/2-(n.y+H/2)*v.z;position();save()}
  stage.scrollTop=stage.scrollLeft=0
 })
 const ro=new ResizeObserver(()=>{
  if(!host.isConnected)return
  if(!drag&&v.autofit)fit()
  else if(!drag&&!panelHidden&&follow)fit(true)
  else syncTrack()
 })
 const renderAttached=()=>{
  if(!host.isConnected)return
  const fresh=(template?db.templates:db.flows).find(t=>matchesBoard(t,b.id))
  if(!fresh){hub(root,{});return}
  if(fresh!==b||(leftAt&&b.updated!==leftAt)){b=fresh;undo=[];redo=[];reset();versionDirty=false;lastEdit=null}
  ro.observe(stage)
  const scroll=v.scroll||0
  paint();if(!leftAt){if(!panelHidden&&active)fit(true);else overview()}
  if(arg.compose){const id=arg.compose;arg.compose=null;appendTemplate(id)}
  $('.wf-scroll')?.scrollTo(0,scroll)
  if(arg.attach&&active&&!template){
   const a=arg.attach;arg.attach=null
   if(a.type==='resources'&&isSite(resolve(a)))pickType='sites'
   if((arg.nodeId&&!byId(arg.nodeId))||(arg.id&&arg.id!==b.id)){toast('原步骤已改变，未加入引用。');return}
   if(arg.nodeId)active=byId(arg.nodeId)
   if(a.type==='skills'&&Array.isArray(a.ids)){
    const cards=a.ids.map(id=>db.skills.find(r=>r.id===id))
    if(!cards.length||cards.some(r=>!r)){toast('组合中有已移除的技能，请重新选择');return}
    addReferences(active,cards.map(r=>reference('skills',r)))
   }else attachItem(active,a.type,a.id)
   const match=active.refs.findIndex(x=>x.type===a.type&&x.id===a.id)
   const item=side.querySelector('.wf-ref[data-index="'+match+'"]')
   if(item){
    item.scrollIntoView({block:'nearest'})
    if(motion())item.animate([{backgroundColor:'var(--soft)'},{backgroundColor:'var(--wf-light)'}],{duration:660})
   }
  }
 }
 root.addEventListener('returning',renderAttached)
 root.addEventListener('leaving',()=>{host.querySelector('.wc-lightbox')?.close();previews.disconnect();onScreen.disconnect();ro.disconnect();leftAt=b.updated;versionDirty=false;if(!template&&db.flows.includes(b))remember('flows',b.id);save()})
 if(!template)remember('flows',b.id)
 renderAttached()
 if(!host.isConnected||!stage.clientWidth)requestAnimationFrame(()=>renderAttached())
}

// Four catalogues share storage, filtering, selection and return anchors.
import {isSite,siteHost,siteKey,shelfType} from './resource-folders.js'
import {siteMark,paintMarks} from './site-browser.js'
import {mountPrompts} from './prompt-library.js'
import {mountResources,resourceDefaults} from './resource-browser.js'
import {archived,resolveRecord,formatOf} from './resource-index.js'
import {startingFolder,matchesFolder,docRow,docTarget,docPlacement,docFields,mountDocFolders} from './doc-folders.js'
import * as core from './core.js'
import {skillRole} from './skill-scenes.js'
import {initShelves,shelves,filed,assign,organize,resolveName,groupSelect} from './shelves.js'
const {db,save,go,uid,toast,copy,pick,openPath,mediaURL,remember,rpc,flush,meta}=core
const names={docs:'知识库',skills:'技能库',resources:'资源库'}
const verbs={docs:'添加文档',skills:'收录技能',resources:'收藏素材'}
const hints={docs:'搜索整个知识库的文件夹、文档或标签',skills:'按任务找，例如「拆解参考视频」',resources:'按灵感、用途、来源搜索'}
const messages={docs:'从本机挑选一份文档。默认只记位置，打开时仍用原来的软件。',skills:'先写清这项技能能解决什么问题。需要时，再为它加上效果示例。',resources:'收下一张图、一段视频或一个灵感链接。原文件保留在原处。'}
const glyphs={
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 search:'M17 17l5 5 M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0',
 plus:'M5 12h14M12 5v14',close:'M6 6l12 12M18 6 6 18',
 star:'m12 2.4 3 6.2 6.8 1-4.9 4.8 1.2 6.8-6.1-3.2L5.9 21.2l1.2-6.8-4.9-4.8 6.8-1Z',
 copy:'M10 9h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM15 5V4q0-2-2-2H5Q3 2 3 4v10q0 2 2 2',
 edit:'M4 15 16 3a2.8 2.8 0 0 1 4 4L8 19l-5 1ZM13 6l4 4m-4 10h8',
 out:'M14 4h6v6m0-6L10 14m0-9H6Q4 5 4 7v11q0 2 2 2h11q2 0 2-2v-4',
 folder:'M2 9h20l-2 10q-.2 1-2 1H4q-2 0-2-2V6q0-2 2-2h5l2 2h8v3',
 unlink:'M9 4H4a2 2 0 0 0-2 2v6m13-8h5a2 2 0 0 1 2 2v6M4 20h16M7 12h10',
 notes:'M5 4q0-2 2-2h7l5 5v13q0 2-2 2H7q-2 0-2-2ZM14 2v5h5M9 12h6m-6 4h4',
 shapes:'M7 2 2 10h10ZM14 15h7v6h-7ZM10 17.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M18 3v7m-3.5-3.5h7',
 pic:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Zm-2 14 5-5 4 4 5-7 4 5M9 7a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 link:'M8 8 5 11a5.7 5.7 0 0 0 8 8l3-3m0-1 3-3a5.7 5.7 0 0 0-8-8L8 7m.5 8 7-7',
 web:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2C6 8 6 16 12 22 18 16 18 8 12 2Z',
 play:'M21 12 6 3v18Z',code:'m8 7-6 5 6 5m8-10 6 5-6 5M14 3l-4 18',
 box:'m12 2 9 5v10l-9 5-9-5V7Zm0 20V12m-9-5 9 5 9-5m-13.5-2.5 9 5',
 check:'m4 12 5 5L20 6',down:'m6 9 6 6 6-6',back:'M20 12H4m7-7-7 7 7 7'
}
const views=new Map()
const norm=s=>String(s??'').replace(/\s+/gu,'').toLowerCase()
const words=s=>String(s||'').split(/[，,、;；]/).map(x=>x.trim()).filter(Boolean)
const base=p=>String(p||'').split(/[\\/]/).at(-1)||'未命名'
const ext=p=>String(p||'').split(/[?#]/)[0].split('.').at(-1).toLowerCase()
const isImage=p=>/^(jpe?g|webp|png|bmp|avif|gif)$/.test(ext(p))
const isMovie=p=>/^(mp4|webm|mov|m4v)$/.test(ext(p))
const label=r=>r.title||base(r.path||r.url)
const skillOrigins=['自主沉淀','网络引入','插件提供','平台内置','待核实']
const originOf=r=>skillOrigins.includes(r.origin)?r.origin:'待核实'
function originMark(r){
 const kind=originOf(r),note=r.originNote||r.source||'请在编辑中补充出处'
 return '<span class="li-origin" data-origin="'+kind+'" title="'+t(note)+'">'+kind+'</span>'
}
const source=r=>r.source||r.url||r.path||r.install||''
const date=t=>t?new Date(t).toLocaleDateString('zh-CN'):''
const selected=(a,b)=>a===b?' selected':''
const checked=v=>v?' checked':''
const kind=r=>r.kind||'Skill'
const t=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const LIMIT=60

function glyph(id,size=17){return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[id]||glyphs.notes}"/></svg>`}
function btn(action,text,ic,classes='',extra=''){
 const short=classes.includes('li-icon')
 return `<button type="button" class="li-btn ${classes}" data-action="${action}" ${extra} title="${t(text)}" aria-label="${t(text)}">${ic?glyph(ic):''}${short?'':t(text)}</button>`
}
const opts=(arr,value)=>arr.map(x=>Array.isArray(x)?`<option value="${t(x[0])}"${selected(value,x[0])}>${t(x[1])}</option>`:`<option${selected(value,x)}>${t(x)}</option>`).join('')
const fav=r=>btn('fav',r.favorite?'取消星标':'加星标','star','li-icon'+(r.favorite?' li-fav':''),`aria-pressed="${!!r.favorite}"`)
const pathNorm=p=>String(p||'').replaceAll('/','\\').toLowerCase()
const find=(type,id)=>db[type]?.find(r=>r.id===id)
const badge=(text,on=false)=>`<span class="li-tag${on?' li-good':''}">${t(text)}</span>`
const pair=(k,v)=>v?`<div><dt>${t(k)}</dt><dd>${t(v)}</dd></div>`:''
function field(name,k,r,flags='',hint='',choices=[]){
 const v=r[name]??'', attrs=`name="${name}" placeholder="${t(hint)}" ${flags.includes('!')?'required':''}`
 const html=choices.length?`<select ${attrs}>${opts(choices,v)}</select>`:flags.includes('T')?`<textarea rows="${flags.includes('B')?7:2}" ${attrs}>${t(v)}</textarea>`:
 `<input type="text" ${attrs} value="${t(v)}">`
 return `<label class="li-field ${flags.includes('W')?'li-wide':''}"><span>${k}${flags.includes('!')?' *':''}</span>${html}</label>`
}
const tick=(key,caption,r)=>`<label class="li-tick"><input type="checkbox" name="${key}"${checked(r[key])}>${caption}</label>`
const pathInput=(name,v,caption='文件位置',kind='file')=>`<label class="li-field li-wide"><span>${caption}</span><div class="li-inline"><input name="${name}" value="${t(v)}" placeholder="粘贴完整路径或浏览选择">${btn('browse','浏览','folder','',`data-pick="${name}" data-kind="${kind}"`)}</div></label>`
const safeUrl=v=>{try{const u=new URL(v);return /^https?:$/.test(u.protocol)&&!(u.username||u.password)}catch{return false}}
// Small local illustrations make the empty catalogue recognizable before the first import.
function introMark(type,web){
 const marks={
  docs:'<path d="M31 65V24h29l8 7h44v35" fill="var(--soft)"/><g class="li-lift"><rect x="47" y="11" width="49" height="54" rx="6" fill="var(--surface)" transform="rotate(6 72 38)"/><path d="M60 25l24 3m-25 5 20 2m-21 6 24 2"/></g><path d="M25 41h93l-7 32H33Z" fill="var(--soft)"/><path d="M58 51h27" stroke-width="3"/>',
  skills:'<path d="m37 54 35 18 35-18-35-18Z" fill="var(--soft)"/><path d="M37 63l35 18 35-18"/><g class="li-lift" fill="var(--surface)"><path d="M72 7 94 19V42L72 54 50 42V19Z"/><path d="m50 19 22 12 22-12M72 31v23"/><path d="m61 13 22 12"/></g>',
  resources:'<rect x="31" y="18" width="74" height="52" rx="7" fill="var(--soft)" transform="rotate(-9 70 45)"/><g class="li-lift"><g transform="rotate(6 75 49)"><rect x="39" y="21" width="74" height="53" rx="6" fill="var(--surface)"/><circle cx="61" cy="36" r="6" fill="var(--soft)"/><path d="m46 63 17-15 8 7 20-20 14 13v16H46Z" fill="var(--soft)"/></g></g>',
  prompts:'<rect x="38" y="20" width="72" height="53" rx="6" fill="var(--soft)" transform="rotate(6 71 45)"/><g class="li-lift"><rect x="31" y="13" width="69" height="54" rx="6" fill="var(--surface)"/><path d="m49 31-6 6 6 6m31-12 6 6-6 6m-17 1 4-13M44 53h37"/></g>',
  web:'<circle cx="72" cy="42" r="31" fill="var(--soft)"/><ellipse cx="72" cy="42" rx="14" ry="31"/><path d="M41 42h62M45 27h54M45 57h54"/><path class="li-lift" d="M84 44l31 13-13 4-4 13Z" fill="var(--surface)"/>'
 }
 return '<svg aria-hidden="true" class="li-intro" viewBox="0 0 144 88" stroke="currentColor" stroke-width="1.55" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M22 29v8m-4-4h8m90-23v12m-6-6h12" opacity=".6"/>'+marks[web?'web':type]+'</svg>'
}
function media(p,detail=false){
 if(!p||(!isMovie(p)&&!isImage(p))||safeUrl(p))return ''
 if(!detail&&isMovie(p)&&/^[a-z]:[\\/]/i.test(p))return `<div class="li-play" data-clip="${t(p)}"><span class="li-poster"></span><span class="li-duration">${glyph('play',13)}<b>${t(ext(p).toUpperCase())}</b></span></div>`
 if(!detail&&(isMovie(p)||ext(p)==='gif'))return `<div class="li-play">${glyph('play',25)} <b>${t(ext(p).toUpperCase())}</b></div>`
 const src=t(mediaURL(p))
 return isMovie(p)?`<video controls preload="metadata" src="${src}"></video>`:`<img alt="本机素材" decoding="async" loading="lazy" src="${src}">`
}
// Decode just the first frame of visible local clips. No playback or frame export.
function galleryPosters(list,root){
 const visible=new Set(),queue=new Set(),loading=new Map()
 let waiting=false
 function drain(){
  if(waiting||!queue.size||!root.isConnected)return
  // Defer the video decoders, not the text, controls or selected item.
  const entering=[...root.getAnimations(),...list.getAnimations()].filter(a=>a.playState==='running')
  if(entering.length){
   waiting=true
   Promise.allSettled(entering.map(a=>a.finished)).then(()=>{waiting=false;drain()})
   return
  }
  while(queue.size&&loading.size<2){
   const card=queue.values().next().value
   queue.delete(card)
   if(!card.isConnected||!visible.has(card))continue
   const vid=document.createElement('video')
   vid.muted=true;vid.playsInline=true;vid.preload='auto'
   const timer=setTimeout(()=>finish(false),12000)
   function release(){
    clearTimeout(timer);vid.onerror=vid.onloadeddata=null
    vid.removeAttribute('src');vid.load()
    loading.delete(card)
   }
   function finish(ok){
    if(!loading.has(card))return
    const box=card.querySelector('.li-poster')
    try{
     if(!ok||!vid.videoWidth||!vid.videoHeight)throw Error('frame')
     const canvas=document.createElement('canvas')
     const scale=Math.min(1,900/Math.max(vid.videoWidth,vid.videoHeight))
     canvas.width=Math.max(1,Math.round(vid.videoWidth*scale))
     canvas.height=Math.max(1,Math.round(vid.videoHeight*scale))
     canvas.getContext('2d',{alpha:false}).drawImage(vid,0,0,canvas.width,canvas.height)
     box.replaceChildren(canvas)
     const sec=Math.round(vid.duration)
     if(Number.isFinite(sec))card.querySelector('b').textContent=`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`
    }catch{box.textContent='无法预览首帧'}
    finally{release();drain()}
   }
   loading.set(card,release)
   vid.onerror=()=>finish(false)
   vid.onloadeddata=()=>finish(true)
   vid.src=mediaURL(card.dataset.clip)
  }
 }
 function remove(card){
  visible.delete(card);queue.delete(card);loading.get(card)?.()
  card.querySelector('.li-poster').replaceChildren()
 }
 const watch=new IntersectionObserver(entries=>{
  for(const {target:card,isIntersecting} of entries){
   if(!list.contains(card))continue
   if(!isIntersecting)remove(card)
   else if(!visible.has(card)){visible.add(card);queue.add(card)}
  }
  drain()
 },{root:list})
 return {
  reset(){watch.disconnect();watch.takeRecords();visible.forEach(remove)},
  scan(){list.querySelectorAll('[data-clip]').forEach(x=>watch.observe(x))}
 }
}
function fileMark(r){
 const f=ext(r.path), token=/^(xlsx?|csv|xlsm)$/.test(f)?'xls':/^(pdf|pptx?)$/.test(f)?'pdf':'doc'
 return `<span class="li-file li-${token}">${t((f.length<=5?f:'FILE').toUpperCase())}</span>`
}
function matches(r,q,type){
 const src=norm([r.title,r.desc,r.tags,filed(type,r),(type==='docs'||type==='resources')&&filed(type,r)==='未分类'?'待整理':'',r.category,r.path,r.url,r.sourceNames?.join(' '),r.kind,r.notes,r.package,r.body,r.stage,r.scene,r.source,type==='skills'?originOf(r):'',r.originNote,r.usage,r.install,r.requires,r.environment,base(r.path)].join(' '))
 if(!q.trim())return true
 const query=norm(q)
 if(src.includes(query))return true
 if(type==='resources')return q.trim().split(/\s+/).every(term=>src.includes(norm(term))||formatOf(r).includes(term))
 if(type==='skills'&&skillOrigins.some(k=>query.includes(k)&&originOf(r)!==k))return false
 if(type==='skills'&&/(视频|镜头|动效|界面|配色|粒子)/.test(query)){
  const tokens=query.replace(/^(我要|需要|想要|帮我|请|要|做)+/,'').match(/参考视频|视频|镜头|动效|粒子|配色|界面|拆解|分析|转写|创作|剪辑|设计|复刻|重构/g)||[]
  const terms=tokens.filter(x=>!['分析','设计','创作'].includes(x))
  if(terms.length&&terms.every(x=>src.includes(x)||x==='参考视频'&&src.includes('视频')||x==='拆解'&&/分析|解读|理解|提取/.test(src)))return true
 }
 return q.trim().split(/\s+/).every(term=>src.includes(norm(term)))
}
const resourceUses=['候选','参考','实际使用','已替换']
function associations(type){
 const seen=new Map()
 const rank={'已替换':0,'候选':1,'参考':2,'实际使用':3}
 function collect(pid,refs){
  if(!pid)return
  for(const ref of refs||[]){
   if(ref.type!==type)continue
   if(!seen.has(ref.id))seen.set(ref.id,new Map())
   const links=seen.get(ref.id)
   const use=resourceUses.includes(ref.use)?ref.use:'候选'
   if(!links.has(pid)||rank[use]>rank[links.get(pid)])links.set(pid,use)
  }
 }
 for(const p of db.projects)collect(p.id,p.refs)
 for(const f of db.flows||[])for(const n of f.nodes||[])collect(f.projectId,n.refs)
 return seen
}
function missingText(s){return s&&!s.exists?`<div class="li-error">${t(s.error||'未找到文件，请重新定位。')}</div>`:''}
function editorFields(type,r){
 const f=(k,n,flags,hint,choices)=>field(k,n,r,flags,hint,choices)
 const title=f('title',type==='skills'?'名称':'标题',type==='skills'?'W!':'W',type==='docs'?'留空使用文件名':'可留空，自动从内容提取')
 const cat=f('category','我的分类','','选择已有分类，或输入新名称')+f('tags','标签','','用逗号分隔')
 const desc=f('desc','说明','WT')
 const notes=f('notes','补充说明','WT')
 const src=f('source','来源','W')
 if(type==='docs')return pathInput('path',r.path)+title+docFields(r.category)+f('tags','标签','W','用逗号分隔')+desc+(!r.managed?`<div class="li-wide li-benefit">${tick('move','移入知识库，校验后移除原件',{})}<p>默认原地登记，只记录路径。移入会改变文件位置，其他软件的旧链接可能失效。</p><small>目标目录 · ${t(meta.knowledgeDir)}</small></div>`:'<p class="li-wide">文件已在库内。重新定位只修改入口，不移动文件。</p>')
 if(type==='skills')return title+field('kind','类型',{kind:skillRole(r)},'','',['Skill','软件','插件','开发语言','设计术语','仓库','库与框架','图形库','图形接口','样式语言','项目经验','技能包','技术','工具'])+f('package','所属包','','选填')+f('desc','一句话用途','WT!','它能帮你做出什么？什么时候选它？')+f('usage','适用场景与使用方法','T')+f('avoid','不适用场景','T')+f('category','管理分类','','选择已有分类，或输入新名称')+f('tags','使用场景与标签','','例如，视频制作、建筑宣传片')+
 field('origin','来源类型',{origin:originOf(r)},'','',['待核实',...skillOrigins.slice(0,-1)])+f('source','原始出处','','仓库、作者、插件或项目名称')+f('originNote','来源说明（仅本机）','W','例如，参考了什么、自己做了哪些改进')+f('url','项目网址','W','https://…')+pathInput('path',r.path,'原文件或技能入口')+f('install','安装说明或原位置','WT')+f('requires','前置条件')+f('environment','验证环境与版本')+notes+
 `<div class="li-wide li-checks">${tick('favorite','收藏',r)}${tick('used','用过',r)}${tick('verified','已验证',r)}${tick('shared','允许 MCP 只读查阅此条',r)}</div><p class="li-wide">保存为目录记录。不会安装、运行或修改第三方文件。共享前请核对路径和说明。</p>`
 if(isSite(r))return f('url','网站地址','W!','https://…')+f('title','网站名称','W','留空使用域名')+
   f('desc','这个网站能做什么？','WT!','例如，预览文字入场动效并复制组件代码')+f('category','网站分类','','选择已有分类，或输入新名称')+f('tags','搜索标签','','用逗号分隔')+src+notes
 return title+f('url','参考链接','W','https://…')+pathInput('path',r.path,'本地图片、视频或其他文件')+
 f('desc','想借鉴哪里？','WT')+cat+src+f('license','授权情况','','',['未确认','个人使用','允许商用','自有','其他'])+notes
}
function exampleFields(r){
 return `<label class="li-field"><span>示例来源</span><select data-example-source><option value="resources">素材库</option><option value="sites">资源网站</option><option value="file">本机文件</option><option value="url">外部链接</option></select></label>
 <label class="li-field"><span>查找</span><input data-example-query type="search" placeholder="搜索名称、分类或用途"></label>
 <label class="li-field li-wide"><span>选择条目</span><select name="resourceId" required></select></label><div class="li-wide pj-site" data-example-info hidden></div>`+
 pathInput('path',r.path)+field('url','外部参考链接',r,'W','https://…')+field('caption','演示说明',r,'WT','例如 调整前 / 调整后')+
 field('status','案例性质',r,'','',['参考','本机实测'])+field('environment','版本与环境',r)+field('source','来源',r)+field('tech','技术和技能',r)
}


function form(title,body,onSubmit,verb='保存',danger=false){
 const modal=core.modal(title,`<form class="li-form">
 <div class="li-grid">${body}</div>
 <div class="li-foot"><div role="alert"></div>
 ${btn('cancel','取消')}<button type="submit" class="li-btn ${danger?'li-danger':'li-primary'}">${verb}</button></div></form>`,655)
 const el=modal.querySelector('.li-form'), err=el.querySelector('[role=alert]')
 const submit=el.querySelector('button[type=submit]')
 const dialog=el.closest('dialog')
 const fingerprint=()=>JSON.stringify([...new FormData(el)])
 let initial=fingerprint(),submitting=false
 el.markClean=()=>{initial=fingerprint();if(dialog)delete dialog.dataset.dirty}
 async function cancel(){
  if(submitting)return
  if(initial===fingerprint())return core.closeModal()
  if(dialog?.matches('.shell-modal')&&dialog.requestClose){
   dialog.dataset.dirty='true';dialog.requestClose();return
  }
  if(await core.confirmBox('本次填写的内容还未保存。','放弃修改？'))core.closeModal()
 }
 el.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229||submit.disabled)return
  if(e.ctrlKey&&e.key==='Enter'){e.preventDefault();el.requestSubmit()}
 }
 el.querySelector('input:not([type=checkbox]),textarea,select')?.focus({preventScroll:true})
 el.addEventListener('click',async e=>{
  const b=e.target.closest('button')
  if(b?.dataset.action==='cancel')return cancel()
  if(b?.dataset.action==='browse'){
   try{
    const [p]=await pick(b.dataset.kind||'file')
    if(p){const field=el.elements.namedItem(b.dataset.pick);field.value=p;field.dispatchEvent(new Event('input',{bubbles:true}));field.focus()}
   }catch(ex){err.textContent=ex.message}
  }
 })
 el.onsubmit=async e=>{
  e.preventDefault()
  if(submit.disabled)return
  err.textContent=''
  const data={}
  for(const [k,v] of new FormData(el))data[k]=k==='body'?v:v.trim()
  el.querySelectorAll('input[type=checkbox]').forEach(box=>data[box.name]=box.checked)
  const close=dialog?.querySelector('.modal-top button')
  const protect=e=>{e.preventDefault();e.stopImmediatePropagation()}
  const inputs=[...el.elements].filter(x=>!x.disabled)
  try{
   submitting=true;inputs.forEach(x=>x.disabled=true)
   if(close)close.disabled=true
   dialog?.addEventListener('cancel',protect,true)
   submit.textContent='正在保存…'
   const after=await onSubmit(data,el)
   if(after===false)return
   if(el.isConnected)core.closeModal()
   if(typeof after==='function')after()
  }catch(ex){err.textContent=ex.message||String(ex);err.scrollIntoView({block:'nearest'})}
  finally{
   submitting=false;inputs.forEach(x=>x.disabled=false)
   if(close)close.disabled=false
   dialog?.removeEventListener('cancel',protect,true)
   submit.textContent=verb
  }
 }
 return el
}

function exampleBody(r,i){
 const a=r.resourceId?resolveRecord(db,'resources',r.resourceId):r
 const path=a?.path||a?.url
 return `<figure class="li-example">
 <div class="li-actions"><b>${t(r.caption||a?.title||'效果示例')}</b>${badge(r.status||'参考')}
 ${btn('example-edit','修改示例','edit','li-icon',`data-n="${i}"`)}${btn('example-remove','移除示例引用','unlink','li-icon',`data-n="${i}"`)}</div>
 ${!a?'<p>关联的资源已移除，可重新选择。</p>':isSite(a)?'<div class="ws-heading">'+siteMark(a)+'<span>'+t(a.desc||siteHost(a.url))+'</span></div>':media(a.path,true)}
 <figcaption>${t([r.tech,r.source,r.environment].filter(Boolean).join(' · '))}</figcaption>
 ${path?btn('example-open',a?.path?'打开原文件':'打开链接','out','',`data-n="${i}"`):''}</figure>`
}
function roleText(refs){
 const uses=Array.from(new Set(refs.values()))
 return uses.length?uses.join(' · '):'未使用'
}
function subtitle(type,r){
 if(type==='docs')return r.managed?'库内文件':'原地登记'
 if(type==='resources')return r.kind==='网站'?'资源网站':isImage(r.path)?'图像':isMovie(r.path)?'视频':r.path?'本地文件':'灵感'
 return kind(r)
}
function metadata(type,r,refs){
 let info=pair('原分类',r.category!==filed(type,r)?r.category:'')+pair('标签',r.tags)
 if(type==='skills')info=pair('适用与用法',r.usage)+pair('不适用',r.avoid)+pair('原始出处',r.source)+pair('项目网址',r.url)+pair('技能入口',r.path)+pair('安装说明',r.install)+pair('前置条件',r.requires)+pair('所属包',r.package)+pair('验证环境',r.environment)+info
 if(type==='resources')info+=pair('原文件名',r.sourceNames?.join('、'))+pair('文件',r.path)+pair('链接',r.url)+pair('来源',r.source)+(r.kind!=='网站'?pair('授权',r.license||'未确认'):'')
 if(type==='docs')info=pair('磁盘位置',r.path)+info+pair('上次打开',date(r.lastOpened))
 info+=pair('备注',r.notes)+pair('最近编辑',date(r.updated))
 const projects=[...refs].map(([id,use])=>`<button type="button" data-project="${t(id)}" data-action="project">${glyph('out',14)}${t(find('projects',id)?.title||'项目')} · ${t(use)}</button>`).join('')
 return `<dl class="li-info">${info}</dl>${projects?`<div class="li-projects">${projects}</div>`:''}`
}
const revealOnly=path=>/\.(?:zip|hdx|blend|html?|7z|rar|json)$/i.test(path||'')
function detail(type,r,refs,choosing){
 const docs=type==='docs',resources=type==='resources',skills=type==='skills'
 const site=resources&&isSite(r)
 const action=site?btn('open','打开网站','out','li-primary'):skills?(source(r)?btn('copy','复制来源','copy','li-primary'):btn('copy','复制说明','copy','li-primary')):
 resources&&r.path&&revealOnly(r.path)?'':r.path||r.url?btn('open',revealOnly(r.path)?'定位文件':r.path?'打开文件':'打开网站','out','li-primary'):''
 const examples=skills?`<div class="li-examples">${(r.examples||[]).map(exampleBody).join('')}${btn('example-add','添加效果示例','pic')}</div>`:''
 return `<div class="li-detailbar">${btn('close','关闭详情','close','li-icon')}${choosing?btn('choose','引用到当前步骤','check','li-primary'):badge(subtitle(type,r))}
 <span class="li-spacer"></span>${choosing?'':fav(r)+btn('edit','编辑','edit')+(resources?btn('remove','删除','trash','rx-delete'):btn('remove','移除入口','unlink','li-icon'))}</div>
 <div class="li-reading">${site?'<div class="ws-heading">'+siteMark(r)+'<h2>'+t(label(r))+'</h2></div><p class="li-blurb">'+t(r.desc||'编辑网站，补充一句话用途。')+'</p>':'<h2>'+t(label(r))+'</h2>'}
 ${choosing?badge(subtitle(type,r)):''}
 ${skills?`<div class="li-marks">${originMark(r)}${badge(r.verified?'已验证':'未验证',r.verified)}${badge(r.used?'用过':'未记录使用')}${badge(r.shared?'MCP 可查':'本地私有')}</div>${r.originNote?`<div class="li-origin-note">${t(r.originNote)}</div>`:''}`:''}
 ${choosing?'':docs?docPlacement(r):groupSelect(type,r)}
 <div class="li-actions">${action}
 ${resources&&!site&&r.path?btn('reveal','打开所在文件夹','folder',revealOnly(r.path)?'li-primary':''):''}
 ${!choosing&&(docs||r.path&&resources&&!site)?btn('locate',resources?'更改路径':'重新定位','folder'):''}
 ${r.url&&resources&&r.path&&!site?btn('website','参考链接','web'):''}
 ${resources||docs?btn('copy',r.url?'复制链接':r.path?'复制路径':'复制说明','copy'):''}
 ${resources&&!site&&!choosing?btn('project-link','关联项目','link'):''}
 ${skills&&kind(r)==='技能包'?btn('package','查看包内条目','box')+btn('add-in','添加包内条目','plus'):''}
 ${skills&&(r.path||r.url)?btn('open',r.path?'打开本地文件':'打开网址','out'):''}
 ${skills&&r.v1?.attachmentPath&&r.path!==r.v1.attachmentPath?btn('legacy-copy','查看留档','folder'):''}
 </div>
 <div class="li-stat"></div>
 ${!site&&r.desc?`<p class="li-blurb">${t(r.desc)}</p>`:''}
 ${resources&&!site?media(r.path,true):''}${examples}${metadata(type,r,refs)}</div>`
}
function row(type,r,refs,choosing){
 const normal=`<b>${t(label(r))}</b>`
 const pickBtn=choosing?btn('choose','选择','check'):''
 let content,actions
 const metaText=[filed(type,r),r.tags].filter(Boolean).join(' · ')
 if(type==='docs'){
  actions=pickBtn+fav(r)+btn('open',revealOnly(r.path)?'定位':'打开','out')
  return docRow(r,{label,fileMark,actions})
 }else if(type==='skills'){
  content=`<div>${normal}<div class="li-lineage">${originMark(r)}<small>${t([filed(type,r)==='未分类'?'':filed(type,r),skillRole(r),r.package].filter(Boolean).join(' · '))}</small></div></div><div class="li-description">${t(r.desc||r.usage||'尚未填写用途')}</div><div class="li-extra li-description">${t(r.usage||r.requires||'—')}</div><span>${r.verified?badge('已验证',true):'未验证'}<small>${r.shared?'MCP 可查':'本地私有'}${r.examples?.length?' · 示例 '+r.examples.length:''}</small></span>`
  actions=pickBtn+fav(r)+btn('copy',source(r)?'复制来源':'复制说明','copy','li-icon')
 }
 return `<article class="li-item" data-id="${t(r.id)}" draggable="true">
 <button type="button" data-action="detail" class="li-body" title="${t(label(r))}">${content}</button><div class="li-rowactions">${actions}</div></article>`
}


export function renderLibrary(root,type,arg={}){
 if(type==='prompts'){initShelves();return mountPrompts(root,arg,{t,words,form,field,tick,introMark,associations})}
 const docs=type==='docs',skills=type==='skills',resources=type==='resources'
 initShelves()
 const chosen=arg.pickFor
 const board=chosen&&(find('flows',chosen.flowId)||find('templates',chosen.flowId))
 const node=board?.nodes?.find(n=>n.id===chosen.nodeId)
 const defaultTab=docs?'文件夹':skills?'全部':resources?'灵感与素材':'全部'
 const labels=skills?['全部','Skill','技术与工具','技能包']:['灵感与素材','资源网站']
 const init=()=>({...(resources?{...resourceDefaults(),zone:arg.id||chosen||arg.q?'all':'home'}:{}),q:'',tab:defaultTab,category:docs?startingFolder():'',pack:'',origin:'',filter:'',project:'',limit:LIMIT,scroll:0,id:''})
 const s={...init(),...(!chosen&&!arg.id&&!arg.q&&db[type]?.length&&views.get(type)),...(arg.id?{id:arg.id}:{}),...(arg.q||chosen?.query?{q:arg.q||chosen.query}:{})}
 const rows=()=>db[type]||[]
 const web=()=>resources&&s.tab==='资源网站'
 const scope=()=>web()?'sites':type
 function syncCategory(){
  if(resources&&s.project&&!db.projects.some(r=>r.id===s.project)){s.project='';s.filter=''}
  if(s.category&&s.category!=='未分类'&&!shelves(scope()).some(g=>g.name===s.category)){
   s.category='';if(resources)s.zone=web()?'web':'all'
  }
 }
 syncCategory()
 function setTab(r){
  if(docs&&r)docTarget(s,r)
  if(!resources)return
  const trash=!r&&s.id&&archived(db,s.id)
  s.tab=isSite(r||trash)?'资源网站':'灵感与素材'
  s.zone=trash?'trash':web()?'web':'all'
  if(web()&&r){
   s.category=filed(type,r);s.zone=s.category==='未分类'?'waiting':'category'
  }
 }
 if(resources&&arg.web===false&&!chosen&&!arg.id)Object.assign(s,init())
 else if(resources&&arg.web)Object.assign(s,init(),{tab:'资源网站',zone:'web',q:arg.q||chosen?.query||''})
 else if(arg.id)setTab(find(type,arg.id))
 else if(resources&&arg.web!==false&&chosen&&s.q.trim()&&!rows().some(r=>r.kind!=='网站'&&matches(r,s.q,type))&&rows().some(r=>r.kind==='网站'&&matches(r,s.q,type))){s.tab='资源网站';s.zone='web'}
 const paths=new Map(),relations=new Map()
 const actionText=()=>web()?'添加网站':skills&&s.tab==='技术与工具'?'添加技术或工具':skills&&s.tab==='技能包'?'收录技能包':verbs[type]
 const tabs=()=>labels.map(ti=>`<button type="button" data-action="tab" aria-pressed="${ti===s.tab}" data-tab="${ti}">${ti}</button>`).join('')
 const add=()=>btn('new',actionText(),'plus','li-primary')
 const optsSelect=(field,val,list)=>`<select aria-label="${val}" data-field="${field}"><option value="">${val}</option>${list.map(v=>`<option value="${t(v[0])}"${selected(s[field],v[0])}>${t(v[1])}</option>`).join('')}</select>`
 const skillStates={
  '已星标':r=>r.favorite,'用过':r=>r.used,'已验证':r=>r.verified,'未验证':r=>!r.verified,
  'MCP 可查':r=>r.shared,'有效果示例':r=>r.examples?.length
 }
 const inSkillTab=r=>s.tab==='全部'||(s.tab==='技术与工具'?!['Skill','技能包'].includes(skillRole(r)):s.tab===skillRole(r))
 function skillMatches(r,except=''){
  return inSkillTab(r)&&(!s.q||matches(r,s.q,type))&&
   (except==='category'||!s.category||filed(type,r)===s.category)&&
   (except==='origin'||!s.origin||s.origin===originOf(r))&&
   (except==='pack'||!s.pack||s.pack===r.package)&&
   (except==='filter'||!s.filter||skillStates[s.filter]?.(r))
 }
 function filters(){
  if(resources){
   if(web())return ''
   const projects=new Set(),uses=new Set(),formats=new Set()
   const bin=browser.inBin()
   for(const r of browser.rows()){
    if(!browser.test(r,true)||s.category&&filed(type,r)!==s.category||s.q&&!matches(r,s.q,type))continue
    const format=formatOf(r)
    if(bin){formats.add(format);continue}
    const links=related(r),inProject=!s.project||links.has(s.project)
    const states=s.project?[links.get(s.project)]:[...links.values()]
    if(inProject&&(!s.filter||(s.filter==='未关联'?!links.size:states.includes(s.filter))))formats.add(format)
    if(s.format&&s.format!==format)continue
    for(const id of links.keys())if(!s.filter||s.filter===links.get(id))projects.add(id)
    if(!inProject)continue
    for(const status of states)uses.add(status)
    if(!links.size)uses.add('未关联')
   }
   if(s.format)formats.add(s.format)
   const byType=formats.size>1||s.format?optsSelect('format','全部类型',[...formats].map(x=>[x,x])):''
   if(bin)return byType
   const choices=db.projects.filter(p=>projects.has(p.id)||p.id===s.project)
   return byType+(choices.length||s.project?optsSelect('project','全部项目',choices.map(p=>[p.id,p.title])):'')+
    (uses.size>1||s.filter?optsSelect('filter','全部用途',[...resourceUses,'未关联'].filter(k=>uses.has(k)||k===s.filter).map(k=>[k,k])):'')
  }
  if(!skills)return ''
  const facets={category:new Map(),origin:new Map(),filter:new Map(),pack:new Map()}
  function add(key,value){
   if(!value)return
   const map=facets[key]
   map.set(value,(map.get(value)||0)+1)
  }
  for(const r of rows()){
   if(skillMatches(r,'category'))add('category',filed(type,r))
   if(skillMatches(r,'origin'))add('origin',originOf(r))
   if(skillMatches(r,'pack'))add('pack',r.package)
   if(skillMatches(r,'filter'))for(const k of Object.keys(skillStates))if(skillStates[k](r))add('filter',k)
  }
  const field=(key,caption,order,min=1)=>{
   const map=facets[key]
   if(!s[key]&&map.size<min)return ''
   const options=[...new Set([...order,...map.keys(),s[key]])].filter(k=>k&&(map.has(k)||s[key]===k))
   return optsSelect(key,caption,options.map(k=>[k,k+' · '+(map.get(k)||0)]))
  }
  return field('category','全部分类',shelves(type).map(g=>g.name),2)+field('origin','全部来源',skillOrigins,2)+
   field('filter','全部状态',Object.keys(skillStates))+field('pack','全部技能包',[...facets.pack.keys()].sort((a,b)=>a.localeCompare(b,'zh-CN')))
 }
 root.innerHTML=`<section class="lib2 li-${type}" aria-label="${names[type]}">
  ${resources?'<aside class="rx-rail" aria-label="资源库导航"></aside>':''}
  <header class="li-head">
   <label class="li-search">${glyph('search')}<input type="search" aria-label="搜索${names[type]}" value="${t(s.q)}" placeholder="${hints[type]}"></label>
   <div class="li-head-ops"></div></header>
  ${docs||resources?'':'<div class="li-controls"><div class="li-tabs"></div><div class="li-filters"></div></div>'}
  <div class="li-content">${docs?'<aside class="df-rail" aria-label="知识库导航"></aside><section class="df-pane"><div class="df-bar"></div>':resources?'<section class="rx-pane"><div class="li-controls"></div>':''}
   <section class="li-list" tabindex="0" aria-label="记录列表"></section>${docs||resources?'</section>':''}
   <aside class="li-detail" aria-label="详情" hidden></aside></div>
  <footer class="li-footer"><span role="status"></span>${docs?'<div class="df-receipt" role="status" hidden></div>':''}<span class="li-spacer"></span>${chosen?btn('back','返回当前步骤','back'):resources?'<button class="ws-import" type="button" hidden title="从浏览器导出的收藏夹 HTML 匹配本机图标，保留现有网站清单" data-rx="import-icons">'+glyph('pic',14)+'从收藏夹补充图标</button>':''}</footer>
 </section>`
 const app=root.firstElementChild, get=q=>app.querySelector(q)
 const list=get('.li-list'),aside=get('.li-detail'),search=get('input[type=search]')
 const posters=resources?galleryPosters(list,root):null
 const folders=docs?mountDocFolders({app,root,list,s,search,form,commit,check,runAction,refresh:scroll=>{
  explicit=false;draw(scroll)
 },focusRow:()=>{align();activeRow()?.querySelector('.li-body')?.focus({preventScroll:true})}}):null
 const browser=resources?mountResources({root,app,list,s,search,t,btn,media,label,fav,chosen,form,commit,filters,related,
  redraw:scroll=>{explicit=!!s.id;relations.clear();toolbar();draw(scroll);core.revealPanel(list)}
 }):null
 const lookupItem=id=>resources?browser.lookup(id):find(type,id)
 function persist(){if(!chosen)views.set(type,{...s,scroll:list.scrollTop})}
 function toolbar(){
  syncCategory()
  if(docs){get('.li-head-ops').innerHTML='<button class="li-btn" data-df="new" title="新建文件夹 · Ctrl + Shift + N">'+core.icon('folder',17)+'新建文件夹</button>'+add();return}
  if(!resources)get('.li-head-ops').innerHTML=btn('shelves','管理分类','shapes')+add()
  else{
   const arrange=browser.isArranging()
   const bulk=web()?'<button type="button" class="li-btn" data-rx="'+(arrange?'done':'arrange')+'">'+core.icon(arrange?'check':'group',16)+(arrange?'完成':'批量整理')+'</button>':browser.overview()?btn('shelves','批量归类','shapes'):''
   get('.li-head-ops').innerHTML=browser.inBin()||chosen?'':bulk+(arrange?'':add())
  }
  if(resources){app.classList.toggle('li-weblist',web());return}
  get('.li-tabs').innerHTML=tabs()
  get('.li-filters').innerHTML=filters()
  app.classList.toggle('li-weblist',web())
 }
 function related(r){
  if(!relations.has(type))relations.set(type,associations(type))
  return relations.get(type).get(r.id)||new Map()
 }
 function query(){
  let result=(browser?.rows()||rows()).filter(r=>{
   if(skills)return skillMatches(r)
   if(docs?!matchesFolder(s,r):s.category&&filed(type,r)!==s.category)return false
   if(s.q&&!matches(r,s.q,type))return false
   if(docs&&!s.q.trim()&&(
    s.tab==='收藏'&&!r.favorite||s.tab==='最近打开'&&!r.lastOpened||
    s.tab==='路径异常'&&paths.get(r.path)?.exists!==false))return false
   if(resources){
    if(!browser.test(r))return false
    if(web()||browser.inBin())return true
    const links=related(r),states=s.project?[links.get(s.project)]:[...links.values()]
    if(s.project&&!links.has(s.project))return false
    if(s.filter==='未关联'&&links.size)return false
    if(resourceUses.includes(s.filter)&&!states.includes(s.filter))return false
   }
   return true
  })
  if(browser?.inBin())return result
  if(docs&&s.tab==='最近打开')result.sort((a,b)=>b.lastOpened-a.lastOpened)
  else result.sort((a,b)=>(Number(b.updated)||0)-(Number(a.updated)||0))
  return result
 }
 function pathMarks(){
  for(const el of list.querySelectorAll('[data-state]')){
   const r=find(type,el.closest('[data-id]').dataset.id)
   if(!r)continue
   const bad=paths.get(r.path)?.exists===false
   el.classList.toggle('li-bad',bad)
   el.textContent=bad?'路径异常':subtitle(type,r)
  }
  const r=find(type,s.id)
  if(r&&get('.li-stat'))get('.li-stat').innerHTML=missingText(paths.get(r.path))
 }
 let queryToken=0,records=[],checking=false,statError='',explicit=false
 async function check(one=false){
  const token=++queryToken
  const full=docs&&(!one||checking||s.tab==='路径异常')
  const arr=full?rows().map(x=>x.path).filter(Boolean):[find(type,s.id)?.path].filter(Boolean)
  if(!arr.length){checking=false;statError='';return}
  if(full){checking=true;statError='';if(s.tab==='路径异常')draw()}
  try{
   const unique=[...new Set(arr)]
   for(let i=0;i<unique.length;i+=500){
    const stats=await rpc('stat',{paths:unique.slice(i,i+500)})
    if(token!==queryToken)return
    for(const st of stats)paths.set(st.path,st)
   }
   checking=false
   if(docs&&s.tab==='路径异常')draw()
   else pathMarks()
  }catch(err){
   if(token!==queryToken||!root.isConnected)return
   checking=false
   if(full){statError=err.message||'请重试。';if(s.tab==='路径异常'){draw();if(records.length)toast('当前显示上次检查结果。'+statError);return}}
   toast('未能检查文件。'+err.message)
  }
 }
 const activeRow=()=>[...list.querySelectorAll('article')].find(x=>x.dataset.id===s.id)
 function align(row=activeRow()){
  if(!row||!list.clientHeight)return
  const r=row.getBoundingClientRect(),box=list.getBoundingClientRect()
  const top=box.top+(list.querySelector('.li-cols,.df-cols')?.offsetHeight||0)+2
  if(r.top<top||r.height>=box.bottom-top)list.scrollTop+=r.top-top
  else if(r.bottom>box.bottom)list.scrollTop+=r.bottom-box.bottom+1
 }
 function reveal(id,focus=false){
  const r=lookupItem(id)
  const keep=aside.dataset.id===id
  const scroll=keep?aside.scrollTop:0
  s.id=r?.id||''
  app.classList.toggle('li-split',!!r)
  aside.hidden=!r
  aside.dataset.id=s.id
  for(const v of aside.querySelectorAll('video'))v.pause()
  aside.innerHTML=r?(browser?.inBin()?browser.deletedDetail(r):detail(type,r,related(r),chosen)):''
  if(r&&aside.querySelector('[data-mark]'))paintMarks(aside)
  aside.scrollTop=scroll
  if(focus&&r&&!keep)core.revealPanel(aside)
  for(const el of list.querySelectorAll('article')){
   const current=el.dataset.id===s.id
   el.classList.toggle('li-selected',current)
   el.querySelector('.li-body').setAttribute('aria-current',String(current))
  }
  if(focus&&r){
   explicit=true;if(!browser?.inBin())remember(type,r.id);align()
   const target=aside.querySelector(chosen?'[data-action=choose]':'.li-actions button')
   target?.focus({preventScroll:true});check(true)
  }
  root.dispatchEvent(new CustomEvent('depth',{detail:!!(!chosen&&(s.id&&explicit||folders?.hasHistory()||!arg.id&&browser?.canBack()))}))
  pathMarks()
 }
 function draw(scroll=list.scrollTop){
  posters?.reset()
  records=query()
  const currentIndex=s.id?records.findIndex(r=>r.id===s.id):-1
  if(currentIndex>=s.limit)s.limit=LIMIT*Math.ceil((currentIndex+1)/LIMIT)
  const noMatch=s.q||s.category||s.origin||s.filter||s.project||s.pack||s.tab!==defaultTab&&!web()
  const scanning=docs&&!s.q.trim()&&s.tab==='路径异常'&&(checking||statError)
  let docStatus=''
  if(!records.length&&scanning){
   list.innerHTML=`<div class="li-empty"><h2>${checking?'正在检查文件位置…':'检查未完成'}</h2><p>${t(statError)}</p>${checking?'':btn('retry','重试')}</div>`
  }
  if(docs){
   docStatus=folders.render(records,r=>row(type,r,null,chosen),introMark('docs',false),scanning)
  }else if(resources){
   docStatus=browser.paint(records,introMark(type,web()))||''
   const importBtn=get('.ws-import'),arrange=get('.li-head-ops [data-rx=arrange]')
   if(importBtn)importBtn.hidden=!web()||browser.inBin()||browser.isArranging()||!rows().some(isSite)
   if(arrange)arrange.hidden=!records.length
  }else if(!records.length){
   const title=web()?'收藏一个常用网站':skills?'建立技能目录':'收藏第一份灵感'
   const tip=web()?'填入网址，写下它适合解决的问题。':messages[type]
   list.innerHTML=`<div class="li-empty">${noMatch?glyph('search',34):introMark(type,web())}
   <h2>${noMatch?(s.tab==='路径异常'?'未发现失效的文件位置':'没有匹配的记录'):title}</h2>
   <p>${noMatch?(''):tip}</p>${noMatch?btn('clear',s.tab==='路径异常'?'全部文档':'清除筛选'):''}</div>`
  }else{
   const cols=skills?'<span>名称与来源</span><span>功能与用途</span><span class="li-extra">适用与用法</span><span>验证与共享</span>':''
   const holder='li-lines'
   list.innerHTML=`${cols?`<div class="li-cols">${cols}</div>`:''}<div class="${holder}">${records.slice(0,s.limit).map(r=>row(type,r,null,chosen)).join('')}</div>${s.limit<records.length?btn('more','再显示 '+Math.min(LIMIT,records.length-s.limit)+' 条','down','li-more'):''}`
  }
  const status=get('.li-footer [role=status]')
  status.textContent=`${scanning?(checking?'正在核对路径':'路径检查失败'):docStatus||records.length+' 条'}${!docStatus&&s.limit<records.length?'　·　已显示 '+s.limit+' 条':''}${chosen?'　·　为「'+(chosen.stage||node?.title||'当前步骤')+'」选择引用':''}`
  status.title=status.textContent
  reveal((s.id&&records.some(x=>x.id===s.id))?s.id:'')
  list.scrollTop=scroll;posters?.scan();persist()
 }
 function reset(id=''){
  folders?.clear();browser?.clear();explicit=!!id&&explicit
  Object.assign(s,init(),{id,closed:false})
  if(id)setTab(find(type,id))
  search.value='';relations.clear();toolbar();draw(0);check();if(id)align()
 }
 function showSaved(id){
  relations.clear()
  if(web()&&s.zone==='web'&&!s.q.trim()){setTab(find(type,id))}
  if(browser?.overview()||s.zone==='albums'||!query().some(r=>r.id===id)){reset(id);return}
  s.id=id;s.closed=false
  toolbar();draw();align();persist();check()
 }
 function changeFilters(){
  folders?.clear();browser?.changing();explicit=false;s.id='';s.limit=LIMIT;s.closed=false;if(!docs)toolbar();draw(0)
 }
 search.oninput=e=>{if(!e?.isComposing){s.q=search.value;changeFilters()}}
 search.oncompositionend=()=>{if(s.q!==search.value)search.oninput()}
 search.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229||!records.length)return
  if(e.key==='Enter'||e.key==='ArrowDown'){
   e.preventDefault()
   if(e.key==='Enter'){const first=list.querySelector('article');if(first&&!browser?.isArranging())reveal(first.dataset.id,true);persist()}
   else list.querySelector('article .li-body')?.focus()
  }
 }
 app.onchange=async e=>{
  if(e.target.hasAttribute('data-shelf')){
   const item=find(type,s.id)
   if(!item)return
   const field=e.target
   field.disabled=true
   try{
    await commit('已移到「'+field.value+'」',assign(shelfType(type,item),[item.id],field.value))
    toolbar();draw()
   }catch(ex){field.value=filed(type,item);toast(ex.message)}
   finally{field.disabled=false}
   return
  }
  if(e.target.dataset.field){
   if(resources&&['project','topic'].includes(e.target.dataset.field))s.filter=''
   if(resources&&e.target.dataset.field==='topic'){s.format='';s.project=''}
   s[e.target.dataset.field]=e.target.value
   changeFilters()
   core.revealPanel(list)
  }
 }
 app.addEventListener('error',e=>{
  if(e.target.closest?.('[data-mark]'))return
  if(e.target.matches('.lib2 img,.lib2 video')){
   const fallback=document.createElement('span')
   fallback.className='li-preview-error'
   fallback.textContent='无法预览，请检查路径或格式'
   e.target.replaceWith(fallback)
  }
 },true)
 app.ondragstart=e=>{
  const row=e.target.closest('[data-id]')
  if(!row)return
  e.dataTransfer.setData('application/x-yunxi-ref',JSON.stringify({type,id:row.dataset.id}))
 }
 app.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229)return
  if(e.key==='Escape'&&s.id&&!(e.target===search&&search.value)){
   e.stopPropagation();e.preventDefault();close()
  }
  if(!e.target.matches('.li-body')||!['ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault()
  const before=e.key==='ArrowUp',row=e.target.closest('article')
  const all=[...list.querySelectorAll('article .li-body')],next=all[all.indexOf(e.target)+(before?-1:1)]
  if(next)next.focus()
  else if(before)search.focus()
  else list.querySelector('[data-action=more]')?.focus()
 }
 function lookup(e){
  if(!root.isConnected||document.querySelector('dialog[open]')||e.defaultPrevented||e.isComposing)return
  if(e.ctrlKey&&!e.altKey&&e.key.toLowerCase()==='f'){e.preventDefault();search.focus();search.select()}
 }
 document.addEventListener('keydown',lookup)
 root.addEventListener('beforeback',e=>{
  // A deep link opens passively. After a manual selection the panel owns Back.
  if(!chosen&&s.id&&explicit){e.preventDefault();close();return}
  if(!chosen&&(folders?.previous()||!arg.id&&browser?.previous()))e.preventDefault()
 })
 function close(){
  const row=activeRow();s.closed=true;explicit=false;reveal('');core.revealPanel(list)
  if(row)align(row)
  ;(row?.querySelector('button')||list).focus({preventScroll:true});persist()
 }
 // On a rejected disk write, undo only this edit. A second submit must not
 // duplicate a new record or add a second history entry for a failed edit.
 async function commit(msg,undo){
  save()
  try{await flush()}catch(ex){
   if(undo){undo();save()}
   throw Error('未能保存。'+ex.message)
  }
  if(msg)toast(msg)
 }
 async function chooseDir(){
  const html=`<p class="li-wide">当前目录<br>${t(meta.knowledgeDir)}</p>${pathInput('path','','新的存放目录','folder')}
   <div class="li-wide li-benefit">${tick('migrate','同时迁移已有库内文件',{})}
   <p>默认只改变以后存入的位置。迁移会复制并核验所有库内文件，更新对应路径。旧文件保留，原地登记的文件不受影响。</p></div>`
  form('知识库存放目录',html,async data=>{
   if(!data.path)throw Error('请选择已有的目标目录。')
   if(data.migrate&&!(await core.confirmBox('将库内文件复制到 '+data.path+' 并核验后更新索引。旧副本保留。','确认迁移？')))return false
   await flush()
   const res=await rpc('knowledgeDir',{path:data.path,migrate:data.migrate,rev:meta.rev})
   Object.assign(db,res.state);meta.rev=res.rev;meta.knowledgeDir=res.knowledgeDir
   document.dispatchEvent(new Event('invalidate'))
   return ()=>{paths.clear();reset();toast('知识库目录已更新')}
  },'应用')
 }


 function create(initial={}){
  const original=find(type,initial.id)
  const blank=skills?{kind:s.tab==='技术与工具'?'技术':s.tab==='技能包'?'技能包':'Skill',package:s.pack||''}:resources?{kind:web()?'网站':'素材',license:'未确认'}:{}
  const draft={...blank,...initial}
  const el=form(original?(isSite(original)?'编辑网站':'编辑记录'):actionText(),editorFields(type,{...draft,category:(original?filed(type,original):folders?.folder()||s.category)||''}),async data=>{
   const destination=resolveName(scope(),data.category)
   if(isSite(draft)&&!original)data.category=destination==='未分类'?'':destination
   else delete data.category
   if(isSite(draft)&&!data.desc?.trim())throw Error('请用一句话写明网站能做什么。')
   if(isSite(draft)&&(!siteHost(data.url)||!/^https?:\/\//i.test(data.url)))throw Error('请填写不含账号和密码的 http:// 或 https:// 完整网址。')
   if(data.url&&!safeUrl(data.url))throw Error('网页地址需要以 https:// 或 http:// 开头。')
   if(data.path&&/^https?:/i.test(data.path))throw Error('请将网址填入链接栏，文件位置需要本机路径。')
   if(resources&&!(data.path||data.url||data.desc||data.title))throw Error('请至少填写一条灵感或选择一份素材。')
   if(skills&&!(data.title&&data.desc))throw Error('请写明名称和用途。')
   const key=siteKey(data.url)
   const urlMatch=r=>!!data.url&&isSite(draft)===isSite(r)&&(data.url===r.url||key&&key===siteKey(r.url))
   const duplicate=(docs||resources)&&rows().find(x=>x.id!==original?.id&&(data.path&&pathNorm(data.path)===pathNorm(x.path)||urlMatch(x)))
   if(resources&&!duplicate&&db.settings.resourceTrash?.some(({record:r})=>data.path&&pathNorm(data.path)===pathNorm(r.path)||urlMatch(r)))throw Error('回收站里有同一文件或网址，请先恢复原记录。')
   if(duplicate)throw Error('已经收录为「'+label(duplicate)+'」。请直接编辑原记录。')
   if(docs){
    if(!data.path)throw Error('请先选择文档。')
    const [status]=await rpc('stat',{paths:[data.path]})
    if(!status.exists||status.isDir)throw Error(status.error||'需要选择一份可访问的文件。')
    if(data.move){
     const target=meta.knowledgeDir.replace(/[\\/]+$/,'')+'\\'+base(data.path)
     if(!(await core.confirmBox('从 '+data.path+' 移入 '+target+'。副本校验、登记和记录写入成功后，才移除原位置的文件。','确认移动这份文档？')))return false
     const guard=document.createElement('dialog')
     guard.className='st-guard'
     guard.textContent='正在核验并登记文档…'
     guard.oncancel=e=>e.preventDefault()
     document.body.append(guard);guard.showModal()
     let moved
     try{
      await flush()
      moved=await rpc('knowledgeMove',{path:data.path,rev:meta.rev,docId:original?.id,fields:data,destination})
      if(!moved?.doc?.id||moved.rev!==meta.rev+1)throw Error('没有收到完整的登记结果，请重新加载核对。')
      meta.rev=moved.rev
      if(original)Object.assign(original,moved.doc);else rows().unshift(moved.doc)
      db.recent=moved.recent
      if(moved.shelves)db.settings.shelves.docs=moved.shelves
     }catch(ex){
      throw Error(ex.message+' 请核对原路径 '+data.path+' 和目标路径 '+target+'。如程序中断，请重开并查看数据目录里的「知识库移入记录」。')
     }finally{guard.remove()}
     if(moved.warning)await core.confirmBox(moved.warning,'原件仍在原位')
     else toast('已保存到知识库')
     return ()=>{paths.clear();showSaved(moved.doc.id)}
    }else data.managed=!!original?.managed&&pathNorm(data.path)===pathNorm(original.path)
    delete data.move
   }
   const r={id:uid(),created:Date.now(),...draft,...data,updated:Date.now()}
   if(skills){
    // Keep the existing interchange kinds and all historical entries compatible.
    if(original&&data.kind===skillRole(original))r.kind=original.kind||'Skill'
    else{
     r.skillType=data.kind
     r.kind=['Skill','技术','工具','技能包'].includes(data.kind)?data.kind:['插件','软件'].includes(data.kind)?'工具':'技术'
    }
    if(original&&r.desc!==original.desc)r.studioEdited=true
   }
   r.title=r.title||(r.path?base(r.path):r.url?new URL(r.url).hostname:(r.body||r.desc||'').trim().split('\n')[0].slice(0,70))||'未命名'
   const snapshot=original?{...original}:null,recent=db.recent
   if(original)Object.assign(original,r);else rows().unshift(r)
   const restoreGroup=assign(scope(),[r.id],destination)
   remember(type,r.id);await commit('已保存到'+(isSite(r)?'资源网站':names[type]),()=>{
    restoreGroup?.()
    if(original){
     for(const key of Object.keys(original))if(!Object.hasOwn(snapshot,key))delete original[key]
     Object.assign(original,snapshot)
    }else{const i=rows().indexOf(r);if(i>=0)rows().splice(i,1)}
    if(db.recent?.[0]?.id===r.id&&db.recent[0].type===type)db.recent=recent||[]
   })
   return ()=>showSaved(r.id)
  })
  const cats=[...shelves(scope()).map(g=>[g.name]),['未分类']]
  if(!docs&&cats.length){
   const list=document.createElement('datalist');list.id='li-category-options'
   list.innerHTML=opts(cats.map(([v])=>v))
   el.append(list);el.elements.category.setAttribute('list',list.id)
  }
  el.markClean()
 }
 function exampleEditor(r,index){
  const ex=r.examples?.[index]||{}
  const el=form(index<0?'添加效果示例':'修改效果示例',exampleFields(ex),async a=>{
   if(!a.resourceId&&!a.path&&!a.url)throw Error('选择一条资源，或填入文件路径、链接。')
   if(a.resourceId){a.path='';a.url=''}
   if(a.url&&!siteHost(a.url))throw Error('请输入 https:// 或 http:// 链接。')
   const examples=r.examples,updated=r.updated
   r.examples=[...(examples||[])]
   if(index<0)r.examples.push(a);else r.examples[index]=a
   r.updated=Date.now();await commit('示例已保存',()=>{r.examples=examples;r.updated=updated})
   return ()=>draw()
  })
  const kind=el.querySelector('[data-example-source]'),q=el.querySelector('[data-example-query]'),info=el.querySelector('[data-example-info]')
  const list=el.elements.resourceId,prior=resolveRecord(db,'resources',ex.resourceId)
  kind.value=ex.resourceId?isSite(prior)?'sites':'resources':ex.path?'file':ex.url?'url':'resources'
  function view(){
   const r=!list.disabled&&list.value&&resolveRecord(db,'resources',list.value)
   info.hidden=!r
   info.innerHTML=r?(isSite(r)?siteMark(r):'')+'<div><b>'+t(isSite(r)?siteHost(r.url):filed('resources',r))+'</b><p>'+t(r.desc||r.path||r.title)+'</p></div>':''
   if(isSite(r))paintMarks(info)
  }
  function load(initial=false){
   const fromLibrary=['sites','resources'].includes(kind.value),web=kind.value==='sites'
   for(const [field,show] of [[q,fromLibrary],[list,fromLibrary],[el.elements.url,kind.value==='url'],[el.elements.path,kind.value==='file']]){
    field.disabled=!show;field.closest('label').hidden=!show
   }
   const id=initial?ex.resourceId:list.value
   const rows=fromLibrary?db.resources.filter(r=>isSite(r)===web&&matches(r,q.value,'resources')):[]
   if(initial&&prior&&!rows.includes(prior))rows.unshift(prior)
   list.innerHTML='<option value="">'+(rows.length?'请选择'+(web?'网站':'素材'):'没有匹配的条目')+'</option>'+rows.map(r=>'<option value="'+t(r.id)+'"'+selected(id,r.id)+'>'+t(label(r))+'</option>').join('')
   if(!list.value&&q.value.trim()&&rows.length===1)list.value=rows[0].id
   view()
  }
  list.onchange=view
  kind.onchange=()=>{q.value='';load();if(q.disabled)el.elements[kind.value==='file'?'path':'url'].focus();else q.focus()}
  q.oninput=()=>load()
  load(true);el.markClean()
 }
 function linkProject(r){
  if(!db.projects.length){toast('请先在项目中心新建项目。');return}
  const html=`<label class="li-field li-wide"><span>选择项目</span><select name="projectId">${db.projects.map(p=>`<option value="${t(p.id)}">${t(p.title)}${p.status==='已归档'?' · 已归档':''}</option>`).join('')}</select></label>
  ${field('use','使用方式',{},'W','',[...resourceUses,'解除此处关联'])}${field('reason','用途或选择理由',{},'TW')}
  <p class="li-wide">只改项目当前的关联，不改画布、历史版本或原始文件。</p>`
  const el=form('关联项目',html,async a=>{
   const project=find('projects',a.projectId)
   if(!project)throw Error('项目已不存在。')
   const originalRefs=project.refs,updated=project.updated
   const refs=[...(project.refs||[])]
   const i=refs.findIndex(v=>v.type===type&&v.id===r.id)
   if(a.use==='解除此处关联'&&i<0)throw Error('没有可移除的项目关联。如果使用在画布中，请前往对应步骤修改。')
   if(i>=0)refs.splice(i,1)
   if(a.use!=='解除此处关联')refs.push({type,id:r.id,title:r.title,path:r.path,url:r.url,use:a.use,reason:a.reason})
   project.refs=refs
   project.updated=Date.now();await commit('项目关联已更新',()=>{project.refs=originalRefs;project.updated=updated})
   return ()=>{relations.clear();draw()}
  })
  const load=()=>{
   const ref=find('projects',el.elements.projectId.value)?.refs?.find(x=>x.id===r.id&&x.type===type)
   el.elements.use.value=ref?.use||'候选'
   el.elements.reason.value=ref?.reason||''
  }
  el.elements.projectId.onchange=load;load();el.markClean()
 }
 async function dropped(paths){
  if(!paths?.length)return
  if(!docs&&!resources){toast('请在知识库或资源库登记本机文件。');return}
  if(resources&&(web()||browser.inBin()||chosen||browser.isArranging())){toast('请在素材分类中添加本机文件。');return}
  if(paths.length===1){
   create({path:paths[0]});return
  }
  const stats=await rpc('stat',{paths})
  const seen=new Set(rows().map(r=>pathNorm(r.path)))
  if(resources)for(const entry of db.settings.resourceTrash||[])seen.add(pathNorm(entry.record.path))
  const fresh=stats.filter(p=>{
   const k=pathNorm(p.path)
   if(!p.exists||p.isDir||seen.has(k))return false
   seen.add(k);return true
  })
  if(!fresh.length){toast('没有可登记的新文件。请检查是否已收录、已移到回收站，或路径不可访问。');return}
  if(!(await core.confirmBox('只保留 '+fresh.length+' 份原始文件的位置，不移动原件。跳过 '+(paths.length-fresh.length)+' 个重复或无效条目。','批量登记到'+names[type]+'？')))return
  const added=fresh.map(({path})=>({id:uid(),title:base(path),path,created:Date.now(),updated:Date.now(),...(resources?{kind:'素材',license:'未确认'}:{managed:false})}))
  const undoGroups=assign(type,added.map(o=>o.id),folders?.folder()||s.category)
  rows().unshift(...added);await commit('已登记 '+added.length+' 份',()=>{
   undoGroups();const records=new Set(added)
   db[type]=rows().filter(r=>!records.has(r))
  });reset(added[0].id)
 }
 root.addEventListener('nativefiles',e=>dropped(e.detail.paths).catch(err=>toast(err.message)))
 app.onclick=e=>{
  const b=e.target.closest('[data-action]');if(!b)return
  return runAction(b.dataset.action,b.closest('[data-id]')?.dataset.id||s.id,b.dataset)
 }
 async function runAction(action,id,d={}){
  const r=lookupItem(id)
  try{
   if(!docs&&(action==='shelves'||action==='shelf-item'))return organize(scope(),web()?'资源网站':names[type],{q:s.q,category:s.category,item:action==='shelf-item'?id:''},map=>{s.category=map(s.category);if(!s.category&&s.zone==='category')s.zone=web()?'web':'all';toolbar();draw()})
   if(action==='new')return create()
   if(action==='back'){explicit=false;return core.back()}
   if(action==='dir')return await chooseDir()
   if(action==='clear')return reset()
   if(action==='retry')return check()
   if(action==='more'){
    const n=s.limit,groups=list.querySelectorAll('.ws-section').length;s.limit+=LIMIT;draw()
    const next=(groups?list.querySelectorAll('.ws-section')[groups]:list.querySelectorAll('article')[n])?.querySelector('button')
    next?.focus({preventScroll:true});next?.scrollIntoView({block:'nearest'});return
   }
   if(action==='tab'){
    if(s.tab===d.tab)return
    Object.assign(s,{tab:d.tab,category:'',pack:'',origin:'',filter:'',project:''})
    toolbar();changeFilters()
    const target=[...app.querySelectorAll('[data-tab]')].find(x=>x.dataset.tab===s.tab)
    target?.focus({preventScroll:true})
    core.revealPanel(list)
    if(s.tab==='路径异常')check();return
   }
   if(action==='close')return close()
   if(!r){toast('该记录已移除。');return}
   if(action==='detail'){reveal(id,true);persist();return}
   if(resources&&action==='reveal'){
    try{await rpc('reveal',{path:r.path})}catch(ex){core.toast(ex.message||'无法打开所在文件夹。');if(!browser.inBin()) {reveal(id,true);persist()}}
    return
   }
   if(resources&&action==='remove')return await browser.remove(r)
   if(action==='fav'){
    r.favorite=!r.favorite;save()
    if(skills)get('.li-filters').innerHTML=filters()
    if((docs&&s.tab==='收藏')||s.filter==='已星标'||s.zone==='star'){draw();return}
    browser?.nav()
    for(const owner of [aside,...list.querySelectorAll('article')]){
     if(owner.dataset.id!==r.id)continue
     const star=owner.querySelector('[data-action=fav]')
     if(!star)continue
     star.classList.toggle('li-fav',r.favorite)
     star.title=star.ariaLabel=r.favorite?'取消星标':'加星标'
     star.ariaPressed=String(r.favorite)
    }
    return
   }
   if(action==='edit')return create(r)
   if(action==='project-link')return linkProject(r)
   if(action==='project')return go('projects',{id:d.project})
   if(action==='choose'&&chosen){
    return go('flows',{id:chosen.flowId,nodeId:chosen.nodeId,attach:{type,id}})
   }
   if(action==='legacy-copy'&&skills&&r.v1?.attachmentPath)return openPath(r.v1.attachmentPath)
   if(action==='open'||action==='website'){
    const p=action==='website'||resources&&isSite(r)?r.url:r.path||r.url
    if(!p)return
    if(await openPath(p)){
     r.lastOpened=Date.now();remember(type,id);save()
     if(docs&&s.tab==='最近打开')draw()
    }else{reveal(id);check()}
    return
   }
   if(action==='locate'){
    const [p]=await pick('file')
    if(p)create({...r,path:p})
    return
   }
   if(action==='copy'){return await copy(((skills?source(r):r.url||r.path)||r.desc||label(r)))}
   if(action==='package'){
    Object.assign(s,init(),{pack:label(r)});search.value='';toolbar();changeFilters();return
   }
   if(action==='add-in')return create({kind:'Skill',package:label(r),origin:originOf(r),source:r.source||''})
   if(action==='example-add')return exampleEditor(r,-1)
   if(action==='example-edit')return exampleEditor(r,+d.n)
   if(action==='example-remove'){
    if(await core.confirmBox('只移除这项技能的示例引用。素材库和原文件保留。','移除示例？')){
     const [item]=r.examples.splice(+d.n,1),updated=r.updated
     r.updated=Date.now();await commit('示例引用已移除',()=>{r.examples.splice(+d.n,0,item);r.updated=updated});draw()
    }
    return
   }
   if(action==='example-open'){
    const ex=r.examples[+d.n],obj=ex.resourceId?resolveRecord(db,'resources',ex.resourceId):ex
    if(obj)await openPath(obj.path||obj.url)
    return
   }
   if(action==='remove'){
    const affected=related(r).size
    if(await core.confirmBox('即将从'+names[type]+'移除「'+label(r)+'」'+(r.path?'\n'+r.path:'')+'。\n只移除记录，不删除原件。'+(affected?'涉及 '+affected+' 个项目，已有引用可能失效。':''),'确认移除？')){
     const index=rows().findIndex(x=>x.id===id)
     if(index<0)return
     rows().splice(index,1)
     const undo=assign(type,[id],'')
     await commit('记录已移除',()=>{undo?.();rows().splice(index,0,r)});s.id='';explicit=false;toolbar();draw()
    }
   }
  }catch(err){toast(err.message||String(err))}
 }
 root.addEventListener('leaving',()=>{document.removeEventListener('keydown',lookup);queryToken++;s.scroll=list.scrollTop;posters?.reset();persist();app.querySelectorAll('video').forEach(v=>v.pause())})
 root.addEventListener('returning',()=>{document.addEventListener('keydown',lookup);relations.clear();toolbar();draw(s.scroll||0);check()})
 toolbar();draw(s.scroll||0);check()
 if(skills&&arg.createSkill){arg.createSkill=false;create()}
 if(arg.id){
  if(!lookupItem(arg.id))toast('记录已移除，可重新搜索。')
  else{align();if(!browser?.inBin())remember(type,arg.id);persist()}
 }
}

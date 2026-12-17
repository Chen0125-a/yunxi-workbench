// Shelf membership lives in preferences. Shared MCP records and source folders stay intact.
import {isSite,shelfType,resourceFolders,refile,remapTrash} from './resource-folders.js'
import * as core from './core.js'
import {initDocTree} from './doc-tree.js'
const {db}=core,none='未分类'
const key=x=>x.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
const text=x=>String(x||'').trim().replace(/\s+/g,' ')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const seeds={
 skills:[
  ['设计与交互',/界面|品牌|网页|网站|产品设计|需求设计|动态交互/],
  ['图形与特效',/图形|三维|角色|手势|粒子|图像制作|视觉特效|地图动效/],
  ['视频与音频',/视频|剪辑|音画|音乐|字幕|声音|媒体处理|动态影像/],
  ['开发与测试',/开发|代码|调试|依赖|版本|验收|性能/],
  ['文档与知识',/文档|知识|演示|沟通|表格|可视化|云盘|资料研读|内容|模板/],
  ['项目与协作',/项目|工作|流程|复盘/],
  ['技能与工具',/技能|工具|桌面操作/]
 ],
 resources:[
  ['图片与插画',/角色|场景|桌面素材.*图片/],
  ['视频与动效',/动效素材|拍摄素材|原始参考片|桌面素材.*视频/],
  ['界面参考',/工作台研究|界面实图|参考片定位图/],
  ['作品与演示',/作品|演示|操作实录|实机/],
  ['工程与文档',/工程|制作|项目管理|桌面素材.*文本/],
  ['网站与工具',/链接|工具|技术来源/]
 ]
}
export function initShelves(){
 db.settings??={}
 const all=db.settings.shelves??={}
 let changed=false
 for(const type of ['docs','skills','resources']){
  if(Array.isArray(all[type]))continue
  const bins=all[type]=[]
  changed=true
  if(type==='docs')continue
  const byName=new Map()
  for(const o of db[type]||[]){
   if(type==='resources'&&isSite(o))continue
   const name=seeds[type].find(([,test])=>test.test(o.category))?.[0]
   if(name){if(!byName.has(name))byName.set(name,[]);byName.get(name).push(o.id)}
  }
  for(const [name] of seeds[type])if(byName.has(name))bins.push({name,items:byName.get(name)})
 }
 return initDocTree(all,db.docs,core.meta?.knowledgeDir)||changed
}
const resourceType=type=>type==='resources'||type==='sites'
export const shelves=type=>resourceType(type)?resourceFolders(db)[type]:db.settings?.shelves?.[type]||[]
const indexes=new WeakMap()
export function filed(type,r){
 const list=resourceType(type)?shelves(shelfType(type,r)):db.settings?.shelves?.[type]
 if(!list)return r?.category||''
 if(!indexes.has(list))indexes.set(list,new Map(list.flatMap(g=>g.items.map(id=>[id,g.name]))))
 return indexes.get(list).get(r?.id)||none
}
function cleanName(raw,list,ignore){
 const name=text(raw)
 if(!name||name.length>32)throw Error('名称需要 1 到 32 个字符。')
 if(['全部','全部分类','未分类','待整理'].some(x=>key(x)===key(name)))throw Error('请换一个名称，系统已使用这个词。')
 if(list.some(x=>x!==ignore&&key(x.name)===key(name)))throw Error('已有同名分类。')
 return name
}
export function resolveName(type,raw){
 if(!text(raw)||text(raw)===none)return none
 const list=shelves(type)
 if(type==='docs'){
  if(!list.some(g=>g.name===raw))throw Error('请选择已有文件夹。')
  return raw
 }
 return list.find(x=>key(x.name)===key(text(raw)))?.name||cleanName(raw,list)
}
function place(list,ids,name){
 for(const x of list)x.items=x.items.filter(id=>!ids.has(id))
 if(name&&name!==none){
  let group=list.find(g=>g.name===name)
  if(!group)list.push(group={name,items:[]})
  group.items.push(...ids)
 }
}
export function assign(type,ids,name){
 const before=shelves(type),next=structuredClone(before)
 place(next,new Set(ids),name)
 if(resourceType(type)){
  const old=db.settings.shelves
  db.settings.shelves=refile(db,type,next)
  return ()=>{db.settings.shelves=old}
 }
 db.settings.shelves[type]=next
 return ()=>{db.settings.shelves[type]=before}
}
export function groupSelect(type,r){
 type=shelfType(type,r)
 const current=filed(type,r)
 const opts=[none,...shelves(type).map(x=>x.name)].map(x=>`<option value="${esc(x)}"${x===current?' selected':''}>${esc(resourceType(type)&&x===none?'待整理':x)}</option>`).join('')
 return `<div class="li-placement"><span>${type==='sites'?'网站分类':'我的分类'}</span><select aria-label="更改所属分类" data-shelf>${opts}</select><button type="button" data-action="shelf-item" class="li-btn" title="新建分类并归入这条记录">新建</button></div>`
}
export function organize(type,title,context,onDone){
 const before=db.settings.shelves,original=shelves(type),list=structuredClone(original),rows=resourceType(type)?db.resources.filter(r=>shelfType('resources',r)===type):db[type]
 const byOriginal=new Map(original.map((group,i)=>[group.name,list[i]]))
 const choose=new Set(context.item?[context.item]:[])
 const modal=core.modal(title+(resourceType(type)?' · 批量归类':' · 管理分类'),`<div class="filing">
 <div class="fi-top"><form class="fi-add"><input aria-label="新分类名称" placeholder="新分类名称" autocomplete="off" maxlength="32" required><button class="btn primary">新建</button></form>
 <input type="search" aria-label="查找要归类的记录" placeholder="搜索标题、标签或原分类"></div>
 <div class="fi-split"><aside class="fi-tree" aria-label="我的分类"></aside>
 <section class="fi-main"><div class="fi-h"><label><input type="checkbox" data-all>全选当前结果</label><span></span></div>
 <div class="fi-rows"></div><div class="fi-target"><b></b><select aria-label="移到分类"></select><button class="btn" data-place>移到</button></div></section></div>
 <div class="fi-end"><span role="status"></span><button type="button" class="btn" data-cancel>取消</button><button type="button" class="btn primary" data-apply>保存分类</button></div></div>`,890)
 const $=s=>modal.querySelector(s),dlg=modal.closest('dialog')
 const tree=$('.fi-tree'),grid=$('.fi-rows'),sel=$('.fi-target select'),query=$('[type=search]'),toggle=$('[data-all]'),input=$('.fi-add input'),msg=$('[role=status]')
 const note=(s,bad=false)=>{msg.textContent=s;msg.classList.toggle('fi-error',bad)}
 const dirty=()=>{dlg.dataset.dirty='true'}
 const button=(op,name,i,off=false)=>`<button type="button" class="iconbtn" data-fi="${op}" aria-label="${name}" title="${name}" ${off?'disabled':''}>${core.icon(i,15)}</button>`
 let selected=context.item?'':context.category||'',visible=[],target=context.target||'',busy=false,bins
 query.value=context.item?'':context.q||''
 const titleOf=o=>o.title||o.path?.split(/[\\/]/).pop()||o.url||'未命名'
 function counts(){
  const n=visible.filter(o=>choose.has(o.id)).length
  toggle.disabled=!visible.length;toggle.checked=!!n&&n===visible.length;toggle.indeterminate=!!n&&n!==visible.length
  $('.fi-h span').textContent=visible.length+' 条'
  $('.fi-target b').textContent='已选 '+choose.size+' 条'
  $('[data-place]').disabled=!choose.size||!sel.value
 }
 function renderRows(reset=false){
  const q=key(query.value),top=reset?0:grid.scrollTop
  visible=rows.filter(o=>(!selected||selected===(bins.get(o.id)||none))&&(!q||key([titleOf(o),o.path,o.tags,o.category,o.desc,o.url].join(' ')).includes(q)))
  grid.innerHTML=visible.map(o=>{
   const group=bins.get(o.id)||none,hint=o.category||o.path||o.url||o.kind||''
   const image=type==='resources'&&/\.(png|jpe?g|webp|avif|bmp)$/i.test(o.path)
   const thumb=image?'<img alt="" class="fi-thumb" loading="lazy" decoding="async" src="'+esc(core.mediaURL(o.path))+'">':''
   return `<label><input type="checkbox" data-pick-id="${esc(o.id)}" ${choose.has(o.id)?'checked':''}><span>${thumb}<strong title="${esc(titleOf(o))}">${esc(titleOf(o))}</strong><small title="${esc(hint)}">${esc(hint)}</small></span><em title="${esc(group)}">${esc(group)}</em></label>`
  }).join('')||'<p class="empty">'+(q?'换个关键词试试。':'这里还没有记录。可从全部记录中勾选，再移到这里。')+'</p>'
  grid.scrollTop=top;counts()
 }
 function paint(reset=false){
  const top=tree.scrollTop
  bins=new Map(list.flatMap(g=>g.items.map(id=>[id,g.name])))
  const totals=new Map()
  for(const o of rows){const n=bins.get(o.id)||none;totals.set(n,(totals.get(n)||0)+1)}
  tree.innerHTML=['',none,...list.map(x=>x.name)].map((x,i)=>`<div data-order="${i-2}" class="fi-line" data-on="${x===selected}"><button type="button" data-fi="filter" aria-pressed="${x===selected}" title="${esc(x||'全部记录')}"><span>${esc(x||'全部记录')}</span><small>${x?totals.get(x)||0:rows.length}</small></button>${i<2?'':button('edit','编辑分类 '+esc(x),'more')}</div>`).join('')+(!list.length?'<p>从上方创建第一个分类。<br>原来的目录仍可搜索。</p>':'')
  tree.scrollTop=top
  sel.innerHTML='<option value="">选择目标分类</option>'+[...list.map(x=>x.name),none].map(x=>`<option>${esc(x)}</option>`).join('')
  sel.value=target;renderRows(reset)
 }
 function add(){
  const name=cleanName(input.value,list)
  list.push({name,items:[]});target=name;input.value='';dirty()
  paint();tree.scrollTop=tree.scrollHeight
  note('已新建「'+name+'」。勾选记录后点「移到」。')
 }
 $('.fi-add').onsubmit=e=>{e.preventDefault();try{add()}catch(ex){note(ex.message,true);input.focus()}}
 grid.addEventListener('error',e=>{if(e.target.matches('.fi-thumb'))e.target.hidden=true},true)
 query.oninput=()=>{choose.clear();renderRows(true)}
 sel.onchange=()=>{target=sel.value;counts()}
 grid.onchange=e=>{const id=e.target.dataset.pickId;if(id){choose[e.target.checked?'add':'delete'](id);counts()}}
 toggle.onchange=()=>{for(const r of visible)choose[toggle.checked?'add':'delete'](r.id);renderRows()}
 $('[data-place]').onclick=()=>{
  if(!choose.size||!target)return
  place(list,choose,target);dirty();note(choose.size+' 条已移到「'+target+'」，保存后生效。')
  choose.clear();paint()
 }
 tree.onclick=async e=>{
  const b=e.target.closest('[data-fi]');if(!b||busy)return
  const line=b.closest('[data-order]'),i=Number(line.dataset.order),g=list[i],act=b.dataset.fi
  if(act==='filter'){selected=i===-2?'':i===-1?none:g.name;choose.clear();paint(true);return}
  if(act==='edit'){
   paint()
   const el=tree.querySelector('[data-order="'+i+'"]')
   el.outerHTML=`<div data-order="${i}" class="fi-edit"><input aria-label="分类名称" maxlength="32" value="${esc(g.name)}"><div class="row">${button('up','上移','chevron-up',!i)}${button('down','下移','chevron-down',i===list.length-1)}${button('delete','删除分类','trash')}${button('cancel','取消编辑','x')}${button('rename','确认改名','check')}</div></div>`
   const ed=$('.fi-edit input');ed.focus();ed.select()
   ed.onkeydown=ev=>{if(!ev.isComposing&&['Escape','Enter'].includes(ev.key)){ev.preventDefault();ev.stopPropagation();tree.querySelector(ev.key==='Enter'?'[data-fi=rename]':'[data-fi=cancel]').click()}}
   return
  }
  if(act==='delete'){
   if(!await core.confirmBox('其中 '+g.items.length+' 条记录会回到未分类。原文件和关联都保留。','删除「'+g.name+'」？','删除分类')||!tree.isConnected)return
   list.splice(i,1);if(selected===g.name)selected='';if(target===g.name)target='';dirty()
  }else if(act==='rename'){
   try{
    const name=cleanName(line.querySelector('input').value,list,g)
    if(selected===g.name)selected=name;if(target===g.name)target=name;g.name=name;dirty()
   }catch(ex){note(ex.message,true);return}
  }else if(act==='up'||act==='down'){
   list.splice(i,1);list.splice(i+(act==='up'?-1:1),0,g);dirty()
  }
  paint();note('保存后生效，不移动原文件。')
 }
 $('[data-cancel]').onclick=()=>dlg.requestClose()
 $('[data-apply]').onclick=async()=>{
  if(busy)return
  if($('.fi-edit')){note('请先确认或取消正在编辑的分类。',true);return}
  if(text(input.value)){try{add()}catch(ex){note(ex.message,true);return}}
  if(choose.size&&target)$('[data-place]').click()
  else if(choose.size){note('请选一个目标分类，或取消勾选。',true);return}
  const frame=$('.filing'),lock=e=>e.preventDefault()
  busy=true;frame.inert=true;dlg.addEventListener('cancel',lock);note('正在保存…')
  const trash=db.settings.resourceTrash
  try{
   if(resourceType(type)&&trash){
    db.settings.resourceTrash=remapTrash(trash,type,name=>{
     const g=byOriginal.get(name)
     return g?list.includes(g)?g.name:'':name
    })
   }
   db.settings.shelves=resourceType(type)?refile(db,type,list):{...before,[type]:list};core.save()
   await core.flush()
  }catch(ex){
   if(resourceType(type)&&trash)db.settings.resourceTrash=trash
   db.settings.shelves=before;core.save();note('保存失败，请重试。'+ex.message,true);return
  }finally{busy=false;frame.inert=false;dlg.removeEventListener('cancel',lock)}
  core.closeModal();onDone(name=>{const g=byOriginal.get(name);return g?list.includes(g)?g.name:'':name});core.toast('分类已保存')
 }
 paint();note('分类只在工作台内生效，不移动原文件。')
 if(context.item)grid.querySelector('input:checked')?.scrollIntoView({block:'center'})
 input.focus({preventScroll:true})
}

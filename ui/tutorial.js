import {db,go,copy,esc,modal,closeModal,openPath,icon,toast} from './core.js'

const e=x=>esc(String(x||'')), num=i=>String(i+1).padStart(2,'0')
const badge=n=>n.review?'待复查':n.verification||'待验证'
const source=r=>db[r.type]?.find?.(row=>row.id===r.id)
const itemName=r=>source(r)?.title||r.title||'未命名'
const kinds={skills:'技能',file:'文件',resources:'素材',docs:'文档',prompts:'提示词',notes:'便签',url:'网页'}
const stepText=(n,i)=>[
  num(i)+'  '+n.title+' · '+badge(n),n.goal,'输入｜'+(n.input||'待补充'),'操作｜'+(n.action||'待补充'),
  '人工判断｜'+(n.intervention||'待确认'),'提示词（'+(n.origin||'未标来源')+'）\n'+(n.prompt||'待补充'),
  '交付｜'+(n.output||'待补充'),'验收｜'+(n.accept||'待补充'),
  '用到的资料｜'+n.refs.filter(r=>!['notes','docs','prompts'].includes(r.type)).map(r=>itemName(r)+'（'+r.use+'）').join('、')
].join('\n')
function phaseStarts(b){
 const starts=new Map(),seen=new Set()
 for(const s of b.sections||[]){
  const head=s.nodeIds.find(id=>!seen.has(id)&&b.nodes.some(n=>n.id===id))
  if(head)starts.set(head,s)
  for(const id of s.nodeIds)seen.add(id)
 }
 return starts
}
function share(b){
 // Do not include attachment paths, note/doc bodies, evidence or the private handoff packet.
 const phases=phaseStarts(b)
 const text=[b.title,'复建提示词用于复现制作方法。标注待验证的步骤需要自行试跑。',...b.nodes.map((n,i)=>[phases.get(n.id)?.title,n.branch,stepText(n,i)].filter(Boolean).join('\n'))].join('\n\n')
 return text.replace(/(?:[a-z]:[\\/]|\\\\)[^\r\n]*/gi,'〔本机路径已略〕')
}
export function popupTutorial(b,n){
 const host=modal('制作教程','',1080)
 host.classList.add('tu-dialog')
 tutorial(host,[b],n?.id)
}
export function tutorial(root,boards,nodeId){
 let b=boards[0],i=Math.max(0,b.nodes.findIndex(n=>n.id===nodeId))
 const btn=(id,t,cls='')=>'<button type="button" class="tu-btn '+cls+'" data-tu="'+id+'">'+t+'</button>'
 function paint(){
  const phases=phaseStarts(b)
  const n=b.nodes[i],current=num(i),refs=n.refs||[],summary=phases.get(n.id)?.confirmed||(i===0&&b.confirmed)
  const nav=b.nodes.map((v,j)=>`${phases.has(v.id)?'<div class="tu-section">'+e(phases.get(v.id).title)+'</div>':''}<button type="button" data-index="${j}" aria-current="${i===j?'step':'false'}"><span>${num(j)}</span><div>${e(v.title)}<small>${e(badge(v))}</small></div></button>`).join('')
  const list=refs.map((r,j)=>{
   const detail=r.reason||source(r)?.desc||''
   return `<button type="button" data-r="${j}"><span>${e(kinds[r.type]||'引用')} · ${e(r.use)}</span><div><strong>${e(itemName(r))}</strong><small>${e(detail)}</small></div>${icon('chevron-right',15)}</button>`
  }).join('')
  const row=(k,v)=>v?'<div class="tu-row"><b>'+k+'</b><div>'+e(v)+'</div></div>':''
  root.innerHTML=`<section class="tu"><div class="tu-head">
   ${boards.length===1?'<strong>'+e(b.title)+'</strong>':'<select aria-label="制作流程版本">'+boards.map((b1,j)=>'<option value="'+j+'" '+(b===b1?'selected':'')+'>'+e(b1.title)+'</option>').join('')+'</select>'}
   <span>${b.nodes.length} 步</span>${btn('board',icon('workflow',15)+'定位到画布') }${btn('share','教程文稿')}</div>
   <div class="tu-body"><nav aria-label="制作步骤">${nav}</nav>
   <article tabindex="-1"><div class="tu-meta">${current} / ${num(b.nodes.length-1)}　·　${e(badge(n))}${refs.length?'<button class="tu-jump" data-tu="jump">技能与资料 · '+refs.length+' ↓</button>':''}</div><h2>${e(n.title)}</h2>
   <p>${e(n.goal)}</p>
   ${summary?'<aside>'+e(summary)+'</aside>':''}
   ${row('输入素材',n.input)}${row('技术与做法',n.action)}${row('改动与原因',n.intervention)}
   <section class="tu-prompt"><div><b>本步提示词 · ${e(n.origin||'未标来源')}</b>${n.prompt?btn('copy',icon('copy',15)+'复制提示词','tu-main'):''}</div><p>${e(n.prompt||'请在画布里补充本步提示词。')}</p></section>
   ${row('交付物',n.output)}${row('怎么检查',n.accept)}${row('验证记录',n.result)}
   ${list?'<h3>关联技能与资料</h3><div class="tu-links">'+list+'</div>':''}
   <footer>${i?btn('prev','上一步'):''}${i<b.nodes.length-1?btn('next','下一步 · '+e(b.nodes[i+1].title)+'　→','tu-main'):btn('share','查看完整教程文稿','tu-main')}</footer></article></div></section>`
  const cur=root.querySelector('[aria-current=step]'),rail=cur.parentElement
  rail.scrollTop=cur.offsetTop-rail.clientHeight/2+cur.offsetHeight/2
  const select=root.querySelector('select')
  if(select)select.onchange=()=>{b=boards[+select.value];i=0;paint()}
  root.querySelector('.tu').onclick=ev=>{
   const target=ev.target.closest('button')
   if(!target)return
   const d=target.dataset
   if(d.tu==='jump'){const el=root.querySelector('.tu-links button');el?.focus({preventScroll:true});el?.scrollIntoView({block:'center'});return}
   if(d.tu==='copy')return copy(n.prompt)
   if(d.tu==='share'){
    const content=modal('教程文稿 · 复制前检查','<p>已略去附件地址、验收回执和笔记正文。请再检查提示词里的个人信息和素材授权。</p><textarea aria-label="可编辑的教程文稿" class="tu-share"></textarea>'+btn('copyall','复制文稿','tu-main'),820)
    const area=content.querySelector('textarea');area.value=share(b)
    content.querySelector('button').onclick=()=>copy(area.value)
    return
   }
   if(d.tu==='board'){closeModal();return go('flows',{id:b.id,nodeId:n.id})}
   if(d.r!=null){
    const r=refs[+d.r]
    if(source(r)){closeModal();return go(r.type,{id:r.id})}
    if(r.path||r.url)return openPath(r.path||r.url)
    return toast('原入口已移除，请在画布中更新引用。')
   }
   i=d.index!=null?+d.index:i+(d.tu==='prev'?-1:1)
   paint()
   root.querySelector(d.index!=null?'[aria-current=step]':'article').focus({preventScroll:true})
  }
 }
 paint()
}

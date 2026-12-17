import icons from './icons.js'
export const db={},meta={},uid=()=>crypto.randomUUID(),esc=v=>String(v??'').replace(/[<>&'"]/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}[x]))
export function icon(name,size=18){
 const data=icons[name]||icons[{'edit':'pencil',back:'arrow-left',more:'ellipsis','note':'sticky-note','grid':'layout-grid', 'alert':'circle-alert','trash':'trash-2','help':'circle-help'}[name]]||icons.circle
 return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${data}</svg>`
}
export const routes={notes:['便签','notebook-pen','记录想法'],flows:['工作流','workflow','编排步骤'],projects:['项目中心','layers','制作与复盘'],docs:['知识库','book-open','查找文档'],skills:['技能库','blocks','技能与工具'],resources:['资源库','images','素材与网站'],prompts:['提示词库','message-square-quote','按场景找提示词'],obsidian:['Obsidian','gem','AI 记忆库'],settings:['偏好设置','settings-2','外观与数据']}
export const label=x=>x?.title?.trim()||x?.body?.trim().split('\n')[0]?.slice(0,68)||x?.path?.split(/[\\/]/).pop()||'未命名'
export const go=(type,arg={})=>document.dispatchEvent(new CustomEvent('page',{detail:{type,arg}}))
export const back=()=>document.dispatchEvent(new Event('goback'))
const pending=new Map(),native=window.chrome?.webview
let seq=0,offline='',timer,revLocal=0,revDone=0,running,tid
function error(s){
 const bar=document.getElementById('fault')
 bar.hidden=!s;bar.querySelector('span').textContent=s
}
native?.addEventListener('message',({data:m})=>{
 if(typeof m==='string')m=JSON.parse(m)
 if(m.event==='error'){
  error(m.error)
  if(m.error.includes('已停止'))document.getElementById('fault').querySelector('button').hidden=true
  if(m.error.includes('已停止')){offline=m.error;for(const item of pending.values())item.reject(Error(offline));pending.clear()}
 }else if(m.event==='projects'){
  if(!document.querySelector('dialog[open]')&&document.body.dataset.page!=='projects'){
   if(db.settings)go('projects');else window.yunxiInitialRoute='projects'
  }
 }else if(m.event==='uncover'){
  const view=document.getElementById('view')
  if(view&&document.documentElement.dataset.motion==='on'&&!document.querySelector('dialog[open]')){
   view.getAnimations().filter(a=>a.id==='wake').forEach(a=>a.cancel())
   view.animate([{opacity:.85,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{id:'wake',duration:165,easing:'cubic-bezier(.2,.75,.3,1)'})
  }
 }else if(m.event==='closing')shut()
 else if(m.event==='files'){const dialog=document.querySelector('dialog[open]');(dialog||document.querySelector('#main'))?.dispatchEvent(new CustomEvent('nativefiles',{detail:m}))}
 else if(m.event==='max')document.getElementById('winmax').innerHTML=icon(m.value?'copy':'square',14)
 else if(pending.has(m.id)){const {resolve,reject}=pending.get(m.id);pending.delete(m.id);m.error?reject(Error(m.error)):resolve(m.result)}
})
export function rpc(op,args={}){
 return new Promise((resolve,reject)=>{
  if(!native)throw Error('请从云汐工作台.exe 打开。')
  if(offline&&!['close','min','max','copy','drag'].includes(op))throw Error(offline)
  const id=++seq;pending.set(id,{resolve,reject});native.postMessage({id,op,args})
 })
}
export function toast(s){
 const t=document.getElementById('status')
 t.textContent=s;t.showPopover?.();clearTimeout(tid);tid=setTimeout(()=>t.hidePopover?.(),2550)
}
export const mediaURL=path=>'https://media.yunxi.local/file?p='+encodeURIComponent(path||'')
export async function openPath(path){try{return await rpc('open',{path})}catch(e){toast(e.message);return false}}
export async function pick(kind='file'){try{return await rpc('pick',{kind})}catch(e){toast(e.message);return []}}
export async function copy(text){try{await rpc('copy',{text:String(text)});toast('已复制');return true}catch(e){toast(e.message);return false}}
let saveFailed=false
// Local navigation changes one panel. Repainting records, typing and saving do not replay it.
const panelFades=new WeakMap()
export function revealPanel(panel){
 if(!panel)return
 const current=panelFades.get(panel)
 const start=current?.playState==='running'?Number(getComputedStyle(panel).opacity):.56
 current?.cancel()
 if(document.documentElement.dataset.motion!=='on')return
 panelFades.set(panel,panel.animate([{opacity:Math.max(.56,start)},{opacity:1}],{
  duration:165,easing:'cubic-bezier(.21,.67,.24,1)'
 }))
}
export function saveState(){return saveFailed?'error':revLocal===revDone?'ok':'pending'}
export function save(){revLocal++;clearTimeout(timer);document.dispatchEvent(new Event('saving'));timer=setTimeout(()=>flush().catch(()=>{}),165)}
export async function flush(){
 clearTimeout(timer)
 if(running){await running;if(revDone===revLocal)return}
 if(revDone>=revLocal)return
 running=(async()=>{try{
  while(revDone!==revLocal){
   const snapshot=revLocal
   const row=await rpc('save',{state:db,rev:meta.rev})
   meta.rev=row.rev;revDone=snapshot
  }
  saveFailed=false;error('');document.dispatchEvent(new Event('saved'))
 }catch(e){saveFailed=true;error('未能保存 · '+e.message);document.dispatchEvent(new Event('saveerror'));throw e}
 finally{running=null}})()
 return running
}
const attachments=new Set()
export function trackAttachment(job){
 attachments.add(job)
 job.then(()=>attachments.delete(job),()=>attachments.delete(job))
 return job
}
let closing=false
export async function shut(){
 if(document.querySelector('.yn-confirm[open]')){native?.postMessage({op:'needAttention'});return}
 if(closing)return
 closing=true
 try{
 if(attachments.size){await Promise.allSettled([...attachments]);await Promise.resolve()}
 if(document.querySelector('dialog[open][data-dirty=true],dialog[open]:not(.shell-modal) form')){
  native?.postMessage({op:'needAttention'})
  if(!await confirmBox('表单里还没提交的改动会丢失。仍然关闭？','关闭工作台'))return
 }
 try{await flush()}catch(e){native?.postMessage({op:'needAttention'});if(!await confirmBox(e.message+'\n仍要退出并放弃本次未保存的修改？'))return}
 await rpc('close')
 }finally{closing=false}
}
export function remember(type,id){
 if(!id||!db[type]?.some?.(x=>x.id===id))return
 db.recent=[{type,id,time:Date.now()},...(db.recent||[]).filter(x=>x.type!==type||x.id!==id)].slice(0,22);save()
}
const media=matchMedia('(prefers-reduced-motion: reduce)')
export function applyTheme(){
 const h=document.documentElement;h.dataset.theme=db.settings?.theme||'blue'
 h.dataset.motion=db.settings?.motion===false||media.matches?'off':'on'
 native?.postMessage({op:'windowMotion',enabled:db.settings?.motion!==false,reduced:media.matches})
 if(h.dataset.motion==='off')document.getElementById('view')?.getAnimations().filter(a=>a.id==='wake').forEach(a=>a.cancel())
 document.dispatchEvent(new Event('theme'))
}
media.addEventListener('change',applyTheme)
export function modal(title,html,width=540){
 closeModal()
 const d=document.createElement('dialog');d.className='shell-modal';d.style.width=width+'px'
 d.innerHTML=`<div class="modal-top"><h2>${esc(title)}</h2><button class="iconbtn" aria-label="关闭" type="button">${icon('x')}</button></div><div class="modal-in">${html}</div>`
 const body=d.querySelector('.modal-in')
 const dirty=e=>{
  if((e.target.closest('form')||d.hasAttribute('data-guard'))&&e.target.type!=='search')d.dataset.dirty='true'
 }
 d.addEventListener('input',dirty)
 d.addEventListener('change',dirty)
 let checking=false
 d.oncancel=async e=>{
  if(d.dataset.dirty!=='true')return
  e.preventDefault()
  if(checking)return
  checking=true
  const abandon=await confirmBox('刚才填写的内容还没有保存。','放弃本次修改？','放弃修改','继续编辑')
  checking=false
  if(abandon&&d.open)d.close()
 }
 document.body.append(d)
 d.querySelector('button').onclick=()=>d.requestClose()
 d.onclose=()=>d.remove()
 d.setAttribute('aria-label',title)
 d.showModal()
 return body
}
export function closeModal(){let d=document.querySelector('.shell-modal[open]');if(d){d.close();d.remove()}}
export function confirmBox(message,title='确认操作',yes='确认',no='取消'){
 return new Promise(resolve=>{
 const d=document.createElement('dialog');d.className='yn-confirm'
 d.innerHTML=`<h2>${esc(title)}</h2><p>${esc(message)}</p><form class="row" method="dialog"><button autofocus value="no" class="btn">${esc(no)}</button><button value="yes" class="btn primary">${esc(yes)}</button></form>`
 d.onclose=()=>{d.remove();resolve(d.returnValue==='yes')};document.body.append(d);d.showModal()
 })
}

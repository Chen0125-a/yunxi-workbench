import {esc,icon,rpc,toast,pick} from './core.js'
import {siteHost} from './resource-folders.js'

// Only inline images from a local bookmark export. Missing icons keep a stable
// domain mark. Never send a user's browsing list to an icon or analytics service.
const icons=new Map(),waiting=new Map()
function fillMark(el,data){
 if(!data||!el.isConnected||el.querySelector('img'))return
 const img=document.createElement('img')
 img.alt='';img.draggable=false
 img.onerror=()=>{el.classList.remove('has-icon');img.remove()}
 img.onload=()=>el.classList.add('has-icon')
 img.src='data:image/png;base64,'+data
 el.append(img)
}
export function siteMark(r){
 const host=siteHost(r.url)
 const name=host.replace(/^www\./,'')||r.title||'?'
 let seed=0
 for(const c of name)seed=(seed*31+c.charCodeAt(0))>>>0
 const letter=name.split('.')[0].replace(/[^\p{L}\p{N}]/gu,'').slice(0,2).toUpperCase()
 return `<span aria-hidden="true" class="ws-mark ws-color-${seed%7}" data-mark="${esc(host)}"><span>${esc(letter||'?')}</span></span>`
}
export async function paintMarks(root){
 const els=[...root.querySelectorAll('[data-mark]')],requested=new Set()
 for(const el of els){
  const h=el.dataset.mark
  if(!h)continue
  if(icons.has(h))fillMark(el,icons.get(h))
  else if(!waiting.has(h))requested.add(h)
 }
 const hosts=[...requested]
 for(let n=0;n<hosts.length;n+=80){
  const chunk=hosts.slice(n,n+80)
  const work=rpc('loadSiteIcons',{hosts:chunk}).then(pairs=>{
   const map=new Map(pairs)
   for(const h of chunk)icons.set(h,map.get(h)||'')
  }).catch(()=>{}).finally(()=>{for(const h of chunk)waiting.delete(h)})
  for(const h of chunk)waiting.set(h,work)
 }
 await Promise.all(new Set(els.map(el=>waiting.get(el.dataset.mark)).filter(Boolean)))
 for(const el of els)fillMark(el,icons.get(el.dataset.mark))
}
export async function importIcons(root){
 const [path]=await pick('file')
 if(!path||!root.isConnected)return
 if(!/\.html?$/i.test(path))throw Error('请选用浏览器导出的收藏夹 HTML 文件。')
 await Promise.all(new Set(waiting.values()))
 const result=await rpc('importSiteIcons',{path})
 icons.clear()
 if(!root.isConnected)return
 for(const el of root.querySelectorAll('.ws-mark.has-icon')){
  el.classList.remove('has-icon');el.querySelector('img')?.remove()
 }
 await paintMarks(root)
 toast(result.matched?'匹配 '+result.matched+' 个域名，更新 '+result.updated+' 个图标。':'没有匹配的内嵌 PNG 图标，原有图标已保留。')
}
export const webPurpose=r=>String(r.desc||'').trim()||String(r.notes||'').trim().split('\n')[0].slice(0,120)||''
export function websiteCard(r,{arranging,marked,chosen,trash,when,btn,fav,act,del,group}){
 const host=siteHost(r.url),purpose=webPurpose(r),name=r.title||host||'未命名网站'
 const read=trash||chosen||!host
 const tap=arranging?'data-rx="toggle" aria-pressed="'+marked+'"':'data-action="'+(read?'detail':'open')+'"'
 const title=arranging?'选择网站':read?'查看详情':'在浏览器中打开'
 const footer=trash?act('restore','恢复','undo',r.id):arranging?'':chosen?btn('choose','选择','check'):btn(purpose?'detail':'edit',purpose?'详情':'补充用途','notes','ws-detail')+btn('copy','复制链接','copy','li-icon')+del(r)
 const hint=when?new Date(when).toLocaleDateString('zh-CN')+' 删除':group
 return `<article class="li-item ws-card" data-id="${esc(r.id)}" data-checked="${marked}" draggable="${!arranging&&!trash}">
  <button type="button" class="li-body" ${tap} title="${esc(name+'\n'+(host||'请检查网址')+'\n'+(purpose||'未填写用途'))}" aria-label="${esc(title+' · '+name+' · '+(purpose||host))}">
   <span class="ws-brand">${siteMark(r)}<span><b>${esc(name)}</b><small>${esc(host||'请检查网址')}</small></span></span>
   <span class="ws-purpose${purpose?'':' ws-missing'}">${esc(purpose||'还没有用途说明')}</span>
  </button>
  ${arranging?'<span class="ws-check">'+icon('check',14)+'</span>':trash||chosen?'':fav(r)}
  ${arranging?'':'<div class="ws-tools">'+(!read&&!hint?btn('open','打开','out','ws-visit'):'<small title="'+esc(hint||'')+'">'+esc(hint||'')+'</small>')+footer+'</div>'}
 </article>`
}
export function groupSites(rows,folders,getName){
 const names=new Map(folders.map(g=>[g.name,[]]))
 for(const r of rows){
  const key=getName(r)
  if(!names.has(key))names.set(key,[])
  names.get(key).push(r)
 }
 return [...names].filter(([,items])=>items.length)
}

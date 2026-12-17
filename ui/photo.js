import {db,esc,icon,mediaURL,pick,rpc,flush,save,toast,trackAttachment} from './core.js'
import {pixelInfo} from './pixels.js'
const valid=p=>typeof p==='string'&&/^[a-z]:[\\/].*\.(jpe?g|jfif|png|webp|avif|bmp)$/i.test(p)
const base=p=>p.split(/[\\/]/).pop()
const defaults={strength:100,blur:0,fit:'cover',glass:64,x:50,y:50,zoom:100,pages:true}
const fields=[
 ['strength','不透明度',0,100,'%'],['blur','背景模糊',0,32,' px'],['glass','玻璃浓度',0,100,'%'],
 ['zoom','画面缩放',100,185,'%'],['x','水平焦点',0,100,'%'],['y','垂直焦点',0,100,'%']
]
function normalize(o){
 if(!valid(o?.path))return null
 const entry={...defaults,fit:o.fit==='contain'?'contain':'cover',path:o.path,title:o.title||base(o.path),pages:o.pages!==false}
 for(const [k,,lo,hi] of fields)if(Number.isFinite(o[k]))entry[k]=Math.min(hi,Math.max(lo,o[k]))
 return entry
}
let generation=0,livePath='',lightness=.5
const stage=()=>document.getElementById('star-layer')
function profile(img){
 // One small luminance sample per decoded picture. Nothing reads back on each animation frame.
 try{
  const canvas=document.createElement('canvas');canvas.width=24;canvas.height=18
  const g=canvas.getContext('2d')
  g.drawImage(img,0,0,24,18)
  const data=g.getImageData(0,0,24,18).data
  let sum=0
  for(let i=0;i<data.length;i+=4)sum+=data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722
  return sum/(24*18*255)
 }catch{return .5}
}
function paint(o){
 const b=document.body,h=document.documentElement,layer=stage()
 if(!o){b.removeAttribute('data-pure');b.removeAttribute('data-photo');b.removeAttribute('data-photo-pages');return}
 const opposite=h.dataset.theme==='night'?lightness:1-lightness
 const css=b.style,set=(k,n)=>css.setProperty('--photo-'+k,n)
 set('amount',o.strength/100);set('blur',o.blur+'px')
 set('glass',(59+o.glass*.24+opposite*10).toFixed(1)+'%')
 set('backdrop',(10+o.glass*.13).toFixed(1)+'px')
 set('edge',(.15+.18*opposite).toFixed(2))
 set('glow',(.13+.35*opposite).toFixed(2))
 const p=o.x+'% '+o.y+'%'
 layer.style.setProperty('--pos',p)
 layer.style.setProperty('--fit',o.fit)
 layer.style.setProperty('--soften',o.blur?'blur('+o.blur+'px)':'none')
 layer.style.setProperty('--zoom',o.zoom===100?'none':o.zoom/100)
 b.dataset.pure=o.strength===100?'yes':'no'
 b.dataset.photo='on';b.dataset.photoPages=o.pages?'yes':'no'
}
async function display(entry){
 const token=++generation,layer=stage()
 if(!entry){
  livePath='';paint(null)
  setTimeout(()=>{if(token===generation)layer.replaceChildren()},370)
  return true
 }
 if(livePath===entry.path&&layer.lastElementChild){paint(entry);return true}
 const img=new Image()
 img.alt='';img.crossOrigin='anonymous';img.decoding='async';img.src=mediaURL(entry.path)
 try{await img.decode()}catch{if(token!==generation)return false;throw Error('图片无法读取，可能已移动或格式不支持。')}
 if(token!==generation)return false
 if(!img.naturalWidth||img.naturalWidth*img.naturalHeight>84000000)throw Error('请使用不超过 8400 万像素的图片。')
 lightness=profile(img);livePath=entry.path
 paint(entry)
 const prev=layer.lastElementChild
 layer.replaceChildren(...(prev?[prev]:[]),img)
 if(prev){
  img.className='photo-enter'
  setTimeout(()=>{if(layer.lastElementChild===img)prev.remove()},420)
 }
 return true
}
const current=()=>db.settings.homeView==='map'?normalize(db.settings.starPhoto):null
export function syncStar(){
 const o=current()
 display(o).catch(()=>{display(null);toast('星潮背景暂时无法读取，已显示默认背景。')})
}
document.addEventListener('star-sync',syncStar)
document.addEventListener('theme',()=>{if(livePath&&current()?.path===livePath)paint(current())})
const slider=([k,title,min,max,unit])=>`<label class="ph-slide"><span>${title}</span><input type="range" min="${min}" max="${max}" data-tune="${k}" aria-label="${title}"><output data-unit="${unit}"></output></label>`
export function photoEditor(root){
 const saved=current()
 const history=(db.settings.starPhotos||[]).map(normalize).filter(Boolean)
 const available=db.resources.filter(r=>valid(r.path))
 let draft=saved&&{...saved},choice=0,busy=false,loading=false
 const panel=document.createElement('dialog')
 panel.id='photo-editor';panel.setAttribute('aria-label','星潮背景')
 root.append(panel)
 panel.innerHTML=`<div class="ph-toolbar"><h2>星潮背景</h2><button class="btn" data-ph="peek"><span>看全景</span></button></div>
 <div class="ph-scroll"><div class="ph-add"><button data-ph="pick">${icon('image',18)}从本机选择</button><button data-ph="library" aria-expanded="false">${icon('images',18)}资源库</button></div>
 <div class="ph-images" hidden><input type="search" aria-label="搜索资源库图片" placeholder="搜索图片"><div class="ph-mosaic"></div></div>
 <div class="ph-history"><button data-ph="default" title="恢复星潮默认背景"><img src="./map.svg" alt="默认背景"><span>默认</span></button>${history.map((x,i)=>`<button data-ph="recent" data-i="${i}" title="${esc(x.title)}"><img src="${esc(mediaURL(x.path))}" alt="${esc(x.title)}"></button>`).join('')}</div>
 <div class="ph-source"></div><div class="ph-pixels"></div><p class="ph-message" role="status"></p>
 <fieldset><div class="ph-framing"><button data-fit="cover">铺满窗口</button><button data-fit="contain">完整显示</button><button data-ph="original" title="不透明度 100%，无模糊，取消放大">原图直显</button></div><div class="ph-heading"><b>光线与材质</b><button data-ph="reset">重置参数</button></div>${fields.slice(0,3).map(slider).join('')}
 <details><summary>构图与焦点</summary>${fields.slice(3).map(slider).join('')}</details>
 <label class="ph-check"><input type="checkbox" data-pages>内页也显示淡化的背景</label></fieldset>
 <p class="ph-hint">拖入图片即可试用。按原文件保存，最近 8 张分别记住设置。完整显示会保留比例，两侧或上下可能留白。</p></div>
 <div class="ph-foot"><button class="btn" data-ph="cancel">取消</button><button class="btn primary" data-ph="apply">应用背景</button></div>`
 const $=s=>panel.querySelector(s),all=s=>[...panel.querySelectorAll(s)]
 function note(s='',bad=false){$('.ph-message').textContent=s;$('.ph-message').classList.toggle('bad',bad)}
 function pixels(){
  $('.ph-pixels').textContent=loading?'':pixelInfo(stage(),stage().lastElementChild,draft)
 }
 const resize=new ResizeObserver(pixels);resize.observe(stage())
 function update(){
  pixels()
  for(const b of all('[data-fit]'))b.ariaPressed=String(b.dataset.fit===draft?.fit)
  $('[data-ph=original]').ariaPressed=String(draft?.strength===100&&!draft.blur&&draft.zoom===100)
  const value=draft||defaults
  $('fieldset').disabled=!draft||loading
  for(const el of all('[data-tune]')){
   const val=value[el.dataset.tune],out=el.nextElementSibling
   el.value=val;out.textContent=val+out.dataset.unit
   el.setAttribute('aria-valuetext',out.textContent)
  }
  $('[data-pages]').checked=value.pages
  $('.ph-source').textContent=draft?.title||'默认星潮'
  $('.ph-source').title=draft?.title||''
  for(const btn of all('.ph-history button'))btn.ariaPressed=String(btn.dataset.ph==='default'?!draft:draft?.path===history[btn.dataset.i]?.path)
  $('[data-ph=apply]').disabled=loading
 }
 function gallery(){
  const q=$('.ph-images input').value.trim().toLowerCase()
  $('.ph-mosaic').innerHTML=available.map((o,i)=>!q||[o.title,o.path,o.tags].join(' ').toLowerCase().includes(q)?
    `<button data-ph="select" data-i="${i}" title="${esc(o.title||base(o.path))}"><img loading="lazy" src="${esc(mediaURL(o.path))}" alt="${esc(o.title||base(o.path))}"></button>`:'').join('')||'<p>没有匹配的图片</p>'
 }
 function library(show){
  $('.ph-images').hidden=!show
  $('[data-ph=library]').ariaExpanded=String(show)
  if(show){gallery();$('.ph-images input').focus()}else $('.ph-mosaic').replaceChildren()
 }
 async function select(raw){
  if(busy||!panel.open)return
  if(raw&&!valid(raw.path)){note('可用 JPG、PNG、WebP、AVIF、BMP 图片。',true);return}
  const id=++choice,next=normalize(raw)
  loading=true;note('正在读取…');update()
  try{
   if(await display(next)&&id===choice){draft=next;note();library(false)}
  }catch(err){if(id===choice)note(err.message,true)}
  finally{if(id===choice){loading=false;update()}}
 }
 function finish(commit){
  choice++
  resize.disconnect();panel.close()
  if(!commit)syncStar()
  panel.dispatchEvent(new CustomEvent('wallend',{detail:commit}))
  panel.remove()
 }
 async function apply(){
  if(loading||busy)return
  busy=true;panel.inert=true;note('正在保存…')
  const previous=db.settings.starPhoto,prior=db.settings.starPhotos
  try{
   let photo=null
   if(draft){
    const {path}=await rpc('saveStarPhoto',{path:draft.path})
    photo={...draft,path}
    db.settings.starPhotos=[photo,...history.filter(x=>x.path!==path)].slice(0,8)
   }
   db.settings.starPhoto=photo
   save();await flush()
   livePath=photo?.path||''
   finish(true);toast(photo?'已应用星潮背景':'已恢复默认星潮')
  }catch(err){
   db.settings.starPhoto=previous;db.settings.starPhotos=prior;save()
   note(err.message||'无法保存背景，请重试。',true)
  }finally{panel.inert=false;busy=false}
 }
 panel.addEventListener('input',e=>{
  const el=e.target
  if(el.type==='search'){gallery();return}
  if(!draft)return
  if(el.dataset.tune)draft[el.dataset.tune]=Number(el.value)
  if(el.hasAttribute('data-pages'))draft.pages=el.checked
  paint(draft);update()
 })
 const peek=show=>{panel.classList.toggle('ph-peek',show);$('[data-ph=peek] span').textContent=show?'继续调整':'看全景'}
 panel.onclick=async e=>{
  const b=e.target.closest('[data-ph],[data-fit]');if(!b||busy)return
  if(b.dataset.fit&&draft){draft.fit=b.dataset.fit;draft.zoom=100;paint(draft);update();return}
  switch(b.dataset.ph){
   case 'peek':return peek(!panel.classList.contains('ph-peek'))
   case 'library':return library($('.ph-images').hidden)
   case 'pick':{const [path]=await pick('photo');if(path)select({path});return}
   case 'recent':return select(history[b.dataset.i])
   case 'default':return select(null)
   case 'select':{const {path,title}=available[b.dataset.i];return select({path,title})}
   case 'original':if(draft){Object.assign(draft,{strength:100,zoom:100,blur:0});paint(draft);update()}return
   case 'reset':if(draft){Object.assign(draft,defaults);paint(draft);update()}return
   case 'apply':return trackAttachment(apply())
   case 'cancel':finish(false);return
  }
 }
 panel.addEventListener('nativefiles',e=>{const path=e.detail.paths?.[0];if(path){peek(false);select({path})}})
 panel.oncancel=e=>{e.preventDefault();if(busy)return;if(panel.classList.contains('ph-peek'))peek(false);else finish(false)}
 root.addEventListener('beforeleave',e=>{if(panel.open)e.preventDefault()})
 panel.showModal();update()
}

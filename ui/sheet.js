// The same form remains mounted while the sheet is on the water or in the sidebar.
// This controller owns layout and gestures only. Note creation, IME and saves stay in home.js.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const svg=path=>'<svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'
const expand=svg('M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5')
const restore=svg('M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5')
const dockIcon=svg('M13 7l5 5-5 5M4 12h14M21 4v16')
const grip='<i class="slip-dots" aria-hidden="true"></i>'
const sides=['n','w','e','s','ne','nw','sw','se']
export function bindSheet(desk,globe){
 const area=desk.querySelector('#galaxy'),aside=desk.querySelector('#overview')
 const paper=aside.querySelector('.scratch'),head=paper.querySelector('.row'),input=paper.querySelector('textarea')
 head.classList.add('slip-head')
 head.querySelector('.fresh').insertAdjacentHTML('beforebegin',`
  <button type="button" class="slip-pull" title="向左拖出速记，也可以单击" aria-label="拉出速记到左侧">${grip}拉出</button>
  <span class="slip-grab" title="拖动速记 · 双击切换大小" role="button" tabindex="0" aria-label="移动速记，方向键移动，回车切换大小">${grip}</span>
  <button type="button" class="slip-max" aria-label="放大速记" title="放大速记">${expand}</button>
  <button type="button" class="slip-home" title="收回右侧" aria-label="收回速记">${dockIcon}收回</button>`)
 paper.insertAdjacentHTML('beforeend',sides.map(d=>'<i class="slip-edge" data-edge="'+d+'" '+(d==='se'?'tabindex="0" role="group" aria-label="调整速记大小，拖动或按方向键" title="拖动调整大小"':'aria-hidden="true"')+'></i>').join(''))
 paper.insertAdjacentHTML('afterend','<button type="button" class="slip-port"><span>速记在左侧</span><b>'+dockIcon+'收回</b></button>')
 const pull=head.querySelector('.slip-pull'),gripBar=head.querySelector('.slip-grab')
 const max=head.querySelector('.slip-max'),back=head.querySelector('.slip-home'),port=aside.querySelector('.slip-port')
 const events=new AbortController(),opts={signal:events.signal}
 const animate=()=>document.documentElement.dataset.motion!=='off'
 let box=null,zoomed=false,remembered=null,restoreMap=false,lastBox=null
 let drag=null,motion=null,lock=false,dead=false,slide=null
 function metrics(){
  const g=area.getBoundingClientRect(),a=aside.getBoundingClientRect()
  return {x:g.left,y:g.top,w:g.width,h:g.height,ox:g.left-a.left-aside.clientLeft,oy:g.top-a.top-aside.clientTop}
 }
 function range(m){
  const gap=clamp(Math.round(m.w*.018),10,24)
  const lane=clamp(m.w*.154,100,164)
  return {gap,maxW:Math.max(284,m.w-gap-lane),maxH:m.h-2*gap}
 }
 function fit(p,m){
  const {gap,maxW,maxH}=range(m)
  const w=clamp(p.w,Math.min(304,maxW),maxW),h=clamp(p.h,Math.min(184,maxH),maxH)
  return {x:clamp(p.x,gap,m.w-gap-w),y:clamp(p.y,gap,m.h-gap-h),w,h}
 }
 function full(m){
  const {maxW,maxH,gap}=range(m)
  return {x:gap,y:gap,w:maxW,h:maxH}
 }
 function initial(m){
  return fit(lastBox||{x:m.w*.048,y:m.h*.115,w:Math.min(745,m.w*.69),h:m.h*.77},m)
 }
 function stop(){
  motion?.cancel();motion=null
 }
 function write(p,m){
  const s=paper.style
  s.width=p.w+'px';s.height=p.h+'px'
  s.translate=(m.ox+p.x)+'px '+(m.oy+p.y)+'px'
 }
 function focus(){
  if(document.activeElement!==input)input.focus({preventScroll:true})
 }
 // FLIP only the sheet. The editor is not replaced and the surrounding page does not move.
 function settle(from,pluck=false){
  if(!animate()||!from)return
  const b=paper.getBoundingClientRect()
  if(!b.width||!b.height)return
  const x=from.left-b.left,y=from.top-b.top
  const a=from.width/b.width,d=from.height/b.height
  if(Math.hypot(x,y)<2&&Math.abs(a-1)<.01&&Math.abs(d-1)<.01)return
  const start='translate('+x+'px,'+y+'px) scale('+a+','+d+')'
  const end='translate(0,0) scale(1,1)'
  motion=paper.animate([
   {transform:start,easing:'cubic-bezier(.19,.75,.26,1)'},
   {transform:'translate('+(pluck?-3:1)+'px,-1px) scale(1.006,1.004)',offset:.76,easing:'ease-out'},
   {transform:end}
  ],{duration:pluck?365:276})
 }
 function syncMax(){
  const title=zoomed?'还原速记':'放大速记'
  max.title=max.ariaLabel=title;max.innerHTML=zoomed?restore:expand
  max.setAttribute('aria-pressed',String(zoomed))
 }
 function commit(p,m,from,pluck=false){
  stop()
  box=fit(p,m);write(box,m)
  if(!zoomed)lastBox=box
  globe.exclude(box)
  settle(from,pluck)
 }
 function moveHistory(difference){
  slide?.cancel()
  if(!animate()||Math.abs(difference)<2)return
  slide=aside.querySelector('.last').animate([{translate:'0 '+difference+'px',opacity:.86},{translate:'none',opacity:1}],
   {duration:320,easing:'cubic-bezier(.22,.75,.2,1)'})
 }
 function separate(){
  restoreMap=globe.open
  globe.setOpen(false)
  const h=paper.offsetHeight
  aside.classList.add('sheet-out')
  paper.classList.add('floating')
  moveHistory(h-port.offsetHeight)
 }
 function pop(){
  if(box||drag)return
  const from=paper.getBoundingClientRect(),m=metrics()
  stop();separate();commit(initial(m),m,from,true);focus()
 }
 function dock(restoreView=true,refocus=true,transition=true){
  if(drag)end(null,true)
  if(!box)return
  const from=paper.getBoundingClientRect()
  stop()
  box=null;remembered=null;zoomed=false;syncMax()
  const portHeight=port.offsetHeight
  aside.classList.remove('sheet-out','drop-here','sheet-restored')
  paper.classList.remove('floating','lifting','held')
  paper.style.removeProperty('width');paper.style.removeProperty('height');paper.style.removeProperty('translate')
  globe.exclude(null)
  if(restoreView&&restoreMap)globe.setOpen(true)
  restoreMap=false
  if(transition){moveHistory(portHeight-paper.offsetHeight);settle(from)}
  if(refocus)focus()
 }
 function maximize(){
  if(!box||drag)return
  const from=paper.getBoundingClientRect(),m=metrics()
  if(!zoomed)remembered=box
  zoomed=!zoomed
  syncMax();commit(zoomed?full(m):remembered,m,from)
 }
 function resize(p,d,x,y,m){
  const {gap,maxW,maxH}=range(m)
  const right=p.x+p.w,bottom=p.y+p.h
  let X=p.x,Y=p.y,W=p.w,H=p.h
  if(d.includes('w')){X=clamp(p.x+x,Math.max(gap,right-maxW),right-304);W=right-X}
  if(d.includes('e'))W=clamp(p.w+x,304,Math.min(maxW,m.w-gap-p.x))
  if(d.includes('n')){Y=clamp(p.y+y,gap,bottom-184);H=bottom-Y}
  if(d.includes('s'))H=clamp(p.h+y,184,m.h-gap-p.y)
  return fit({x:X,y:Y,w:W,h:Math.min(H,maxH)},m)
 }
 function begin(e){
  if(!drag)lock=false
  if(drag||e.button!==0||!e.isPrimary||e.target.closest('.fresh,.slip-home,.slip-max'))return
  const edge=e.target.dataset.edge
  if(!edge&&!head.contains(e.target))return
  if(edge&&!box)return
  const m=metrics()
  stop();lock=false
  const from=paper.getBoundingClientRect()
  const owner=e.target.closest('button')||e.target.closest('.slip-edge')||head
  drag={id:e.pointerId,owner,m,edge,start:box,mx:e.clientX,ms:e.timeStamp,from,sx:e.clientX,sy:e.clientY,x:e.clientX-from.left,y:e.clientY-from.top,
   active:false,torn:false,wasMax:zoomed,original:lastBox,hold:remembered}
  owner.setPointerCapture(e.pointerId)
  paper.classList.add('held')
  if(!box&&animate())paper.classList.add('tension')
  e.preventDefault()
 }
 function move(e){
  const d=drag
  if(!d||e.pointerId!==d.id)return
  if(!(e.buttons&1)){end(e,true);return}
  const {m,start,edge,from}=d,dx=e.clientX-d.sx,dy=e.clientY-d.sy
  if(!d.active&&Math.hypot(dx,dy)<4)return
  d.active=true
  if(!start&&!d.torn){
   if(dx>-24){
    if(animate()){
     paper.style.translate=clamp(dx*.38,-10,3)+'px '+clamp(dy*.18,-6,6)+'px'
     paper.style.setProperty('--pull',clamp(-dx/24,0,1))
    }
    return
   }
   d.torn=true
   paper.classList.remove('tension');paper.classList.add('lifting')
   separate()
   if(animate()){
    motion=paper.animate([
     {transform:'translate(14px,0) scale(.982) rotate(.7deg)'},
     {transform:'translate(-3.4px,-1px) scale(1.024) rotate(-.85deg)',offset:.35},
     {transform:'translate(1.6px,0) scale(.998) rotate(.28deg)',offset:.65},
     {transform:'none'}
    ],{duration:205,easing:'ease-out'})
   }
  }
  if(zoomed){zoomed=false;syncMax()}
  if(edge){
   box=resize(start,edge,dx,dy,m)
   write(box,m);globe.exclude(box);return
  }
  const p={x:e.clientX-d.x-m.x,y:e.clientY-d.y-m.y,w:from.width,h:from.height}
  const backZone=e.clientX>m.x+m.w+15
  aside.classList.toggle('drop-here',backZone)
  if(!!d.redock!==backZone)port.firstElementChild.textContent=backZone?'松手收回速记':'速记在左侧'
  d.redock=backZone
  if(animate()){
   const velocity=(e.clientX-d.mx)/Math.max(8,e.timeStamp-d.ms)
   d.mx=e.clientX;d.ms=e.timeStamp
   paper.style.rotate=clamp(velocity*.77,-1.25,1.25)+'deg'
  }
  if(!d.torn){
   // Reshape continuously into the dock. The title and text stay inside the window
   // even when returning a page-sized sheet by its center grip.
   const anchor=port.getBoundingClientRect()
   const right=anchor.right-m.x,top=anchor.top-m.y
   const depth=clamp((e.clientX-m.x-m.w-15)/Math.max(54,anchor.left+anchor.width*.28-m.x-m.w-15),0,1)
   const blend=depth*depth*(3-2*depth)
   p.w+=(anchor.width-p.w)*blend
   p.h+=(clamp(innerHeight*.245,140,255)-p.h)*blend
   p.x=clamp((e.clientX-d.x*p.w/from.width-m.x)*(1-blend)+(right-p.w)*blend,5,right-p.w)
   p.y+=(top-p.y)*blend
  }
  p.y=clamp(p.y,4,m.h-p.h-4)
  box=p;write(p,m)
  if(!d.torn&&!backZone)globe.exclude(p)
 }
 function end(e,cancel=false){
  const d=drag
  if(!d||e&&e.pointerId!==d.id)return
  drag=null
  if(d.owner.hasPointerCapture(d.id))d.owner.releasePointerCapture(d.id)
  const from=paper.getBoundingClientRect()
  lock=d.active||cancel
  paper.classList.remove('held','tension','lifting')
  paper.style.removeProperty('--pull')
  paper.style.removeProperty('rotate')
  if(d.redock)port.firstElementChild.textContent='速记在左侧'
  aside.classList.remove('drop-here')
  if(!d.active||!d.start&&!d.torn){
   if(!box)paper.style.removeProperty('translate')
   if(d.active&&!cancel)settle(from)
   return
  }
  stop()
  if(cancel){
   if(!d.start){dock(true,false);return}
   zoomed=d.wasMax;remembered=d.hold;lastBox=d.original;syncMax()
   commit(d.start,d.m,from);return
  }
  if(d.redock){dock();return}
  let target=box
  if(d.torn){
   const pref=initial(d.m)
   const ax=(e.clientX-d.m.x)/d.m.w,ay=(e.clientY-d.m.y)/d.m.h
   target=ax>.85?pref:{...pref,x:box.x+(box.w-pref.w)*.5,y:ay*d.m.h-pref.h*.23}
  }
  commit(target,d.m,from,d.torn)
  if(d.torn)focus()
 }
 function size(){
  if(dead)return
  if(drag)end(null,true)
  if(!box||!area.clientWidth||!aside.clientWidth)return
  const m=metrics()
  commit(zoomed?full(m):box,m)
 }
 function keys(e){
  if(!box||e.isComposing||e.defaultPrevented)return
  if(!e.target.matches('.slip-grab,.slip-edge'))return
  if(e.target===gripBar&&(e.key==='Enter'||e.key===' ')){e.preventDefault();maximize();return}
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
  const k=e.shiftKey?36:10,m=metrics()
  const x=(e.key==='ArrowRight'?k:e.key==='ArrowLeft'?-k:0)
  const y=(e.key==='ArrowDown'?k:e.key==='ArrowUp'?-k:0)
  e.preventDefault()
  zoomed=false;syncMax()
  commit(e.target===gripBar?{...box,x:box.x+x,y:box.y+y}:resize(box,'se',x,y,m),m)
 }
 paper.addEventListener('pointerdown',begin,opts)
 paper.addEventListener('pointermove',move,opts)
 paper.addEventListener('pointerup',e=>end(e),opts)
 for(const name of ['pointercancel','lostpointercapture'])paper.addEventListener(name,e=>end(e,true),opts)
 window.addEventListener('blur',()=>end(null,true),opts)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)end(null,true)},opts)
 document.addEventListener('keydown',e=>{
  if(drag&&e.key==='Escape'&&!e.isComposing){e.preventDefault();end(null,true)}
 },{...opts,capture:true})
 paper.addEventListener('click',e=>{
  if(lock&&e.detail){e.stopImmediatePropagation();e.preventDefault()}
  lock=false
 },{...opts,capture:true})
 paper.addEventListener('keydown',keys,opts)
 head.addEventListener('dblclick',e=>{if(!e.target.closest('button'))maximize()},opts)
 pull.addEventListener('click',pop,opts)
 max.addEventListener('click',maximize,opts)
 for(const button of [port,back])button.addEventListener('click',()=>dock(),opts)
 globe.onOpen(()=>dock(false,false))
 const obs=new ResizeObserver(size)
 obs.observe(area);obs.observe(aside)
 return {
  snapshot(){return {box,zoomed,remembered,restoreMap,lastBox}},
  resume(saved){
   if(!saved)return
   lastBox=saved.lastBox
   if(!saved.box)return
   const m=metrics()
   restoreMap=saved.restoreMap;zoomed=saved.zoomed;remembered=saved.remembered
   aside.classList.add('sheet-out','sheet-restored');paper.classList.add('floating')
   syncMax();commit(zoomed?full(m):saved.box,m)
  },
  reset(){dock(true,false,false);stop()},
  dispose(){dead=true;stop();slide?.cancel();obs.disconnect();events.abort()}
 }
}

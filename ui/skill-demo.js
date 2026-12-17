import {icon,esc,modal,mediaURL} from './core.js'
import {illustrate} from './skill-parallax.js'
import {example,wave} from './skill-lab.js'
import {labNames,movieNames,previewLabel} from './skill-proof.js'
const video=/\.(?:mp4|webm|mov|m4v)$/i
const button=(ic,t)=>`<button type="button" title="${t}" aria-label="${t}">${icon(ic,16)}</button>`

// Only explicit showcase files and per-skill tests are eligible. Old examples are project evidence.
export function preview(host,entry,paused=false,remember=()=>{},large=false){
 const {demo,r}=entry,custom=r.showcase?.mode
 const file=custom==='file'?r.showcase.path:null
 if(custom==='text'||(!file&&!demo)){host.hidden=true;return ()=>{}}
 if(!file&&labNames.has(demo))return example(host,demo)
 const film=file?video.test(file):movieNames.has(demo)
 const player=film||file,drag=!player
 const label=file?'自选演示':previewLabel[demo]
 host.hidden=false
 const reduced=document.documentElement.dataset.motion==='off'
 let closed=false,inside=true,expanded=false,raf=0,width=0,height=0,draw=null,dispose=null,previous=0,time=0,spin=0,lift=0,start
 let auto=!paused&&!reduced
 const free=!player
 host.innerHTML=`<div class="sk-film">${player?film?'<video controls muted loop playsinline preload="auto" aria-label="'+esc(entry.name)+'演示"></video>':'<img alt="自选演示">':`<canvas role="img" aria-label="${esc(entry.name)}交互演示" class="sk-grab"></canvas>`}</div>
 <div class="sk-float ${player?'on-film':''}"><span>${esc(label)}</span>${free?button(auto?'pause':'play',auto?'暂停演示':'播放演示'):''}${large?'':button('maximize-2','放大演示')}</div>`
 const surface=host.querySelector('.sk-film>*'),toggle=host.querySelector('.sk-float button')
 const isLive=()=>!closed&&inside&&!expanded&&!document.hidden&&host.isConnected
 const render=()=>{if(draw&&width&&height)draw(time,width,height,spin,lift)}
 function tick(now){
  raf=0
  if(!auto||!isLive()||!draw)return
  if(!previous||now-previous>=32){
   if(previous)time+=Math.min(70,now-previous)/1000
   previous=now;render()
  }
  raf=requestAnimationFrame(tick)
 }
 function sync(){
  cancelAnimationFrame(raf);previous=0
  if(film){
   if(!isLive()||!auto)surface.pause()
   else if(surface.paused&&surface.readyState>=2)surface.play().catch(()=>{})
  }else if(isLive()&&draw&&auto)raf=requestAnimationFrame(tick)
 }
 function resize(){
  const ratio=Math.min(devicePixelRatio||1,1.6,1460/(host.clientWidth||1))
  width=Math.ceil(host.clientWidth*ratio);height=Math.ceil(host.clientHeight*ratio);render()
 }
 const observer=new ResizeObserver(resize),visible=new IntersectionObserver(([s])=>{inside=s.isIntersecting;sync()})
 observer.observe(host);visible.observe(host);document.addEventListener('visibilitychange',sync)
 function play(run){
  auto=run;remember(!auto)
  toggle.title=toggle.ariaLabel=auto?'暂停演示':'播放演示'
  toggle.innerHTML=icon(auto?'pause':'play',16)
  sync()
 }
 function cleanup(){
  if(closed)return
  closed=true;observer.disconnect();visible.disconnect();document.removeEventListener('visibilitychange',sync)
  cancelAnimationFrame(raf)
  if(film){surface.onloadeddata=surface.onpause=surface.onplay=surface.onerror=null;surface.pause();surface.removeAttribute('src');surface.load()}
  dispose?.()
 }
 function fail(){
  if(closed)return
  cleanup()
  host.dataset.render='unavailable'
  host.innerHTML='<div class="sk-alt">'+icon('video',24)+'<span>'+(file?'文件暂时无法打开，点「编辑」重新选择':film?'本机无法解码演示视频':'本机暂时无法绘制此效果')+'</span></div>'
 }
 if(!large)host.querySelector('.sk-float button:last-child').onclick=()=>{
  expanded=true;sync()
  const wrapper=modal(entry.name,'<div class="sk-demo sk-popup"></div>',1050)
  const end=preview(wrapper.firstChild,entry,!auto,()=>{},true)
  const full=wrapper.querySelector('video')
  if(film)full.onloadedmetadata=()=>{full.currentTime=surface.currentTime}
  wrapper.closest('dialog').addEventListener('close',()=>{
   if(film&&!closed&&full.readyState>0)surface.currentTime=full.currentTime
   end();expanded=false;if(!closed)sync()
  },{once:true})
 }
 if(player){
  host.dataset.render=file?'media':'film'
  if(film){
   surface.onloadeddata=sync
   surface.onplay=()=>{if(isLive())auto=true}
   surface.onpause=()=>{if(isLive())auto=false}
  }
  surface.onerror=fail
  surface.src=file?mediaURL(file):new URL('film-'+demo+'.mp4',import.meta.url).href
 }else{
  toggle.onclick=()=>play(!auto)
  if(drag){
   surface.onpointerdown=ev=>{
    if(ev.button!==0)return
    surface.setPointerCapture(ev.pointerId)
    start={x:ev.clientX,y:ev.clientY,spin,lift,id:ev.pointerId}
   }
   surface.onpointermove=ev=>{
    if(!start||ev.pointerId!==start.id)return
    if(auto&&demo==='house')play(false)
    spin=start.spin+(ev.clientX-start.x)*5.25/host.clientWidth
    lift=Math.min(.68,Math.max(-.25,start.lift+(ev.clientY-start.y)*1.34/host.clientHeight))
    render()
   }
   surface.onlostpointercapture=()=>{start=null}
  }
  async function create(){
   if(demo==='parallax'){
    const ctx=surface.getContext('2d')
    if(!ctx)return fail()
    host.dataset.render='2d'
    draw=(t,w,h,u,v)=>{
     if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h}
     ctx.save();illustrate(ctx,demo,t,w,h,u,v);ctx.restore()
    }
   }else{
    const createModel=demo==='house'?(await import('./skill-house.js')).villa:wave
    if(closed)return
    const model=createModel(surface,demo)
    if(!model)return fail()
    draw=model.draw;dispose=model.dispose;host.dataset.render=demo==='house'?'3d':'webgl'
    surface.onwebglcontextlost=fail
   }
   resize();sync()
  }
  create().catch(fail)
 }
 return cleanup
}

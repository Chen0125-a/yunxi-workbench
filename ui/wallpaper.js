import {resolveRecord} from './resource-index.js'
import {db,save,pick,uid,icon,esc,mediaURL,toast} from './core.js'
import {pixelInfo} from './pixels.js'
import {initAlpine} from './alpine.js'

const isVideo=path=>/\.(mp4|webm|m4v)$/i.test(path)
const valid=path=>typeof path==='string'&&/^[a-z]:[\\/]/i.test(path)&&(isVideo(path)||/\.(jpe?g|jfif|png|gif|webp|avif|bmp)$/i.test(path))
const key=path=>path.replaceAll('/','\\').toLowerCase()
const filename=path=>path.split(/[\\/]/).pop()
const bound=(value,mid,lo=0,hi=100)=>Number.isFinite(+value)?Math.max(lo,Math.min(hi,+value)):mid
const motion=()=>document.documentElement.dataset.motion!=='off'
function entry(a){
 const path=String(a.path||'')
 return {id:a.id||uid(),title:a.title||filename(path),path,resourceId:a.resourceId||'',
  fit:a.fit==='contain'?'contain':'cover',blur:bound(a.blur,0,0,32),strength:bound(a.strength,100),
  x:bound(a.x,50),y:bound(a.y,50),zoom:bound(a.zoom,100,100,185),
  lights:Array.isArray(a.lights)?a.lights.slice(0,4).filter(v=>Array.isArray(v)&&v.length===4&&v.every(n=>Number.isFinite(n)&&n>=0&&n<=1)):[],
  clock:['center','hide'].includes(a.clock)?a.clock:'left',drift:a.drift==='on'?'on':'off',
  ink:a.ink==='dark'?'dark':'light',contrast:bound(a.contrast,47),
  fx:['glow','snow','off'].includes(a.fx)?a.fx:isVideo(path)?'off':'glow',intensity:bound(a.intensity,48)}
}
function pathOf(a){
 return (a.resourceId&&resolveRecord(db,'resources',a.resourceId)?.path)||a.path
}
// Pre-render optical falloff and sixfold snow crystals. The scene itself is
// never displaced. Each depth plane drifts at a different speed.
function sprite(snow,depth){
 const c=document.createElement('canvas');c.width=c.height=80
 const g=c.getContext('2d')
 g.translate(40,40)
 const light=g.createRadialGradient(0,0,0,0,0,40)
 if(snow){
  light.addColorStop(0,'#fff')
  light.addColorStop(.35,'#d5edffdf');light.addColorStop(.64,'#eff8ffa4');light.addColorStop(1,'#ffffff00')
  if(depth!==2){g.fillStyle=light;g.fillRect(-40,-40,80,80);return c}
  g.strokeStyle='#eefaff';g.lineCap='round';g.lineWidth=3.65;g.shadowColor='#cbdffc';g.shadowBlur=4
  g.beginPath()
  for(let i=0;i<6;i++){
   g.moveTo(0,0);g.lineTo(0,-34)
   g.moveTo(0,-14);g.lineTo(-9,-21);g.moveTo(0,-14);g.lineTo(9,-21)
   g.moveTo(0,-22);g.lineTo(-7,-27);g.moveTo(0,-22);g.lineTo(7,-27);g.rotate(Math.PI/3)
  }
  g.stroke()
 }else{
  light.addColorStop(0,'#fff')
  light.addColorStop(.09,'#fffde6')
  light.addColorStop(.18,depth===0?'#aff5fff0':'#fff4bbdf')
  light.addColorStop(.30,depth===0?'#a8edff80':'#ffd58a78')
  light.addColorStop(.53,'#fff5dd29');light.addColorStop(1,'#f8cc5b00')
  g.fillStyle=light;g.fillRect(-40,-40,80,80)
 }
 return c
}
function atmosphere(canvas){
 const g=canvas.getContext('2d')
 const sprites={snow:[0,1,2].map(i=>sprite(true,i)),glow:[0,1,2].map(i=>sprite(false,i))}
 // Normalized light positions belong to a specific photo. Fit them with
 // the same cover, focal point and zoom as the image before illuminating snow.
 const halo=[0,1].map(cool=>{
  const el=document.createElement('canvas');el.width=el.height=192
  const b=el.getContext('2d'),l=b.createRadialGradient(96,96,0,96,96,96)
  l.addColorStop(0,'#fff');l.addColorStop(.047,cool?'#c3efffee':'#fff5cfef')
  l.addColorStop(.22,cool?'#9ed2ff58':'#ffde9258');l.addColorStop(.56,cool?'#acd9ff19':'#ffb55219');l.addColorStop(1,'#fffcdd00')
  b.fillStyle=l;b.fillRect(0,0,192,192);return el
 })
 let photo,drift
 let seed=7643
 const r=()=>{seed=seed*16807%2147483647;return seed/2147483647}
 const bodies=Array.from({length:360},(_,i)=>({x:r(),y:r(),phase:r()*6.28,size:r(),speed:r(),layer:i%16===15?2:i%3===1?1:0}))
 let w=0,h=0,current=null,frame,last=0,t=0,cx=0,cy=0,px=0,py=0
 function size(){
  if(!current)return
  w=canvas.clientWidth;h=canvas.clientHeight
  const dpr=Math.min(devicePixelRatio||1,1.75,1800/w,1280/h)
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);g.setTransform(dpr,0,0,dpr,0,0)
 }
 function tick(ms){
  frame=requestAnimationFrame(tick)
  if(ms-last<15||!w||!h)return
  const dt=Math.min((ms-last)/1000,.067)
  last=ms;t+=dt;cx+=(px-cx)*dt*2;cy+=(py-cy)*dt*2
  g.clearRect(0,0,w,h)
  const snow=current.fx==='snow',amount=current.intensity/100
  const count=Math.min(360,Math.round((snow?300:175)*amount*Math.min(1.3,Math.sqrt(w*h/500000))))
  const ramp=sprites[current.fx]
  let lamp
  if(snow&&current.lights?.length&&photo?.naturalWidth){
   const ratio=photo.naturalWidth/photo.naturalHeight
   const z=current.zoom/100*(1+.065*(drift?.effect?.getComputedTiming().progress||0))
   const cw=Math.max(w,h*ratio)*z,ch=cw/ratio
   g.globalCompositeOperation='screen'
   current.lights.forEach(([u,v,size,cool],idx)=>{
    const x=u*cw+(w-cw)*current.x/100,y=v*ch+(h-ch)*current.y/100,r=size*cw
    if(!idx)lamp={x,y,r}
    g.globalAlpha=amount*(.58+.1*Math.sin(t*1.42+idx)+.06*Math.sin(t*3.1+idx))
    g.drawImage(halo[cool?1:0],x-r,y-r,2*r,2*r)
   })
   g.globalCompositeOperation='source-over'
  }
  for(let i=0;i<count;i++){
   const a=bodies[i],f=a.phase,d=a.layer,s=a.speed
   const depth=d===2?1.7:d===1?1:.65
   const time=t*depth
   const speed=(snow?26:9)*(1+s*.7)
   const y=((a.y*(h+62)+(snow?1:-1)*time*speed)%(h+62)+(h+62))%(h+62)-31+cy*depth*4
   const x=(a.x*(w+120)+Math.sin(f+t*.63)*depth*13+Math.cos(time*.23+f*2)*19+time*(snow?10:2)+cx*depth*7+w+120)%(w+120)-60
   const phase=.5+.5*Math.sin(.83*t+f)
   const len=snow?(d===2?12+6*a.size:(3+a.size*3.3)*depth):(8+13*a.size)*depth*(.83+.28*phase)
   g.globalAlpha=(.5+.5*amount)*(snow?(.42+.43*phase):(.18+.8*phase))
   if(lamp){
    const haloDistance=((x-lamp.x)**2+(y-lamp.y)**2)/(lamp.r*lamp.r)
    const light=Math.max(0,1-haloDistance*.23)
    g.globalAlpha=Math.min(1,g.globalAlpha*.75+light*light*.57)
    if(d<2&&light>.03){
     g.fillStyle='rgba(255,239,194,'+(light*.69)+')'
     g.beginPath();g.ellipse(x,y,len*.28,len*1.12,-.46+.05*Math.sin(t),0,Math.PI*2);g.fill()
    }
   }
   if(d===2&&snow){g.save();g.translate(x,y);g.rotate(f+time*.45);g.drawImage(ramp[d],-len/2,-len/2,len,len);g.restore()}
   else g.drawImage(ramp[d],x-len/2,y-len/2,len,len)
  }
  g.globalAlpha=1
 }
 function play(a,src){
  current=a;photo=src;drift=a?.drift==='on'?src?.getAnimations()[0]:null
  const enabled=!!a&&a.fx!=='off'&&a.intensity>0&&motion()&&!document.hidden
  if(!enabled){
   cancelAnimationFrame(frame);frame=0;canvas.hidden=true;return
  }
  if(!frame){canvas.hidden=false;size();last=performance.now();frame=requestAnimationFrame(tick)}
 }
 return {size,play,move(x,y){px=x;py=y}}
}
const action=(k,name,i,cls='')=>'<button type="button" class="'+cls+'" data-wall="'+k+'" title="'+name+'" aria-label="'+name+'">'+(i?icon(i,16):'')+(cls==='wp-icon'?'':name)+'</button>'
const slider=(k,name,min=0,max=100)=>'<label class="wp-slider">'+name+'<input type="range" name="'+k+'" min="'+min+'" max="'+max+'"><output></output></label>'
const segmented=(label,name,opts)=>'<div class="wp-option"><span>'+label+'</span><div>'+opts.map(([id,title])=>'<button type="button" data-wall-'+name+'="'+id+'">'+title+'</button>').join('')+'</div></div>'
const img=(path,title='')=>isVideo(path)?'<span class="wp-video">'+icon('video',21)+'<span>视频</span></span>':'<img loading="lazy" alt="'+esc(title)+'" src="'+esc(mediaURL(path))+'">'
const form=()=>'<div class="wp-header"><h2>云境壁纸</h2>'+action('close','关闭','x','wp-icon')+'</div>'+
 '<div class="wp-main"><section class="wp-library">'+
 '<div class="wp-tools">'+action('files','添加本机文件','folder-open')+action('resources','从资源库选','images')+'</div>'+
 '<div class="wp-shelf"></div><div class="wp-caption"></div><p class="wp-message" role="status"></p>'+
 '<div class="wp-edit"><h3>画面<button type="button" data-wall="original" style="color:var(--accent);font-size:13px">原图直显</button></h3><div class="wp-pixels"></div>'+segmented('构图','fit',[['cover','铺满窗口'],['contain','完整显示']])+slider('strength','不透明度')+slider('blur','模糊',0,32)+slider('zoom','放大',100,185)+slider('x','水平焦点')+slider('y','垂直焦点')+
 '<h3>氛围</h3>'+segmented('粒子','fx',[['glow','微光'],['snow','飘雪'],['off','关闭']])+slider('intensity','强度')+
 segmented('镜头','drift',[['off','固定'],['on','缓慢推近']])+segmented('时钟','clock',[['left','左侧'],['center','居中'],['hide','隐藏']])+segmented('字色','ink',[['light','白字'],['dark','深色字']])+slider('contrast','衬底')+
 '<p class="wp-motion"></p></div><p class="wp-default">内置云境随主题切换清晨、晚霞和极光。<br>也可以选择多张图片，或用 MP4、WebM 视频作静音循环壁纸。</p></section>'+
 '<section class="wp-resources" hidden><div class="wp-browse">'+action('back','返回','arrow-left')+'<input type="search" placeholder="搜索资源名称、标签" aria-label="搜索资源"></div><div class="wp-results"></div></section>'+
 '</div><footer><span>仅引用本地文件</span>'+action('cancel','取消')+action('save','保存',null,'wp-save')+'</footer>'

export function initBackdrop(stage){
 const base=stage.querySelector('#scene-canvas')
 const mount=document.createElement('div')
 mount.className='wp-scene'
 mount.innerHTML='<div class="wp-wash"></div><canvas id="wall-particles" aria-hidden="true" hidden></canvas>'
 const toggle=document.createElement('button')
 toggle.id='wall-toggle';toggle.type='button';toggle.setAttribute('aria-haspopup','dialog')
 const dialog=document.createElement('dialog')
 dialog.id='wall-editor';dialog.setAttribute('aria-label','云境壁纸')
 stage.append(mount,toggle,dialog)
 const $=s=>dialog.querySelector(s)
 const particles=atmosphere(mount.querySelector('canvas'))
 let disposed=false,alpine,source,item,items,id,editing=false,failed=false,loading=false,paused=false,deadline,still
 function refresh(){
  items=(Array.isArray(db.settings.wallpapers)?db.settings.wallpapers:[]).filter(a=>a&&typeof a==='object').map(entry)
  id=items.some(a=>a.id===db.settings.wallpaperId)?db.settings.wallpaperId:''
 }
 // Snapshot in memory only, both for non-playing image formats and to avoid
 // revealing an empty frame while a replacement file is being decoded.
 function freeze(){
  if(still||!source||loading)return
  const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight
  if(!w||!h)return
  const c=document.createElement('canvas'),scale=Math.min(1,2240/w,1700/h)
  c.className='wp-still';c.setAttribute('aria-hidden','true')
  c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale);c.style.cssText=source.style.cssText
  try{c.getContext('2d').drawImage(source,0,0,c.width,c.height)}catch{return}
  source.after(c);still=c
 }
 function release(){still?.remove();still=null}
 function detach(preserve=false){
  clearTimeout(deadline)
  if(preserve)freeze()
  else release()
  if(source){
   source.onload=source.onloadeddata=source.onerror=null
   if(source.tagName==='VIDEO')source.pause()
   source.removeAttribute('src')
   if(source.tagName==='VIDEO')source.load()
   source.remove();source=null
  }
  particles.play(null)
 }
 function natural(){
  delete stage.dataset.wallClock;delete stage.dataset.wallInk;mount.hidden=true;base.hidden=false
  base.style.removeProperty('display')
  if(!alpine)alpine=initAlpine(base)
 }
 function message(s){
  if(editing)$('.wp-message').textContent=s
 }
 function playback(){
  if(disposed||!item||failed||!source||loading)return
  particles.play(item,source)
  const v=source
  v.style.animationPlayState=motion()&&!document.hidden?'running':'paused'
  if(v.tagName==='IMG'){
   if(motion()&&!document.hidden){release();v.hidden=false}
   else if(/\.(gif|webp|png|avif)$/i.test(pathOf(item))){
    freeze();if(still){still.style.cssText=v.style.cssText;v.hidden=true}
   }
  }else if(v.tagName==='VIDEO'){
   if(!motion()||document.hidden)v.pause()
   else if(v.paused)v.play().catch(err=>{
    if(disposed||source!==v||err.name==='AbortError')return
    if(err.name==='NotSupportedError')return fail()
    paused=true;status()
   })
  }
  if(editing)$('.wp-motion').textContent=motion()?(v.tagName==='VIDEO'?'视频静音循环播放。':''):'全局动效已关闭。视频和粒子已暂停。'
 }
 function adjust(){
  if(!item||!source||failed)return
  const a=item
  source.style.width=source.style.height=a.zoom+'%'
  source.style.left=(100-a.zoom)*a.x/100+'%';source.style.top=(100-a.zoom)*a.y/100+'%'
  source.style.objectFit=a.fit
  source.style.filter=a.blur?'blur('+a.blur+'px)':'none'
  source.style.opacity=a.strength/100
  updatePixels()
  source.style.objectPosition=a.x+'% '+a.y+'%'
  stage.dataset.wallInk=a.ink;stage.dataset.wallClock=a.clock
  source.classList.toggle('wp-zoom',a.drift==='on')
  source.style.transformOrigin=a.x+'% '+a.y+'%'
  mount.style.setProperty('--wp-contrast',a.contrast/100)
  playback()
 }
 function status(){
  toggle.hidden=!failed
  toggle.innerHTML=icon(failed?'alert':'image',16)+(failed?'壁纸失效 · 重新定位':'换壁纸')
  toggle.title=failed?'原文件不可用，已恢复内置云境。点击重新定位。':'更换云境壁纸'
  if(!editing)return
  $('[data-wall=save]').disabled=loading||failed
  message(failed?'文件不可用，已暂用内置云境。可重新定位文件或选择其他壁纸。':loading?'正在读取本地文件…':paused?'视频未能自动播放。请重新选择视频。':'')
 }
 function fail(){
  detach();failed=true;loading=false;natural();status()
 }
 function show(next){
  id=next;item=items.find(a=>a.id===id)
  detach(!!item);failed=false;paused=false;loading=!!item;status()
  if(!item){natural();return}
  const file=pathOf(item)
  if(!valid(file)){fail();return}
  const video=isVideo(file),el=document.createElement(video?'video':'img')
  el.id='wall-source';source=el;el.setAttribute('aria-hidden','true')
  el.draggable=false
  if(video){el.defaultMuted=true;el.muted=true;el.loop=true;el.playsInline=true;el.preload='auto';el.disablePictureInPicture=true}
  else {el.alt='';el.decoding='async'}
  mount.prepend(el)
  el.onerror=()=>{if(!disposed&&source===el)fail()}
  el[video?'onloadeddata':'onload']=()=>{
   if(disposed||source!==el)return
   clearTimeout(deadline)
   alpine?.stop();alpine=null;base.hidden=true;base.style.display='none'
   const previous=still
   if(previous&&motion()){
    still=null
    const exit=previous.animate([{opacity:1},{opacity:0}],{duration:215,easing:'ease-out'})
    exit.oncancel=exit.onfinish=()=>previous.remove()
   }else release()
   mount.hidden=false;loading=false;adjust();status()
  }
  deadline=setTimeout(()=>{if(source===el&&loading)fail()},18000)
  el.src=mediaURL(file)
 }
 function updatePixels(){if(editing&&$('.wp-pixels'))$('.wp-pixels').textContent=pixelInfo(stage,source,item)}
 function size(){alpine?.size();particles.size();updatePixels()}
 function move(e){
  if(!item||!motion()||e.pointerType==='touch')return
  const b=stage.getBoundingClientRect()
  particles.move((e.clientX-b.left)/b.width*2-1,(e.clientY-b.top)/b.height*2-1)
 }
 function leave(){particles.move(0,0)}
 const resize=new ResizeObserver(size);resize.observe(stage)
 stage.addEventListener('pointermove',move);stage.addEventListener('pointerleave',leave)
 document.addEventListener('theme',playback);document.addEventListener('visibilitychange',playback)


 function sync(){
  if(!item)return
  for(const ctl of dialog.querySelectorAll('input[type=range]')){
   ctl.value=item[ctl.name];ctl.nextElementSibling.textContent=ctl.value+(ctl.name==='blur'?' px':'%')
   if(ctl.name==='contrast')ctl.disabled=item.clock==='hide'
   if(ctl.name==='intensity')ctl.disabled=item.fx==='off'
  }
  for(const b of dialog.querySelectorAll('[data-wall-fx],[data-wall-ink],[data-wall-clock],[data-wall-drift],[data-wall-fit]')){
   if(b.dataset.wallInk)b.disabled=item.clock==='hide'
   b.setAttribute('aria-pressed',String(b.dataset.wallFit===item.fit||b.dataset.wallFx===item.fx||b.dataset.wallInk===item.ink||b.dataset.wallClock===item.clock||b.dataset.wallDrift===item.drift))
  }
 }
 function panel(){
  $('.wp-library').hidden=false;$('.wp-resources').hidden=true
  const shelf=$('.wp-shelf')
  shelf.innerHTML='<button type="button" data-wall="builtin" aria-pressed="'+!item+'" title="恢复内置云境"><span class="wp-alps">'+icon('mountain-snow',26)+'</span><span>内置云境</span></button>'+
   items.map(a=>'<button type="button" data-wall-id="'+esc(a.id)+'" aria-pressed="'+(a.id===id)+'" title="'+esc(a.title)+'">'+(valid(pathOf(a))?img(pathOf(a)):icon('alert'))+'<span>'+esc(a.title)+'</span></button>').join('')
  if(base.width>300&&alpine){
   const thumb=document.createElement('canvas')
   thumb.width=185;thumb.height=106
   thumb.getContext('2d').drawImage(base,0,0,thumb.width,thumb.height)
   shelf.querySelector('.wp-alps').replaceChildren(thumb)
  }
  const chosen=shelf.querySelector('[aria-pressed=true]')
  if(chosen)shelf.scrollTop=Math.max(0,chosen.offsetTop+chosen.offsetHeight-shelf.clientHeight+3)
  $('.wp-caption').innerHTML=item?'<b title="'+esc(pathOf(item))+'">'+esc(item.title)+'</b>'+action('locate','重新定位','locate')+action('remove','移出壁纸列表','unlink','wp-icon'):''
  $('.wp-edit').hidden=!item;$('.wp-default').hidden=!!item
  sync();status();playback();updatePixels()
 }
 function resources(){
  const q=$('.wp-browse input').value.trim().toLowerCase()
  const data=db.resources.filter(r=>valid(r.path)&&(!q||[r.title,r.path,r.tags,r.category].join(' ').toLowerCase().includes(q)))
  $('.wp-results').innerHTML=data.map(r=>'<button type="button" data-wall-ref="'+esc(r.id)+'" title="'+esc(r.path)+'">'+img(r.path)+'<span>'+esc(r.title||filename(r.path))+'</span></button>').join('')||'<p>'+(q?'未找到匹配的本地图片或视频。':'暂无可用的本地图片或视频。可返回从本机添加。')+'</p>'
 }
 function add(records){
  const added=[]
  for(const r of records){
   if(!valid(r.path))continue
   let a=items.find(a=>key(pathOf(a))===key(r.path))
   if(!a){a=entry(r);items.push(a)}
   else if(r.resourceId){a.resourceId=r.resourceId;a.title=r.title||a.title}
   added.push(a.id)
  }
  if(added.length){show(added[0]);panel()}
  const n=records.length-added.length
  if(n)toast(n+' 个文件格式不支持，请选择本地图片或 MP4、WebM。')
 }
 function open(){
  if(disposed||editing)return
  editing=true;dialog.innerHTML=form()
  dialog.showModal();panel()
  if(failed)$('[data-wall=locate]')?.focus()
 }
 function close(commit){
  if(!editing)return
  editing=false
  if(commit){
   db.settings.wallpapers=items;db.settings.wallpaperId=id
   save();items=items.map(entry);item=items.find(a=>a.id===id)
  }else{
   const path=item&&pathOf(item)
   refresh()
   const saved=items.find(a=>a.id===id)
   if(source&&!loading&&saved&&path===pathOf(saved)){item=saved;adjust()}else show(id)
  }
  dialog.close();dialog.replaceChildren()
  const focus=toggle.hidden?document.querySelector('#config'):toggle
  focus?.focus({preventScroll:true})
  dialog.dispatchEvent(new CustomEvent('wallend',{detail:commit}))
 }
 toggle.onclick=open
 dialog.oncancel=e=>{e.preventDefault();close(false)}
 dialog.addEventListener('input',e=>{
  const el=e.target
  if(el.type==='search'){resources();return}
  if(!item||el.type!=='range')return
  item[el.name]=+el.value;el.nextElementSibling.textContent=el.value+(el.name==='blur'?' px':'%');adjust()
 })
 dialog.onclick=async e=>{
  const b=e.target.closest('button')
  if(!b||b.disabled)return
  const d=b.dataset
  if(d.wallId){show(d.wallId);panel();return}
  if(d.wallRef){
   const r=db.resources.find(r=>r.id===d.wallRef)
   if(r)add([{resourceId:r.id,title:r.title,path:r.path}])
   return
  }
  if(item&&d.wall==='original'){Object.assign(item,{strength:100,blur:0,zoom:100,drift:'off',contrast:0});sync();adjust();return}
  if(item&&d.wallFit){item.fit=d.wallFit;item.zoom=100;sync();adjust();return}
  if(item&&(d.wallInk||d.wallFx||d.wallClock||d.wallDrift)){
   if(d.wallClock)item.clock=d.wallClock
   if(d.wallDrift)item.drift=d.wallDrift
   if(d.wallInk)item.ink=d.wallInk
   if(d.wallFx){item.fx=d.wallFx;if(item.fx!=='off'&&!item.intensity)item.intensity=48}
   sync();adjust();return
  }
  switch(d.wall){
   case 'save':if(!failed&&!loading)close(true);break
   case 'close':case 'cancel':close(false);break
   case 'builtin':show('');panel();break
   case 'files':{
    const paths=await pick('files')
    if(editing&&dialog.contains(b))add(paths.map(path=>({path})))
    break
   }
   case 'resources':{
    $('.wp-library').hidden=true;$('.wp-resources').hidden=false
    const q=$('.wp-browse input');q.value='';resources();q.focus()
    break
   }
   case 'back':panel();break
   case 'locate':{
    const [path]=await pick('file')
    if(!path||!editing||!dialog.contains(b)||!item)break
    if(!valid(path)){toast('请选择本地图片、MP4 或 WebM 文件');break}
    const existing=items.find(a=>a!==item&&key(pathOf(a))===key(path))
    if(existing){toast('该文件已在壁纸列表中');break}
    if(item.title!==filename(path)&&filename(path)!==filename(item.path))item.lights=[]
    item.resourceId='';item.title=filename(path);item.path=path;show(id);panel()
    break
   }
   case 'remove':items=items.filter(a=>a.id!==id);show('');panel();message('已从列表移出，原文件保留。取消可撤销。');break
  }
 }
 refresh();show(id)
 return {size,open,stop(){
  if(disposed)return
  disposed=true;editing=false
  resize.disconnect();detach();alpine?.stop()
  document.removeEventListener('theme',playback);document.removeEventListener('visibilitychange',playback)
  stage.removeEventListener('pointermove',move);stage.removeEventListener('pointerleave',leave)
  if(dialog.open)dialog.close()
  dialog.remove();mount.remove();toggle.remove()
  base.hidden=false;base.style.removeProperty('display');delete stage.dataset.wallInk
 }}
}

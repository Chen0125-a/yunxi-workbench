// Positions are in CSS pixels relative to the map center. Free drift is independent of the cursor.
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
const smooth=t=>t*t*(3-2*t)
export function bindGlobe(area,doors,wake,wakeFrame){
 const body=area.querySelector('.sky-body'),hit=body.querySelector('.sky-hit')
 const hint=area.parentElement.querySelector('#legend .globe-hint')
 const events=new AbortController()
 const input={px:0,py:0,hover:false,down:false,dragging:false,dx:0,dy:0,x:0,y:0,tap:0,u:0,v:0}
 let expanded=true,progress=1,hold=null,suppress=false,elapsed=0,origin=null
 let w=1,h=1,radius=1,small=1,goalSize=1,rect=null,side='',time=0
 let x=0,y=0,vx=0,vy=0,launch=false,still=false,onExpand=()=>{}
 let bounds={l:0,t:0,r:0,b:0}
 // Always reserve a clear space alongside the editor. Do not switch sides
 // for a few pixels of change while someone is resizing it.
 function limits(){
  let l=0,t=0,r=w,b=h
  const normal=Math.min(radius*.58,clamp(.49*radius,51,86))
  goalSize=normal
  if(rect){
   const space={left:rect.x,right:w-rect.x-rect.w,top:rect.y,bottom:h-rect.y-rect.h}
   const best=Object.keys(space).sort((a,b)=>space[b]-space[a])[0]
   if(!side||space[best]>space[side]*1.2+8)side=best
   if(side==='left')r=rect.x
   if(side==='right')l=rect.x+rect.w
   if(side==='top')b=rect.y
   if(side==='bottom')t=rect.y+rect.h
   goalSize=Math.min(normal,Math.max(18,Math.min(r-l,b-t)*.346))
  }else side=''
  const pad=Math.min(goalSize*1.19+3,(r-l)*.48,(b-t)*.48)
  bounds={l:l+pad-w*.5,r:r-pad-w*.5,t:t+pad-h*.508,b:b-pad-h*.508}
 }
 function sample(e){
  const b=hit.getBoundingClientRect()
  input.px=clamp((e.clientX-b.left-b.width/2)*2.12/b.width,-1,1)
  input.py=clamp((b.top+b.height/2-e.clientY)*2.12/b.height,-1,1)
 }
 hit.onpointerenter=e=>{if(!hold){sample(e);input.hover=true}}
 hit.onpointerleave=()=>{input.hover=false}
 function place(a,b,flow=false){
  if(flow){input.dx+=a-x;input.dy+=b-y}
  x=a;y=b;input.x=x;input.y=y
  body.style.transform=x||y?'translate3d('+x+'px,'+y+'px,0)':'none'
 }
 function describe(){
  hit.ariaExpanded=String(expanded)
  hit.ariaLabel=expanded?'收起八个功能入口':'展开八个功能入口'
  hint.textContent=expanded?'单击光球收起功能入口':'按住拖动，松手自然漂浮 · 单击展开功能入口'
  area.classList.toggle('sky-compact',!expanded)
 }
 function finish(){
  area.classList.toggle('sky-closed',!expanded)
  area.classList.remove('sky-changing')
  for(const b of doors){
   b.inert=!expanded
   b.style.removeProperty('transform');b.style.removeProperty('opacity')
  }
 }
 function toggle(pointer=false){
  input.u=pointer?input.px:0;input.v=pointer?input.py:0;input.tap++
  expanded=!expanded
  vx=vy=0;launch=false
  if(expanded)onExpand()
  describe()
  for(const b of doors)b.inert=true
  area.classList.remove('looking')
  area.classList.add('sky-changing')
  if(expanded&&(x||y)){origin={x,y};elapsed=0}
  else origin=null
  wake()
 }
 function stopDrag(cancel=false){
  if(!hold)return
  const pointerId=hold.id
  suppress=cancel||hold.moved
  launch=!cancel&&hold.moved&&input.dragging&&!expanded&&!still
  if(cancel){input.hover=false;vx=vy=0}
  hold=null;input.down=input.dragging=false
  hit.classList.remove('gripping')
  if(hit.hasPointerCapture(pointerId))hit.releasePointerCapture(pointerId)
 }
 hit.onpointerdown=e=>{
  if(hold||e.button!==0||!e.isPrimary)return
  suppress=false;sample(e);input.down=true
  vx=vy=0;launch=false
  hold={id:e.pointerId,sx:e.clientX,sy:e.clientY,x,y,moved:false,canMove:!expanded}
  hit.setPointerCapture(e.pointerId)
  if(!expanded)hit.classList.add('gripping')
 }
 function drag(e){
  if(!hold||e.pointerId!==hold.id)return
  const dx=e.clientX-hold.sx,dy=e.clientY-hold.sy
  if(!hold.moved&&dx*dx+dy*dy<25)return
  hold.moved=true
  if(!hold.canMove||expanded)return
  if(progress>0){progress=0;finish();wake()}
  // Clamp to the actual workspace even if the note is currently sliding into place.
  const pad=small*1.16+3
  place(clamp(hold.x+dx,-w*.5+pad,w*.5-pad),clamp(hold.y+dy,-h*.508+pad,h*.492-pad),true)
  input.dragging=true
 }
 hit.onpointermove=e=>{
  if(!hold){sample(e);input.hover=true;return}
  if(e.pointerId!==hold.id)return
  if(!(e.buttons&1)){stopDrag(true);return}
  drag(e)
 }
 hit.onpointerup=e=>{if(hold?.id===e.pointerId){drag(e);stopDrag()}}
 hit.onpointercancel=hit.onlostpointercapture=e=>{if(hold?.id===e.pointerId)stopDrag(true)}
 hit.onclick=e=>{
  if(hold||e.detail&&suppress)return
  toggle(e.detail>0)
 }
 hit.onkeydown=e=>{if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault()}
 const cancel=()=>{input.hover=false;stopDrag(true);launch=false;vx=vy=0}
 window.addEventListener('blur',cancel,{signal:events.signal})
 document.addEventListener('visibilitychange',cancel,{signal:events.signal})
 document.addEventListener('keydown',e=>{
  if(expanded||e.key!=='Escape'||e.defaultPrevented||e.isComposing||e.repeat||
   document.querySelector('dialog[open]')||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return
  e.preventDefault();cancel();toggle();hit.focus({preventScroll:true})
 },{signal:events.signal})
 function drift(dt){
  const {l,t,r,b}=bounds
  if(still){vx=vy=0;launch=false;place(clamp(x,l,r),clamp(y,t,b));return}
  if(dt<=0)return
  if(input.dragging||launch){
   // Low-pass real pointer travel. Pausing before release bleeds off throw velocity.
   const gain=1-Math.exp(-dt*22)
   const speed=Math.hypot(input.dx,input.dy)/dt
   const scale=Math.min(1,1020/Math.max(1,speed))/dt
   vx+=(input.dx*scale-vx)*gain;vy+=(input.dy*scale-vy)*gain
  }
  if(hold)return
  if(launch){
   vx*=.76;vy*=.76;launch=false
  }
  // Integrate gentle drift independently of rendering. Reduce it beside the editor.
  const n=Math.ceil(dt*120),step=dt/n,calm=rect?.5:1
  let a=x,d=y
  for(let j=0;j<n;j++){
   const u=time+step*j
   const tx=calm*(19*Math.cos(u*.58+d*.006)+9*Math.sin(.97*u+a*.004))+32*(Math.exp(-Math.max(0,a-l)/19)-Math.exp(-Math.max(0,r-a)/19))
   const ty=calm*(17*Math.sin(u*1.74+a*.006)+8*Math.cos(.83*u-d*.009))+30*(Math.exp(-Math.max(0,d-t)/18)-Math.exp(-Math.max(0,b-d)/18))
   const drag=1-Math.exp(-step*(2.72+.00165*Math.hypot(vx,vy)))
   vx+=(tx-vx)*drag
   vy+=(ty-vy)*drag
   const cx=clamp(a,l,r),cy=clamp(d,t,b)
   if(cx!==a||cy!==d){
    // A moved/resized note can displace a whole region. Glide out from under it.
    const push=1-Math.exp(-step*12)
    if(cx!==a){a+=(cx-a)*push;vx=(cx-a)*3}
    if(cy!==d){d+=(cy-d)*push;vy=(cy-d)*3}
    if(Math.abs(a-cx)<.4)a=cx
    if(Math.abs(d-cy)<.4)d=cy
   }
   const nextX=a+vx*step,nextY=d+vy*step
   if((a>=l&&a<=r)&&(nextX<l||nextX>r)){
    vx*=-.49;a=clamp(nextX,l,r)
   }else a=nextX
   if((d>=t&&d<=b)&&(nextY<t||nextY>b)){
    vy*=-.49;d=clamp(nextY,t,b)
   }else d=nextY
  }
  place(a,d,true)
 }
 describe()
 return {
  input,
  get open(){return expanded},
  snapshot(){return expanded?null:{x,y,vx,vy,time,side}},
  resume(saved){
   if(!saved)return
   expanded=false;progress=0
   time=saved.time;side=saved.side;limits();small=goalSize
   vx=saved.vx;vy=saved.vy
   place(clamp(saved.x,bounds.l,bounds.r),clamp(saved.y,bounds.t,bounds.b))
   body.style.setProperty('--orb-scale',small/radius)
   describe();finish();wakeFrame()
  },
  get compact(){return small/radius},
  onOpen(fn){onExpand=fn},
  setOpen(value){if(expanded!==value){cancel();toggle()}},
  exclude(box){rect=box;limits();wakeFrame()},
  resize(W,H,r){
   const first=w===1
   w=W;h=H;radius=r;limits()
   if(first||expanded)small=goalSize
   if(!expanded&&!hold){
    const pad=goalSize*1.15+3
    place(clamp(x,-w*.5+pad,w*.5-pad),clamp(y,-h*.508+pad,h*.492-pad))
   }
  },
  step(dt,reduced,elapsedFrame=dt){
   still=reduced
   small+=(goalSize-small)*(reduced?1:1-Math.exp(-dt*16))
   if(Math.abs(goalSize-small)<.04)small=goalSize
   if(origin){
    elapsed+=dt
    const f=reduced?1:Math.min(1,elapsed/.28)
    const k=1-smooth(f)
    place(origin.x*k,origin.y*k)
    if(f===1)origin=null
    if(f<.6)return 0
   }
   const goal=expanded?1:0
   if(progress!==goal){
    // Keep the dock handoff in time with the CSS sheet even on a cold first paint.
    // The physics integrator keeps its own, smaller time step.
    const step=!expanded&&rect?Math.min(elapsedFrame,.19):dt
    progress=reduced?goal:clamp(progress+(expanded?1:-1)*step/.44,0,1)
    if(progress>0)area.classList.remove('sky-closed')
   }
   if(progress===goal&&area.classList.contains('sky-changing'))finish()
   // A detached editor and its free space settle together. Preserve the original fold timing.
   if(!expanded&&(progress===0||rect&&progress<.5)){drift(dt);time+=dt}
   return smooth(progress)
  },
  dispose(){cancel();events.abort()}
 }
}

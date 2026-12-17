// Two clocks: the material flows continuously; only pointer travel feeds the wake.
// The filters act on the particles, never on the position of the grab target.
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))
const ease=(current,target,rate,dt)=>current+(target-current)*(1-Math.exp(-rate*dt))
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
export function createField(colors){
 const palette=colors.map(([top,base])=>({base,top,tint:rgb(base)}))
 const m={zoom:1,px:0,py:0,hover:0,down:0,u:0,v:0,wave:1,
  fx:0,fy:0,speed:0,turn:0,angle:0,source:-1,charge:0,age:10,front:3,
  lx:0,ly:0,tint:palette[0].tint,palette,trail:[]}
 let tap=0,bx=0,by=0,sx=0,sy=0
 function direct(which){
  if(m.source===which)return
  m.source=which
  if(which>=0){m.age=0;m.tint=palette[which].tint;m.charge*=.38}
 }
 function advance(input,r,zoom,anchors,dt,still){
  m.zoom=zoom
  const radius=Math.max(1,r*zoom)
  if(still){
   tap=input.tap;input.dx=input.dy=0
   m.trail.length=0;m.px=m.py=m.down=m.hover=m.fx=m.fy=m.speed=m.turn=bx=by=sx=sy=0
   m.wave=1;m.charge=0;m.age=10;return
  }
  m.age+=dt
  if(m.source>=0){
   const a=anchors[m.source]
   m.lx=a.ux;m.ly=a.uy;m.front=m.age%1.85-a.arrival
  }
  m.charge=ease(m.charge,m.source>=0?clamp((m.age-anchors[m.source].arrival+.12)/.13):0,17,dt)
  if(tap!==input.tap){
   tap=input.tap;m.wave=0;m.u=input.u;m.v=input.v
  }else m.wave=Math.min(1,m.wave+dt/.51)
  m.px=ease(m.px,input.px,28,dt);m.py=ease(m.py,input.py,28,dt)
  m.hover=ease(m.hover,input.hover||input.down?1:0,16,dt)
  m.down=ease(m.down,input.down?1:0,25,dt)
  if(dt<=0)return
  const dx=input.dx,dy=input.dy,d=Math.hypot(dx,dy)
  input.dx=input.dy=0
  const energy=Math.tanh(d/(radius*dt*6.2))
  const tx=d?dx/d*energy:0,ty=d?-dy/d*energy:0
  // A fast surface and a slower outer veil. Substeps keep the recoil bounded on long frames.
  const steps=Math.ceil(dt/.007),step=dt/steps
  const k=input.dragging?39:31,damp=input.dragging?53:32
  for(let j=0;j<steps;j++){
   sx+=((tx-bx)*k*k-damp*sx)*step
   sy+=((ty-by)*k*k-damp*sy)*step
   bx+=sx*step;by+=sy*step
  }
  const mag=Math.hypot(bx,by),div=Math.max(1,mag)
  m.fx=bx/div;m.fy=by/div;m.speed=Math.min(1,mag)
  m.turn=ease(m.turn,clamp(bx*ty-by*tx,-1,1),14,dt)
  if(m.speed>.01)m.angle=Math.atan2(-m.fy,m.fx)
  // Samples are in the chart's fixed coordinate system. Only real drag deltas add points.
  for(const p of m.trail)p.age+=dt
  while(m.trail.length&&m.trail[0].age>.44)m.trail.shift()
  if(d>.05&&energy>.098){
   const x=input.x-dx,y=input.y-dy,last=m.trail.at(-1)
   if(!last||last.age>.085||Math.hypot(last.x-x,last.y-y)>1){
    m.trail.length=0;m.trail.push({x,y,age:dt,strength:0})
   }
   m.trail.push({x:input.x,y:input.y,age:0,strength:energy})
   if(m.trail.length>36)m.trail.shift()
  }
 }
 return {m,direct,advance}
}

// Advect fine filaments behind the trailing hemisphere. Geometry follows the sampled curve,
// so a reversal leaves the previous ribbon in place instead of flipping a texture.
export function wake(ctx,m,input,cx,cy,R,t,palette){
 const trail=m.trail
 if(trail.length<2)return
 const originX=cx-input.x,originY=cy-input.y
 const steps=[]
 let travel=0
 for(let i=trail.length-1;i>0;i--){
  const a=trail[i],b=trail[i-1],dx=b.x-a.x,dy=b.y-a.y
  const len=Math.hypot(dx,dy)
  if(len<.01)continue
  const nx=-dy/len,ny=dx/len
  const count=Math.max(1,Math.ceil(len/4))
  for(let j=0;j<count;j++){
   const f=j/count,age=a.age+(b.age-a.age)*f
   const power=a.strength*Math.pow(clamp(1-age/.44),1.45)
   const dist=travel+len*f
   if(dist>R*4.8)break
   const visibility=power*clamp((dist/R-.3)*1.6)*clamp((4.8-dist/R)/1.8)
   steps.push({x:originX+a.x+dx*f,y:originY+a.y+dy*f,nx,ny,age,dist,visibility})
  }
  travel+=len
  if(travel>R*4.8)break
 }
 if(steps.length<2)return
 ctx.save()
 ctx.lineCap='round';ctx.lineJoin='round'
 // Slightly different lifetimes prevent the strands from ending in a straight edge.
 for(let j=0;j<8;j++){
  const side=(j-3.5)*.205,phase=j*1.31,reach=.68+.24*Math.sin(phase*3.)
  const length=Math.min(4.8*R,travel)
  const tone=j%3===0?palette[3]:palette[(j%3)-1]
  ctx.strokeStyle=tone
  let prev=null
  for(const p of steps){
   const fade=clamp((length-p.dist)/(length*reach))
   const power=p.visibility*fade*fade*(3-2*fade)
   const width=R*(.74+.21*Math.sin(p.age*13+phase))*Math.exp(-.57*p.dist/R)
   const lateral=side*width+R*(.075+.21*p.age)*Math.sin(phase+p.age*12+p.dist/R*2-t*2.1)
   const x=p.x+p.nx*lateral,y=p.y+p.ny*lateral
   if(prev&&power>.008){
    ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(x,y)
    ctx.globalAlpha=.085*power;ctx.lineWidth=4.3;ctx.stroke()
    ctx.globalAlpha=.7*power;ctx.lineWidth=j%3===0?1.28:.85;ctx.stroke()
    const grain=Math.sin((p.x+input.x)*.71+(p.y+input.y)*.53+phase*8.7+p.age*11)
    if(grain>-.4){
     ctx.globalAlpha=Math.min(1,Math.sqrt(power)*(.47+grain*.4))
     ctx.fillStyle=j===4?'#ffc36c':palette[j%3]
     const drift=R*(.045+.65*p.age)*Math.sin(phase*3+p.age*7+p.dist/R+grain)
     ctx.beginPath();ctx.arc(x+p.nx*drift,y+p.ny*drift,.44+.8*grain*grain,0,Math.PI*2);ctx.fill()
    }
   }
   prev={x,y}
  }
 }
 ctx.restore()
}

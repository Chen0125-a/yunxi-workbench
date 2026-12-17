// Alpine lake. Static high-frequency terrain, trees and cloud textures are painted
// once. Only the sky, reflected scanlines and a few small sprites move per frame.
const W=1320,H=920,L=520,X=W*.60,Y=H*.366,TAU=2*Math.PI
const {sin,cos,abs,sqrt,min,max,exp,pow}=Math
const palettes={
 blue:{
  sky:['#4b99e2','#94cff5','#cbecff','#fff2dc','#fffaf1'],
  sun:'#fffef6',glow:'#fff1c4',light:'#fff6e1',cloud:'#fffaf5',shadow:'#87addf',
  snow:['#758fc9','#c7dcff','#fff6ef'],rock:['#3f679b','#7ca8ca','#acc4d6'],
  haze:'#ecf5ff',far:'#9abce0',ridges:['#73a7c9','#4184aa','#226583','#123b59','#102c47'],
  lake:['#a8dcee','#6fb6df','#236da3','#123c63'],leaf:'#12394b',lit:'#427f7c',spark:'#fff6c9',bird:'#224364'
 },
 warm:{
  sky:['#7166a9','#b399c5','#f5b4a6','#ffd399','#fff4d2'],
  sun:'#fff8ce',glow:'#ffcb72',light:'#ffdfa5',cloud:'#fff0ca',shadow:'#ad7a99',
  snow:['#877ab0','#eb9f9d','#ffe6b9'],rock:['#534986','#956e9a','#f1a494'],
  haze:'#ffd3ac',far:'#d0949d',ridges:['#ae7387','#795b81','#52496f','#39365b','#241e39'],
  lake:['#ffdbb6','#dc92a4','#8f628c','#39375c'],leaf:'#282139',lit:'#985668',spark:'#fff5a7',bird:'#3b2c50'
 },
 night:{
  sky:['#050d2d','#12265a','#194781','#4a83ad','#84c7cc'],
  sun:'#f5fbff',glow:'#a1edff',light:'#b2f1ff',cloud:'#78addd',shadow:'#233470',
  snow:['#283f78','#427cac','#b9eaff'],rock:['#112354','#203e6a','#4b78a1'],
  haze:'#4a92ac',far:'#377aac',ridges:['#20558a','#153a66','#102a50','#081b37','#060f24'],
  lake:['#588bb2','#225f8a','#132e61','#070c2b'],leaf:'#040c22',lit:'#133657',spark:'#aefbff',bird:'#0b1937'
 }
}
function rand(seed){
 return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
}
const R=rand(904)
const hash=Float32Array.from({length:512*512},()=>R()*2-1)
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),k=i&511,l=(i+1)&511,u=(j&511)<<9,v=((j+1)&511)<<9
 x-=i;y-=j;x=x*x*(3-2*x);y=y*y*(3-2*y)
 return (hash[u+k]*(1-x)+hash[u+l]*x)*(1-y)+(hash[v+k]*(1-x)+hash[v+l]*x)*y
}
const clamp=x=>max(0,min(1,x))
const lerp=(a,b,p)=>a+(b-a)*p
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))
function texture(w=W,h=L){
 const c=typeof document==='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');c.width=w;c.height=h
 return c.getContext('2d')
}
function grad(g,start,end,colors){
 const d=g.createLinearGradient(0,start,0,end)
 colors.forEach((c,i)=>d.addColorStop(i/(colors.length-1),c));return d
}
function glow(g,x,y,r,c,v=1){
 const d=g.createRadialGradient(x,y,0,x,y,r)
 d.addColorStop(0,c);d.addColorStop(.25,c+'9e');d.addColorStop(1,c+'00')
 g.globalAlpha=v;g.fillStyle=d;g.fillRect(x-r,y-r,2*r,2*r);g.globalAlpha=1
}
function dot(g,x,y,r,c){
 g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
}
// A drifting sheet of sunlit cirrus. Envelopes give it long, tapered edges.
function clouds(p){
 const g=texture(966,280),im=g.createImageData(966,280),data=im.data
 const shade=rgb(p.shadow),white=rgb(p.cloud)
 for(let j=0;j<280;j++)for(let i=0;i<966;i++){
  const x=i/126,y=j/33+.14*x+sin(x)*.23
  let n=noise(x,y)*.68+noise(x*2.1,y*2)*.32
  const v=y+noise(x*2,y*1.4)*.35
  n+=noise(x*4.3,v*4.5)*.2+noise(x*9,v*9)*.12+noise(x*20,v*21)*.065+noise(x*41,v*37)*.032
  const a=clamp((n+.11)*2.55)*(.3+.7*j/280)
  if(a<.005)continue
  const k=(j*966+i)*4
  const light=clamp(.7-n*.53+noise(x,y+.3)*.38+j/1000)
  for(let t=0;t<3;t++)data[k+t]=lerp(shade[t],white[t],light)
  data[k+3]=196*a
 }
 g.putImageData(im,0,0)
 return g.canvas
}
function sky(p,night){
 const g=texture(),r=rand(3981)
 g.fillStyle=grad(g,0,L,p.sky);g.fillRect(0,0,W,L)
 if(night){
  for(let i=0;i<1450;i++){
   const x=r()*W,y=r()*L
   g.globalAlpha=(1-y/L)*r()*.87
   dot(g,x,y,.2+pow(r(),4)*1.15,'#ffffff')
  }
  g.globalAlpha=1
 }
 glow(g,X,Y,485,p.glow,night?.36:.92)
 glow(g,X,Y,210,p.glow,night?.52:.84)
 glow(g,X,Y,85,p.sun,.78)
 dot(g,X,Y,night?33:39,p.sun)
 if(night){
  g.save();g.beginPath();g.arc(X,Y,33,0,TAU);g.clip()
  for(let i=0;i<84;i++)dot(g,X+70*r()-35,Y+70*r()-35,r()*6,'#4585b010')
  g.restore()
 }
 return g.canvas
}
function ribbon(){
 const g=texture(W,488)
 for(let x=0;x<W;x++){
  const a=x/W
  const y=263+112*sin(a*6.8-1.25)+36*sin(a*16.5-2.3)+52*sin(a*4.6)*sin(a*12)+noise(x/29,2)*3
  const h=181+noise(a*10,3)*68
  g.globalAlpha=.47+.16*noise(3,x/3)+.24*noise(x/43,7)+.06*sin(x*2.8)
  g.fillStyle=grad(g,y-h,y+35,['#9460ff00','#986bff43','#38e4f8a1','#50ffcb','#90ffea00'])
  g.fillRect(x,y-h,1,h+35)
 }
 return g.canvas
}
function profile(points,x){
 let i=1
 while(i<points.length-1&&x>points[i][0])i++
 const [u,v]=points[i-1],[w,t]=points[i]
 return v+(t-v)*(x-u)/(w-u)
}
// Orthographic slices through a rough height field. Draw from the near slope
// toward the distant ridge. A skyline buffer resolves occlusion per column.
function alps(g,p,night){
 const plan=[[0,284],[76,330],[129,323],[244,374],[312,347],[366,371],[451,332],[517,396],[554,374],[631,410],[703,398],[753,435],[820,422],[883,360],[935,374],[1022,284],[1044,296],[1113,216],[1142,263],[1162,250],[1220,294],[1320,252]]
 const im=g.createImageData(W,L),data=im.data
 const base=Float32Array.from({length:W},(_,i)=>profile(plan,i))
 const edge=new Int16Array(W).fill(L)
 const snow=p.snow.map(rgb),rock=p.rock.map(rgb),haze=rgb(p.haze)
 const prev=new Float32Array(W).fill(L)
 let t=rand(94)
 for(let z=217;z>=0;z--){
  let last=0
  for(let x=0;x<W;x++){
   const spread=(x<X?-1:1)
   const a=x+z*.32*spread+z*.37*noise(x*.012,z*.006),b=z+19
   const broad=noise(a*.01,b*.009),split=noise(a*.049,b*.024)
   const cut=abs(noise(a*.025+.4*broad,b*.01))
   const rugged=(L-base[x])/265
   let f=(broad*45+split*14+cut*42+noise(a*.12,b*.083)*8+noise(a*.24,b*.19)*4+noise(a*.52,b*.33)*2.4)*rugged
   const y=base[x]+z*1.12+f
   const slope=(last-y)*spread,depth=(prev[x]-y)
   last=y;prev[x]=y
   const iy=y|0
   if(iy>=edge[x])continue
   const lit=clamp(.32+(.68*slope+.3*depth)/sqrt(1.3+slope*slope+depth*depth))
   const bright=clamp((lit-.47)*2)
   const dust=t()-.5
   const ice=clamp((.67-z*.0065-abs(slope)*.2+cut*.43+broad*.42+dust*.27-abs(depth)*.1)*2.85)
   const hazeMix=clamp(.07+pow(y/L,5)*.77+exp(-abs(x-X)/120)*.46+clamp((y-400)/120)*.18)
   for(let k=0;k<3;k++){
    const r=lerp(lerp(rock[0][k],rock[1][k],lit),rock[2][k],bright)
    const s=lerp(lerp(snow[0][k],snow[1][k],lit),snow[2][k],bright)
    const val=lerp(lerp(r,s,ice)+dust*(night?6:15),haze[k],hazeMix)
    for(let i=max(iy,0);i<edge[x];i++)data[(x+i*W)*4+k]=val
   }
   for(let i=max(iy,0);i<edge[x];i++)data[(x+i*W)*4+3]=255
   edge[x]=iy
  }
 }
 g.putImageData(im,0,0)
}


function pine(g,x,y,h,c,r,lit){
 const w=h*(.11+r()*.085)
 const left=x<X?-1:1,lean=r()*h*.055
 g.fillStyle=c;g.beginPath();g.moveTo(x-.012*h,y);g.lineTo(x+lean,y-h);g.lineTo(x+.012*h,y)
 const b=h<30?7:21
 for(let j=0;j<b;j++){
  const q=j/b,v=y-h*(.99-q*.83),u=x+lean*(1-q)
  for(const s of [-1,1]){
   const z=w*(.125+q*.875)*(.5+r()*.74)
   g.moveTo(u,v-h*.033)
   for(let n=1;n<=7;n++){
    const d=n/7
    g.lineTo(u+s*d*z,v+h*(d*.07+(n%2?.053:-.028)*r()))
   }
   g.lineTo(u,v+h*.12)
  }
 }
 g.fill()
 if(h<45)return
 for(let n=0;n<h*2.13;n++){
  const d=r(),a=r()-.5,z=w*(.08+d)*a*1.86
  const u=x+lean*(1-d),v=y-h*(1-d*.82)
  const e=h*(.006+r()*.01)
  g.fillStyle=a*left<-.21&&r()<.34?lit+'99':c
  g.beginPath();g.moveTo(u+z,v);g.lineTo(u+z+e*1.15,v+e*2);g.lineTo(u+z-e*.96,v+e*2.4);g.fill()
 }
}
function landscape(p,night){
 const g=texture(),r=rand(221)
 alps(g,p,night)
 const ridges=[
 [[0,310],[120,357],[214,394],[334,373],[473,442],[541,433],[703,476],[818,449],[883,465],[995,399],[1098,434],[1244,336],[W,359]],
 [[0,339],[118,404],[234,428],[325,423],[474,474],[555,461],[678,505],[834,472],[914,488],[1074,440],[1242,381],[W,402]],
 [[0,373],[136,421],[253,492],[417,480],[517,515],[700,534],[843,508],[947,511],[1102,460],[1149,476],[W,428]],
 [[0,411],[106,455],[215,504],[333,503],[446,525],[727,542],[953,541],[1056,502],[1168,479],[W,468]],
 [[0,459],[71,498],[182,514],[222,531],[1050,568],[1170,499],[W,486]]]
 for(let j=0;j<5;j++){
  const plan=ridges[j],c=p.ridges[j]
  g.fillStyle=grad(g,321+j*25,L+4,[c,c,c,c,c]);g.beginPath();g.moveTo(0,L)
  const edge=[]
  for(let x=0;x<W;x++){
   const y=profile(plan,x)+(9-j)*noise(x*.027,20*j)+noise(x*.08,j*9)*3.9+r()*3
   g.lineTo(x,y);edge.push(y)
  }
  g.lineTo(W,L);g.closePath();g.fill()
  const treeRandom=rand(43*j+341)
  for(let x=0;x<W;x+=1.1){
   const y=edge[x|0],s=(L-y)*.84
   if(s<1)continue
   const len=clamp(.46+.3*noise(x/23,j)+.22*noise(x/9,j)+.15*treeRandom())*s
   g.fillStyle=p.ridges[min(4,j+1)]+'37';g.fillRect(x,y,1.3,len)
   g.fillStyle=p.haze+'10';g.fillRect(x,y+len*.7,1.3,s*treeRandom()*.51)
  }
  if(j>0){
   for(let x=0;x<W;x+=1+j*.23){
    const y=edge[x|0],h=(1+r()*2)*(j*j*.7+1)*(.26+abs(X-x)/620)
    if(y+2>L)continue
    if(h>5)pine(g,x,y+1,h,c,r,p.lit)
    else {g.fillStyle=c;g.fillRect(x,y-h,1.6,h+1)}
   }
  }
  // Thin mist between the wooded shoulders, more luminous near the valley.
  if(j<4){
   g.fillStyle=grad(g,370+j*20,L,[p.haze+'00',p.haze+'10',p.haze+(j<2?'8e':'57')]);g.fillRect(0,370+j*20,W,L)
  }
 }
 glow(g,X,Y+26,295,p.light,night?.39:.72)
 g.fillStyle=grad(g,480,L,[p.haze+'00',p.haze+'14',p.haze+'35']);g.fillRect(0,480,W,L-480)
 return g.canvas
}
function near(p,night){
 const g=texture(W,H),r=rand(2551)
 for(const edge of [0,W]){
  const s=edge?-1:1,y=edge?647:692
  const w=edge?297:245
  g.fillStyle=p.leaf
  g.beginPath();g.moveTo(edge,H)
  for(let x=0;x<=w;x++){
   const disp=x/w
   g.lineTo(edge+s*x,y-90*pow((1-disp),1.2)+noise(x*.027,42)*7+noise(x*.13,1)*3)
  }
  g.lineTo(edge,y+44);g.fill()
  for(let n=0;n<59;n++){
   const d=r()*.9,t=1-d
   const u=edge+s*d*w,v=y-64*t
   const h=t*t*(edge?242:166)*(.16+r())+14*t+5
   pine(g,u,v,h,p.leaf,r,p.lit)
  }
  for(let n=0;n<70;n++){
   const d=r()*.985
   const x=edge+s*w*d,v=y+(1-d)*11+sin(d*78)*7
   const radius=(1-d)*21*r()+3
   g.fillStyle=p.lit+'9f';g.beginPath();g.ellipse(x,v,radius,radius*.6,r()*.28,0,TAU);g.fill()
   g.fillStyle=p.leaf;g.beginPath();g.ellipse(x,v+radius*.14,radius*1.02,radius*.55,r()*.22,0,TAU);g.fill()
  }
  g.save();g.translate(0,y*2-8);g.scale(1,-.985);g.globalAlpha=.38
  g.drawImage(g.canvas,edge?W-w:0,0,w,y,edge?W-w:0,0,w,y);g.restore()
 }
 g.fillStyle=grad(g,643,H,[p.leaf+'00',p.leaf+'12',p.leaf+'66']);g.fillRect(0,643,W,H-643)
 return g.canvas
}
function birds(g,t,p){
 for(let i=0;i<6;i++){
  const x=((t*16+1200-i*29+sin(4*i)*11)%1770)-200,y=221+abs(2-i)*9+sin(i*5)*5+sin(t*.72+i)*7
  const f=sin(t*(3.6+i*.12)+i*2.63)*(.58+.42*sin(t*.75+i))-.28,s=5.2+i*.87
  g.lineWidth=1.28;g.strokeStyle=p.bird;g.lineCap='round';g.beginPath()
  g.moveTo(x-s,y+f*s*.43)
  g.quadraticCurveTo(x-.35*s,y-3+f*s*.3,x,y)
  g.quadraticCurveTo(x+.35*s,y-3+f*s*.3,x+s,y+f*s*.43);g.stroke()
 }
}
// The heavy work is isolated from the UI thread when module workers are supported.
// No third-party images or network calls. A local file preview can fall back to canvas.
function layers(name){
 const p=palettes[name]||palettes.blue,night=name==='night'
 return [sky(p,night),clouds(p),landscape(p,night),near(p,night),night?ribbon():null]
}
if(typeof document==='undefined'&&typeof self!=='undefined'&&typeof self.postMessage==='function'){
 self.onmessage=({data:name})=>{
  const images=layers(name).map(c=>c?.transferToImageBitmap()||null)
  self.postMessage({name,images},images.filter(Boolean))
 }
}
let lastLandscape
export function initAlpine(canvas){
 const g=canvas.getContext('2d',{alpha:false})
 let stopped=false,off=false,theme='',p,night,skyMap,fog,mountain,foreground,aurora
 let w=0,h=0,t=0,last=0,frame=0,resizing=0,x=0,y=0,dx=0,dy=0
 const scene=texture(),r=rand(892)
 const drifts=Array.from({length:130},()=>[r()*W,r()*H,r(),r()*TAU])
 const streaks=Array.from({length:730},()=>[r(),r(),r(),r()*TAU])
 let worker,unsupported=false
 function dispose(images){
  for(const image of images)image?.close?.()
 }
 function receive(name,images){
  if(stopped||name!==theme){dispose(images);return}
  dispose([skyMap,fog,mountain,foreground,aurora])
  night=name==='night';p=palettes[name]||palettes.blue
  ;[skyMap,fog,mountain,foreground,aurora]=images
  draw()
 }
 function prepare(name){
  theme=name
  if(lastLandscape){
   const saved=lastLandscape;lastLandscape=null
   if(saved.name===name){receive(name,saved.images);return}
   dispose(saved.images)
  }
  if(!skyMap){
   p=palettes[name]||palettes.blue;night=name==='night';skyMap=sky(p,night)
  }
  const fallback=()=>{
   worker?.terminate();worker=null;unsupported=true
   if(!stopped)receive(theme,layers(theme))
  }
  if(!unsupported&&window.Worker&&window.OffscreenCanvas){
   try{
    if(!worker){
     worker=new Worker(import.meta.url,{type:'module',name:'alpine-landscape'})
     worker.onmessage=({data})=>receive(data.name,data.images)
     worker.onerror=ev=>{ev.preventDefault();fallback()}
     worker.onmessageerror=fallback
    }
    worker.postMessage(name);return
   }catch{}
  }
  fallback()
 }
 function draw(){
  if(stopped||!w||!h)return
  if(!mountain){g.setTransform(1,0,0,1,0,0);g.drawImage(skyMap,0,0,w,h);return}
  const px=x*7,py=y*4
  scene.drawImage(skyMap,-3+px*.25,-3+py*.25,W+6,L+6)
  if(night){
   scene.globalCompositeOperation='screen'
   scene.globalAlpha=.75+sin(t*.41)*.12
   scene.drawImage(aurora,px-85+sin(t*.17)*61,-145+sin(t*.27)*21,W+175,488)
   scene.globalAlpha=.34-sin(t*.55)*.07
   scene.drawImage(aurora,px-565+cos(t*.17)*49,-26+sin(t*.22)*16,W+645,318)
   scene.globalAlpha=1;scene.globalCompositeOperation='source-over'
  }
  const drift=(t*3.6)%2240
  scene.globalAlpha=night?.23:.67
  for(let i=-1;i<2;i++)scene.drawImage(fog,drift+2240*i-477+px,py-48,2241,485)
  scene.globalAlpha=night?.13:.23
  scene.drawImage(fog,-238+sin(t*.083)*69,65,W+446,307);scene.globalAlpha=1
  if(!night){glow(scene,X+px*.25,Y+py*.25,88,p.sun,.52);dot(scene,X+px*.25,Y+py*.25,37,p.sun)}
  scene.drawImage(mountain,-13+px,-6+py,W+26,L+11)
  birds(scene,t,p)
  g.setTransform(w/W,0,0,h/H,0,0)
  g.drawImage(scene.canvas,0,0,W,L+1)
  g.save()
  g.translate(0,L);g.scale(1,-1)
  g.drawImage(scene.canvas,0,0,W,L,0,-L,W,L)
  for(let i=0;i<H-L;){
   const a=i/(H-L),th=i<45?1:i<170?2:3
   const u=(1+a*10)*sin(i*1.15+t*2.9+a)*.86+sin(i*.15-t*1.6)*a*15
   const v=(1+a*7)*sin(i*.49-t*2.5+cos(i*1.75))
   const src=min(L-th,max(0,L-i-th+v))
   g.drawImage(scene.canvas,0,src,W,th,u-23,-i-th,W+46,th+.54)
   i+=th
  }
  g.restore()
  g.fillStyle=grad(g,L,H,p.lake.map((c,i)=>c+['35','65','b8','ed'][i]));g.fillRect(0,L,W,H-L)
  g.globalCompositeOperation='screen'
  glow(g,X,L+81,217,p.glow,night?.25:.45)
  for(const [a,b,c,d] of streaks){
   const k=.5+.5*sin(d+t*(1.15+1.9*b))
   const lit=c>.4
   const u=lit?X+(a-.5)*(119+169*b)*cos(6*d)+sin(t+d)*7:W*a
   const v=L+5+(H-L)*b*b+sin(d+t*1.7)*b*3
   g.globalAlpha=(lit?.93:.19)*(.04+k*k)*(.98-b*.57)
   g.fillStyle=lit?p.spark:p.haze
   g.fillRect(u,v,(lit?6:14)*(b+.17)*(.5+2*k),.53+b)
  }
  g.globalAlpha=1;g.globalCompositeOperation='source-over'
  g.drawImage(foreground,-21+px*2,-14+py*2,W+42,H+28)
  for(const [u,v,a,d] of drifts){
   const f=.5+.5*sin(d+t*1.17)
   const s=u+sin(d+t*.34)*26,q=v+sin(t*.51+d)*9
   if(q<L-100&&!night)continue
   g.globalAlpha=f*.78;dot(g,s,q,.5+a*1.7,p.spark)
  }
  g.globalAlpha=1
 }
 function tick(now){
  if(stopped||off||document.hidden)return
  if(now-last<15){frame=requestAnimationFrame(tick);return}
  const dt=last?min(.065,(now-last)/1000):0;last=now;t+=dt
  const ease=1-exp(-5*dt);x+=(dx-x)*ease;y+=(dy-y)*ease
  draw();frame=requestAnimationFrame(tick)
 }
 function size(){
  if(stopped)return
  const a=canvas.clientWidth,b=canvas.clientHeight
  if(!a||!b)return
  const scale=min(window.devicePixelRatio||1,1.8,1600/a,1200/b)
  const u=Math.round(a*scale),v=Math.round(b*scale)
  if(u===w&&v===h)return
  canvas.width=w=u;canvas.height=h=v;draw()
 }
 function reset(){
  const ds=document.documentElement.dataset
  if(!p||theme!==ds.theme)prepare(ds.theme)
  off=ds.motion==='off';cancelAnimationFrame(frame);last=0
  if(off){x=y=0}
  draw();if(!off&&!document.hidden)frame=requestAnimationFrame(tick)
 }
 function move(ev){
  if(off||ev.pointerType==='touch')return
  const b=canvas.getBoundingClientRect()
  dx=clamp((ev.clientX-b.x)/b.width)*2-1;dy=clamp((ev.clientY-b.y)/b.height)*2-1
 }
 function leave(){dx=dy=0}
 const observer=new ResizeObserver(()=>{cancelAnimationFrame(resizing);resizing=requestAnimationFrame(size)})
 const box=canvas.parentElement||canvas
 observer.observe(canvas);box.addEventListener('pointermove',move);box.addEventListener('pointerleave',leave)
 document.addEventListener('theme',reset);document.addEventListener('visibilitychange',reset)
 reset();size()
 return {size,stop(){
  stopped=true;cancelAnimationFrame(frame);cancelAnimationFrame(resizing);observer.disconnect()
  box.removeEventListener('pointermove',move);box.removeEventListener('pointerleave',leave)
  document.removeEventListener('theme',reset);document.removeEventListener('visibilitychange',reset)
  worker?.terminate();worker=null
  if(lastLandscape)dispose(lastLandscape.images)
  const images=[skyMap,fog,mountain,foreground,aurora]
  if(mountain&&p===(palettes[theme]||palettes.blue))lastLandscape={name:theme,images}
  else dispose(images)
  skyMap=mountain=foreground=fog=aurora=null
 }}
}

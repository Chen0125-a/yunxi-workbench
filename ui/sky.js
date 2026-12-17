import {bindGlobe} from './orbit.js'
import {createField,wake} from './field.js'
// A material-coordinate particle shell. Only the uniforms change per frame.
const vertex=`
precision highp float;
attribute vec4 seed;
uniform float t,px,focus,zoom;
uniform vec4 contact,tap,flow,beacon;
uniform vec3 tint;
uniform vec2 box;
uniform vec3 blue,sea,snow;
varying vec4 color;

const float PI=3.14159265;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 float a=seed.x*6.283185+0.21*t,b=(seed.y-.5)*PI;
 float x=seed.z,y=seed.w;
 float p=t*.64,lat=cos(b);
 float wave=sin(b*4.+cos(a*3.-p)*.86+p)*.68+sin(6.*b+a*2.-p)*.36;
 float v=b+(.22*sin(2.*a+b*2.+p)+.12*cos(4.*b-3.*a+.7*p)+.044*wave)*lat;
 float r=1.+(.078*wave+.064*sin(3.*a-4.*b+p)+.026*sin(7.*a+b*4.+p*.4))*lat;
 float s=sin(b*10.+a*1.4+p);
 float veil=step(.84,x);
 r+=.006*(y-.5)+.003*cos(b*39.+p)+veil*(x-.84)*1.92*(.48+.42*wave);
 vec3 pt=vec3(sin(a)*cos(v),sin(v),cos(a)*cos(v))*r;
 pt.yz=rot(.34+.34*sin(p*.67))*pt.yz;
 pt.xz=rot(sin(t*.32)*.33)*pt.xz;
 pt.xy=rot(-.4+.19*cos(t*.45))*pt.xy;
 float z=pt.z;
 float aura=smoothstep(-.8,1.,-pt.x*.65+pt.y*.4+z*.26+wave*.54);
 float gleam=smoothstep(.72,1.,s)*.36+.21*max(0.,z);
 vec3 ink=mix(blue,sea,aura);
 ink=mix(ink,snow,gleam*(.4+.6*aura)+smoothstep(.91,1.,z)*.33);
 float alpha=(.36+.25*(z+.5)+.16*wave+.10*cos(6.*b+a))*mix(1.,.56,veil);
 float size=(.94+.52*y+.19*z);
 if(x>.972){
  float life=fract(y*66.+t*.072);
  pt*=1.08+life*.66;
  alpha=sin(life*PI)*.83;
  size=.88+1.6*fract(y*99.);
  if(y>.86)ink=vec3(1.,.72,.28);
 }
 // Deform material coordinates. Both the center and the pointer hit-test stay fixed.
 vec2 uv=pt.xy*(1.+pt.z*.082);
 float facing=.26+.74*smoothstep(-.82,.65,z);
 vec2 local=uv-contact.xy;
 float d2=dot(local,local);
 float nearField=contact.z*exp(-d2*7.8)*facing;
 float press=contact.w;
 vec2 swirl=vec2(-local.y,local.x);
 uv+=nearField*((.41-.84*press)*local+.27*swirl);
 uv*=1.-.035*press;
 // Backlight the small lens so contact is legible even over the white center.
 float rim=nearField*smoothstep(.012,.064,d2);
 ink=mix(ink,mix(blue,sea,.22),rim*(.72+.34*press));
 ink=mix(ink,snow,.7*nearField*exp(-d2*38.));
 size+=.39*nearField;
 // A short, fine wave travels away from the point that was actually pressed.
 vec2 q=uv-tap.xy;
 float dist=length(q),front=dist-tap.z*2.85;
 float energy=(1.-smoothstep(.065,.75,tap.z))*facing;
 float wavePower=exp(-front*front*135.)*energy;
 float inner=front+.079;
 float lip=exp(-inner*inner*310.)*energy;
 uv+=q/max(.065,dist)*(.024*wavePower-.008*lip);
 ink=mix(ink,mix(blue,sea,.2),lip*.85);
 ink=mix(ink,snow,wavePower*.82);
 alpha+=.17*wavePower+.22*lip;
 size+=.27*wavePower+.45*lip;
 // Strain along and across the direction of motion. Outer particles lag further than the core.
 vec2 axis=flow.xy/max(.001,flow.z);
 vec2 normal=vec2(-axis.y,axis.x);
 float axial=dot(uv,axis),across=dot(uv,normal);
 float tail=smoothstep(-.15,.98,-axial);
 float fringe=smoothstep(.78,.98,x);
 float lag=(.14+.055*sin(b*11.+t*2.4)+.25*fringe+.39*fringe*y);
 uv+=flow.xy*(.092*axial-tail*lag);
 uv+=normal*flow.z*(-across*(.083+tail*.21)+.036*tail*sin(b*8.+t*3.)+flow.w*tail*.21);
 ink=mix(ink,mix(sea,snow,.55),flow.z*(.32*smoothstep(.2,1.,axial)+tail*.29));
 alpha+=flow.z*(.14*tail+.06);
 // The selected port illuminates a local patch then transmits a soft front over the skin.
 float portDist=length(uv-beacon.xy);
 float port=exp(-1.62*portDist*portDist)*beacon.z;
 float arc=portDist-beacon.w;
 float echo=exp(-arc*arc*32.)*beacon.z*(1.-smoothstep(1.4,2.05,beacon.w));
 uv+=beacon.xy*.033*port;
 float dye=min(.96,.94*port+.4*echo);
 ink=sqrt(mix(ink*ink,tint*tint,dye));
 ink=mix(ink,snow,.13*echo+.06*port);
 size+=.38*port+.24*echo;
 alpha+=.18*port;
 float k=.45*zoom*(1.+.018*sin(t*1.28)+.012*focus);
 // Thin alternating latitude rows as the globe folds so the center stays translucent.
 float keep=smoothstep(.43,1.,zoom);
 float row=mod(floor(seed.y*154.),3.);
 float weight=mix(row<.5?1.:.17,1.,keep);
 gl_Position=vec4(uv*k*min(box.x,box.y)/box,0.,1.);
 gl_PointSize=max(1.,px*size*(.76+.24*keep));
 color=vec4(ink,clamp(alpha,.075,.93)*weight);
}`
const fragment=`precision mediump float;varying vec4 color;void main(){
 vec2 q=gl_PointCoord-.5;float v=dot(q,q)*4.;
 float m=1.-smoothstep(.09,.99,v);gl_FragColor=vec4(color.rgb,color.a*m);
}`
function sphere(el){
 let gl=el.getContext('webgl',{alpha:true,depth:false,antialias:false,powerPreference:'low-power'})
 if(!gl)return sphere2D(el)
 const program=gl.createProgram()
 for(const [type,s] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
  const h=gl.createShader(type);gl.shaderSource(h,s);gl.compileShader(h)
  // Link status covers both shaders. Avoid blocking on each intermediate compile.
  gl.attachShader(program,h)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const W=376,H=154,N=W*H,points=new Float32Array(N*4)
 let random=4706
 const rand=()=>((random=Math.imul(random,1664525)+1013904223>>>0)/4294967296)
 for(let j=0;j<N;j++){
  points[4*j]=(j%W+rand()*.38)/W;points[j*4+1]=(Math.floor(j/W)+rand()*.15)/H
  points[4*j+2]=rand();points[4*j+3]=rand()
 }
 let a=gl.getAttribLocation(program,'seed')
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW)
 gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,0,0)
 let u={};for(const k of ['t','px','focus','zoom','contact','tap','flow','beacon','tint','box','blue','sea','snow'])u[k]=gl.getUniformLocation(program,k)
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
 return {size(w,h,px,mode){
 el.width=w*px;el.height=h*px;gl.viewport(0,0,el.width,el.height);gl.uniform2f(u.box,w,h);gl.uniform1f(u.px,px*Math.min(1.32,Math.max(.8,w/430)))
 const colors=mode==='night'?[[.20,.36,1],[.04,.96,1],[.82,.95,1]]:mode==='warm'?[[.68,.18,.07],[1,.64,.23],[1,1,.88]]:[[.035,.18,.86],[.02,.79,1.],[.96,.996,1.]]
 colors.forEach((c,i)=>gl.uniform3fv([u.blue,u.sea,u.snow][i],c))
 },draw(t,f,m){
 gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1f(u.t,t);gl.uniform1f(u.focus,f)
 gl.uniform1f(u.zoom,m.zoom)
 gl.uniform4f(u.contact,m.px,m.py,m.hover,m.down)
 gl.uniform4f(u.tap,m.u,m.v,m.wave,0)
 gl.uniform4f(u.flow,m.fx,m.fy,m.speed,m.turn)
 gl.uniform4f(u.beacon,m.lx,m.ly,m.charge,Math.min(3,Math.max(0,m.front)*3.35))
 gl.uniform3fv(u.tint,m.tint)
 gl.drawArrays(gl.POINTS,0,N)
 },free(){gl.getExtension('WEBGL_lose_context')?.loseContext()}}
}
function sphere2D(el){
 const c=el.getContext('2d');let r,color
 return {size(w,h,p,m){el.width=w*p;el.height=h*p;c.setTransform(p,0,0,p,el.width/2,el.height/2);r=.218*Math.min(w,h);color=m==='warm'?'#cd7848':m==='night'?'#4cbfff':'#1b7ef3'},draw(t,f,m){
 c.clearRect(-r*3,-r*3,6*r,6*r);c.save()
 c.scale(m.zoom,m.zoom)
 c.rotate(m.angle);c.scale(1+.16*m.speed-.035*m.down,1-.1*m.speed-.035*m.down);c.rotate(-m.angle)
 c.strokeStyle=color;c.globalAlpha=.47;c.lineWidth=.65/m.zoom
 for(let i=0;i<96;i++){
  const u=(i-47.5)/48;c.beginPath()
  for(let j=0;j<=200;j++){let a=j*Math.PI/100,s=r*Math.sqrt(1-u*u)*(1+.12*Math.sin(3*a+t+u*5))
   c.lineTo(s*Math.sin(a),u*r*.91+s*(Math.cos(a)*.48+.15*Math.sin(a*3+t+u*4)))}
  c.stroke()
 }
 c.beginPath();c.arc(0,0,r*1.12,0,TAU);c.clip()
 if(m.hover>0||m.charge>0){
  const X=r*(m.charge>0?m.lx:m.px),Y=-r*(m.charge>0?m.ly:m.py)
  const halo=c.createRadialGradient(X,Y,0,X,Y,r*.5)
  halo.addColorStop(0,m.charge>0?'rgb('+m.tint.map(v=>Math.round(v*255)).join(',')+')':'white')
  halo.addColorStop(1,'transparent');c.fillStyle=halo;c.globalAlpha=.64*Math.max(m.charge,m.hover)
  c.fillRect(-r*2,-r*2,r*4,r*4)
 }
 if(m.wave<1){
  c.globalAlpha=(1-m.wave)*.52;c.lineWidth=1.7
  c.beginPath();c.arc(m.u*r,-m.v*r,m.wave*2*r,0,TAU);c.stroke()
 }
 c.restore()
 },free(){}}
}
const TAU=Math.PI*2,lerp=(a,b,p)=>a+(b-a)*p
// Reuse just the drawing surface. Detached pages retain no event handlers.
let sphereCache
// Compile the actual homepage surface during the database round trip, once per launch.
function rememberSphere(canvas,engine){
 const surface=sphereCache={canvas,engine,lost:false}
 canvas.addEventListener('webglcontextlost',()=>{surface.lost=true},{once:true})
}
export function prepareSky(){
 if(sphereCache||window.yunxiInitialRoute==='projects'||document.hidden)return
 try{
  if(localStorage.getItem('lastHomeScene')==='alpine')return
  const canvas=document.createElement('canvas')
  canvas.id='ball';canvas.setAttribute('aria-hidden','true')
  rememberSphere(canvas,sphere(canvas))
 }catch{} // Normal initialization can retry and negotiate a 2D fallback.
}
export function initSky(area,buttons,colors,phase=3.1){
 // Keep the eight animated strokes independent of the WebGL compositor.
 // On this WebView, new GPU stroke variants stalled the first focus change.
 let ball=area.querySelector('#ball'),layer=area.querySelector('#rays'),ctx=layer.getContext('2d',{willReadFrequently:true})
 let engine
 if(sphereCache&&!sphereCache.lost){
  ball.replaceWith(sphereCache.canvas);ball=sphereCache.canvas;engine=sphereCache.engine
 }else try{engine=sphere(ball)}catch{const n=ball.cloneNode();ball.replaceWith(n);ball=n;engine=sphere2D(n)}
 if(sphereCache?.canvas!==ball)rememberSphere(ball,engine)
 let w=0,h=0,cx=0,cy=0,r=0,px,theme,id=0,t=phase,last=0,stop=false,freeze=false,select=[],coords=[],focus=0
 const field=createField(colors),{m}=field
 const globe=bindGlobe(area,buttons,()=>{select=[];field.direct(-1);request()},request)
 const chassis=area.querySelector('.sky-body')
 let lastZoom=0
 buttons.forEach((b,i)=>b.style.setProperty('--port',colors[i][1]))
 const lines=buttons.map((b,i)=>({i,gain:.72,len:1,lane:(i*.399+.31)%1,ghost:(i*.253+.86)%1}))
 function size(){
  if(!area.isConnected||area.hidden||!area.clientWidth)return
  if(w===area.clientWidth&&h===area.clientHeight&&px===Math.min(devicePixelRatio,1.65)&&theme===document.documentElement.dataset.theme){request();return}
  w=area.clientWidth;h=area.clientHeight;px=Math.min(devicePixelRatio,1.65);theme=document.documentElement.dataset.theme
  cx=w/2;cy=h*.508;r=Math.min(w*.157,h*.262)
  globe.resize(w,h,r)
  const edge=4.5*r
  const canvas=area.querySelector('#ball')
  Object.assign(canvas.style,{width:edge+'px',height:edge+'px',left:(cx-edge/2)+'px',top:(cy-edge/2)+'px'})
  engine.size(edge,edge,px,theme)
  layer.width=w*px;layer.height=h*px;ctx.setTransform(px,0,0,px,0,0)
  area.style.setProperty('--diam',r*2+'px')
  const bw=buttons[0].offsetWidth
  coords=buttons.map((el,i)=>{
   let dir=i<4?-1:1,n=i%4,outer=n===0||n===3,dy=[-.383,-.132,.132,.383][n]*h
   const ax=(outer?.148:.042)*w +bw/2
   const x=dir<0?ax:w-ax,y=cy+dy
   el.style.left=x+'px';el.style.top=y+'px'
   const end=x-dir*(bw*.5+1)
   const start=cx+dir*r*(outer?.31:.6),sy=cy+dy*.148
   const path=new Path2D();path.moveTo(start,sy)
   const a=start+(end-start)*(outer?.65:.50),b=end-(end-start)*.48
   path.bezierCurveTo(a,sy,b,y,end,y)
   const pts=[];let len=0,prev
   for(let j=0;j<=86;j++){
    let f=j/86,v=1-f
    const xx=start*v*v*v+3*a*v*v*f+3*b*v*f*f+end*f*f*f,yy=sy+(y-sy)*f*f*(3-2*f)
    if(prev)len+=Math.hypot(xx-prev.x,yy-prev.y)
    prev={x:xx,y:yy,len};pts.push(prev)
   }
   const contact=pts.find(p=>Math.hypot(p.x-cx,p.y-cy)>=.93*r)||pts[86]
   return {path,pts,len,x:end,y,sy,start,center:x,arrival:.42*(1-contact.len/len),ux:(contact.x-cx)/r,uy:(cy-contact.y)/r}
  })
  request()
 }
 const pal={blue:['#266ef1','#10bff9','#4498f7','#ffffff'],warm:['#c56538','#f9af39','#d68d45','#fffdf2'],night:['#5184ff','#19e3ff','#6ec2ff','#cefeff']}
 function pathInk(path,col,width,alpha){ctx.globalAlpha=alpha;ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke(path)}
 function streak(b,p,scale,k,c,inbound=false){
  const s=(b.len+72)*p-4
  if(s<0||s>b.len+64)return
  let ix=b.pts.findIndex(v=>v.len>=s);if(ix===-1)ix=86
  const a=b.pts[Math.max(ix-1,0)],d=b.pts[ix],frac=Math.min(1,(s-a.len)/Math.max(.01,d.len-a.len))
  const x=lerp(a.x,d.x,frac),y=lerp(a.y,d.y,frac)
  const l=Math.min(b.len*.52,60)*scale
  ctx.setLineDash([l,1000]);ctx.lineDashOffset=inbound?-s:l-s
  const pwr=k*Math.min(1,s/26,inbound?1:(b.len+63-s)/65)
  const f=ctx.createRadialGradient(x,y,.1,x,y,l);f.addColorStop(0,c[1]);f.addColorStop(.36,c[1]+'a8');f.addColorStop(1,c[1]+'00')
  pathInk(b.path,f,9*scale,pwr*.23);pathInk(b.path,f,4*scale,pwr)
  const hi=ctx.createRadialGradient(x,y,0,x,y,l*.85);hi.addColorStop(0,'#fff');hi.addColorStop(1,'#ffffff00')
  pathInk(b.path,hi,1.5*scale,pwr)
  ctx.setLineDash([])
  if(s>b.len)return
  ctx.globalAlpha=pwr;ctx.translate(x,y);ctx.rotate(Math.atan2(d.y-a.y,d.x-a.x))
  ctx.beginPath();ctx.ellipse(inbound?2:-2,0,5*scale,1.4*scale,0,0,TAU);ctx.fillStyle='#fff';ctx.fill();ctx.setTransform(px,0,0,px,0,0)
 }
 function paint(ms){
  id=0;if(stop||!area.isConnected||!w||document.hidden||area.hidden)return
  if(!freeze&&last&&ms-last<14.7){request();return}
  const elapsed=freeze||!last?0:Math.max(0,(ms-last)/1000)
  const dt=Math.min(elapsed,.052);last=ms;t+=dt
  const a=freeze?1:1-Math.exp(-dt*9)
  const spread=globe.step(dt,freeze,elapsed)
  focus=lerp(focus,select.length?1:0,a)
  const fold=Math.min(1,spread*1.21)
  const zoom=lerp(globe.compact,1,fold*fold*(3-2*fold))
  if(lastZoom!==zoom){
   chassis.style.setProperty('--orb-scale',zoom)
   lastZoom=zoom
  }
  field.advance(globe.input,r,zoom,coords,dt,freeze)
  engine.draw(t,focus,m)
  const c=pal[theme]||pal.blue,photo=document.body.dataset.photo==='on'
  ctx.clearRect(0,0,w,h);ctx.lineCap='round'
  const R=r*zoom
  if(!freeze&&spread===0)wake(ctx,m,globe.input,cx,cy,R,t,c)
  // The eight termini and particle shell carry the motion without a rigid outline.
  lines.forEach((line,i)=>{
   const b=coords[i],hot=select.includes(i),port=m.palette[i],source=m.source===i
   const signal=m.age%1.85
   line.gain=lerp(line.gain,select.length?(hot?1:.13):.67,a);let k=line.gain
   if(spread<1){
    // A single curve fraction drives the wire tip and its button. Reversing reuses the current sample.
    const u=Math.min(1,spread*1.065),j=u*86,n=Math.min(85,Math.floor(j))
    const point=b.pts[n],next=b.pts[n+1]
    const tipX=lerp(point.x,next.x,j-n),tipY=lerp(point.y,next.y,j-n)
    const opacity=Math.min(1,Math.max(0,(spread-.12)/.73))
    if(spread>0){
     const scale=.16+.84*u
     const door=buttons[i]
     const dx=globe.input.x+tipX+(b.center-b.x)*scale-b.center
     door.style.transform='translate3d(calc(-50% + '+dx+'px),calc(-50% + '+(globe.input.y+tipY-b.y)+'px),0) scale('+scale+')'
     door.style.opacity=opacity
     const trace=new Path2D()
     trace.moveTo(b.start,b.sy)
     for(let ix=1;ix<=n;ix++)trace.lineTo(b.pts[ix].x,b.pts[ix].y)
     trace.lineTo(tipX,tipY)
     pathInk(trace,port.top,6,k*opacity*.21);pathInk(trace,port.base,1.3,k*opacity)
    }
    // Keep the eight cable ends as eight live satellites when the labels are stowed.
    const inward=Math.max(0,1-spread/.68),blend=inward*inward*(3-2*inward)
    const theta=Math.atan2(-b.uy,b.ux)+.17*Math.sin(.94*t)+.061*Math.sin(2.1*t+i)+m.turn*.55
    const distance=R*(1.19+.075*Math.cos(t*1.85+i*2.3))
    const tx=lerp(tipX,cx+distance*Math.cos(theta)-R*m.fx*.19,blend)
    const ty=lerp(tipY,cy+distance*Math.sin(theta)+R*m.fy*.19,blend)
    const size=2.65+blend*(.55+.53*Math.sin(2.5*t+i*1.61))
    const halo=ctx.createRadialGradient(tx,ty,0,tx,ty,size*3.8)
    halo.addColorStop(0,port.top+'d9');halo.addColorStop(1,port.base+'00')
    ctx.globalAlpha=.72;ctx.fillStyle=halo;ctx.fillRect(tx-4*size,ty-4*size,8*size,8*size)
    ctx.globalAlpha=.97;ctx.fillStyle=port.base;ctx.beginPath();ctx.arc(tx,ty,size,0,TAU);ctx.fill()
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(tx,ty,size*.58,0,TAU);ctx.fill()
    return
   }
   const g=ctx.createLinearGradient(b.start,b.sy,b.x,b.y)
   g.addColorStop(0,c[0]+'00')
   g.addColorStop(.23,source?port.base:c[0])
   g.addColorStop(.7,hot?port.base:c[2])
   g.addColorStop(1,port.top)
   if(photo)pathInk(b.path,theme==='night'?'#052955':'#f2fbff',5*k,k*.39)
   pathInk(b.path,g,9*k,k*.135);pathInk(b.path,g,.6+1.12*k,k)
   ctx.save()
   ctx.translate(0,(i%4>1?1:-1)*2.75*(Math.sin(t*1.46+1.25*i)*.26+1))
   pathInk(b.path,g,.65,k*.47);ctx.restore()
   if(!freeze){
    line.lane=(line.lane+dt*(105+(i%3)*14)/(b.len+72))%1
    line.ghost=(line.ghost+dt*(73+(i%4)*9)/(b.len+72))%1
    const gain=k*(hot?.4:1)
    streak(b,line.lane,1.18,Math.min(1,gain*1.29),c)
    streak(b,line.ghost,.64,gain*.78,c)
    // The selected station sends a pulse to the sphere. Only its existing relations answer.
    if(source&&signal<=.42){
     streak(b,((1-signal/.42)*b.len+4)/(b.len+72),1.32,1,[null,port.base],true)
    }else if(hot&&!source){
     const outgoing=(m.front-.046*select.indexOf(i))/.54
     if(outgoing>=0&&outgoing<=1)streak(b,outgoing,1.27,k,[null,port.base])
    }
   }
   const hit=phase=>Math.exp(-Math.pow((phase*(b.len+72)-4-b.len)/19,2))
   const answer=source?Math.exp(-signal*12):hot?hit((m.front-.046*select.indexOf(i))/.54):0
   const light=freeze?0:Math.max(hit(line.lane),hit(line.ghost)*.6,answer)
   let u=b.x,v=b.y
   ctx.globalAlpha=k*(.42+light*.57);ctx.fillStyle=port.top
   ctx.beginPath();ctx.arc(u,v,3+5*light,0,TAU);ctx.fill()
   ctx.fillStyle=port.base;ctx.globalAlpha=k;ctx.beginPath();ctx.arc(u,v,2.5+light,0,TAU);ctx.fill()
   ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(u,v,1.55+light,0,TAU);ctx.fill()
  })
  ctx.globalAlpha=1
  if(!freeze)request()
 }
 function request(){if(!id&&!stop&&area.isConnected&&!area.hidden)id=requestAnimationFrame(paint)}
 function change(){freeze=document.documentElement.dataset.motion==='off';last=0;size()}
 function visibility(){last=0;if(!document.hidden)request()}
 const obs=new ResizeObserver(size);obs.observe(area)
 document.addEventListener('theme',change);document.addEventListener('visibilitychange',visibility)
 change()
 return {globe,get phase(){return t},select(v){if(globe.open){select=v;field.direct(v[0]??-1);request()}},size,stop(){
  stop=true;globe.dispose();obs.disconnect();document.removeEventListener('theme',change)
  document.removeEventListener('visibilitychange',visibility);cancelAnimationFrame(id)
 }}
}

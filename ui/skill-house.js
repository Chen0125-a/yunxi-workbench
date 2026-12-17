// Procedural geometry only. No network, model file or executable skill is loaded.
import * as T from './three-studio.js'
export function villa(canvas,mode){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})
 if(!gl)return null
 const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-9,9,5,-5,.1,90)
 const wire=mode==='wire',blueprint=mode==='build'
 const sun=new T.DirectionalLight(0xffedd8,2.7)
 sun.position.set(-7,10,7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:1,far:38})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00038;sun.shadow.normalBias=.022
 scene.add(sun,new T.HemisphereLight(0xf0f7ff,0xa8b8d7,1.64))
 const parts=[[],[],[],[]],layers=[]
 let tier=0,seed=420
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const geo=(g,x,y,z,c,spin=0,tilt=0)=>{
  if(g.index){const raw=g;g=g.toNonIndexed();raw.dispose()}
  g.deleteAttribute('uv');g.rotateX(tilt);g.rotateY(spin);g.translate(x,y,z)
  const col=new T.Color(c),colors=[]
  for(let i=0;i<g.attributes.position.count;i++)colors.push(col.r,col.g,col.b)
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  parts[tier].push(g)
 }
 const box=(x,y,z,w,h,d,c,a)=>geo(new T.BoxGeometry(w,h,d),x,y,z,c,a)
 const ivory=0xfaf5e9,core=0xeee6d8,steel=0x263e4a,glass=0x49717b,warm=0xffbe63,cedar=0xb06135
 const rock=(x,z,s)=>{
  const g=new T.DodecahedronGeometry(1,0)
  g.scale(s,s*(.52+rnd()*.42),s*.86)
  geo(g,x,-.18,z,[0x677d85,0x829499,0x9eabaa,0x60767d][Math.floor(rnd()*4)],rnd()*4,.3)
 }
 for(let i=0;i<84;i++){
  const a=rnd()*6.28,d=4.15+rnd()*1.42
  rock(Math.cos(a)*d,Math.sin(a)*d*.71,.28+rnd()*.66)
 }
 for(let i=0;i<27;i++){
  const a=rnd()*6.28,d=6+rnd()*2.7
  rock(Math.cos(a)*d,Math.sin(a)*d*.68,.12+rnd()*.53)
 }
 box(0,.13,0,9.45,.48,6.55,0x687777)
 box(0,.43,0,9.6,.22,6.68,core)
 box(0,.58,0,8.94,.16,5.95,0xaf7d52)
 // Deck boards, cantilever pool, entrance steps and low uplights.
 for(let x=-4.4;x<4.42;x+=.21)box(x,.67,1.86,.015,.01,2.16,0x845434)
 box(-.38,.64,2.95,5.75,.32,1.82,ivory)
 box(-.38,.805,2.95,5.54,.024,1.64,0x2dbbc3)
 for(let i=0;i<31;i++)box(-2.86+5*rnd(),.822,2.25+rnd()*1.39,.07+rnd()*.32,.008,.015,0x8ce6e3)
 for(let i=0;i<4;i++)box(3.54,.63-i*.145,2.91+i*.34,1.32,.12,.5,core)
 function pine(x,z,h){
  box(x,.75,z,.105,1.5,.105,0x60422d)
  for(let i=0;i<4;i++){
   const rad=(.27-.039*i)*h
   geo(new T.ConeGeometry(rad,h*.47,8),x,.43+h*(.32+i*.16),z,[0x174c49,0x216457,0x2c7965,0x469772][i],i*.4)
  }
 }
 for(const p of [[-4.2,-2,3.9],[-4.42,-.99,3.1],[-4.31,.27,2.2],[-4.46,1.34,1.5],[4.2,-2.65,3.25],[4.36,-1.24,2.4],[4.42,-.32,1.51],[-3.4,-2.53,4.4],[2.91,-2.8,3.98]])pine(...p)
 const pane=(x,y,z,w,h,axis=false)=>{
  const slab=(u,v,d,a,b,t,c)=>axis?box(x+d,y+v,z+u,t,b,a,c):box(x+u,y+v,z+d,a,b,t,c)
  slab(0,0,0,w,h,.065,glass)
  const n=Math.ceil(w/.81),unit=w/n
  for(let i=0;i<n;i++){
   const u=-w/2+unit*(i+.5),lit=i%4!==3
   slab(u,0,.04,unit-.038,h-.06,.036,lit?0xe9924e:0x42616e)
   slab(u,.13,.065,unit-.045,h-.5,.012,lit?warm:0x567884)
   slab(u,.49,.075,unit-.045,.18,.01,lit?0xffde91:0x689098)
   slab(u-unit/2,0,.09,.046,h,.068,steel)
   if(lit)slab(u+.22,.06,.08,.055,h-.12,.02,0xeeb474)
  }
  slab(w/2,0,.09,.05,h,.06,steel)
  slab(0,.64,.1,w,.04,.06,steel)
 }
 for(let i=0;i<2;i++){
  tier=i+1
  const x=i?-.52:.28,y=1.62+i*2.12,z=i?-.54:-.2,w=i?6.2:6.66,d=i?3.1:3.4
  box(x,y,z,w,1.96,d,steel)
  pane(x,y,z+d/2,w-.14,1.89)
  pane(x+w/2,y,z,d-.16,1.89,true)
  box(x,y,z-d/2,w,1.96,.14,cedar)
  for(let j=0;j<17;j++)box(x-1.82+j*.145,y,z-d/2-.11,.055,1.96,.16,steel)
  const wall=x+(i?1.92:-2.14)
  box(wall,y,z+d/2+.14,1.86,1.96,.25,0x754227)
  for(let j=0;j<14;j++)box(wall-.88+j*.134,y,z+d/2+.31,.084,1.97,.17,cedar)
  box(x,y+.99,z+.12,w+.86,.11,d+1.08,0x6b4738)
  box(x,y+1.12,z+.12,w+.95,.23,d+1.16,ivory)
  box(x-(w/2+.19),y,z+.04,.18,2.1,d+.99,ivory)
  for(const end of [-1,1])box(x+w/2+.19,y,z+.04+end*(d/2+.32),.18,2.1,.29,ivory)
  box(x,y+.94,z+d/2+.46,w+.13,.038,.07,0xffde99)
  if(i)for(let j=0;j<9;j++)box(-3.43+j*.88,3.03,1.99,.033,.71,.04,steel)
  if(i)box(.1,3.4,1.99,7.12,.055,.059,steel)
 }
 tier=3;box(-1.33,4.98,-.86,2.06,.27,1.32,steel)
 box(-1.33,5.16,-.86,2.23,.11,1.49,ivory)
 box(-2.86,4.94,-1.3,.46,.94,.51,cedar)
 const plain=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
 const line=new T.LineBasicMaterial({color:0xd1f9ff,transparent:true,opacity:.78})
 const base=new T.MeshBasicMaterial({color:0x1f5771})
 for(const [i,list] of parts.entries()){
  const shape=T.mergeGeometries(list);list.forEach(o=>o.dispose())
  const group=new T.Group(),m=new T.Mesh(shape,wire?base:plain)
  m.castShadow=m.receiveShadow=!wire;group.add(m)
  if(wire)group.add(new T.LineSegments(new T.EdgesGeometry(shape,15),line))
  layers.push(group);scene.add(group)
 }
 // The ground is a real, low-poly water surface, shaded by the house and trees.
 const ocean=new T.PlaneGeometry(115,110,130,120)
 ocean.rotateX(-Math.PI/2)
 const attr=ocean.attributes.position
 for(let i=0;i<attr.count;i++)attr.setY(i,-.12+.055*Math.sin(attr.getX(i)*2.7+attr.getZ(i)*1.4)+rnd()*.068)
 ocean.computeVertexNormals()
 const water=new T.Mesh(ocean,new T.MeshLambertMaterial({color:wire?0x245574:0x65bdc8,flatShading:true}))
 water.receiveShadow=true;scene.add(water)
 scene.fog=new T.Fog(wire?0x4387a6:0xe2eee7,23,44)
 const ripples=new T.Group();scene.add(ripples)
 const white=new T.MeshBasicMaterial({color:0xf9ffef,transparent:true,opacity:.49})
 const paths=[]
 for(let i=0;i<220;i++){
  const x=rnd()*26-13,z=rnd()*20-11
  if(Math.abs(x)<5&&Math.abs(z)<4)continue
  const g=new T.BoxGeometry(.05+rnd()*.56,.012,.02+rnd()*.035)
  g.rotateY(.53);g.translate(x,.016,z);paths.push(g)
 }
 ripples.add(new T.Mesh(T.mergeGeometries(paths),white));paths.forEach(g=>g.dispose())
 let oldW,oldH
 function draw(t,w,h,spin,lift,film){
  if(oldW!==w||oldH!==h){renderer.setSize(w,h,false);oldW=w;oldH=h}
  const ratio=w/h,half=(Math.max(5.62,7.3/ratio)+(blueprint?.65:0))/(film?.zoom||1)
  const yaw=.53+Math.sin(t*.44)*.25+spin,ang=Math.max(.18,Math.min(1.12,.43+lift))
  const target=blueprint?2.49:1.93
  camera.top=half;camera.bottom=-half;camera.left=-half*ratio;camera.right=half*ratio
  camera.position.set(24*Math.sin(yaw)*Math.cos(ang),target+24*Math.sin(ang),24*Math.cos(yaw)*Math.cos(ang))
  camera.lookAt(0,target,0);camera.updateProjectionMatrix()
  const offset=blueprint?.44*(1-Math.cos(film?.angle??t*1.25)):0
  layers.forEach((m,i)=>m.position.y=offset*i)
  ripples.position.x=.19*Math.sin(film?.angle??t*.8);white.opacity=.44+Math.sin(film?2*film.angle:t*1.6)*.12
  renderer.render(scene,camera)
 }
 return {canvas,draw,dispose(){
  const resources=new Set()
  scene.traverse(o=>{if(o.geometry)resources.add(o.geometry);if(o.material)resources.add(o.material)})
  for(const r of resources)r.dispose()
  sun.shadow.dispose();renderer.dispose();renderer.forceContextLoss()
 }}
}

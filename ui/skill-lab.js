// Small local exercises. They never call a user tool, read a project or alter a real file.
import {icon} from './core.js'
const files=[['12-03 草图.md','01 草图.md'],['12-09 配色.md','02 配色.md'],['12-12 定稿.md','03 定稿.md']]
export function example(host,kind){
 host.hidden=false
 host.dataset.render='lab'
 const btn=(title,t)=>'<button type="button" aria-label="'+title+'">'+t+'</button>'
 const content={
  sheet:'<div class="lab-sheet lab-numbers"><header><b>镜头</b><b>时长</b><b>帧率</b><b>帧数</b></header><div><span>灯塔</span><span>5 秒</span><span>24</span><b>120</b></div><div><span>日食</span>'+btn('切换日食时长','6 秒 ⇄')+'<span>30</span><b data-frames>180</b></div><div><span>合计</span><b></b><b></b><b data-total>300</b></div></div>',
  tokens:'<div class="lab-theme"><section><b>城市漫游</b><span>已选择</span></section><div><i></i>场景配色</div>'+btn('切换配色','切换配色')+'</div>',
  batch:'<div class="lab-sheet"><header><b>原文件名</b><span></span><b>按日期编号</b></header>'+files.map(([a,b])=>'<div><span>'+a+'</span>'+icon('arrow-right',16)+'<b>'+b+'</b></div>').join('')+'</div>',
  feedback:'<div class="lab-feedback">'+btn('试试按下和松开','按住这里')+'<output aria-live="polite">松开完成，移出取消</output></div>',
  switch:'<div class="lab-sun"></div><div class="lab-ridge"></div><div class="lab-ridge near"></div>'+btn('切换日夜','切到夜晚'),
  ease:'<section><div>匀速<i></i></div><div>缓出<i></i></div>'+btn('播放速度对比','同时出发')+'</section>',
  sticky:'<div tabindex="0" aria-label="在这里向下滚动"><header>沿海慢行</header><b>海岸路线</b>'+['灯塔入口','礁石步道','观景平台','海边车站','沙滩营地','返程码头'].map((s,i)=>'<p><small>0'+(i+1)+'</small>'+s+'</p>').join('')+'</div>',
  menu:'<div class="lab-menu">'+btn('选择季节','选择季节 '+icon('chevron-down',16))+'<section>'+['春天','夏天','秋天','冬天'].map(t=>btn(t,t)).join('')+'</section></div>'
 }
 host.innerHTML='<div class="sk-lab lab-'+kind+'">'+content[kind]+'</div>'
 const el=host.firstChild,b=el.querySelector('button')
 if(kind==='sheet'){
  b.onclick=()=>{
   const seconds=el.classList.toggle('long')?8:6
   b.textContent=seconds+' 秒 ⇄'
   el.querySelector('[data-frames]').textContent=seconds*30
   el.querySelector('[data-total]').textContent=120+seconds*30
  }
 }else if(kind==='tokens'){
  b.onclick=()=>b.setAttribute('aria-pressed',String(el.classList.toggle('mint')))
 }else if(kind==='menu'){
  const wrap=b.parentElement,section=wrap.querySelector('section')
  const set=v=>{section.hidden=!v;b.setAttribute('aria-expanded',String(v))}
  set(false)
  wrap.onpointerenter=e=>{if(e.pointerType==='mouse')set(true)}
  wrap.onpointerleave=()=>{if(!section.contains(document.activeElement))set(false)}
  wrap.onfocusout=e=>{if(!wrap.contains(e.relatedTarget))set(false)}
  b.onclick=e=>set(e.detail?true:section.hidden)
  section.onclick=e=>{
   const choice=e.target.closest('button');if(!choice)return
   b.innerHTML=choice.textContent+' '+icon('chevron-down',16)
   b.focus();set(false)
  }
  wrap.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();b.focus();set(false)}}
 }else if(kind==='switch'){
  b.onclick=()=>{const on=el.classList.toggle('dusk');b.textContent=on?'切到白天':'切到夜晚';b.setAttribute('aria-pressed',String(on))}
 }else if(kind==='feedback'){
  const say=t=>el.querySelector('output').textContent=t
  b.onpointerdown=()=>say('按下中')
  b.onpointerleave=b.onpointercancel=()=>{if(el.querySelector('output').textContent==='按下中')say('已取消')}
  b.onclick=()=>say('已完成')
 }else if(kind==='ease'){
  let end=0
  const run=()=>{
   clearTimeout(end);el.classList.remove('run');void el.offsetWidth;el.classList.add('run')
   b.textContent='重新播放'
   end=setTimeout(()=>{el.classList.remove('run')},2600)
  }
  b.onclick=run
  if(document.documentElement.dataset.motion==='on')run()
  return ()=>clearTimeout(end)
 }
 return ()=>{}
}
export function wave(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true})
 if(!gl)return
 const p=gl.createProgram()
 function stage(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(p,s);gl.deleteShader(s)
 }
 stage(gl.VERTEX_SHADER,`uniform vec3 u;out vec3 color;
 void main(){
   float z=float(gl_VertexID/172)/66.0;
   float x=float(gl_VertexID%172)/85.5-1.0;
   float w=sin(x*4.7+z*4.5+u.x+u.y)*.24+cos(z*7.0-u.x*.72+x*2.9)*.17;
   gl_Position=vec4(x*(1.+.36*z),.37-.91*z+w+u.z*.25,0,1);
   gl_PointSize=1.5+z*3.7;
   color=mix(vec3(.12,.44,.96),vec3(.17,1.,.92),.5+w*1.15)*(.42+.58*z);
 }`)
 stage(gl.FRAGMENT_SHADER,`in vec3 color;out vec4 outColor;
 void main(){float d=length(gl_PointCoord-.5);outColor=vec4(color*(1.-smoothstep(.17,.5,d)),1.);}`)
 gl.linkProgram(p)
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('WebGL')
 gl.useProgram(p);const uni=gl.getUniformLocation(p,'u')
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
 return {draw(t,w,h,x,y){
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  gl.viewport(0,0,w,h);gl.clearColor(.015,.055,.16,1);gl.clear(gl.COLOR_BUFFER_BIT)
  gl.uniform3f(uni,t,x,y);gl.drawArrays(gl.POINTS,0,172*67)
 },dispose(){gl.deleteProgram(p);gl.getExtension('WEBGL_lose_context')?.loseContext()}}
}

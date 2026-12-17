// One interaction state per window. A press never takes over native focus or drag handling.
const html=document.documentElement, controls='button,[role="button"],[role="tab"],[role="menuitem"],[role="option"]'
let held=null,releaseTimer=0
function reset(){
 clearTimeout(releaseTimer)
 if(held)held.el.removeAttribute('data-press')
 held=null
}
function start(e,id){
 reset()
 const el=e.target.closest?.(controls)
 if(!el||el.matches(':disabled,[aria-disabled="true"]')||el.closest('[inert]'))return
 held={el,id,at:performance.now()}
 el.dataset.press='on'
}
function finish(id,instant=false){
 if(!held||held.id!==id)return
 if(instant||html.dataset.motion!=='on'){reset();return}
 const ms=85-(performance.now()-held.at)
 if(ms<=0)reset()
 else releaseTimer=setTimeout(reset,ms)
}
window.addEventListener('pointerdown',e=>{
 if(!e.isPrimary)return
 html.dataset.input='pointer'
 if(e.button===0)start(e,e.pointerId)
 else reset()
},true)
window.addEventListener('pointerup',e=>finish(e.pointerId),true)
window.addEventListener('pointercancel',e=>finish(e.pointerId,true),true)
window.addEventListener('pointerout',e=>{
 if(held?.id===e.pointerId&&!held.el.contains(e.relatedTarget))reset()
},true)
window.addEventListener('keydown',e=>{
 if(e.isComposing||e.repeat||['Alt','Control','Shift','Meta'].includes(e.key))return
 if(!e.target.matches?.('input,textarea,[contenteditable=true]')||['Tab','Escape'].includes(e.key))html.dataset.input='keys'
 if(e.key==='Enter'||e.key===' ')start(e,'keys')
},true)
window.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key===' ')finish('keys')},true)
for(const event of ['blur','pagehide','dragend'])window.addEventListener(event,reset)
document.addEventListener('visibilitychange',reset)

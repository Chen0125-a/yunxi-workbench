import {resolveRecord} from './resource-index.js'
// Project composition is a projection of linked records. A file or a word never establishes Skill use.
import {skillRole} from './skill-scenes.js'
import {guides} from './skill-guides.js'
export const where=r=>r?.path||r?.url||''
export const ext=s=>(String(s||'').split(/[?#]/)[0].match(/\.([a-z0-9]{1,9})$/i)?.[1]||'').toLowerCase()
export const canonicalPath=s=>String(s||'').replace(/\\/g,'/').toLowerCase()
export const mediaKind=s=>/^(png|jpeg|jpg|gif|jfif|webp|avif|bmp)$/.test(ext(s))?'图片':/^(mp4|mov|m4v|webm|mkv|avi)$/.test(ext(s))?'视频':/^(wav|mp3|ogg|aac|flac|m4a)$/.test(ext(s))?'音频':''
const language={js:'JavaScript',mjs:'JavaScript',cjs:'JavaScript',ts:'TypeScript',tsx:'TypeScript',py:'Python',html:'HTML',htm:'HTML',cs:'C#',css:'CSS',ps1:'PowerShell',cpp:'C++',glsl:'GLSL',rs:'Rust',go:'Go',java:'Java',jsx:'JavaScript',vue:'Vue'}
const named=[
 ['Three.js',/\bthree\.js\b/i],['Blender',/\bblender\b/i],['WebGL',/\bwebgl2?\b/i],['FFmpeg',/\bffmpeg\b/i],['Playwright',/\bplaywright\b/i],['Node.js',/\bnode\.js\b/i],['Python',/\bpython\b/i],['JavaScript',/\bjavascript\b/i],['TypeScript',/\btypescript\b/i],['GSAP',/\bgsap\b/i],['Remotion',/\bremotion\b/i],['WebView2',/\bwebview2\b/i],['React',/\breact\b/i],['GLSL',/\bglsl\b/i],['C#',/C#/],['PowerShell',/\bpowershell\b/i],['Vite',/\bvite\b/i],['CSS',/\bcss\b/i],['HTML',/\bhtml5?\b/i],['Canvas 2D',/canvas\s*2d/i],['SQLite',/\bsqlite\b/i]]
export const clean=s=>String(s||'').replace(/^\s*\d{1,3}[\s　.、]+/,'').trim()
const human={JavaScript:'网页逻辑与自动化脚本',Python:'处理数据或自动化制作',HTML:'网页内容与入口',CSS:'界面布局与样式','Three.js':'网页里的三维场景',Blender:'制作三维模型或动画',WebGL:'在浏览器绘制三维图形',FFmpeg:'视频、音轨的处理与导出',Playwright:'自动操作浏览器并检查结果','Node.js':'运行 JavaScript 工具脚本',WebView2:'在桌面窗口中显示网页界面',SQLite:'本地数据存储'}
export const categories={
 skill:['Skill','blocks','有明确使用记录的 AI 技能'],
 tech:['语言与工具','code','来自项目选用记录、源码后缀或步骤说明'],
 media:['图片与影音','images','项目用到的贴图、照片、声音和视频'],
 method:['制作方法','layers','制作时用到的技巧和处理方法'],
 code:['源码与模型','box','脚本、网页和可编辑工程'],
 text:['文档与文案','file-text','说明、笔记、提示词和发布文案'],
 pack:['打包文件','package','成品包、源码包和压缩文件'],
 check:['检查记录','list-checks','测试结果、对照记录和文件清单'],
 site:['资源网站','globe','项目实际使用的网站和在线工具'],
 misc:['其他资料','paperclip','其他已用资料'],
 other:['参考与备选','bookmark','参考、候选和已替换的条目，未计入已用技能'],
 archive:['项目档案','archive','项目归档的文件索引，包含未关联步骤的文件']
}
export function classify(r){
 const k=ext(where(r)),role=r.skillType||r.kind
 if(r.type==='skills')return role==='Skill'||!role&&/(?:^|[\\/])SKILL\.md$/i.test(where(r))?'skill':['技术','项目经验','设计术语'].includes(role)?'method':'tech'
 if(r.type==='url'||r.type==='resources'&&r.kind==='网站')return 'site'
 if(mediaKind(where(r)))return 'media'
 if(language[k]||/^(blend|obj|gltf|glb|fbx|stl|psd|ai|svg|svelte|unity|sh|bat|cmd|jsx|csproj)$/.test(k))return 'code'
 if(/^(zip|7z|rar|tar|gz|exe|msi)$/.test(k))return 'pack'
 if(/^(json|log|csv|sha256|xml)$/.test(k)||/检查报告|测试结果|验收报告|检测记录/.test(r.title))return 'check'
 if(['docs','prompts','idea','notes'].includes(r.type)||/^(md|txt|docx?|pdf|rtf|xlsx?|pptx?|yml)$/.test(k))return 'text'
 return 'misc'
}
export function skillName(r){
 if(classify(r)!=='skill')return ''
 return r.copyName||where(r).match(/([^\\/]+)[\\/]SKILL\.md$/i)?.[1]||(/^[a-z][a-z0-9-]{2,55}$/.test(r.id)?r.id:'')
}
export function shortSkill(r){
 const g=guides[r.id]
 return g&&g[5]===r.title?g[2]:r.title
}
export function explain(r){
 const g=guides[r.id]
 return g&&g[5]===r.title&&!r.studioEdited?g[3]:r.desc||''
}
export function resolveRef(r,db){
 const obj=resolveRecord(db,r.type,r.id)
 if(!obj)return r
 return {...r,title:obj.title||r.title,path:obj.path,url:obj.url,desc:obj.desc,kind:obj.kind,copyName:obj.copyName,skillType:r.type==='skills'?skillRole(obj):undefined,studioEdited:obj.studioEdited}
}
export function stepTools(n,refs){
 const found=new Map()
 const add=(name,why)=>{if(name&&!found.has(name))found.set(name,why)}
 for(const r of refs){
  if(r.use!=='实际使用')continue
  if(classify(r)==='tech')add(shortSkill(r),'实际使用')
  else if(r.type==='file')add(language[ext(r.path)],r.title)
 }
 for(const [name,re] of named)if(re.test(n.action||''))add(name,'步骤说明')
 return found
}
export function composition(s,db,board){
 const rows=[],tech=new Map(),visit=new Map(),sources=new Map()
 const key=r=>JSON.stringify([r.type,r.id,r.use||'候选',r.type==='prompts'?[r.version||'',r.body||'']:null])
 const from=(n,i)=>({id:n.id,label:String(i+1).padStart(2,'0')+'  '+clean(n.title)})
 function addTech(name,evidence,nodes=[],r=null){
  if(!name)return
  const o=tech.get(name)||{group:'tech',name,sub:human[name]||'步骤中提及',steps:[],evidence:[],r:null}
  if(!o.r&&r)o.r=r
  if(evidence&&!o.evidence.includes(evidence))o.evidence.push(evidence)
  for(const step of nodes)if(!o.steps.some(t=>t.id===step.id))o.steps.push(step)
  tech.set(name,o)
 }
 for(const [i,n] of (board?.nodes||[]).entries()){
  const marker=from(n,i)
  for(const ref of n.refs||[]){
   const k=key(ref)
   if(!visit.has(k))visit.set(k,[])
   if(!visit.get(k).includes(marker))visit.get(k).push(marker)
  }
  for(const [name,re] of named){
   const line=(n.action||'').split(/[。！；\n]/).find(sentence=>re.test(sentence))
   if(line)addTech(name,'步骤 '+(i+1)+' · '+line.trim(),[marker])
  }
 }
 for(const [i,ref] of s.refs.entries()){
  const r={...ref,i},steps=visit.get(key(r))||[]
  const title=r.type==='skills'?shortSkill(r):r.title
  const group=r.use!=='实际使用'?'other':classify(r)
  const sub=r.type==='skills'?explain(r):r.reason?.split('\n')[0]||r.desc||r.body
  const entry={group,r,name:title||'未命名',sub,steps,evidence:[]}
  if(group==='tech'){
   addTech(title,r.reason||'项目登记为实际使用',steps,r)
   tech.get(title).sub=sub||human[title]
  }else{
   rows.push(entry)
   if(group==='code')addTech(language[ext(r.path)],'文件 · '+r.title+'（.'+ext(r.path)+'）',steps)
  }
  if(r.path)sources.set(canonicalPath(r.path),entry)
 }
 rows.push(...tech.values())
 for(const entry of s.archiveFiles||[]){
  const a=typeof entry==='string'?{path:entry}:entry
  const linked=sources.get(canonicalPath(a.path))
  rows.push({group:'archive',r:linked?.r||{type:'file',path:a.path,title:a.title,manual:-1},name:a.title||a.path?.split(/[\\/]/).pop()||'未命名',sub:linked?.name,steps:linked?.steps||[],evidence:[]})
 }
 return rows.map((o,i)=>({...o,index:i}))
}

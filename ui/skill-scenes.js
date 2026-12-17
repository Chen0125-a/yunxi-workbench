// An entry can be useful in several scenes. Do not repurpose a record's original category.
import {trials} from './skill-proof.js'
import {guides} from './skill-guides.js'
const examples=[
 ['three','Three.js','图形库','model fx interface','house','让人直接在网页上转动模型、从不同角度看建筑。已有模型，想做交互展示时选它。','3D 三维 漫游 建楼 建房 网页模型 旋转 看房 展厅 全景'],
 ['blender','Blender','软件','model animation art','wire','从方块搭出楼体、门窗和屋檐，再调材质与灯光。还没有模型时从这里开始。','三维 建模 建楼 建房 房子 搭楼 造型 灯光 渲染 动画'],
 ['js','JavaScript','开发语言','dev interface model','menu','让网页响应点击、拖动和键盘输入。做交互原型、网页漫游时用它控制动作。','JS 编程 前端 交互 网页开发 事件'],
 ['python','Python','开发语言','dev model office','batch','把重复的操作写成脚本。比如在 Blender 里成批摆放窗户，或批量整理表格。','脚本 自动化 批量处理 建模 编程'],
 ['css','CSS','样式语言','interface dev','ease','控制页面布局、颜色和过渡。按钮抬起、菜单淡入这类变化可以直接用它完成。','网页 样式 过渡 动效 前端'],
 ['parallax','视差滚动','设计术语','interface animation','parallax','滚动页面时，近处的景物移动更快，远山移动更慢。用在长图、作品集或故事开场。','Parallax Scrolling 远近不同速 前后景 移动 滚动有层次 滚动分层 背景跟着滚 滚动立体'],
 ['sticky','吸顶导航','设计术语','interface','sticky','往下翻时，导航到达页面顶端后停在那里。适合长页面里随时切换栏目。','Sticky Navigation 固定导航 菜单一直在顶部 顶栏不动 往下滑 固定在上面 置顶 吸附'],
 ['hover','悬停菜单','设计术语','interface','menu','鼠标停在入口上就展开选项，移开再收起。需要同时保留点击和键盘打开方式。','Hover Menu 鼠标放上去 移上去经过 滑过 显示 下拉菜单 移入弹出 不用点'],
 ['webgl','WebGL','图形接口','fx model','wave','用浏览器绘制实时图形。拖动点阵改变观察角度。','粒子 光点 三维'],
 ['captions','逐词字幕','设计术语','video animation','captions','让字幕跟着说话的节奏逐个词出现。','字幕 文字'],
 ['sheet','表格公式','技术','office plan','sheet','用镜头秒数和帧率一起算出总帧数。','表格 公式'],
 ['palette','设计变量','设计术语','art interface','tokens','改动一组色彩或圆角，观察多个组件一起变化。','颜色 组件'],
 ['feedback','按钮反馈','设计术语','interface ai','feedback','观察按下、移出和释放时的状态。','交互 可用性']
]
const extras=new Map(examples.map(r=>['studio-'+r[0],r]))
const profiles={
 model:['三维建模','box','建楼 建房 场景建模 3D 三维 建筑模型 看房 室内 漫游 建筑漫游 场景建造 角色建模 人物建模 建模 房子 Blender 运镜'],
 fx:['粒子与特效','orbit','特效 粒子 光点 点阵 光带 流光 发光 光效 烟花 星空 手势'],
 video:['视频制作','video','视频 录屏 演示视频 产品演示 口播 字幕 剪辑 配音 短片 拍摄 运镜 转场 分镜 视频剪辑'],
 animation:['动画制作','aperture','动画 动画视频 片头 文字动效 动态图形 桌宠 角色 地图 动效'],
 art:['图片与绘画','palette','图片 图片设计 海报 画画 绘画 绘画制作 插画 美术 品牌 绘图 封面 生图 改图 修图 设计'],
 interface:['界面与交互','layout-template','视差滚动 吸顶导航 悬停菜单 网页 交互 界面 导航 设计术语 网站 UI 网页设计 按钮 滚动 菜单'],
 office:['文档与演示','files','办公 文档 演示文稿 PPT 幻灯片 PDF 表格 Excel 资料 笔记 报告 可视化'],
 dev:['软件开发','code','开发 软件 编程 写代码 调试 自动化 程序 测试 报错 语言 网页开发 代码'],
 plan:['项目协作','git-branch','项目管理 方案 迭代 协作 项目规划 需求 计划 复盘'],
 ai:['AI 与知识','blocks','知识库 记忆 技能管理 工作方法 AI助手 知识管理 技能维护']
}
export const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s·.…，。、！？,。!？?（）()/-]+/g,'')
export function initStudio(state){
 if(state.settings.skillStudio?.version)return false
 state.settings.skillStudio={version:1,custom:[],adjust:{},kit:[],...state.settings.skillStudio}
 for(const [key,title,role,scenes,_,desc,tags] of examples){
  const id='studio-'+key
  if(state.skills.some(r=>r.id===id||normalize(r.title)===normalize(title)))continue
  const category=profiles[scenes.split(' ')[0]][0]
  state.skills.push({id,title,kind:role==='软件'?'工具':'技术',skillType:role,desc,category,tags,source:'云汐 · 场景示例',origin:'平台内置',originNote:'内置的是选用说明和效果示例。软件与库需在实际项目中确认可用性。',shared:false,verified:false,used:false,examples:[]})
  const bucket=state.settings.shelves?.skills?.find(r=>r.name===(scenes.startsWith('model')?'图形与特效':scenes.startsWith('dev')?'开发与测试':'设计与交互'))
  if(bucket&&!bucket.items.includes(id))bucket.items.push(id)
 }
 return true
}
const groups=Object.fromEntries(Object.keys(profiles).map(id=>[id,examples.filter(row=>row[3].split(' ').includes(id)).map(row=>row[0])]))
// Names are copied literally, without the record title, instructions or source paths.
function nameFor(r,key,role,name){
 if(r.copyName?.trim())return r.copyName.trim()
 if(role!=='Skill')return name
 const file=r.path?.match(/(?:^|[\\/])([^\\/]+)[\\/]SKILL\.md$/i)?.[1]
 const literal=r.title?.match(/[（(]([a-zA-Z][\w:-]+)[）)]$/)?.[1]
 const id=(file&&!/^[\da-f-]{24,}$/i.test(file)?file:literal)
 if(!id)return name
 return id
}
export function repository(r){
 try{
  const url=new URL(r.url)
  if(url.protocol==='https:'&&['github.com','gitlab.com','gitee.com'].includes(url.hostname)){
   const parts=url.pathname.split('/').filter(Boolean)
   if(parts.length>1)return parts.slice(0,2).join('/').replace(/\.git$/,'')
  }
 }catch{}
 return ''
}
export const types=['Skill','开发语言','仓库','图形库','库与框架','软件','插件','设计术语','样式语言','图形接口','工具','技术','技能包','项目经验']
export function section(x){
 return x.role==='Skill'?'Skill':['开发语言','样式语言'].includes(x.role)?'语言':['图形库','图形接口','仓库','库与框架','框架','库'].includes(x.role)?(x.role==='仓库'?'代码仓库':'开发库与接口'):['软件','插件','工具'].includes(x.role)?'软件与插件':x.role
}
export const copyNames=xs=>[...new Set(xs.map(x=>x.handle))].join('\n')
const descriptions={three:'把三维模型放到网页里，可以旋转视角、观察细节，也能做可交互的场景。',blender:'搭出建筑和角色的立体形状，再给模型加上材质、灯光和动画。',js:'让网页响应操作。比如点一下开关，画面就从白天切到夜晚。',css:'设置网页的颜色、排版和动效。同一段移动，换一种速度变化，手感就不同。',hover:'把鼠标移到菜单上就展开，移走后收起。',python:'把重复的操作交给脚本，比如批量导出图片、在模型上排列窗户或整理表格。'}
const extraWords={
 menu:'鼠标移上去弹出菜单 鼠标移入显示选项',particles:'光点散开 拼出形状 粒子组成图案 散开重组',tree:'圣诞树 星光 点亮',beam:'线条发光 沿线移动 连线传光',
 ease:'减速停下 依次出现 缓动 先快后慢',ink:'画图 改图片 海报插画 画一张',pet:'小宠物 动画角色 角色动画',
 subtitle:'字跟着说话出现 逐字高亮 卡拉OK 字幕跟读 口播字幕',audio:'配音乐 配音 声音 音频',
 kinetic:'动画视频 文字跳出来 动态标题 片头动画',showcase:'演示视频 产品介绍 录屏',city:'镜头移动 建筑夜景',sheet:'做表格 图表 数据对比'
}
const split=s=>s.split(/\s+/).filter(Boolean)
const sceneWords=Object.fromEntries(Object.entries(profiles).map(([k,p])=>[k,split(p[2]).map(normalize)]))
const fromContext=(r,group)=>{
 const explicit=normalize([r.category,r.tags].join(' '))
 if(explicit.includes(normalize(profiles[group][0])))return true
 const text=normalize([r.category,r.tags,r.title,r.desc].filter(Boolean).join(' '))
 return sceneWords[group].some(w=>w.length>1&&text.includes(w))
}
export const skillRole=r=>r.skillType||guides[r.id]?.[4]||(r.category==='项目方法'?'项目经验':r.kind||'Skill')
export function catalogue(db){
 const prefs=db.settings.skillStudio||{},custom=prefs.custom||[]
 const entries=db.skills.map(r=>{
  const guide=Object.hasOwn(guides,r.id)&&guides[r.id],built=extras.get(r.id)
  const key=built?.[0],role=skillRole(r),original=!r.studioEdited
  const name=r.title
  const desc=original&&guide&&r.title===guide[5]?guide[3]:original&&built&&built[5]===r.desc&&descriptions[key]||r.desc||r.usage||''
  const demoTag=guide?.[1]||built?.[4]||''
  const handle=nameFor(r,key,role,name),repo=repository(r)||(key==='three'?'mrdoob/three.js':'')
  const base=key!==undefined?Object.keys(groups).filter(k=>groups[k].includes(key)):
    r.manualScenes?r.sceneIds||[]:Object.keys(profiles).filter(k=>fromContext(r,k))
  const matched=normalize([r.category,r.tags].join(' '))
  const brief=normalize([r.title,name,handle,repo,r.tags,r.category,r.kind,r.package,role,extraWords[demoTag],null].join(' '))
  const details=normalize([desc,r.desc,trials[key]?.[2]].join(' '))
  const test=trials[key], expected=guide?.[5]||built?.[1]
  const proven=test&&test[0]===handle&&r.title===expected&&role===(guide?.[4]||built?.[2])&&!r.studioEdited
  const demo=proven?test[1]||'':'', personal=!!(r.manualScenes||r.studioEdited||r.showcase||r.favorite||Object.values(prefs.adjust||{}).some(a=>a.add?.includes(r.id))||custom.some(s=>s.items?.includes(r.id)))
  return {r,id:r.id,key,name,handle,repo,desc:proven?test[2]:desc,demo,proof:proven?test[3]:'',personal,role,groups:base,brief,details,matched,method:role==='项目经验'}
 })
 const byId=new Map(entries.map(e=>[e.id,e]))
 const all=Object.entries(profiles).map(([id,[title,ic]])=>{
  const changes=prefs.adjust?.[id]||{}
  const rows=entries.filter(e=>!changes.hide?.includes(e.id)&&(e.groups.includes(id)||changes.add?.includes(e.id)))
  const order=e=>groups[id].includes(e.key)?groups[id].indexOf(e.key):100
  rows.sort((a,b)=>order(a)-order(b))
  return {id,name:changes.name||title,ic,rows,removed:!!changes.removed}
 })
 for(const s of custom){
  const ids=new Set(s.items||[])
  for(const e of entries)if(e.r.sceneIds?.includes(s.id)&&!s.hide?.includes(e.id))ids.add(e.id)
  const auto=s.manual?[]:entries.filter(x=>!x.r.manualScenes&&!ids.has(x.id)&&!s.hide?.includes(x.id)&&normalize(s.name).length>=2&&x.matched.includes(normalize(s.name)))
  all.push({...s,custom:true,ic:'layers',rows:[...[...ids].map(i=>byId.get(i)).filter(Boolean),...auto]})
 }
 const rank=new Map((prefs.order||[]).map((id,i)=>[id,i]))
 const scenes=all.filter(s=>!s.removed).sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity))
 const assigned=new Set(scenes.flatMap(s=>s.rows))
 const other=entries.filter(e=>!assigned.has(e))
 const fav={id:'fav',name:'我的收藏',ic:'star',rows:entries.filter(e=>e.r.favorite)}
 function search(q,full=false){
  const word=normalize(q).replace(/^(?:我想要|我想|我要|想要|想|帮我|怎么|如何)?(?:制作|做|实现|找|画|建)?(?:一个|一条|个|一张|一段)/,'').replace(/(?:的效果|的项目|用什么|怎么做|怎么办)$/,'')||normalize(q)
  if(!word)return []
  const terms=split(q).map(normalize).filter(Boolean)
  const close=scenes.filter(s=>normalize(s.name).includes(word)||sceneWords[s.id]?.includes(word))
  const inScene=new Set(close.flatMap(s=>s.rows))
  const candidates=full?entries:entries.filter(e=>assigned.has(e)||e.r.favorite||e.key===undefined)
  const exact=candidates.filter(e=>[e.name,e.handle,e.r.title].some(v=>normalize(v)===word))
  if(exact.length)return exact
  if(!full&&['仓库','代码仓库'].includes(word))return candidates.filter(e=>e.repo||e.role==='仓库')
  if(close.length&&!full)return [...inScene]
  return candidates.map(e=>{
   const score=e.role==='设计术语'&&e.brief.includes(word)?5:normalize(e.name).includes(word)||normalize(e.handle).includes(word)?4:e.brief.includes(word)?3:inScene.has(e)?2:e.details.includes(word)||terms.length>1&&terms.every(t=>(e.brief+' '+e.details).includes(t))?1:0
   return {e,score}
  }).filter(o=>o.score).sort((a,b)=>b.score-a.score).map(o=>o.e)
 }
 return {entries,byId,scenes,all,other,fav,search}
}
// Modify membership only. A new import still follows its category, existing explicit exclusions win.
export function place(prefs,s,x,on){
 if(s.custom){
  const row=prefs.custom.find(c=>c.id===s.id)
  const set=new Set(row.items||[])
  if(on)set.add(x.id);else set.delete(x.id)
  row.items=[...set]
  row.hide=(row.hide||[]).filter(id=>id!==x.id)
  if(!on)row.hide.push(x.id)
 }else{
  const adj=prefs.adjust[s.id]??={}
  for(const k of ['hide','add'])adj[k]=(adj[k]||[]).filter(id=>id!==x.id)
  if(!on)adj.hide.push(x.id)
  else if(!x.groups.includes(s.id))adj.add.push(x.id)
 }
}

const presets=[
 ['landscape','建模','场景建模','自然场景搭建',[
  ['锁定构图与尺度','参考图和目标画幅','从地平线、山脊和前景遮挡提取三层轮廓，选一个已知尺寸定标。画出相机和主体相对位置，未知尺寸单独标注。','带标尺的构图草图','主体轮廓与参照机位相符'],
  ['搭地形与主景','构图草图、场景单位与机位','用低面地形搭出远山和近坡，给水面、路径、主景分别命名。在固定机位输出灰模，标出穿插或遮挡错误。','分层灰模和机位图','路径连贯且不穿过地形'],
  ['补植被与气氛','确认过的灰模、植被和光照样本','用实例分近中远铺设植被，用遮罩留出主路径，按参考光向增加薄雾。固定随机种子，输出开关雾效的对照图。','可编辑场景、机位和参数表','近景不穿插，主体不被雾吞没，重开仍能复现']
 ]],
 ['character','建模','人物建模','角色从体块到试姿',[
  ['统一角色比例','角色正侧背参考与目标身高','对齐脚底、肩、胯与眼睛的高度线。按头身比拆解躯干和四肢，标注各视角互相矛盾或看不见的部分。','比例图与待确认细节','同一关节在正侧视图高度一致'],
  ['搭人物基础体块','比例图和确认过的造型','从骨盆、胸腔、头部开始搭对称体块，分开手足和衣装。用正交与四分之三视角检查轮廓，先交灰模。','分件基础模型和转面预览','比例、重心和剪影能对上参考'],
  ['整理拓扑并试姿','通过的灰模和目标动作','按肩、肘、膝的弯曲方向布线并做基础权重。测试抬臂与屈膝，标出塌陷位置，修正后以同角度复拍。','可编辑模型、试姿预览及修正记录','关节连贯，衣物无明显穿插，重开能还原姿势']
 ]],
 ['edit','视频制作','剪辑成片','项目演示短片',[
  ['排镜头与节奏','成品录屏、关键步骤和目标时长','先展示结果，再回到起点。将操作、修改前后和最终效果拆成镜头表，给每镜标素材名、入出点、时长和字幕意图。只用确有的镜头，列出缺口。','可按时间执行的分镜表','总时长与目标一致，每镜能定位到原素材'],
  ['剪辑与配音','分镜表、原片和口播','按动作点剪辑。保留鼠标操作前后的停顿，给关键变化加同步字幕。人声出现时压低配乐，避免字幕挡住界面，导出审看片。','工程和带时码的审看片','口播与画面同步，手机上字幕能读清'],
  ['检查并导出成片','审看片、目标平台尺寸与交付规格','完整播放并检查黑帧、跳切、削波和裁切。按给定画幅导出后重新打开，对比首中末帧并记录实际时长、分辨率与音轨。','成片、封面和检查记录','可播放到结尾，封面与片内效果一致，未实测处注明']
 ]],
 ['art','绘图','概念插画','氛围插画与定稿',[
  ['提炼画面方向','主题、参考图、用途与画幅','将主体、视点、留白和主光方向写成画面描述，列出三个构图草案。分别说明前中后景与明暗关系，保留文案位置。','三组构图草案','缩小后仍能读出主体与视线方向'],
  ['绘制主画面','选定的草案和配色','按选定构图与画幅绘制主画面，先稳定大色块和轮廓，再补局部材质与空气透视。记录使用的提示词与实际参数。','原尺寸主画面和生成记录','焦点清楚，主体没有被裁掉，留白可用'],
  ['优化细节与导出','主画面和修改意见','逐项核对光向、透视、边缘和重复纹理。一次只改一个区域，保留前后对照，按指定尺寸导出。','定稿与修改前后对照','放大无明显接缝，缩略图仍然层次清楚']
 ]],
 ['copy','文案','短视频口播','制作教程口播与标题',[
  ['梳理教程要点','项目流程图、实测结果与观众问题','挑出最能说明成品差异的三个节点。逐个写明当时遇到的问题、用过的指令、做过的调整和可展示证据。把复建提示词和原话分开。','教程提纲与对应镜头','每一项说法都有素材或记录支持'],
  ['撰写分镜口播','教程提纲和镜头时长','第一句直接展示成品变化。按镜头逐句写口播，解释一个关键选择和一次修正，给出每句对应的画面与预计时长。删去本机路径与私人信息。','口播稿和字幕稿','试读能在目标时长内讲完，画面能对应'],
  ['拟标题与封面文案','目标受众、成品画面和口播稿','分别从成果、制作步骤、踩坑经验拟三个标题，每个搭配一行简短封面文案。检查是否夸大完成度，推荐最贴近成片的一组。','标题与封面文字备选','用词准确，关键信息在首屏可见']
 ]],
 ['report','文档整理','教程整理','从项目记录整理图文教程',[
  ['索引原始资料','项目步骤、截图、技能条目和实测记录','按制作先后将截图和提示词对应到实际步骤，列出缺图、缺指令和未验证的部分。只读原件。','素材与步骤对照表','没有将推测写成原始记录'],
  ['编写教程草稿','步骤对照表和目标读者','为每一步写清准备材料、可复制的提示词、具体操作、修改原因与结果，插入相应截图位置。新手第一次遇到的术语用一句话解释。','独立教程草稿','读者可以从第一步开始按顺序操作'],
  ['核查发布稿','草稿与原始记录','逐项检查参数和前后版本，区分实测与待验证，去除私人路径和不宜公开的信息。只交审阅稿，不覆盖原文或对外发布。','可审阅稿与待确认项','关键步骤均能回查来源，未验证之处标明']
 ]]
]
const categories={'建筑建模':['建模','场景建模'],'参考视频拆解':['视频制作','参考拆解'],'材质与灯光':['建模','材质灯光'],'图生动画':['视频制作','图生动画'],'文档整理':['文档整理','文件归类'],'项目制作与发布 · 流程规范':['项目交付','制作与发布']}
export function scene(t){
 if(t.scene)return [t.scene,t.direction||t.domain||'通用']
 if(Object.hasOwn(categories,t.title))return categories[t.title]
 return ['其他',t.domain||'通用']
}
export function instruction(n){
 return ['请完成「'+n.title+'」。',n.goal&&'目标是'+n.goal,n.input&&'使用材料｜'+n.input,n.action,n.output&&'请交付｜'+n.output,n.accept&&'完成后检查｜'+n.accept].filter(Boolean).join('\n')
}
export function initScenes(state){
 if(state.settings.flowScenes)return false
 for(const [key,scene,direction,title,rows] of presets){
  const id='scene-240-'+key
  if(state.templates.some(t=>t.id===id||t.title===title))continue
  const nodes=rows.map(([title,input,action,output,accept],i)=>{
   const n={id:id+'-'+(i+1),title,input,action,output,accept,goal:'',status:'未开始',refs:[],checks:[],history:[],x:i*306,y:0,origin:'模板编写'}
   n.prompt=instruction(n)
   return n
  })
  const edges=nodes.slice(1).map((n,i)=>({from:nodes[i].id,to:n.id}))
  state.templates.push({id,title,scene,direction,domain:direction,builtin:true,nodes,edges,groups:[],view:{},version:1})
 }
 // Keep any authored prompts intact. Derive missing ones only from built-in
 // descriptions. An empty user-authored step stays empty.
 for(const t of state.templates)if(t.builtin||t.id==='v1-procedure'){
  for(const n of t.nodes)if(!n.prompt&&(n.action||n.goal&&n.output)){n.prompt=instruction(n);n.origin='按模板整理'}
 }
 state.settings.flowScenes=1
 return true
}
export function reusable(t){
 // An empty, unattached draft is still editable in its original template.
 const nodes=t.nodes.filter(n=>n.title!=='新步骤'||n.action||n.goal||n.output||n.input||n.accept||n.intervention||n.prompt||n.refs?.length||n.checks?.length||t.edges.some(e=>e.to===n.id||e.from===n.id))
 return {...t,nodes}
}
export function fragment(t,ids){
 const nodes=t.nodes.filter(n=>ids.has(n.id))
 if(!nodes.length)throw Error('至少勾选一个步骤')
 const edges=t.edges.filter(r=>ids.has(r.from)&&ids.has(r.to))
 const reach=new Set([nodes[0].id])
 for(const id of reach)for(const r of edges){
  if(r.from===id)reach.add(r.to)
  if(r.to===id)reach.add(r.from)
 }
 if(reach.size!==nodes.length)throw Error('所选步骤之间缺少连接，请补选中间步骤或分次拼接')
 return {...t,nodes,edges,groups:t.groups?.filter(g=>nodes.some(n=>n.groupId===g.id))||[]}
}
export function stitch(b,anchor,next,out,source){
 const roots=out.nodes.filter(n=>!out.edges.some(r=>r.to===n.id))
 const leaves=out.nodes.filter(n=>!out.edges.some(r=>r.from===n.id))
 if(!roots.length||!leaves.length)throw Error('模板缺少起点或终点')
 const x0=Math.min(...out.nodes.map(n=>n.x)),y0=Math.min(...out.nodes.map(n=>n.y))
 const x=(anchor?anchor.x+306:0)-x0
 let y=(anchor?anchor.y:0)-y0
 while(out.nodes.some(n=>b.nodes.some(o=>Math.abs(o.x-(n.x+x))<250&&Math.abs(o.y-(n.y+y))<162)))y+=202
 for(const n of out.nodes){
  n.x+=x;n.y+=y;n.branch??=source.title
  n.fromTemplate={id:source.id,title:source.title,version:source.version||1}
 }
 if(next)b.edges=b.edges.filter(edge=>edge.from!==anchor.id||edge.to!==next.id)
 if(anchor)for(const n of roots)b.edges.push({from:anchor.id,to:n.id})
 if(next)for(const n of leaves)b.edges.push({from:n.id,to:next.id})
 b.edges.push(...out.edges);b.groups.push(...out.groups)
 b.nodes.splice(next?b.nodes.indexOf(next):b.nodes.length,0,...out.nodes)
 if(b.sections){
  const s=next&&b.sections.find(s=>s.nodeIds.includes(next.id))
  const ids=out.nodes.map(n=>n.id)
  if(s){
   const pos=s.nodeIds.indexOf(next.id)
   if(s.refSets)s.refSets=Object.fromEntries(Object.entries(s.refSets).map(([i,v])=>[+i>=pos?+i+ids.length:i,v]))
   s.nodeIds.splice(pos,0,...ids)
  }else b.sections.push({id:'tpl-'+ids[0],title:source.title,nodeIds:ids})
 }
 ;(b.sources??=[]).push({templateId:source.id,version:source.version||1,title:source.title,nodeIds:out.nodes.map(n=>n.id)})
 if(!b.templateId){b.templateId=source.id;b.templateTitle=source.title;b.templateVersion=source.version}
}

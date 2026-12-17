// This file is loaded by the optional QA host only, in a fresh temporary profile.
const {db,go,meta,flush,save,rpc}=await import('./core.js')
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const $=s=>document.querySelector(s)
for(let i=0;i<100&&!document.body.dataset.page;i++)await wait(90)
if(!meta.root?.includes('yunxi-atlas-public-')||db.projects.length||db.flows.length||db.docs.length||db.resources.length||db.prompts.length!==4)throw Error('Use a new QA directory')
const shots=[]
async function shot(k){
 await wait(740)
 if(/Administrator|wxid_|[a-z]:[\\/]/i.test(document.body.innerText))throw Error('Unexpected path on '+k)
 await qaShot(k);shots.push(k)
}
await shot('home')
go('prompts');await shot('prompts')
$('[data-customize]').click();await shot('sidebar');$('dialog[open]').close()
go('skills');await wait(1350);await shot('skills')
const demo=$('[data-render]')?.dataset.render
// Exercise the normal desktop import with synthetic sample.html from tests/desktop.ps1.
const examples=[
 ['界面设计','色彩工坊','把两种颜色放到一起，检查正文和背景是否容易分辨。'],
 ['界面设计','字体试衣间','输入一段文案，比较不同字号、字重和行距的阅读效果。'],
 ['界面设计','方寸图标','按关键词找线性图标，调整粗细和颜色后导出 SVG。'],
 ['界面设计','版式灵感','对照桌面和手机上的页面，寻找导航和卡片布局的参考。'],
 ['视频制作','镜头手册','对比推镜、跟拍和环绕镜头，选择适合开场的运镜方式。'],
 ['视频制作','配乐索引','按节奏和情绪试听配乐，记录适合每段画面的曲目。'],
 ['视频制作','分镜画板','把镜头草图排成时间线，导出给团队讨论的分镜表。'],
 ['视频制作','对白工坊','整理对白时间码，检查字幕和声音能否对得上。'],
 ['开发工具','布局实验室','调整网格列宽和间距，同时查看布局效果与 CSS 代码。'],
 ['开发工具','数据查看器','把多层 JSON 展开成树形结构，快速找到需要的字段。'],
 ['开发工具','接口笔记','收集接口参数和返回示例，方便编写页面时对照。'],
 ['开发工具','图片压缩台','左右拖动看压缩前后的细节，选出清晰又小的图片。']
]
db.resources.push(...examples.map(([category,title,desc],i)=>({id:'tool-'+i,title,category,desc,kind:'网站',favorite:i===1||i===4,url:'https://tool'+i+'.example/',created:Date.now()-i})))
save();await flush()
const {matched}=await rpc('importSiteIcons',{path:meta.root+'/sample.html'})
if(matched!==examples.length)throw Error('Unexpected icon count')
go('resources',{web:true});await shot('websites')
if(document.querySelectorAll('.ws-section').length!==3||!$('.ws-mark.has-icon')||$('.li-filters select'))throw Error('Check site groups, favicons and filters')
$('.ws-section header button').click();await wait(310)
if(document.querySelectorAll('.ws-card').length!==4||!$('.ws-purpose').textContent)throw Error('Check site purpose')
go('flows');await shot('templates')
const sample=[
 ['海边书店的清晨','构思','用 30 秒讲述一家海边书店开门前的故事。'],
 ['确定叙事节奏','制作','沿着潮声、脚步声和翻书声，分成三幕。'],
 ['画出三个分镜','制作','从远景海岸切到门铃，再到书页特写。'],
 ['整理旁白与环境声','制作','保留开门声，在旁白间隙让潮声透进来。'],
 ['合成第一版短片','制作','将分镜、声音和字幕对齐到时间线。'],
 ['调整片头节奏','优化','缩短空镜，保留片尾的翻书声。'],
 ['导出与复看','交付','核对时长，导出竖屏预览版。']
]
const project={id:'bookstore',title:'海边书店',status:'进行中',versions:[],refs:[],updated:Date.now()}
const nodes=sample.map(([title,topic,action],i)=>({id:'task-'+i,title,topic,action,goal:action,output:action,prompt:action,status:i<5?'通过':i===5?'进行中':'未开始',refs:[],checks:[],history:[],x:[0,295,590,590,885,1180,1475][i],y:i===2?-115:i===3?115:0}))
const edges=[[0,1],[1,2],[1,3],[2,4],[3,4],[4,5],[5,6]].map(([a,b])=>({from:nodes[a].id,to:nodes[b].id}))
const flow={id:'book-flow',title:'海边书店的清晨',projectId:project.id,domain:'视频制作',nodes,edges,groups:[],view:{},updated:Date.now(),version:1}
db.projects.push(project);db.flows.push(flow);await flush()
go('flows',{id:flow.id});await wait(490);$('[data-act=fit]').click();await shot('canvas')
if(!$('.wf-world'))throw Error('Missing canvas')
return {shots,templates:db.templates.length,skills:db.skills.length,demo,errors:qaErrors}

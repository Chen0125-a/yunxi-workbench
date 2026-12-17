// This file is loaded by the optional QA host only, in a fresh temporary profile.
const {db,go,meta,flush}=await import('./core.js')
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

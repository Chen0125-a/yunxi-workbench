'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const dir=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'yx-review-')),ws=path.join(dir,'交付测试')
process.env.YUNXI_TEST_ROOT=dir
fs.mkdirSync(ws)
const store=require('../server/storage.cjs'),{catalogue}=require('../ui/skill-scenes.js')
const {instructions,handoff,release}=require('../ui/platform.js')
function line(file,input,args=[]){
 const res=spawnSync(process.execPath,[path.resolve(__dirname,'../server/'+file+'.cjs'),...args],{
  input:input.map(m=>JSON.stringify(m)).join('\n')+'\n',windowsHide:true,encoding:'utf8',maxBuffer:5e6})
 assert.equal(res.status,0,res.stderr)
 return res.stdout.trim().split('\n').map(s=>JSON.parse(s))
}
function ui(op,args={}){
 const [response]=line('bridge',[{id:1,op,args}])
 if(response.error)throw Error(response.error)
 return response.result
}
function call(name,args,admin=true){
 const [first,msg]=line('mcp',[
  {id:1,jsonrpc:'2.0',method:'initialize',params:{protocolVersion:'2025-11-25'}},
  {id:2,jsonrpc:'2.0',method:'tools/call',params:{name,arguments:args}}],admin?['--manage']:[])
 assert.equal(first.result.serverInfo.version,release)
 assert.equal(first.result.instructions,instructions(admin))
 if(msg.error)throw Error(msg.error.message)
 if(msg.result.isError)throw Error(msg.result.content[0].text)
 return JSON.parse(msg.result.content[0].text)
}
const current=()=>ui('load'),status=()=>ui('mcpStatus')
const approve=(...ids)=>ui('review',{ids,rev:current().rev,approve:true})
const reject=id=>ui('review',{id,rev:current().rev,approve:false})
const undo=token=>ui('review',{undo:token||status().undo.id,rev:current().rev})
const save=fn=>{const {state,rev}=current();fn(state);ui('save',{state,rev})}
const propose=(type,patch,targetId)=>call('propose_record',{type,patch,targetId,reason:'回归测试'}).id
const prepare=a=>call('prepare_project',a)
const seed={settings:{skillStudio:{version:1,custom:[{id:'custom',name:'项目初检',manual:true,items:[]}],adjust:{},kit:[]}},notes:[{id:'old',title:'原便签',body:'保留正文'}],
 skills:[{id:'private',title:'私有资料不外传',shared:false}],flows:[],templates:[],docs:[],projects:[],prompts:[],recent:[],resources:[]}
ui('save',{state:seed,rev:current().rev})
assert.throws(()=>prepare({title:'项目'}),/尚未允许/)
ui('mcpAccess',{manage:true})
assert.throws(()=>call('prepare_project',{},false),/未开放/)
assert.throws(()=>call('review',{}),/未开放/)
for(const role of ['reader','manager']){
 const db=store.createDB(role)
 for(const sql of ['SELECT * FROM review_undo','DELETE FROM review_undo'])assert.throws(()=>db.prepare(sql).all())
 db.close()
}
const title='回归演示',empty=prepare({title})
assert(!empty.ready&&empty.missing.includes('workflow')&&empty.scenes.includes('项目初检'))
assert(!JSON.stringify(empty).includes('私有资料不外传'))
const patch=require('./delivery-fixture.cjs')(ws)
delete patch.archiveFiles
delete patch.workflow.summary
delete patch.workflow.title
const pic=patch.output
patch.fileRefs=[{path:pic,reason:'构图参考',use:'实际使用'}]
patch.workflow.newSkills=[{title:'图像核验',skillType:'Skill',copyName:'check-image',origin:'自主沉淀',desc:'对照边缘',usage:'核对画面',avoid:'不做缩略图对照',source:'项目复核',scenes:['图片与绘画','项目初检'],showcasePath:pic}]
for(const n of patch.workflow.steps)n.links=['file:1','skill:1']
let broken=structuredClone(patch);delete broken.workflow.steps[0].prompt
const miss=prepare({title,patch:broken});assert(!miss.ready&&miss.missing.includes('workflow.steps[0].prompt'))
broken=structuredClone(patch);broken.workflow.newSkills[0].scenes=['不存在的场景']
assert.match(prepare({title,patch:broken}).errors.join(''),/使用场景/)
const draft=prepare({title,patch})
assert(draft.ready,JSON.stringify(draft.errors))
assert.equal(draft.proposal.patch.cover,pic);assert.equal(draft.proposal.patch.fileRefs[0].title,path.basename(pic))
assert.equal(draft.proposal.patch.workflow.title,patch.checkpoint.title)
assert(draft.proposal.patch.archiveFiles.includes(pic)&&draft.proposal.patch.archiveFiles.length===2)
assert.equal(status().pending.length,0);assert.deepEqual(current().state,seed)
console.log('PASS dry run, auth, private, missing fields, scenes and autofill',draft.filled.join(' '))
const project=call('propose_record',draft.proposal).id
const note=propose('notes',{body:'审批更改'},'old'),bad=propose('docs',{title:'已丢失',path:path.join(ws,'absent.md')})
const index=ui('mcpStatus',{compact:true})
assert(index.pending.every(r=>!r.patch&&r.summary.valid))
assert.deepEqual(ui('mcpStatus',{detailId:project}).patch,draft.proposal.patch)
assert.throws(()=>approve(project,note,bad),/已丢失/)
assert.deepEqual(current().state,seed);assert(!status().undo);assert.equal(status().pending.length,3)
reject(bad)
assert.throws(()=>approve(note,note))
const rev=current().rev,{state:first}=approve(project,note)
assert.equal(current().rev,rev+1);assert.equal(first.projects.length,1);assert.equal(first.flows.length,1)
const p=first.projects[0],b=first.flows[0],card=first.skills[0]
assert.equal(card.kind,'Skill');assert(!card.shared)
assert.deepEqual(card.showcase,{mode:'file',path:pic})
const cat=catalogue(first)
assert.equal(cat.byId.get(card.id).handle,'check-image')
assert.equal(cat.scenes.filter(s=>s.rows.some(x=>x.id===card.id)).length,2)
assert.equal(call('search_skills',{query:'图像核验'}).total,0)
assert(!JSON.stringify(call('search_records',{type:'flows',query:b.id})).includes('图像核验'))
assert.equal(prepare({title}).matches[0].id,p.id)
assert.equal(prepare({targetId:p.id}).current.workflows[0].nodes[1].id,b.nodes[1].id)
assert(handoff(p).includes(p.id))
assert.equal(status().undo.count,2)
const token=status().undo.id
assert.throws(()=>undo('stale'))
save(state=>{state.notes.push({id:'later',title:'后写的内容',refs:[{type:'skills',id:card.id}]})})
assert.throws(()=>undo(),/引用/)
assert.equal(current().state.projects.length,1)
save(state=>{state.notes.at(-1).refs=[];state.flows[0].view={z:1.6,x:50}})
const result=undo()
assert.equal(result.state.notes.at(-1).id,'later')
assert.equal(result.state.notes[0].body,'保留正文');assert.equal(result.state.projects.length,0)
assert.equal(result.state.flows.length,0);assert.deepEqual(result.state.skills,seed.skills)
assert.equal(status().pending.length,2);assert(!status().undo);assert.throws(()=>undo(token))
console.log('PASS atomic failure, rollback, one revision, restart, dependencies, undo, preserved later edit and requeue')
approve(project,note)
const p2=current().state.projects[0],b2=current().state.flows[0],parent=b2.nodes[1].id
const patch2=structuredClone(patch);delete patch2.workflow.newSkills
patch2.workflow.startAfter=parent
patch2.checkpoint.title='下一版';for(const n of patch2.workflow.steps)n.links=['file:1']
const change=prepare({targetId:p2.id,patch:patch2})
assert(change.ready&&change.proposal.targetId===p2.id)
assert.deepEqual(change.proposal.patch.workflow.newSkills,[])
const update=call('propose_record',change.proposal).id
save(s=>{s.flows[0].nodes[0].action+='后来修改'})
assert.throws(()=>approve(update),/变化/)
assert.throws(()=>undo(),/保留新内容/)
reject(update)
save(s=>{s.flows[0].view={spots:{[parent]:{x:12,y:46}}}})
const second=call('propose_record',change.proposal).id,prior=current().state
approve(second)
const last=current().state
assert.equal(last.flows.length,1);assert.equal(last.flows[0].nodes.length,4)
assert.equal(last.flows[0].view.spots[parent].x,12)
assert.equal(last.projects[0].versions.length,2)
const timeline=prepare({targetId:p2.id}).current.workflows[0].milestones
assert.deepEqual(timeline.map(v=>v.ends),[[parent],[last.flows[0].nodes[3].id]])
assert.deepEqual(timeline.map(v=>v.versionId),last.projects[0].versions.map(v=>v.id).reverse())
assert(last.flows[0].edges.some(e=>e.from===parent&&e.to===last.flows[0].nodes[2].id))
undo();assert.deepEqual(current().state,prior)
reject(second)
const a=propose('notes',{body:'一'},'old'),z=propose('notes',{body:'二'},'old')
assert.throws(()=>approve(a,z),/分别核对/)
assert.equal(status().pending.length,2)
assert.equal(ui('mcpStatus',{countOnly:true}).count,2)
const invalid=propose('skills',{title:'错误文件',desc:'不存在的演示',showcasePath:path.join(ws,'missing.mp4'),scenes:['视频制作'],skillType:'插件'})
assert.throws(()=>approve(invalid))
assert.deepEqual(current().state,prior)
ui('mcpAccess',{manage:false})
assert.throws(()=>prepare({title}),/尚未允许/)
console.log('PASS version append, graph conflict, protected layout, restored version, same-target batch refusal, invalid demo, access revoked')

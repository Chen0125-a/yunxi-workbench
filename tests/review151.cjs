'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const dir=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'yx-review-')),ws=path.join(dir,'交付测试')
process.env.YUNXI_TEST_ROOT=dir
fs.mkdirSync(ws)
const store=require('../server/storage.cjs')
const {release,instructions}=require('../ui/platform.js')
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
const {isDeepStrictEqual:eq}=require('node:util')
const patch=require('./delivery-fixture.cjs')(ws),gone=path.join(ws,'参考图'+path.extname(patch.output))
const add=(label,file,use)=>({title:label,path:file,use,reason:'用于第一步对照构图'})
patch.title='画面检查';patch.checkpoint.title='初版'
patch.fileRefs=[add('参考图',gone,'参考'),add('实际成品',patch.output,'实际使用')]
patch.workflow.steps[0].links=['file:1'];patch.workflow.steps[1].links=['file:2']
const request={type:'projects',patch,reason:'首次归档'},send=()=>call('propose_record',request)
const p=send(),note=propose('notes',{title:'要点',body:'保留参考说明'})
const preview=(ids,fixes=[])=>ui('reviewPreview',{ids,rev:current().rev,fixes})
const commit=(ids,fixes=[])=>ui('review',{ids,rev:current().rev,approve:true,fixes})
const keep={id:p.id,path:gone,keep:true}
const initial=current(),queue=status()
assert.throws(()=>approve(p.id,note),/不存在/)
assert.deepEqual(current(),initial);assert.deepEqual(status(),queue)
assert.throws(()=>call('reviewPreview',{ids:[p.id]}),/未开放/)
const scan=preview([p.id,note])
assert.equal(scan.issues.length,1)
assert.equal(scan.issues[0].optional,true)
assert.equal(scan.issues[0].path,gone)
assert.deepEqual(current(),initial);assert.deepEqual(status(),queue)
const again=send()
assert(again.reused&&again.id===p.id&&!again.applied)
assert.equal(status().pending.length,2)
assert.equal(prepare({title:patch.title}).pending[0].id,p.id)
assert.throws(()=>propose('projects',{...patch,design:'另一个项目'}),/待审/)
assert.throws(()=>commit([p.id],[{...keep,path:patch.output}]))
assert.throws(()=>commit([p.id],[{...keep,id:note}]))
assert.throws(()=>commit([p.id],[{...keep,keep:false,to:patch.output}]))
const {state}=commit([p.id,note],[keep])
assert.equal(status().pending.length,0)
const row=state.projects[0],flow=state.flows[0],ref=row.refs[0]
assert.equal(ref.path,'');assert.equal(ref.pendingPath,gone);assert.equal(ref.title,'参考图')
assert.deepEqual(flow.nodes[0].refs[0],ref)
assert.equal(flow.nodes[1].refs[0].path,patch.output)
assert.equal(row.versions[0].snapshot.refs[0].pendingPath,gone)
assert.throws(send,/已有|同名|已存在/)
assert.throws(()=>propose('projects',Object.fromEntries(Object.entries(patch).reverse()),row.id),/已入库/)
assert.throws(()=>ui('checkReference',{project:row.id,ref:ref.id,path:patch.output,rev:current().rev}),/已关联/)
assert.throws(()=>ui('checkReference',{project:row.id,ref:ref.id,path:gone,rev:current().rev}),/不存在/)
assert.equal(status().undo.count,2);undo()
assert(eq(current().state,initial.state))
assert.deepEqual(ui('mcpStatus',{detailId:p.id}).patch,patch)
console.log('PASS preview is read-only, duplicate receipt, explicit missing reference, stable step links and undo')
const moved=path.join(ws,'找回的参考图'+path.extname(patch.output));fs.copyFileSync(patch.output,moved)
const relink={id:p.id,path:gone,to:moved}
assert.deepEqual(preview([p.id],[relink]).issues,[])
const restored=commit([p.id],[relink]).state
assert.equal(restored.projects[0].refs[0].path,moved)
assert.equal(restored.flows[0].nodes[0].refs[0].path,moved)
undo()
assert.equal(ui('mcpStatus',{detailId:p.id}).patch.fileRefs[0].path,gone)
fs.copyFileSync(moved,gone);assert.throws(()=>commit([p.id],[keep]),/变化|重新/)
const planned=preview([p.id]);assert.deepEqual(planned.issues,[])
fs.unlinkSync(gone)
assert.throws(()=>commit([p.id]),/不存在/)
reject(p.id)
const blocked=structuredClone(patch)
blocked.checkpoint.evidence.push(gone)
const required=propose('projects',blocked)
const res=preview([required,note]);assert.equal(res.issues.length,1);assert.equal(res.issues[0].optional,false)
assert.throws(()=>commit([required,note],[{id:required,path:gone,keep:true}]))
assert.equal(status().pending.length,2);approve(note)
assert.equal(status().pending.length,1);undo()
const retry=commit([required],[{id:required,path:gone,to:moved}]).state.projects[0]
assert.equal(retry.versions[0].evidence.at(-1).path,moved)
assert.equal(retry.refs[0].path,moved);undo();reject(required)
console.log('PASS relink all declarations in a proposal, cancel, file race, critical file protection and explicit subset')
const denied=structuredClone(patch);denied.fileRefs[0].path=path.join(dir,'数据','missing.webp')
const bad=propose('projects',denied)
assert(!preview([bad]).issues[0].optional)
assert.throws(()=>commit([bad],[{id:bad,path:denied.fileRefs[0].path,keep:true}]))
reject(bad)
const t=structuredClone(patch);t.fileRefs[0].use='实际使用'
const used=propose('projects',t)
assert(!preview([used]).issues[0].optional)
assert.throws(()=>commit([used],[{id:used,path:gone,keep:true}]))
assert.throws(()=>commit([used],[{id:used,path:gone,to:patch.archiveFiles[0]}]))
fs.writeFileSync(gone,'not a valid image')
assert(!preview([used]).issues[0].optional)
assert.throws(()=>commit([used],[{id:used,path:gone,keep:true}]))
reject(used)
const doc=propose('docs',{path:path.join(ws,'不可用.pdf'),title:'资料'})
assert(!preview([doc]).issues[0].optional)
assert.throws(()=>commit([doc],[{id:doc,path:path.join(ws,'不可用.pdf'),keep:true}]))
assert.deepEqual(current().state,initial.state);assert.equal(status().pending.length,2)
console.log('PASS protected paths, mismatched content, actual-use files and missing documents remain required')

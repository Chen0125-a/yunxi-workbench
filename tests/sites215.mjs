// Run with Node 24+. Only synthetic records in a new temporary data directory.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {deflateSync,crc32} from 'node:zlib'
import {createRequire} from 'node:module'
import {spawnSync} from 'node:child_process'
import {resourceFolders,siteHost,siteKey,folderIndex,refile} from '../ui/resource-folders.js'
import {makeDraft,saveDraft} from '../ui/rail-model.js'
import {summarize} from '../ui/review-text.js'
import {recycle,recover} from '../ui/resource-index.js'
const require=createRequire(import.meta.url)
const root=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'yunxi-web-'))
process.env.YUNXI_TEST_ROOT=root
const {saveIcons,loadIcons,cachePath,parseIcons}=require('../server/site-icons.cjs')
const store=require('../server/storage.cjs'),recovery=require('../server/recovery.cjs')
const {apply,validate}=require('../server/records.cjs')
const site=(id,category)=>({id,category,title:'图册 '+id,kind:'网站',url:'https://'+id+'.example/guide',desc:'对照字体和背景的颜色，选择清楚的配色。'})
const one=site('one','设计'),two=site('two','设计'),three=site('three','开发'),photo={id:'photo',kind:'素材',title:'配色',category:'示例'}
const state={
 resources:[one,two,three,photo],docs:[],prompts:[],skills:[],projects:[],notes:[],flows:[],templates:[],
 settings:{shelves:{resources:[{name:'网站与工具',items:['one']},{name:'样式',items:['photo','two']}]},
 sidebarViews:{docs:[{id:'全部文档',name:'文档'}],flows:[{id:'项目',name:'在做'}],sites:[{id:'star',name:'重点'}]},
 resourceTrash:[{record:site('old','设计'),group:'设计',at:1},{record:{id:'gone',kind:'素材'},group:'设计',at:1}],
 promptTrash:[{record:{id:'p',title:'偏好'},at:2}],promptScenes:['产品'],promptRecent:['card'],promptCategories:['学习'],templateGroups:['沟通']}
}
const snap=structuredClone(state)
assert.deepEqual(resourceFolders(state),{resources:[{name:'样式',items:['photo']}],
 sites:[{name:'设计',items:['one']},{name:'样式',items:['two']},{name:'开发',items:['three']}]})
assert.deepEqual(state,snap)
assert.equal(siteHost('https://EXAMPLE.ORG:8443/help'),'example.org:8443')
assert.equal(siteKey('https://EXAMPLE.ORG:443/'),'https://example.org/')
assert.notEqual(siteKey('https://example.org/v1/'),siteKey('https://example.org/v1'))
assert.notEqual(siteKey('https://example.org/a?b#one'),siteKey('https://example.org/a?b#two'))
const named=new URL('https://user.example/'),login=new URL('https://test.invalid/')
named.username='demo';login.username='demo';login.password='demo'
for(const bad of ['','file:///example','data:text/plain,a','javascript:void(0)','http:foo',login.href, 'https:///example.org','https://example.org\\bad'])assert.equal(siteKey(bad),'')
const before=structuredClone(state.settings)
state.settings.shelves=refile(state,'resources',[{name:'插图',items:['photo']}])
assert.deepEqual(state.settings.shelves.sites,[{name:'样式',items:['two']}])
assert.equal(folderIndex(state).get('one'),'设计')
assert.equal(folderIndex(state).get('photo'),'插图')
state.settings=before
const draft=makeDraft(state,'sites'),[groups]=draft.sections
draft.edit(groups,groups.items[0],'界面示例')
draft.erase(groups,groups.items[2])
const no=()=>{}
await assert.rejects(saveDraft(state,draft,no,no,async()=>{throw Error('full')}),/保存失败/)
assert.deepEqual(state,snap)
await saveDraft(state,draft,no,no,no)
assert.equal(folderIndex(state).get('one'),'界面示例')
assert.equal(folderIndex(state).get('photo'),'样式')
assert.equal(folderIndex(state).has('three'),false)
assert.deepEqual(state.settings.shelves.siteLoose,['three'])
assert.deepEqual(state.settings.resourceTrash.map(t=>t.group),['界面示例','设计'])
assert.deepEqual(state.resources,snap.resources)
function assign(type,ids,name){
 const prev=state.settings.shelves,list=structuredClone(resourceFolders(state)[type])
 for(const g of list)g.items=g.items.filter(id=>!ids.includes(id))
 if(name)list.find(g=>g.name===name).items.push(...ids)
 state.settings.shelves=refile(state,type,list)
 return ()=>{state.settings.shelves=prev}
}
const beforeBin=structuredClone(state)
recycle(state,one,folderIndex(state).get('one'),assign)()
assert.deepEqual(state,beforeBin)
recycle(state,one,folderIndex(state).get('one'),assign)
assert.ok(!state.settings.shelves.siteLoose.includes(one.id))
recover(state,one,assign)
assert.equal(folderIndex(state).get(one.id),'界面示例')
const many={resources:Array.from({length:10000},(_,i)=>site('entry'+i,'组'+i%50)),settings:{}}
const clock=performance.now()
assert.equal(resourceFolders(many).sites.length,50)
assert.equal(folderIndex(many).size,10000)
assert.equal(resourceFolders(many),resourceFolders(many))
console.log('PASS mixed shelves, source vs personal category, reversible rename, delete, trash and undo. Index 10,000 in',Math.round(performance.now()-clock),'ms')
function chunk(kind,data){
 const buf=Buffer.alloc(data.length+12)
 buf.writeUInt32BE(data.length);buf.write(kind,4);data.copy(buf,8)
 buf.writeUInt32BE(crc32(buf.subarray(4,-4)),buf.length-4)
 return buf
}
const pixel=(width=1)=>Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
 chunk('IHDR',Buffer.from([0,0,width>>8,width&255,0,0,0,1,8,6,0,0,0])),chunk('IDAT',deflateSync(Buffer.from([0,10,61,200,255]))),chunk('IEND',Buffer.alloc(0))]).toString('base64')
const html='<!DOCTYPE NETSCAPE-Bookmark-file-1>\n'
const tag=(url,data)=>'<DT><A HREF="'+url+'" ICON="data:image/png;base64,'+data+'">收藏</A>\n'
const file=path.join(root,'bookmarks.html')
const icon=pixel(),corrupt=icon.slice(0,40)+'AACA'+icon.slice(44)
fs.writeFileSync(file,html+tag(one.url,icon)+tag(two.url,icon)+tag(login.href,icon)+tag('file:///not-web',icon)+tag(three.url,corrupt)+tag('https://size.example',pixel(300))+'<SCRIPT>throw new Error()</SCRIPT>')
assert.throws(()=>parseIcons('<a>'),/HTML/)
assert.throws(()=>loadIcons(root,new Array(257)),/256/)
assert.deepEqual(saveIcons(root,file,['one.example']),{found:2,matched:1,updated:1})
assert.equal(saveIcons(root,file,['one.example']).updated,0)
assert.deepEqual(loadIcons(root,['one.example','two.example','one.example']),[['one.example',icon]])
assert.ok(!fs.readFileSync(cachePath(root),'utf8').includes('example'))
console.log('PASS offline icon import, domain restriction, PNG size and CRC checks, repeated import and local read')
function mcpFind(query){
 const input=[
  {id:1,method:'initialize',params:{protocolVersion:'2025-11-25'}},
  {id:2,method:'tools/call',params:{name:'search_records',arguments:{type:'resources',query,limit:20}}}
 ].map(body=>JSON.stringify({jsonrpc:'2.0',...body})+'\n').join('')
 const child=spawnSync(process.execPath,['--no-warnings',require.resolve('../server/mcp.cjs'),'--manage'],{input,encoding:'utf8',windowsHide:true,timeout:10000})
 assert.equal(child.status,0,child.stderr)
 const answer=child.stdout.trim().split('\n').map(line=>JSON.parse(line)).find(r=>r.id===2).result
 assert.equal(answer.isError,false,answer.content[0].text)
 return JSON.parse(answer.content[0].text).items
}
const conn=store.createDB('desktop')
try{
 let {rev}=store.persist(conn,state,0)
 store.access(conn,true)
 const seen=mcpFind('界面示例').find(r=>r.id==='one')
 assert.equal(seen.category,'设计')
 assert.equal(seen.filedCategory,'界面示例')
 assert.ok(!mcpFind('设计').some(r=>r.id==='old'))
 const proposal=(patch,id)=>store.submit(conn,'resources',id,patch,'test',validate)
 const {id:unused,...next}=site('next','界面示例')
 assert.throws(()=>proposal({...next,desc:' '}),/desc/)
 assert.throws(()=>proposal({...next,url:one.url}),/已收录/)
 assert.throws(()=>proposal({...next,url:'https://old.example/guide'}),/回收站/)
 assert.throws(()=>proposal({...next,url:named.href}),/登录/)
 assert.throws(()=>proposal({...next,path:'C:/sample.png'}),/本机文件/)
 const item=proposal(next)
 assert.throws(()=>proposal({...next,url:'https://NEXT.example:443/guide'}),/待审箱/)
 const sameSource=proposal({title:'素材的来源',kind:'素材',desc:'对照配色',url:next.url})
 assert.throws(()=>proposal({title:'相同的素材来源',kind:'素材',url:next.url}),/待审箱/)
 store.review(conn,{approve:false,rev,id:sameSource.id},apply)
 const brief=store.status(conn,{compact:true}).pending[0].summary
 assert.equal(brief.label,'新增网站');assert.equal(brief.text,next.desc)
 assert.ok(brief.valid&&brief.bits.includes('界面示例')&&brief.bits.includes('next.example'))
 const added=store.review(conn,{approve:true,rev,id:item.id},apply)
 assert.equal(added.state.resources.length,5)
 const fresh=added.state.resources[0]
 assert.equal(folderIndex(added.state).get(fresh.id),'界面示例')
 const folded=structuredClone(resourceFolders(added.state).sites)
 folded.find(g=>g.name==='界面示例').items.splice(folded.find(g=>g.name==='界面示例').items.indexOf(fresh.id),1)
 folded.find(g=>g.name==='样式').items.push(fresh.id)
 added.state.settings.shelves=refile(added.state,'sites',folded)
 const saved=store.persist(conn,added.state,added.rev)
 assert.equal(mcpFind('样式').find(r=>r.id===fresh.id).filedCategory,'样式')
 assert.equal(mcpFind('样式').find(r=>r.id===fresh.id).category,'界面示例')
 console.log('PASS direct MCP queries by current shelf, source category preserved, distinct assets and websites')
 const reversed=store.review(conn,{rev:saved.rev,undo:store.status(conn).undo.id},apply)
 assert.equal(reversed.state.resources.length,4)
 assert.ok(!JSON.stringify(reversed.state.settings).includes(fresh.id))
 store.review(conn,{approve:false,rev:reversed.rev,id:item.id},apply)
 const current=store.current(conn),out=recovery.write(root,current)
 const stripped=structuredClone(current.state)
 stripped.settings={}
 const written=store.persist(conn,stripped,current.rev)
 const ticket=recovery.preview(conn,{rev:written.rev,path:out.path})
 const restored=recovery.restore(conn,{rev:written.rev,token:ticket.token,confirm:true})
 assert.ok(restored.rev>written.rev&&fs.existsSync(restored.backup))
 assert.deepEqual(store.current(conn).state.settings,current.state.settings)
 assert.equal(store.status(conn).manage,false)
 const invalid=structuredClone(current.state)
 invalid.resources[0].id='全部文档'
 assert.throws(()=>recovery.validateState(invalid),/编号/)
 assert.equal(summarize({type:'resources',id:'x',patch:{title:'图标',kind:'素材'}},state).label,'新增素材')
 console.log('PASS duplicate and invalid proposals, review summary, undo, requeue, signed backup, restore and access reset')
}finally{
 conn.close()
 fs.rmSync(root,{recursive:true,force:true,maxRetries:4})
}

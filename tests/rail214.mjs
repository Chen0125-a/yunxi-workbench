import assert from 'node:assert/strict'
import {makeDraft,saveDraft,shortcuts} from '../ui/rail-model.js'
import {groupByScene} from '../ui/prompt-index.js'
const uid=()=> 'S2'
const db={
 settings:{
  shelves:{docs:[{name:'图册',items:['d']},{name:'图册 / 原稿',parent:'图册',items:['e']},{name:'原稿',items:[]}],
   resources:[{name:'草稿',items:['r']},{name:'成片',items:['v']}]},
  resourceTrash:[{group:'草稿',record:{id:'hidden'}}],
  promptTrash:[{record:{scene:'项目 · P08',body:'旧文',category:'文字'}}],
  skillStudio:{custom:[],adjust:{}}
 },
 docs:[{id:'d',path:'D:/a'},{id:'e',path:'D:/b'}],
 prompts:[{id:'p',title:'题目',body:'示例正文',scene:'项目 · Y06',category:'文字，制作',version:1},
  {id:'q',body:'段落',scene:'学习',category:'制作'}],
 templates:[{id:'t',scene:'建模',direction:'角色'}]
}
const before=structuredClone(db)
const p=makeDraft(db,'prompts',{groups:[...groupByScene(db.prompts)]})
const [sc,cat,quick]=p.sections
assert.throws(()=>p.edit(sc,null,'待整理'))
assert.throws(()=>p.edit(sc,null,'学 习'))
assert.throws(()=>p.edit(cat,null,'甲、乙'))
p.edit(sc,null,'试用')
p.erase(sc,sc.items[0],sc.items[1])
p.erase(sc,sc.items[0],sc.items[1])
p.edit(sc,sc.items[0],'存档')
p.erase(cat,cat.items[0],cat.items[1])
p.edit(quick,quick.items[0],'场景')
quick.items[0].hidden=true
const patch=p.changes(uid)
assert.deepEqual(db,before)
assert.equal(patch.records.prompts[0].scene,'存档 · Y06')
assert.equal(patch.records.prompts[0].category,'制作')
assert.equal(patch.settings.promptTrash[0].record.scene,'存档 · P08')
assert.equal(patch.records.prompts[0].body,'示例正文')
await assert.rejects(saveDraft(db,p,uid,()=>{},async()=>{throw Error('offline')}),/保存失败/)
assert.deepEqual(db,before)
await saveDraft(db,p,uid,()=>{},async()=>{})
assert.equal(shortcuts(db,'prompts').length,5)
p.reset(quick)
assert.equal(quick.items[0].name,'场景概览')
assert.equal(quick.items[0].hidden,false)
const m=makeDraft(db,'resources'),[res]=m.sections
m.erase(res,res.items[0],res.items[1])
m.edit(res,res.items[0],'定稿')
const pref=m.changes(uid).settings
assert.deepEqual(pref.shelves.resources,[{name:'定稿',items:['r','v']}])
assert.equal(pref.resourceTrash[0].group,'定稿')
const f=makeDraft(db,'docs'),[dirs]=f.sections
assert.throws(()=>f.erase(dirs,dirs.items[0]),/同名/)
assert.deepEqual(dirs.items,before.settings.shelves.docs)
f.edit(dirs,dirs.items[1],'初版','图册')
f.erase(dirs,dirs.items[0])
assert.equal(f.children('').find(g=>g.name==='初版').items[0],'e')
assert.deepEqual(db.docs,before.docs)
const w=makeDraft(db,'flows',{scene:r=>[r.scene,r.direction]}),[k]=w.sections
w.edit(k,k.items[0],'模型')
assert.deepEqual(w.changes(uid).records.templates,[{id:'t',scene:'模型',direction:'角色'}])
w.erase(k,k.items[0])
assert.deepEqual(w.changes(uid).records.templates,[{id:'t',scene:'其他',direction:'角色'}])
const scenes=[{id:'S',name:'演示',rows:[{}]}]
const z=makeDraft(db,'skills',{catalogue:{scenes,all:scenes}}),[skills]=z.sections
z.erase(skills,skills.items[0])
z.edit(skills,null,'新场景')
const studio=z.changes(uid).settings.skillStudio
assert.equal(studio.adjust.S.removed,true)
assert.equal(studio.custom.at(-1).name,'新场景')
assert.deepEqual(studio.order,['S2'])
assert.deepEqual(db.settings.shelves,before.settings.shelves)
console.log('侧栏模型通过，覆盖名称冲突、跨组多次合并、回收站、失败回滚、目录提升、技能和模板保留。')

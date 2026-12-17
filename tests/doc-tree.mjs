import assert from 'node:assert/strict'
import {initDocTree,indexTree,makeName,renameTree,relocate,inbox} from '../ui/doc-tree.js'

const dir='D:/知识库'
const docs=['D:/知识库/甲/收件箱/1.docx','d:\\知识库\\乙\\收件箱\\2.pdf','D:/知识库/甲/3.pdf',
 'D:/知识库/4.md','D:/知识库/5/6.md','D:/知识库之外/7/8.pdf','D:/知识库/../外/9.pdf']
 .map((path,i)=>({id:String(i),path,category:'历史分类',managed:i!==4}))
const before=structuredClone(docs)
const prefs={docs:[]}
assert(initDocTree(prefs,docs,dir))
const groups=prefs.docs
assert.equal(groups.length,4)
let tree=indexTree(groups,docs)
assert.equal(tree.count(inbox),4)
assert.deepEqual(tree.under('').map(g=>g.name),['甲','乙'])
assert.equal(tree.count('甲'),2)
assert.equal(tree.owner.get('0'),'甲 / 收件箱')
assert.equal(tree.owner.get('1'),'乙 / 收件箱')
assert.throws(()=>makeName(groups,'甲','收件箱'),/同名/)
assert.throws(()=>makeName(groups,'','待整理'),/导航/)
assert.throws(()=>makeName(groups,'甲','a/b'),/斜杠/)
assert.throws(()=>makeName(groups,'甲','   '),/名称/)
assert.throws(()=>makeName(groups,'不存在','A'),/上级/)
assert.equal(makeName(groups,'甲','带空格 & 颜色 <明亮>'),'甲 / 带空格 & 颜色 <明亮>')
renameTree(groups,'甲',makeName(groups,'','工作','甲'))
tree=indexTree(groups,docs)
assert.deepEqual(tree.chain(tree.owner.get('0')),['工作','工作 / 收件箱'])
relocate(groups,new Set(['0','2','4']),'乙 / 收件箱')
assert.equal(indexTree(groups,docs).count('乙'),4)
assert.equal(indexTree(groups,docs).count('工作'),0)
assert.throws(()=>relocate(groups,new Set(['4']),'失效'),/目标/)
relocate(groups,new Set(['0','2','4']),inbox)
assert.equal(indexTree(groups,docs).count(inbox),6)
prefs.docs=[]
assert(!initDocTree(prefs,docs,dir))
assert.deepEqual(prefs.docs,[])
const legacy={docs:[{name:'设计 / 归档',items:['0']},{name:'其他',items:[]}]}
const snapshot=structuredClone(legacy.docs)
initDocTree(legacy,docs,dir)
assert.deepEqual(legacy.docs,snapshot)
assert.equal(indexTree(legacy.docs,docs).under('').length,2)
assert.deepEqual(docs,before)
console.log('PASS managed directory boundaries, one-time seeding, manual groups, empty folders, same-leaf names, recursive rename, batch filing, unfile, no record changes')

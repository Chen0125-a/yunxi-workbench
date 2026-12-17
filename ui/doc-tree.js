// Document folders are a view over immutable record IDs. The original paths and
// categories still describe the files at import time. Never scan the filesystem.
export const inbox='未分类'
export const caption=name=>name===inbox?'待整理':name||'我的文件夹'
export const leaf=g=>g.parent?g.name.slice(g.parent.length+3):g.name
const join=(p,n)=>p?p+' / '+n:n
const key=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()
const compare=new Intl.Collator('zh-CN',{numeric:true,sensitivity:'base'}).compare

export function initDocTree(all,docs,dir){
 if(all.docsVersion)return false
 // An existing personal filing layout takes precedence, including empty folders.
 if(!all.docs.length&&dir){
  const root=dir.replaceAll('/','\\').replace(/\\+$/,'')+'\\'
  const map=new Map()
  for(const doc of docs||[]){
   const path=String(doc.path||'').replaceAll('/','\\')
   if(!doc.managed||!path.toLowerCase().startsWith(root.toLowerCase()))continue
   const dirs=path.slice(root.length).split('\\').slice(0,-1)
   if(!dirs.length||dirs.some(n=>!n.trim()||n==='.'||n==='..'))continue
   let parent='',folder
   for(const segment of dirs){
    let name=join(parent,segment)
    if(name===inbox)name+='（原目录）'
    const id=name.toLowerCase()
    if(!map.has(id)){
     const group={name,parent,items:[]}
     map.set(id,group);all.docs.push(group)
    }
    folder=map.get(id);parent=folder.name
   }
   folder.items.push(doc.id)
  }
 }
 all.docsVersion=1
 return true
}

export function indexTree(groups,docs){
 const byName=new Map(groups.map(g=>[g.name,g]))
 const children=new Map(),owner=new Map(),totals=new Map()
 const parent=name=>byName.get(name)?.parent||''
 function chain(name){
  const path=[],seen=new Set()
  while(byName.has(name)&&!seen.has(name)){
   seen.add(name);path.unshift(name);name=parent(name)
  }
  return path
 }
 for(const g of groups){
  const p=byName.has(g.parent)?g.parent:''
  if(!children.has(p))children.set(p,[])
  children.get(p).push(g)
  for(const id of g.items)owner.set(id,g.name)
 }
 for(const part of children.values())part.sort((a,b)=>(a.sortRank??Infinity)-(b.sortRank??Infinity)||compare(leaf(a),leaf(b)))
 for(const doc of docs){
  const folder=owner.get(doc.id)
  for(const name of folder?chain(folder):[inbox])totals.set(name,(totals.get(name)||0)+1)
 }
 const under=p=>children.get(p)||[]
 const count=name=>totals.get(name)||0
 const flat=[]
 function visit(folder,depth){
  for(const g of under(folder)){
   flat.push({g,depth});visit(g.name,depth+1)
  }
 }
 visit('',0)
 return {byName,under,chain,parent,count,flat,owner}
}

export function makeName(groups,parent,value,old=''){
 const part=value.trim()
 if(!part||part.length>96)throw Error('文件夹名称需要 1 到 96 个字符。')
 if(/[\/\\\u0000-\u001f]/.test(part)||['.','..'].includes(part))throw Error('请填写单层名称，不含斜杠或反斜杠。')
 if(!parent&&['待整理','未分类','我的文件夹','全部文档','收藏','最近打开','路径异常'].includes(part))throw Error('这个名称已用于导航，请换一个名称。')
 if(parent&&!groups.some(g=>g.name===parent))throw Error('上级文件夹已变更，请重新选择。')
 const name=join(parent,part)
 if(groups.some(g=>g.name!==old&&key(g.name)===key(name)))throw Error('这里已有同名文件夹，请换一个名称。')
 return name
}

// Rename only actual descendants. A legacy flat label may contain a slash.
export function renameTree(groups,old,next){
 const tree=indexTree(groups,[]),names=new Map([[old,next]])
 for(const {g} of tree.flat)if(names.has(g.parent))names.set(g.name,join(names.get(g.parent),leaf(g)))
 const affected=new Set([...names.values()].map(key))
 if(groups.some(g=>!names.has(g.name)&&affected.has(key(g.name))))throw Error('子文件夹名称有冲突，请换一个名称。')
 for(const g of groups){
  if(names.has(g.name))g.name=names.get(g.name)
  if(names.has(g.parent))g.parent=names.get(g.parent)
 }
 return names
}

export function relocate(groups,ids,dest){
 const target=groups.find(g=>g.name===dest)
 if(!target&&dest!==inbox)throw Error('目标文件夹已变更。')
 for(const g of groups)g.items=g.items.filter(id=>!ids.has(id))
 if(target)target.items.push(...ids)
}

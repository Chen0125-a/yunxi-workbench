import {types,names,clip,summarize} from './review-text.js'
import {release,handoff} from './platform.js'
import {revealPanel,db,meta,rpc,go,icon,save,flush,pick,toast,copy,openPath,confirmBox,applyTheme,modal} from './core.js'

const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const btn=(op,label,ico='',cls='',attrs='')=>'<button type="button" data-st="'+op+'" class="st-btn '+cls+'" '+attrs+'>'+(ico?icon(ico,16):'')+esc(label)+'</button>'
const date=s=>{const d=new Date(s);return Number.isFinite(+d)?d.toLocaleString('zh-CN',{hour12:false}):'时间未记录'}
const norm=s=>String(s||'').replaceAll('/','\\').replace(/\\+$/,'').toLowerCase()
const join=(base,tail)=>String(base||'').replace(/[\\/]+$/,'')+'\\'+tail
const inside=(parent,path)=>!!parent&&(norm(path)===norm(parent)||norm(path).startsWith(norm(parent)+'\\'))
const validDir=p=>/^[a-zA-Z]:[\\/].+/u.test(p)&&norm(p).length>2
const keepOut=(folder,vault)=>{if(vault&&inside(vault,folder))throw Error('请在指定的记忆库以外选择目标，避免改变笔记目录。')}
const pathText=path=>'<span class="st-path" dir="auto">'+esc(path)+'</span>'
const info=(title,hint,op='',klass='')=>'<div class="st-row '+klass+'"><div><b>'+esc(title)+'</b><div class="st-hint">'+hint+'</div></div>'+op+'</div>'
const tabs={appearance:['外观与动效','palette'],storage:['本地数据','folder'],mcp:['MCP 接入','plug'],review:['待审箱','inbox']}
const themes={blue:['晴空蓝','清亮的蓝白色'],warm:['纸页白','温和的暖白色'],night:['深夜蓝','低亮度深蓝色']}
function themeSample(key,title,hint){
 return '<button type="button" class="st-sample st-'+key+'" data-st="theme" data-theme-value="'+key+'" aria-pressed="'+(db.settings.theme===key)+'">'+
  '<svg class="st-land" viewBox="0 0 240 126" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="st-'+key+'" x1="0" x2=".6" y1="0" y2="1"><stop stop-color="var(--st-sky)"/><stop offset="1" stop-color="var(--st-light)"/></linearGradient></defs>'+
  '<rect width="240" height="126" fill="url(#st-'+key+')"/><circle cx="172" cy="41" r="18" fill="var(--st-sun)"/><path d="M-10 80 Q58 119 143 74T260 80V145H-10Z" fill="var(--st-waves)" opacity=".4"/><path d="M-10 86 Q58 118 143 77T260 88" fill="none" stroke="#ffffff90"/><path d="M-10 121 C90 32 184 141 255 71 V140H-10Z" fill="var(--st-waves)" opacity=".53"/><path d="M-10 128 Q80 144 154 106 T250 103V146H-10Z" fill="var(--st-waves)" opacity=".76"/>'+
  '<rect x="19" y="21" width="104" height="70" rx="11" fill="var(--st-paper)" stroke="#ffffff63"/><g fill="var(--st-tone)"><rect x="32" y="34" width="49" height="6" rx="3"/><rect x="32" y="48" width="77" height="4" rx="2" opacity=".34"/><rect x="32" y="57" width="64" height="4" rx="2" opacity=".34"/><rect x="32" y="70" width="22" height="9" rx="4"/></g></svg>'+
  '<span class="st-name"><span><b>'+esc(title)+'</b><small>'+esc(hint)+'</small></span><span class="st-mark">'+icon('check',13)+'</span></span></button>'
}
function starButton(){
 const photo=db.settings.starPhoto
 return '<span class="st-photo-state">'+(photo?'当前背景 · '+esc(photo.title):'可选本机图片或资源库，保留星潮动效')+'</span>'+btn('star-photo','自定义背景','image')
}
function appearance(){
 const cloud=db.settings.homeView==='alpine'
 const layout=(key,title,hint)=>`<button type="button" class="st-sample st-layout" data-st="layout" data-layout="${key}" aria-pressed="${cloud===(key==='alpine')}"><img class="st-cover" src="./${key}.svg" alt=""><span class="st-name"><span><b>${title}</b><small>${hint}</small></span><span class="st-mark">${icon('check',13)}</span></span></button>`
 const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
 return '<h3 class="st-group-title">首页布局</h3><div class="st-samples st-pair">'+
 layout('map','星潮','光球、流线与自选背景')+layout('alpine','云境','壁纸与底部导航')+'</div>'+
 '<div class="st-wall-row">'+(cloud?btn('wallpaper','更换壁纸','image'):starButton())+'</div>'+ 
 '<h3 class="st-group-title">主题色</h3><div class="st-samples st-colors">'+Object.entries(themes).map(([k,[t,h]])=>themeSample(k,t,h)).join('')+'</div>'+
 info('界面动效',reduced?'已跟随 Windows 减弱动态效果。':'控制粒子、壁纸和页面切换动画。','<button type="button" class="st-switch" role="switch" '+(reduced?'disabled ':'')+'aria-checked="'+(!reduced&&db.settings.motion!==false)+'" aria-label="界面动效" data-st="motion"><i></i></button>')
}
function storage(){
 const count=db.docs.filter(o=>o.managed===true).length
 return info('工作台数据库',pathText(join(meta.root,'数据'))+'便签、项目、配置和待审提案保存在本机。',btn('db-dir','打开目录','folder-open'))+
  info('知识库目录',pathText(meta.knowledgeDir)+'共 '+count+' 份托管文档。原地登记的外部文件始终留在原位置。',btn('change-dir','改存放位置','folder'))+
  (count?info('迁移托管文档','复制到新目录并校验，成功后更新对应路径，旧文件保留。',btn('migrate','选择迁移目标','folder')):'')+
  info('导出工作台记录','将记录、偏好和文件路径保存为本机签名的 JSON。内容未加密，请妥善保管。',btn('export','导出 JSON','download','st-main'))+
  '<div data-export></div>'+
  info('恢复工作台记录','只接受本机这份工作台新导出、未经改动的 JSON。先核对各区数量，再决定是否覆盖。',btn('restore','选择并预览','history'))+
  info('完整备份与恢复','导出不包含待审队列、原始文档或素材。完整备份需先关闭工作台与已连接的 AI 客户端，另存数据库目录、知识库和外部原件。',btn('guide','查看说明','file-text'))+
  info('Obsidian 记忆库','只在独立入口进行本地手动备份。',btn('obsidian','前往记忆库','arrow-right','st-link'))
}
const restoreNames={projects:'项目',notes:'便签',flows:'工作流',templates:'流程模板',docs:'知识文档',skills:'技能',resources:'资源',prompts:'提示词'}
function showPreview(r){
 const body=modal('核对要恢复的记录',
  '<div class="st-recover"><b>导出于 '+esc(date(r.exportedAt))+'</b>'+pathText(r.path)+
  '<table><thead><tr><th>功能区</th><th>当前</th><th>恢复后</th></tr></thead><tbody>'+
  Object.entries(restoreNames).map(([k,v])=>'<tr><th scope="row">'+v+'</th><td>'+Number(r.current[k])+'</td><td class="'+(r.counts[k]!==r.current[k]?'changed':'')+'">'+Number(r.counts[k])+'</td></tr>').join('')+
  '</tbody></table><p>恢复会覆盖当前记录和界面偏好。程序将先保存一份可恢复的快照，随后关闭 MCP 管理并取消全部技能共享。</p>'+
  '<p>不移动文档或素材。保留当前知识库目录及记忆库设置。'+(r.changedDir?'导出时的知识库目录与现在不同，恢复后请核对原件位置。':'外部原件移动过的，可能需要重新定位。')+'</p>'+
  '<div class="row"><button class="btn" data-cancel>取消</button><button class="btn primary" data-proceed>继续恢复</button></div></div>',540)
 const d=body.closest('dialog')
 return new Promise(resolve=>{
  d.addEventListener('close',()=>resolve(d.returnValue==='continue'),{once:true})
  body.querySelector('[data-cancel]').onclick=()=>d.close()
  body.querySelector('[data-proceed]').onclick=()=>d.close('continue')
  body.querySelector('[data-cancel]').focus()
 })
}
async function recover(){
 if(activeBackup)throw Error('请等记忆库备份完成后再试。')
 const [path]=await pick('file')
 if(!path)return
 const p=await guardWrite(()=>rpc('restorePreview',{path,rev:meta.rev}))
 if(!await showPreview(p))return
 if(!await confirmBox('将用 '+date(p.exportedAt)+' 的记录覆盖现有工作台，不合并内容。\n\n当前记录会先保存在「数据 / 恢复前快照」。管理与共享权限需要重新选择。','确认覆盖当前记录？'))return
 const result=await guardWrite(()=>rpc('restore',{token:p.token,rev:meta.rev,confirm:true}))
 // Keep the old UI inert until it has been reloaded from the committed revision.
 const body=modal('工作台记录已恢复','<div class="st-recover"><p>管理和共享已关闭。恢复前的记录保存在</p>'+pathText(result.backup)+
   '<div class="row"><button class="btn" data-before>打开快照目录</button><button class="btn primary" data-reload>重新加载工作台</button></div></div>',510)
 const d=body.closest('dialog')
 d.addEventListener('close',()=>location.reload(),{once:true})
 body.querySelector('[data-before]').onclick=()=>openPath(join(meta.root,'数据\\恢复前快照'))
 body.querySelector('[data-reload]').onclick=()=>d.close()
 body.querySelector('[data-reload]').focus()
}
function connection(status,manage,fmt){
 const name=manage?'yunxi_manage':'yunxi',args=[status.mcp,...(manage?['--manage']:[])]
 const toml='[mcp_servers.'+name+']\ncommand = '+JSON.stringify(status.node)+'\nargs = '+JSON.stringify(args)
 return fmt==='toml'?toml:JSON.stringify({mcpServers:{[name]:{command:status.node,args}}},null,2)
}
function connectPane(status,manage,fmt,projectId){
 const count=db.skills.filter(s=>s.shared===true).length
 return '<section class="st-pass"><div><b>交给 AI 继续做</b><small>云汐 '+release+'</small></div>'+
   '<p>复制平台要求和选中项目的编号，粘贴到已接入的 AI 对话。AI 可查询项目、准备资料并提交待审。</p>'+
   '<div class="st-line"><select aria-label="交给 AI 的项目" data-project-copy><option value="">新项目或由 AI 按任务查找</option>'+
   db.projects.map(p=>'<option value="'+esc(p.id)+'" '+(projectId===p.id?'selected':'')+'>'+plain(p.title)+(p.status==='已归档'?'（已归档）':'')+'</option>').join('')+
   '</select>'+btn('copy-brief','复制给 AI','copy','st-main')+'</div>'+
   (status.manage?'':'<small>当前管理接口已关闭。项目查询和提交需要开启管理并连接管理客户端。</small>')+'</section>'+
  info('共享技能 · '+count+' 条','默认只读。初次使用时没有共享技能，请先选择要分享的条目。共享内容包含来源、路径和备注，可在技能库逐条关闭。',btn('skills','选择技能','arrow-right','st-link'))+
  info('管理接口'+(status.manage?'已开启':'已关闭'),'带 --manage 的本机客户端可以读取各库记录、准备项目并提交待审建议。审批和撤销由你操作。',btn('access',status.manage?'关闭管理':'开启管理','shield',status.manage?'st-alert':''))+
  '<section class="st-connect"><div class="st-line"><b>首次接入 · 客户端配置</b>'+btn('guide','接入与恢复说明','file-text','st-link')+'</div><div class="st-line"><div class="st-options">'+
   btn('read','只读技能','','','aria-pressed="'+!manage+'"')+
   btn('manage','项目管理','','','aria-pressed="'+manage+'"')+'</div>'+
   '<select aria-label="客户端配置格式" data-format><option value="toml" '+(fmt==='toml'?'selected':'')+'>Codex · TOML</option><option value="json" '+(fmt==='json'?'selected':'')+'>通用 JSON</option></select></div>'+
   '<pre>'+esc(connection(status,manage,fmt))+'</pre><div class="st-line"><small>'+(manage&&!status.manage?'管理接口未开启，复制配置不会授予权限。':manage?'合并配置并重连，确认能看到 prepare_project。':'此配置仅能查询共享技能。处理项目请选「项目管理」。')+'</small>'+btn('copy-config','复制配置','copy','st-main')+'</div></section>'+
   '<p class="st-feedback">本地 stdio 连接。第三方客户端可能将检索内容发往其服务端。这里不安装程序，不自动连接外部 AI。</p>'
}
function plain(v){
 const value=String(v??'').replace(/[\u202A-\u202E\u2066-\u2069]/g,c=>'[U+'+c.charCodeAt(0).toString(16).toUpperCase()+']')
 return esc(value)
}
function refs(v){
 if(!Array.isArray(v))return plain(v)
 return v.map(r=>{
  const src=Object.hasOwn(types,r.type)&&db[r.type]?.find?.(s=>s.id===r.id)
  return '「'+plain(types[r.type]||r.type)+'」'+plain(src?.title||r.title||'未找到来源')+' · '+plain(r.use)+'\n'+plain(r.reason)+'\nID '+plain(r.id)
 }).join('\n\n')
}
function proposed(k,v){
 if(k==='refs')return refs(v)
 if(k==='archiveFiles')return v?.map(x=>plain(x.path||x)).join('\n')
 if(k==='fileRefs')return v?.map(x=>[x.title,x.use,x.reason,x.path].map(plain).join(' · ')).join('\n')
 if(k==='workflow'&&v)return plain([v.title,v.summary,v.startAfter?'接在已有步骤 '+v.startAfter+' 之后':'',...v.steps.map((n,i)=>[i+1+' · '+n.title,[n.topic,n.branch,n.after?'接在第 '+n.after.join('、')+' 步之后':''].filter(Boolean).join(' · '),n.goal,'输入 · '+n.input,'操作 · '+n.action,'干预 · '+n.intervention,'提示词（'+n.origin+'） · '+n.prompt,'产物 · '+n.output,'验收 · '+n.accept,n.verification+' · '+n.result,'关联 · '+n.links.join('、')].join('\n')),...v.newSkills.map((s,i)=>['私有技能 '+(i+1)+' · '+s.title,'来源类型 · '+(s.origin||'待核实'),s.skillType,s.scenes?.join('、'),s.copyName,s.showcasePath,s.desc,s.usage,s.avoid,s.source].join('\n'))].join('\n\n'))
 if(k==='checkpoint')return Object.entries({title:'名称',issue:'原问题',why:'原因',change:'改动',verification:'验证记录',remaining:'遗留',evidence:'证据'}).filter(([k])=>v?.[k]).map(([k,name])=>name+' · '+plain(Array.isArray(v[k])?v[k].map(x=>x.path||x.url||x).join('\n'):v[k])).join('\n')
 return plain(v)
}
const describe=o=>o.summary||summarize(o,db)
function buttons(valid){
 return btn('reject','拒绝','','st-link st-decline')+btn('accept','批准','check','st-main',valid?'':'disabled')
}
function reviewPane(status,chosen){
 const {pending,undo}=status
 const undoText=undo?clip(undo.title,35)+(undo.count>1?' 等 '+undo.count+' 项':''):''
 return '<div class="st-queue-head">'+(pending.length?'<label><input type="checkbox" data-all> 全选</label>':'')+
  '<span class="st-total">'+(pending.length?pending.length+' 项待审':'暂无待审')+'</span>'+
  btn('refresh','刷新','refresh-cw','st-link')+
  (undo?btn('undo-review','撤销上次更新','undo-2','','title="'+plain(undoText)+'"'):'')+
  (pending.length?btn('batch','批量批准','check','st-main','disabled'):'')+'</div>'+
  (pending.length?'<div class="st-last">待审内容尚未入库。批准后才会更新项目和资料，原文件保留在原处。</div>':'')+
  (undo?'<div class="st-last">上次批准　'+plain(undoText)+'　·　'+date(undo.at)+'</div>':'')+
  (!pending.length?'<div class="st-none">'+icon('inbox',36)+'<b>没有待审建议</b><p>AI 提交的新内容会显示在这里。</p>'+btn('to-mcp','查看接入方式','arrow-right','st-link')+'</div>':
   pending.map((o,i)=>{
    const {valid,risk,text,bits,label}=describe(o)
    return '<article class="st-proposal" data-slot="'+i+'"><input type="checkbox" data-choice aria-label="选择'+plain(clip(o.title,52))+'" '+(valid?chosen.has(o.id)?'checked':'':'disabled')+'>'+
     '<div class="st-summary"><div><span class="'+(o.targetId?'':'st-new')+'">'+plain(label)+'</span><b title="'+plain(o.title)+'">'+plain(o.title)+'</b></div>'+
     '<p>'+plain(text)+'</p>'+(bits?'<small>'+plain(bits)+'</small>':'')+(risk?'<strong class="st-danger">'+plain(risk)+'</strong>':'')+
     '</div><div class="st-decision">'+btn('detail','详情','','st-link')+buttons(valid)+'</div></article>'
   }).join(''))
}
function detail(o,slot){
 const {valid,label}=describe(o),current=o.targetId&&valid&&db[o.type].find(r=>r.id===o.targetId)
 const priority=k=>k==='checkpoint'?0:k==='workflow'?2:1
 const items=valid?Object.entries(o.patch).sort(([a],[b])=>priority(a)-priority(b)).map(([k,v])=>{
  const original=k==='fileRefs'?current?.refs?.filter(x=>x.type==='file'):k==='checkpoint'?current?.versions?.[0]:current?.[k]
  const append=['workflow','archiveFiles','refs','fileRefs','checkpoint'].includes(k)
  const old=current&&original!==undefined?'<div class="st-was"><small>当前</small><div>'+(proposed(k,original)||'空')+'</div></div>':''
  return '<div class="st-diff"><b>'+names[k]+(append&&current?' · '+(['refs','fileRefs'].includes(k)?'合并':'追加'):'')+'</b>'+
   (append&&old?'<details class="st-prev"><summary>查看已有内容'+(Array.isArray(original)?' · '+original.length+' 项':'')+'</summary>'+old+'</details>':old)+
   '<div class="st-now"><small>建议</small><div>'+(proposed(k,v)||'清空此字段')+'</div></div></div>'
 }).join(''):'<p class="st-danger">无法批准，请检查原始内容。</p>'
 const body=modal(label+'详情','<div class="st-page st-review-detail" data-slot="'+slot+'"><div class="st-revbody"><b>'+plain(o.title)+'</b><p>'+date(o.createdAt)+'　·　'+plain(o.reason)+'</p>'+items+
  '<details><summary>查看原始提案</summary><pre>'+plain(JSON.stringify(o,null,2))+'</pre></details></div>'+
  '<div class="st-decision">'+buttons(valid)+'</div></div>',780)
 body.classList.add('st-detail-shell')
 return body
}
function resolveFiles(items,issues,rest,fixes){
 return new Promise(resolve=>{
  const d=document.createElement('dialog'),optional=issues.every(x=>x.optional)
  const title=optional?'有 '+issues.length+' 份参考文件找不到':'有 '+(items.length-rest.length)+' 项需要处理'
  const hint=optional?'可以重新选择文件，或先保留参考说明和工作流连线。原件可在项目里补上。':'必需文件无法使用。请先修复，或只批准检查通过的内容。'
  const risks=items.filter(o=>describe(o).risk).length
  const btn=(id,text,cls='',attrs='')=>'<button type="button" class="st-btn '+cls+'" data-file-action="'+id+'" '+attrs+'>'+text+'</button>'
  const base=s=>s.split(/[\\/]/).pop()
  d.className='st-files'
  d.setAttribute('aria-labelledby','st-files-title')
  d.setAttribute('aria-describedby','st-files-hint')
  d.innerHTML='<div class="st-page"><header><h2 id="st-files-title">'+title+'</h2><p id="st-files-hint">'+hint+'</p></header>'+
   '<section tabindex="0" aria-label="待处理的文件">'+issues.map((x,i)=>
    '<article><div><b>'+esc(x.title)+'</b><p>'+esc(x.label)+'</p>'+(x.path?'<details><summary>'+esc(base(x.path))+'</summary><p>'+esc(x.path)+'</p></details>':'')+
    (x.optional?'':'<p class="st-danger">'+esc(x.message)+' · 需修复</p>')+'</div>'+
    (x.canPick?btn(i,'重新选择文件'):'')+'</article>').join('')+
   (fixes.length?'<details><summary>已重新选择 '+fixes.length+' 份文件</summary><p>'+fixes.map(x=>esc(x.to)).join('<br>')+'</p></details>':'')+
   '<p>已选 '+items.length+' 项，尚未入库。'+(rest.length?'其中 '+rest.length+' 项可单独批准。':'')+(risks?'有 '+risks+' 项会清空字段。':'')+'</p></section>'+
   '<footer>'+btn('cancel','取消','','autofocus')+btn('retry','重新检查','st-link')+
   (rest.length?btn('rest','只批准其余 '+rest.length+' 项',optional?'':'st-main'):'')+
   (optional?btn('keep','保留说明并批准 '+items.length+' 项','st-main'):'')+'</footer></div>'
  d.addEventListener('click',e=>{
   const b=e.target.closest('[data-file-action]')
   if(b)d.close(b.dataset.fileAction)
  })
  d.onclose=()=>{d.remove();resolve(d.returnValue)}
  document.body.append(d);d.showModal()
 })
}
async function chooseReview(items,approve,batch){
 let fixes=[]
 while(approve){
  const ids=items.map(o=>o.id)
  const {issues}=await guardWrite(()=>rpc('reviewPreview',{ids,fixes,rev:meta.rev}),'正在检查文件，尚未写入…')
  if(!issues.length)break
  const affected=new Set(issues.map(x=>x.id))
  const rest=items.filter(o=>!affected.has(o.id))
  const decision=await resolveFiles(items,issues,rest,fixes)
  if(!decision||decision==='cancel')return
  if(decision==='keep'&&issues.every(x=>x.optional)){
   return {ids,fixes:[...fixes,...issues.map(({id,path})=>({id,path,keep:true}))]}
  }
  if(decision==='rest'&&rest.length){
   items=rest;fixes=fixes.filter(x=>!affected.has(x.id));break
  }
  if(decision==='retry'){fixes=[];continue}
  const file=issues[Number(decision)]
  if(!file?.canPick)return
  const [to]=await pick('file')
  if(to){
   const ext=s=>s.split(/[\\/]/).pop().match(/\.[^.]+$/)?.[0].toLowerCase()
   if(ext(file.path)!==ext(to)){toast('请选择相同格式的原文件。');continue}
   fixes.push({id:file.id,path:file.path,to})
  }
 }
 const ids=items.map(o=>o.id),summary=items.slice(0,3).map(o=>describe(o).label+'　'+clip(o.title,28)).join('\n')+(ids.length>3?'\n另有 '+(ids.length-3)+' 项':'')
 const risky=items.filter(o=>describe(o).risk).length
 const hint=approve?(risky?'有 '+risky+' 项会清空字段。':'')+(batch?'全部通过校验后一起写入。':'')+'可撤销最近一次批准'+(batch?'的整批内容。':'的内容。'):'拒绝后将移出待审箱，现有记录不变。'
 const picked=fixes.map(x=>'\n改用 '+x.to).join('')
 if(await confirmBox(summary+picked+'\n\n'+hint,approve?'批准'+(batch?'这 '+ids.length+' 项':'这项')+'更新？':'拒绝这项建议？',approve?'确认批准':'确认拒绝'))return {ids,fixes}
}
async function guardWrite(work,label='正在校验并写入本地数据…'){
 const guard=document.createElement('dialog')
 guard.className='st-guard'
 guard.textContent=label
 guard.addEventListener('cancel',e=>e.preventDefault())
 document.body.append(guard);guard.showModal()
 try{await flush();return await work()}
 finally{guard.close();guard.remove()}
}
async function replaceState(op,args){
 const r=await guardWrite(()=>rpc(op,{...args,rev:meta.rev}))
 if(!r?.state||!Number.isSafeInteger(r.rev))throw Error('未收到完整的数据版本，请重开工作台核对。')
 Object.assign(db,r.state);meta.rev=r.rev;if(r.knowledgeDir)meta.knowledgeDir=r.knowledgeDir
 document.dispatchEvent(new Event('invalidate'))
 return r
}
export function renderSettings(root,arg={}){
 let tab=Object.hasOwn(tabs,arg.tab)?arg.tab:'appearance',status=null,manage=false,fmt='toml',busy=false,generation=0
 root.innerHTML='<div class="st-page"><div class="st-grid"><div class="st-index"><nav class="st-nav" aria-label="设置分类">'+Object.entries(tabs).map(([k,[title,sym]])=>btn('tab',title,sym,'','data-tab="'+k+'"')).join('')+'</nav></div><section class="st-panel"><h2></h2><div class="st-status" role="status"></div><div class="st-pane"></div></section></div></div>'
 const holder=root.firstElementChild
 const $=s=>holder.querySelector(s)
 const pane=$('.st-pane'),chosen=new Set()
 let projectId=''
 function note(message='',failure=false){
  const st=$('.st-status')
  st.textContent=message;st.classList.toggle('st-danger',failure)
 }
 function markTabs(){
  for(const a of holder.querySelectorAll('[data-tab]'))a.setAttribute('aria-current',a.dataset.tab===tab?'page':'false')
  const review=$('[data-tab=review]');review.querySelector('small')?.remove()
  if(status?.pending?.length){const count=document.createElement('small');count.textContent=status.pending.length;review.append(count)}
 }
 function paint(){
  markTabs()
  $('h2').textContent=tabs[tab][0]
  pane.innerHTML=tab==='appearance'?appearance():tab==='storage'?storage():!status?'<p>正在读取本机权限…</p>':tab==='mcp'?connectPane(status,manage,fmt,projectId):reviewPane(status,chosen)
  if(tab==='review')syncSelection()
 }
 async function refresh(){
  const g=++generation
  try{
   const r=await rpc('mcpStatus',{compact:true})
   if(g!==generation)return
   for(const id of chosen)if(!r.pending.some(o=>o.id===id))chosen.delete(id)
   status=r;if(['mcp','review'].includes(tab))paint();else markTabs()
  }catch(err){
   if(g!==generation)return
   note('MCP 状态读取失败。'+err.message,true)
   if(!status&&['mcp','review'].includes(tab))pane.innerHTML=btn('refresh','重试')
  }
 }
 function changeTab(to){
  if(to===tab){if(['review','mcp'].includes(tab))return refresh();return}
  tab=to;note();paint();holder.scrollTop=0
  revealPanel(pane)
  if(['mcp','review'].includes(tab))refresh()
 }
 async function action(a){
  switch(a.dataset.st){
   case 'tab':changeTab(a.dataset.tab);return
   case 'layout':{
    if(a.dataset.layout===db.settings.homeView)return
    db.settings.homeView=a.dataset.layout;save()
    for(const b of holder.querySelectorAll('[data-layout]'))b.ariaPressed=String(b===a)
    $('.st-wall-row').innerHTML=db.settings.homeView==='alpine'?btn('wallpaper','更换壁纸','image'):starButton()
    document.dispatchEvent(new Event('star-sync'))
    return
   }
   case 'star-photo':
   case 'wallpaper':go('home',{wallpaper:true});return
   case 'theme':
    db.settings.theme=a.dataset.themeValue;applyTheme();save()
    for(const t of holder.querySelectorAll('[data-theme-value]'))t.setAttribute('aria-pressed',String(db.settings.theme===t.dataset.themeValue))
    return
   case 'motion':
    db.settings.motion=db.settings.motion===false;applyTheme();save();a.setAttribute('aria-checked',String(db.settings.motion));return
   case 'db-dir':return openPath(join(meta.root,'数据'))
   case 'obsidian':return go('obsidian')
   case 'guide':return openPath(join(meta.root,'server\\本地接入与恢复.md'))
   case 'skills':return go('skills')
   case 'restore':return recover()
   case 'export':{
    const [dest]=await pick('folder');if(!dest)return
    keepOut(dest,db.settings.vault)
    await flush()
    const r=await rpc('export',{dest,rev:meta.rev})
    const slot=$('[data-export]')
    if(slot)slot.innerHTML='<div class="st-feedback">已导出并核对记录'+pathText(r.path)+btn('open-export','打开所在目录','folder-open','st-link')+'</div>'
    if(slot)slot.dataset.folder=dest
    toast('工作台记录已导出')
    return
   }
   case 'open-export':return openPath($('[data-export]').dataset.folder)
   case 'change-dir':case 'migrate':{
    const [path]=await pick('folder');if(!path)return
    keepOut(path,db.settings.vault)
    const migrate=a.dataset.st==='migrate'
    if(!await confirmBox((migrate?'将托管文档复制到新目录，逐份校验后更新路径。原件保留，外部引用不移动。':'仅后续移入的文档使用新位置，已存文件保留现有路径。')+'\n\n'+path,migrate?'确认迁移托管文档？':'更改今后存放位置？'))return
    const r=await replaceState('knowledgeDir',{path,migrate});paint()
    note(migrate?'已核验并更新 '+r.count+' 份文档，旧文件保留。':'已更新知识库目录。')
    return
   }
   case 'read':case 'manage':manage=a.dataset.st==='manage';paint();return
   case 'copy-brief':{
    const p=db.projects.find(row=>row.id===projectId)
    if(projectId&&!p)throw Error('项目已变化，请重新选择。')
    await flush();return copy(handoff(p))
   }
   case 'copy-config':return copy(connection(status,manage,fmt))
   case 'refresh':return refresh()
   case 'to-mcp':return changeTab('mcp')
   case 'access':{
    const enable=!status.manage
    if(enable&&!await confirmBox('本机所有使用 --manage 的客户端都可以查询工作台记录，可能包含便签正文、项目路径和提示词。第三方 AI 客户端可能将结果发送到其服务端。\n\n客户端不能直接写入，变更须由你在待审箱确认。','允许管理接口读取个人记录？'))return
    status=await rpc('mcpAccess',{manage:enable,compact:true});paint()
    note(enable?'管理接口已开启。':'已关闭管理查询和提交，待审建议仍可处理。')
    return
   }
   case 'detail':{
    const i=Number(a.closest('[data-slot]').dataset.slot),o=status.pending[i]
    const full=await rpc('mcpStatus',{detailId:o.id})
    if(!holder.isConnected||tab!=='review'||o.id!==status.pending[i]?.id||full.id!==o.id)return
    const body=detail(full,i)
    body.addEventListener('click',ev=>{
     const button=ev.target.closest('[data-st]')
     if(!button||busy)return
     if(o.id!==status.pending[i]?.id){toast('列表已变化，请重新打开详情。');return}
     runAction(button)
    })
    return
   }
   case 'undo-review':{
    const u=status.undo
    if(!u||!await confirmBox('「'+clip(u.title,60)+'」'+(u.count>1?'等 '+u.count+' 项':'')+'将恢复到批准前，并回到待审箱。原文件会保留。','撤销上次更新？','撤销更新'))return
    await replaceState('review',{undo:u.id})
    chosen.clear();status.undo=null;paint()
    await refresh();holder.scrollTop=0;toast('已撤销，建议已回到待审箱。');return
   }
   case 'batch':case 'accept':case 'reject':{
    const approve=a.dataset.st!=='reject',batch=a.dataset.st==='batch'
    const items=batch?status.pending.filter(o=>chosen.has(o.id)):[status.pending[Number(a.closest('[data-slot]').dataset.slot)]]
    if(!items.length||items.some(o=>!o?.id||approve&&!describe(o).valid))throw Error('建议已失效，请刷新。')
    const plan=await chooseReview(items,approve,batch)
    if(!plan||!holder.isConnected||tab!=='review')return
    const {ids,fixes}=plan,y=holder.scrollTop
    await replaceState('review',{ids,approve,fixes})
    a.closest('.shell-modal')?.close()
    for(const id of ids)chosen.delete(id)
    status.pending=status.pending.filter(o=>!ids.includes(o.id))
    if(approve)status.undo=null
    paint();await refresh();holder.scrollTop=y
    const kept=fixes.filter(x=>x.keep).length
    const receipt=(approve?'已批准并入库 ':'已拒绝 ')+ids.length+' 项'+(kept?'，'+kept+' 份参考待补':'')+(status.pending.length?'，剩余 '+status.pending.length+' 项待审':'')
    if(kept||ids.length!==items.length)note(receipt)
    toast(receipt);return
   }
  }
 }
 function syncSelection(){
  const boxes=[...pane.querySelectorAll('[data-choice]:enabled')],all=pane.querySelector('[data-all]'),batch=pane.querySelector('[data-st=batch]')
  if(!all)return
  const count=boxes.filter(b=>b.checked).length
  all.checked=count>0&&count===boxes.length;all.indeterminate=count>0&&count<boxes.length;all.disabled=!boxes.length
  batch.disabled=!count;batch.textContent=count?'批量批准 ('+count+')':'批量批准'
 }
 holder.addEventListener('click',ev=>runAction(ev.target.closest('[data-st]')))
 async function runAction(a){
  if(!a||busy)return
  if(a.dataset.st==='tab'){changeTab(a.dataset.tab);return}
  busy=true;note()
  const pending=setTimeout(()=>{if(a.isConnected){a.setAttribute('aria-busy','true');a.classList.add('st-waiting')}},250)
  try{await action(a)}catch(err){note(err.message||'操作失败，请重试。',true);toast(err.message||'操作失败')}
  finally{busy=false;clearTimeout(pending);a.removeAttribute('aria-busy');a.classList.remove('st-waiting')}
 }
 holder.addEventListener('change',ev=>{
  const t=ev.target
  if(t.matches('[data-format]')){fmt=t.value;paint()}
  if(t.matches('[data-project-copy]'))projectId=t.value
  if(t.matches('[data-choice],[data-all]')){
   const boxes=t.matches('[data-all]')?pane.querySelectorAll('[data-choice]:enabled'):[t]
   for(const b of boxes){
    b.checked=t.checked
    const id=status.pending[Number(b.closest('[data-slot]').dataset.slot)].id
    if(t.checked)chosen.add(id);else chosen.delete(id)
   }
   syncSelection()
  }
 })
 root.addEventListener('returning',()=>{paint();refresh()})
 root.addEventListener('beforeleave',e=>{
  if(busy&&holder.querySelector('.st-waiting')){e.preventDefault();toast('正在处理，请稍候')}
 })
 paint();refresh()
}


function memoryIllustration(){
 // Faceted floating archive. All decorative movement can be disabled independently of commands.
 return '<svg class="st-crystal" viewBox="0 0 380 310" aria-hidden="true">'+
 '<defs><linearGradient id="st-archive" x2=".3" y2=".9"><stop stop-color="var(--accent)"/><stop offset="1" stop-color="#9166ed"/></linearGradient><radialGradient id="st-aura"><stop stop-color="#9b80ff" stop-opacity=".27"/><stop offset="1" stop-color="#907ee6" stop-opacity="0"/></radialGradient></defs>'+
 '<ellipse cx="190" cy="153" rx="182" ry="140" fill="url(#st-aura)"/><g fill="none" stroke="currentColor" stroke-width=".8">'+
 '<ellipse cx="188" cy="158" rx="161" ry="59" transform="rotate(-18 188 158)" opacity=".5"/><ellipse cx="188" cy="158" rx="172" ry="87" transform="rotate(23 188 158)" opacity=".27"/><circle cx="188" cy="158" r="117" opacity=".15"/>'+
 '<path d="M52 227l5 8 8 1-8 3-4 8-2-8-8-2 7-2zM290 44l4 11 10 3-10 4-4 9-3-10-10-3 10-3z" fill="currentColor" stroke="none"/></g>'+
 '<g class="st-orbits" fill="currentColor"><circle cx="95" cy="87" r="4"/><circle cx="330" cy="116" r="3.5"/><circle cx="257" cy="222" r="4"/></g>'+
 '<g class="st-float" stroke="#ffffff70" stroke-linejoin="round" stroke-width="1">'+
 '<path d="M187 57l83 55-10 96-70 44-85-61 1-83z" fill="url(#st-archive)"/><path d="M187 57l83 55-85 50-79-54z" fill="#ffffff69"/>'+
 '<path d="M105 191l80-29 5 90z" fill="#1923a352"/><path d="M270 112l-85 50 5 90z" fill="#402ac780"/>'+
 '<path d="M105 191l80-29-79-54z" fill="#fff3"/><path d="M187 57l-2 105 85-50z" fill="#fff3"/>'+
 '<path d="M187 57l20 59 63-4-85 50z" fill="#ffffff55"/><path d="M174 158l7 3 5 16 4-14 11-10-13 1-4-14-3 15z" fill="#fff" stroke="none"/></g></svg>'
}
function amount(bytes){
 if(bytes>=1048576)return (bytes/1048576).toFixed(1)+' MB'
 if(bytes>=1024)return (bytes/1024).toFixed(1)+' KB'
 return bytes+' B'
}
async function checkFolder(path){
 if(!validDir(path))throw Error('请指定已有的本地记忆库目录，不可选择整盘。')
 const [s]=await rpc('stat',{paths:[path]})
 if(!s?.exists||!s.isDir)throw Error(s?.error||'指定路径不是目录，请重新定位。')
}
let activeBackup=false
export function renderObsidian(root,arg={}){
 const holder=document.createElement('div')
 holder.className='st-page st-vault'
 root.replaceChildren(holder)
 let valid=false,checking=false,busy=false,error='',message='',generation=0
 function render(){
  const {vault,vaultBackup:last}=db.settings,disabled=busy?'disabled':''
  const canRead=busy||!valid||checking?'disabled':''
  const label=!vault?'未设置':checking?'检查位置中':valid?'目录可用':'需重新定位'
  const old=last&&norm(last.source)!==norm(vault)
  holder.innerHTML='<div class="st-vbody"><div class="st-vhero"><div class="st-vcopy"><h1>AI 记忆库</h1>'+
    '<p>这里连接独立的 AI 记忆目录。工作台只保存位置和备份记录，不导入笔记正文。</p>'+
    '<div class="st-actions">'+btn('launch','打开记忆库','external-link','st-main',canRead)+btn('folder','打开目录','folder-open','',canRead)+'</div></div>'+
    memoryIllustration()+'</div><section class="st-vdata">'+
    info('指定目录','<div class="st-location"><span class="'+(valid?'st-ready':'st-wait')+'">'+label+'</span>'+pathText(vault||'选择现有目录，不自动创建')+'</div>',btn('locate',vault?'重新定位':'选择目录','folder','',disabled))+
    info('本地手动备份','每次新建一份独立副本，逐文件核对 SHA-256。不会自动上传。',btn('backup',activeBackup?'正在备份…':'手动备份','archive','',canRead||activeBackup?'disabled':''))+
    '<div class="st-vmsg '+(error?'st-danger':'')+'" role="status" aria-live="polite">'+esc(error||message)+'</div>'+
    (last?info('上次成功备份 · '+date(last.time),(old?'此前的来源'+pathText(last.source):'')+pathText(last.path)+
      Number(last.count)+' 个文件 · '+amount(last.bytes)+' · 已校验',btn('last','查看副本','folder-open','st-link',disabled)):'<p class="st-nocopy">还没有成功备份记录。</p>')+'</section></div>'
 }
 async function validate(){
  const g=++generation
  const path=db.settings.vault
  checking=!!path;error='';valid=false;render()
  try{if(path){await checkFolder(path);if(g===generation)valid=true}}
  catch(err){if(g===generation)error=err.message}
  finally{if(g===generation){checking=false;render()}}
 }
 async function command(op){
  const source=db.settings.vault
  if(op==='locate'){
   const [next]=await pick('folder')
   if(!next)return
   await checkFolder(next)
   if(inside(meta.root,next)||inside(next,meta.root))throw Error('请在工作台安装目录以外选择独立的记忆库。')
   if(!await confirmBox('只把以下现有目录作为 Obsidian 入口和手动备份来源，不迁移文件。\n\n'+next,'使用这个记忆库目录？'))return
   db.settings.vault=next;valid=true;save();await flush()
   message='已更新记忆库位置。';return
  }
  if(op==='last'){await openPath(db.settings.vaultBackup.path);return}
  if(!source||!valid)return
  try{await checkFolder(source)}
  catch(err){valid=false;throw err}
  if(op==='launch'){await rpc('vault',{path:source});return}
  if(op==='folder'){await openPath(source);return}
  if(op==='backup'){
   if(activeBackup){toast('已有备份正在进行');return}
   const [dest]=await pick('folder')
   if(!dest)return
   keepOut(dest,source)
   if(!await confirmBox('来源目录\n'+source+'\n\n备份位置\n'+dest+'\n\n将复制该目录下的文件，可能包含个人记录。请确认目标目录可信。','新建并核验本地副本？'))return
   activeBackup=true
   message='正在复制并逐份校验。请暂时不要修改源目录。'
   render()
   try{
    const r=await rpc('backup',{source,dest})
    if(!r?.path||!r.time||!Number.isInteger(r.count))throw Error('未收到完整校验结果，请核对备份目录。')
    db.settings.vaultBackup={...r,source};save()
    message='新副本已核对，可通过「查看副本」打开。'
    try{await flush()}catch(err){throw Error('副本已核对，但工作台未存下这次记录。'+r.path+'。'+err.message)}
    toast('记忆库副本已核验')
   }finally{activeBackup=false}
  }
 }
 holder.onclick=async ev=>{
  const a=ev.target.closest('[data-st]')
  if(!a||busy)return
  const op=a.dataset.st
  generation++;checking=false;busy=true;error='';message='';render()
  try{await command(op)}
  catch(err){message='';error=err.message||'本地操作失败，请重试。';toast(error)}
  finally{busy=false;render();holder.querySelector('[data-st="'+op+'"]')?.focus({preventScroll:true})}
 }
 root.addEventListener('returning',()=>{if(!busy)validate()})
 root.addEventListener('beforeleave',e=>{if(busy&&activeBackup){e.preventDefault();toast('正在核验备份，完成后即可返回。')}})
 validate()
}

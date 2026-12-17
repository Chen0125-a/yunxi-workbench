import {defaultTemplates} from './flows.js'

// The public build starts with examples that do not depend on the maintainer's machine.
export function initial(){
 const now=Date.now()
 const samples=[
  ['story','视频制作','从素材写分镜','分配镜头','根据 {{素材清单}} 写一份 {{时长}} 的分镜表。每个镜头写清画面、时长和声音。把缺失的素材单独列出，最后核对总时长。'],
  ['brief','项目协作','从想法定范围','立项','我要做 {{项目}}，给 {{使用者}} 使用。列出首次能交付的最小成果、三个关键取舍和验证方法。先指出影响方案的未知项。'],
  ['explain','学习','用一个例子讲清楚','复述','请用日常生活中的一个例子解释 {{概念}}。请等我用自己的话讲一遍，再指出我讲对和遗漏的地方。'],
  ['review','项目协作','复盘这次改动','交付','根据 {{改动记录}} 写出原来的问题、这次决定、留下的风险和复测方法。区分已经验证和仍待验证的事项。']
 ]
 const prompts=samples.map(([id,scene,title,stage,body],i)=>({id:'example-'+id,title,scene,stage,body,original:body,category:'入门示例',source:'云汐内置示例',kind:'模板',updated:now-i,version:1,verified:false,history:[]}))
 return {notes:[],docs:[],templates:defaultTemplates(),flows:[],skills:[],resources:[],prompts,projects:[],recent:[],
  settings:{wallpapers:[],theme:'blue',motion:true,vault:''}}
}

const fs=require('fs'),path=require('path')
module.exports=root=>{
 const output=path.join(root,'reference.png')
 fs.writeFileSync(output,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'))
 const doc=path.join(root,'项目说明.md')
 fs.writeFileSync(doc,'# 临时测试档案\n使用工作台预览图片测试项目导入，保留引用。')
 const step={title:'初查',goal:'检验样本',input:'样图',action:'打开样图',intervention:'查看裁切',prompt:'先按原始尺寸检查样图的边界，列出可能裁切的部分。',origin:'本次编写',verification:'待验证',result:'尚未核验',output:'核查单',accept:'边缘完整',links:['ref:1']}
 return {workflow:{title:'分步复核',summary:'登记后检查样图',steps:[step,{...step,title:'复查',prompt:'再将画面按发布尺寸缩放，对照原图逐项复查裁切边缘。'}],newSkills:[]},workspace:root,output,design:'检查从提案到项目概览的路径',handoff:'查看测试档案与截图',archiveFiles:[doc],
 checkpoint:{title:'首轮本机验证',change:'登记演示图和测试说明',verification:'待检查落库结果',evidence:[doc]}}
}

// Each entry is bound to a stable guide ID, and to the exact name used for the test.
// A video, an imported verification flag or a past project never supplies this evidence.
export const trials={
 three:['Three.js','house','在网页里转动建筑模型，查看正面、侧面和屋顶。','拖动换角度，松开后视角停在你选的位置。'],
 python:['Python','batch','按同一个规则批量处理文件，省去逐个改名的操作。','用 Python 给 3 份样本文档按日期编号。这里显示脚本实际输出的文件名。'],
 js:['JavaScript','switch','让页面响应操作。点一次开关，画面和按钮文字一起变。','点击开关，在日景和夜景之间切换。'],
 css:['CSS','ease','给同样的移动设置不同速度，让物体在接近终点时自然停下。','两点同时出发。上面匀速，下面先快后慢。'],
 parallax:['视差滚动','parallax','滑动页面时，近景移动得比远山快，平面插画就有了纵深。','上下拖动山景，比较前后两层的速度。'],
 sticky:['吸顶导航','sticky','页面往下滚时，栏目名到达顶部就停住，下面的内容继续移动。','在预览里向下滚动，观察「海岸路线」停在哪里。'],
 hover:['悬停菜单','menu','把鼠标移到入口上就能看到选项，移出后收起。','试着悬停或点击「选择季节」，也可以用 Tab 和回车。'],
 blender:['Blender',null,'搭建三维场景，调整材质和灯光，再从相机角度渲染。','在 Blender 中添加立方体，切到相机视角查看构图。'],
 webgl:['WebGL','wave','让显卡同时绘制数千个光点，组成会起伏的波浪。','拖动画面，改变视角。'],
 captions:['逐词字幕',null,'让屏幕上的字幕跟着说话节奏出现。','对照时间轴，将句子按短语拆开，逐段设置出现时间。'],
 sheet:['表格公式','sheet','用秒数和帧率计算总帧数。','修改时长，查看每个镜头与合计的变化。'],
 palette:['设计变量','tokens','让一组组件共用颜色和圆角。','调整参数，查看不同位置的组件。'],
 feedback:['按钮反馈','feedback','让操作有明确的反馈。','按住按钮，再移到外面松开。'],
}
export const labNames=new Set(['batch','switch','ease','sticky','menu','feedback','tokens','sheet'])
export const movieNames=new Set()
export const previewLabel={wave:'WebGL 实时绘制',house:'Three.js · 拖动旋转',parallax:'上下拖动'}

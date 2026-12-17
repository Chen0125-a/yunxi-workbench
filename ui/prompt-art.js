// A small set of original ink drawings with translucent paper fills.
const drawings={
 book:'<path class="wash" d="M6 19Q24 16 33 25Q42 16 60 19V51Q41 48 33 56Q24 48 6 51Z"/><path d="M6 19v32q18-3 27 5 9-8 27-5V19M33 51V21q-9-9-22-8v31q13-1 22 7 9-8 22-7V13q-13-1-22 8M17 23l9 3m-9 5 9 3m14-7 8-3m-8 11 8-3"/><path class="solid" d="M39 18v17l5-5 5 2V14Z"/>',
 light:'<path class="wash" d="M27 47C26 38 13 37 15 22a18 18 0 0 1 36 4c0 10-10 14-10 21Z"/><path d="M25 45c0-6-11-8-11-20a19 19 0 0 1 38 0c0 12-11 14-11 20M25 49h16m-15 6h14m-10 5h6M3 24h5m49 0h5M9 6l4 4m43-5-4 5M8 43l4-4m46 4-4-4"/><path class="solid" d="m35 13-12 16h9l-2 12 13-17h-9Z"/>',
 search:'<circle class="wash" cx="26" cy="26" r="20"/><circle cx="26" cy="26" r="20"/><path d="M13 26a13 13 0 0 1 13-13M40 40l6 6"/><path class="solid" d="m42 48 6-6 12 12q3 3 0 6t-6 0Z"/><path d="m18 28 6 5 11-13"/>',
 compass:'<circle class="wash" cx="33" cy="33" r="26"/><circle cx="33" cy="33" r="26"/><path d="M13 33h4m32 0h4M33 13v4m0 32v4M17 48l9-22 22-9-9 22Z"/><path class="solid" d="m26 26 22-9-9 22Z"/><circle class="dot" cx="33" cy="33" r="2.5"/>',
 scale:'<path d="M32 13v41M19 57h27M9 20l47-7M16 19 6 39h20L16 19Zm33-5L39 34h20L49 14Z"/><circle class="solid" cx="32" cy="16" r="4"/><path class="solid" d="M3 39q13 20 26 0Zm33-5q13 20 26 0Z"/>',
 plane:'<path class="wash" d="m4 28 56-21-17 50-16-15-9 8 1-14Z"/><path d="m4 28 56-21-17 50-16-15-9 8 1-14ZM19 36 60 7M27 42 60 7"/><path class="solid" d="m18 50 1-14L60 7 27 42Z"/><path d="m3 52 7-6M10 60l8-5"/>',
 movie:'<path class="wash" d="M7 25h51v27a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4Z"/><path d="M7 25h51v27a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4ZM7 25 5 14 54 4l3 11ZM16 12l9 9m5-12 9 9m5-11 9 8"/><path class="solid" d="m27 33 13 7-13 8Z"/>',
 folder:'<path class="wash" d="M7 51V15h18l7 7h24v29Z"/><path d="M7 50V15q0-3 3-3h14l7 6h21q4 0 4 4v4M7 50l6-22h49l-6 23q-1 3-5 3H11q-4 0-4-4Z"/><path d="M22 36h13"/>'
}
export function symbol(name){
 if(/学|复习|读书|培训|知识/.test(name))return 'book'
 if(/找方向|定位|探索|路线/.test(name))return 'compass'
 if(/决定|决策|比较|评估/.test(name))return 'scale'
 if(/调研|核实|研究|搜索/.test(name))return 'search'
 if(/想清|灵感|思考|创意/.test(name))return 'light'
 if(/发布|推广|运营/.test(name))return 'plane'
 if(/视频|影视|剪辑|动效/.test(name))return 'movie'
 return 'folder'
}
export function art(name){
 return '<svg aria-hidden="true" class="pt-art" viewBox="0 0 66 66" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">'+drawings[symbol(name)]+'</svg>'
}

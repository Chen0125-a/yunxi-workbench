// Use decoded pixels and the actual preview surface, including the Windows scale.
export function pixelInfo(surface,source,item){
 const w=source?.naturalWidth||source?.videoWidth,h=source?.naturalHeight||source?.videoHeight
 if(!item||!w||!h||!surface.clientWidth||!surface.clientHeight)return ''
 const scale=(item.fit==='contain'?Math.min:Math.max)(surface.clientWidth/w,surface.clientHeight/h)*devicePixelRatio*item.zoom/100
 return w+' × '+h+' px  ·  '+(scale>1.01?'放大到 '+Math.round(100*scale)+'%，细节可能变软':'原图像素充足')
}

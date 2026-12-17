// Four terrain layers. Each samples the same drag at a different speed.
const {PI,sin,cos,abs,pow}=Math,clamp=v=>Math.max(0,Math.min(v,1))
const ease=v=>1-pow(1-clamp(v),3)
const rand=i=>{const x=sin(i*385.72+181.23)*12528.413;return x-Math.floor(x)}
export function illustrate(c,mode,t,w,h,u=0,v=0,over=null){
 const k=Math.min(w/668,h/360),W=w/k,H=h/k,L=(720-W)/2,top=(360-H)/2
 c.scale(k,k);c.translate(-L,-top)
 const color=(...stops)=>{const g=c.createLinearGradient(0,top,0,360-top);stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g}
 const rect=(x,y,a,b,s,r=0)=>{c.fillStyle=s;if(!r){c.fillRect(x,y,a,b);return}c.beginPath();c.roundRect(x,y,a,b,r);c.fill()}
 const bg=(...s)=>rect(L,top,W,H,s.length===1?s[0]:color(...s))
 const disc=(x,y,r,s)=>{c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=s;c.fill()}

 const shape=(a,s)=>{c.fillStyle=s;c.beginPath();for(let i=0;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.closePath();c.fill()}
 const line=(x,y,a,b,s,d=1)=>{c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=s;c.lineWidth=d;c.stroke()}
 const glow=(x,y,r,s)=>{const g=c.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,s);g.addColorStop(1,s.slice(0,7)+'00');disc(x,y,r,g)}


 const hills=(offset=0,red=false)=>{
  bg(...(red?['#eadbc6','#f7e9d7','#d3ae90']:['#729fcb','#ffe5bc','#d69375']))
  const a=480-offset*.12
  glow(a,109,108,'#ffcc88bd');disc(a,109,36,red?'#d75439':'#fff2bd')
  const pal=red?['#c58563','#a65646','#563740','#162d34']:['#ac928d','#616f87','#284862','#0d283d']
  for(let j=0;j<4;j++){
   const pts=[L-2,360-top+3]
   const height=x=>{
    const n=x+offset*[.12,.43,.95,1.82][j]
    return 153+44*j+35*sin(n/97-2*j)+17*cos(n/48+j)+8*sin(n/21)+2.3*sin(n/3)+rand(Math.floor(n/2))*2
   }
   for(let x=L-2;x<=720-L+4;x+=2)pts.push(x,height(x))
   pts.push(725-L,365-top);shape(pts,pal[j])
   if(j>=2)for(let i=-45;i<=70;i++){
    const x=i*22+rand(i)*18-offset*(j===2?.95:1.82),y=height(x)+10,r=12+rand(i+106)*30*(j-1)
    if(x<L-10||x>740-L)continue
    for(let b=0;b<3;b++)shape([x,y-r+b*r*.21,x-r*(.13+b*.05),y-r*.43+b*r*.21,x+r*(.13+b*.05),y-r*.43+b*r*.21],pal[j])
   }
  }
  for(let i=0;i<6;i++){
   const x=208+22*i-offset*.3,y=90+sin(i)*11+i*3
   line(x-6,y-3,x,y,'#384959',1.3);line(x,y,x+6,y-4,'#384959',1.3)
  }
 }
 hills(sin(t*.86+u+v*4)*86,false)
}

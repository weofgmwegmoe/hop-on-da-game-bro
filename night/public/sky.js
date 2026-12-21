export function sky(){
 const c=document.querySelector("canvas"),p=c.getContext("2d")
 let seed=151
 function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
 const w=c.width=1800,h=c.height=410
 const grad=p.createLinearGradient(0,0,0,h)
 ;['#071337','#133897','#6054d1','#d493d8','#102668'].forEach((v,i)=>grad.addColorStop(i/4,v))
 p.fillStyle=grad;p.fillRect(0,0,w,h)
 for(let i=0;i<1300;i++){
  let x=rnd()*w,y=rnd()*285,s=rnd()*1.7
  p.fillStyle='rgba(213,249,255,'+rnd()+')';p.fillRect(x,y,s,s)
  if(i%53===0){p.fillRect(x-4,y,10,1);p.fillRect(x,y-4,1,10)}
 }
 for(let i=0;i<16;i++){
  const a=rnd()*w,b=rnd()*177+8
  p.fillStyle=i%2?'#ecd6ff':'#e6ffbc'
  p.fillRect(a-6,b,15,3);p.fillRect(a,b-6,3,15);p.fillRect(a-2,b-2,7,7)
 }
 const x=1410,y=136
 const glow=p.createRadialGradient(x,y,25,x,y,180)
 glow.addColorStop(0,'#a1e8ffbf');glow.addColorStop(1,'#91dfff00');p.fillStyle=glow;p.fillRect(x-180,y-180,360,360)
 p.fillStyle='#d9f5ff';p.beginPath();p.arc(x,y,62,0,Math.PI*2);p.fill()
 for(let i=0;i<42;i++){
  const a=rnd()*w,b=85+rnd()*160
  p.fillStyle='#afdcff32';p.beginPath();p.ellipse(a,b,30+rnd()*146,1+rnd()*4,-.02,0,7);p.fill()
 }
 function tree(a,b,s){
  p.fillRect(a-s*.02,b-s,s*.04,s)
  for(let i=0;i<6;i++){
   const d=s*(.065+i*.025),t=b-s+i*s*.12
   p.beginPath();p.moveTo(a,t);p.lineTo(a+d,t+s*.32);p.lineTo(a,t+s*.27);p.lineTo(a-d,t+s*.32);p.fill()
  }
 }
 for(let i=0;i<5;i++){
  p.fillStyle=['#425dcc','#223f9c','#132c70','#0a1b4c','#061334'][i]
  let pts=[[0,h]]
  let jitter=0
  for(let a=0;a<=w;a+=5){
   jitter=jitter*.82+(rnd()-.5)*(10-i)
   const b=208+i*43+Math.sin(a/100+i*3)*29+Math.cos(a/62+i*2)*17+jitter-(a>1500?(a-1500)*.38:0)
   pts.push([a,b])
   if(i>=2&&rnd()<.68)tree(a,b+6,(i-1)*(6+rnd()*14))
  }
  p.beginPath();pts.forEach(([a,b])=>p.lineTo(a,b));p.lineTo(w,h);p.fill()
 }
 for(let i=0;i<32;i++){let a=rnd()*w;if(a>1510||a<1120)tree(a,h,40+rnd()*123)}

 function pixel(x,y,size,art){
  const colors=['','#161837','#b8f4ff','#897cf8','#e8f5ff','#ffe5ae','#e49dbd']
  art.forEach((line,v)=>[...line].forEach((s,u)=>{
   if(s==='.')return
   p.fillStyle=colors[+s];p.fillRect(x+u*size,y+v*size,size,size)
  }))
 }
 pixel(1170,110,4,['.........44','........442','.......422.','......422..','.....422...','....22.....','...2.......','..2........'])
 pixel(1450,292,6,['....1111.........','...133331........','..13333331.......','..13424441.......','..13222221.......','...111111....11..','..13333331..1551.','.113333311..1551.','.113333311...11..','..1111111111111..','...11..11....11..','...11..11....11..','..111.111........'])
 pixel(1563,336,5,['.66..66.','66666666','66666666','.666666.','..6666..','...66...'])
}

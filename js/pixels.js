export function rect(c,color,x,y,w,h){
  c.fillStyle=color;c.fillRect(Math.floor(x),Math.floor(y),w,h);
}
export function poly(c,color,points){
  c.fillStyle=color;c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(Math.floor(x),Math.floor(y)):c.moveTo(Math.floor(x),Math.floor(y)));
  c.closePath();c.fill();
}
export function shadow(c,x,y,w,h){
  c.fillStyle='#241b204c';c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
}

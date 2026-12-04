import {SIZE,CHUNK,CHUNK_COUNT,river,bridge,nearestBridge,lake,biome,road,railway,nearby,noise,clamp,buildings,dist} from './world.js';
import {places,regionLabels,regionNames,routes} from './frontier.js';
import {rect,poly,shadow} from './pixels.js';
import {interiorBase,furniture,siteArt,ridge} from './scenery.js';
import {doorById} from './interiors.js';
import {canLoot} from './loot.js';
import {breeds} from './activities.js';

export function cover(canvas) {
  const c=canvas.getContext('2d');
  const w=canvas.width=640,h=canvas.height=360;
  const sky=c.createLinearGradient(0,0,0,251);
  sky.addColorStop(0,'#5d3940');sky.addColorStop(.55,'#c4724c');sky.addColorStop(1,'#edaf65');
  rect(c,sky,0,0,w,h);
  for(let i=0;i<130;i++){
    const x=noise(i,1)*w,y=noise(i,2)*205;
    rect(c,i%3?'#edb28224':'#6e3d4240',x,y,6+noise(i,3)*105,1+noise(i,4)*2);
  }
  const sx=481,sy=121;
  for(let y=-50;y<=50;y++){
    const r=Math.floor(Math.sqrt(2500-y*y));
    rect(c,y%6===0?'#ffe9ae':'#ffdc98',sx-r,sy+y,r*2+1,1);
  }
  const ridges=[
    ['#95604f',[[0,190],[90,147],[182,166],[219,135],[263,151],[294,120],[328,135],[360,174],[437,183],[483,168],[536,140],[584,157],[640,126]]],
    ['#79483e',[[0,212],[76,197],[137,168],[202,163],[223,147],[255,145],[283,165],[302,199],[347,217],[445,216],[507,192],[541,181],[561,185],[594,159],[640,165]]],
    ['#5b3731',[[0,239],[100,208],[193,222],[240,198],[269,198],[285,188],[320,188],[348,221],[420,246],[494,221],[526,209],[553,208],[585,185],[626,182],[640,197]]],
    ['#492c28',[[0,240],[67,236],[147,255],[234,240],[285,252],[332,245],[388,272],[476,263],[539,229],[600,234],[640,218]]]
  ];
  ridges.forEach(([color,points],layer) => {
    const top=[];
    for(let i=1;i<points.length;i++){
      const [x0,y0]=points[i-1],[x1,y1]=points[i];
      for(let x=x0;x<x1;x+=3) top.push([x,Math.round((y0+(y1-y0)*(x-x0)/(x1-x0)+noise(x,layer)*4)/3)*3]);
    }
    top.push(points.at(-1),[640,360],[0,360]);
    poly(c,color,top);
    for(let i=0;i<115;i++){
      const x=noise(i,9+layer)*w,y=top[Math.min(top.length-3,Math.floor(x/3))][1]+noise(i,27+layer)*25;
      rect(c,layer%2?'#da86552c':'#f1aa6d26',x,y,2+noise(i,50)*25,1);
    }
  });
  poly(c,'#71452f',[[304,359],[366,344],[458,326],[529,308],[548,290],[529,275],[495,264],[480,258],[485,254],[504,263],[551,275],[572,290],[558,311],[478,341],[429,359]]);
  poly(c,'#a56543',[[315,359],[385,345],[472,327],[530,308],[554,289],[536,276],[485,258],[501,264],[543,276],[562,290],[539,312],[479,333],[389,355],[373,359]]);
  for(let i=0;i<580;i++){
    const x=noise(i,72)*640,y=270+noise(i,74)*90;
    rect(c,['#bd774427','#1d18197f','#db8a493b','#2d1f24aa'][i%4],x,y,1+noise(i,75)*11,1+noise(i,76)*2);
  }
  for(let i=0;i<47;i++){
    const x=noise(i,96)*w,y=281+noise(i,97)*86;
    if(x>350&&x<556&&i%3) continue;
    const s=1+Math.floor((y-280)/23);
    if(i%3===0) cactus(c,x,y,s,'#302724','#46372a');
    else grass(c,x,y,s,'#2a2221');
  }
  // The rider and horse are drawn at a larger pixel scale for the title scene.
  c.save();
  c.translate(484,302);c.scale(3.2,3.2);
  horse(c,0,0,1,1.3,'#472d2a');
  person(c,{x:1,y:-11,coat:'#855136',hat:'#2b211f',angle:0,walk:0});
  c.restore();
  for(let i=0;i<9;i++){
    const x=452+noise(i,83)*38,y=303+noise(i,84)*10;
    rect(c,'#d58f5e53',x,y,2+noise(i,85)*7,2);
  }
  const birds=[[407,84],[422,78],[435,85],[447,75]];
  for(const [x,y] of birds){
    rect(c,'#412d31',x-3,y,3,1);rect(c,'#412d31',x,y+1,2,1);rect(c,'#412d31',x+2,y,3,1);
  }
}

const terrainCache = new Map();
const terrainColors={
  city:['#a57d59','#ab835d','#a17b58','#ae8561'],
  valley:['#7a8155','#7f875a','#81895a','#828c5e'],
  woods:['#5d6142','#626747','#565d3e','#68704b'],
  desert:['#a77b51','#aa7f55','#a27850','#af8258'],
  snow:['#aab0ac','#b8bdb8','#aeb7b4','#b9c0bc']
};
function tile(cx,cy) {
  const key=cy*CHUNK_COUNT+cx;
  if(terrainCache.has(key)) return terrainCache.get(key);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=CHUNK;
  const c=canvas.getContext('2d');
  for(let y=0;y<CHUNK;y+=8) for(let x=0;x<CHUNK;x+=8){
    const wx=cx*CHUNK+x+4,wy=cy*CHUNK+y+4;
    const n=noise(wx,wy), riverDistance=Math.abs(wx-river(wy));
    const climate=biome(wx+Math.floor((noise(wx,wy+13)-.5)*55),wy+Math.floor((noise(wy,wx+11)-.5)*40));
    let colors=terrainColors[climate];
    if(road(wx,wy)) colors=climate==='snow'?['#9b988c','#a1a094','#a8a79a','#a09e91']:['#b08459','#b4885e','#b68d63','#ab8057'];
    if(riverDistance<48) colors=['#857655','#958362','#9a8b65','#877855'];
    if(riverDistance<36) colors=bridge(wy)?['#80563b','#a1714c','#96704b','#865b3c']:['#3d6261','#456b68','#4a706a','#426462'];
    if(lake(wx,wy)) colors=climate==='snow'?['#77969c','#83a4ab','#8da6aa','#7f9da3']:['#506c69','#57746f','#55756f','#5b7b76'];
    rect(c,colors[Math.floor(n*4)],x,y,8,8);
    if(n>.49) rect(c,n>.75?'#f3d09a30':'#302a2633',x+n*5,y+noise(wy,wx)*5,n>.8?3:2,1);
    if(railway(wx,wy)){
      const middle=4548+Math.sin((wx-3940)/330)*42-cy*CHUNK;
      if(x%16===0) rect(c,'#584235',x,middle-9,3,18);
      rect(c,'#544b43',x,middle-6,9,2);rect(c,'#b3a38a',x,middle+5,9,1);
    }
  }
  for(let y=0;y<CHUNK;y+=5){
    const wy=cy*CHUNK+y,x=river(wy)-cx*CHUNK;
    if(bridge(wy)){
      rect(c,'#513a2b',x-43,y,86,1);
      if(Math.abs(wy-nearestBridge(wy))>29) rect(c,'#d09f6d',x-45,y,90,3);
    }else if(noise(cy,y)>.4) rect(c,'#a3bc9c52',x-24+noise(y,cx)*44,y,4+noise(y,cy)*14,1);
  }
  terrainCache.set(key,canvas);
  if(terrainCache.size>100) terrainCache.delete(terrainCache.keys().next().value);
  return canvas;
}
function cactus(c,x,y,s,color='#485a42',light='#75805a'){
  rect(c,color,x-2*s,y-15*s,4*s,15*s);rect(c,color,x-6*s,y-11*s,3*s,7*s);
  rect(c,color,x-5*s,y-6*s,5*s,3*s);rect(c,color,x+4*s,y-13*s,3*s,9*s);
  rect(c,color,x+1*s,y-7*s,5*s,3*s);rect(c,light,x,y-14*s,s,11*s);
}
function grass(c,x,y,s,color='#685c3b'){
  rect(c,color,x,y-4*s,s,4*s);rect(c,color,x-2*s,y-2*s,s,2*s);
  rect(c,color,x+2*s,y-3*s,s,3*s);rect(c,color,x-3*s,y-4*s,s,s);
}
function building(c,o,t,clock,g){
  const {id,x,y,w,h,color,name,style}=o,l=x-w/2,top=y-h/2,bottom=y+h/2;
  const flat=style==='stone'||style==='industrial',night=t<6||t>18;
  shadow(c,x+(t-12)*2,y+13,w*.62,h*.67);
  rect(c,'#49362b',l-5,top+9,w+10,h+10);
  rect(c,color,l,top+12,w,h);
  if(flat){
    for(let py=y+1;py<bottom;py+=7){
      rect(c,'#d3b99a50',l,py,w,1);
      for(let px=l+5+(py%3)*5;px<l+w;px+=14) rect(c,'#3b271f30',px,py,1,6);
    }
    rect(c,'#60514b',l-4,top-10,w+8,y-top+13);
    rect(c,'#b3a08a',l-4,top-12,w+8,5);rect(c,'#796960',l+3,top-5,w-6,5);
    if(style==='industrial') for(let px=l+3;px<l+w;px+=6) rect(c,'#98766356',px,top+1,2,y-top);
  }else{
    for(let px=l+3;px<l+w;px+=5) rect(c,'#3b271f40',px,top+13,1,h-2);
    const ridge=style==='chapel'?30:style==='barn'?29:style==='cottage'?17:23;
    poly(c,'#4e3830',[[l-7,top+4],[x,top-ridge],[l+w+7,top+4],[l+w+7,y+6],[l-7,y+6]]);
    poly(c,color,[[l-5,top+2],[x,top-ridge+1],[l+w+5,top+2],[x,y-11]]);
    for(let row=top+3;row<y+4;row+=5) rect(c,'#e1ac7648',l-3,row,w+6,1);
  }
  if(style==='tower'||style==='chapel'){
    const tx=style==='chapel'?x:l+18;
    rect(c,color,tx-11,top-36,22,44);rect(c,'#dcc29c',tx-11,top-16,22,2);
    rect(c,'#524537',tx-4,top-28,8,11);
    if(style==='chapel'){
      poly(c,'#5f4b47',[[tx-14,top-32],[tx,top-51],[tx+14,top-32]]);
      rect(c,'#d0ac72',tx-1,top-57,2,10);rect(c,'#d0ac72',tx-4,top-54,8,2);
    }else{
      rect(c,'#5b4135',tx-14,top-41,28,5);
      rect(c,night?'#f1ba6e':'#8c8771',tx-4,top-28,8,7);
    }
  }
  rect(c,'#312520',l-7,y+5,w+14,4);
  if(style==='awning'){
    for(let i=0;i<Math.floor((w+10)/5);i++) rect(c,i%2?'#ccb384':color,l-5+i*5,y+7,5,8);
    rect(c,'#795b43',l-5,y+15,w+10,1);
  }
  if(['porch','awning','tower','stone'].includes(style)){
    const col=style==='stone'?'#d0bfa1':'#c79764';
    for(const xx of [l+4,l+w-6]) rect(c,col,xx,y+14,3,bottom-y-10);
  }
  if(style==='industrial'||style==='cottage'){
    const sx=l+w*.77;
    rect(c,'#573e34',sx,top-19,9,24);rect(c,'#8e6e5c',sx-2,top-21,13,3);
    for(let i=0;i<5;i++){
      const age=(clock*9+i*8)%25;
      rect(c,'#d9b39a45',sx+3+age*.53,top-24-age,2+Math.floor(age/5),2+Math.floor(age/7));
    }
  }
  const door=doorById.get(id);
  const open=door&&!door.top&&dist(g.p,door)<34&&(!g.rooms[id].locked||g.state.items.key);
  const width=style==='barn'?23:14;
  rect(c,'#d1a26d',x-width/2,bottom-18,width,18);
  rect(c,open?'#241b17':style==='barn'?'#6c4a35':'#584239',x-width/2+2,bottom-16,width-4,16);
  if(!open) rect(c,'#b99b6d',x+3,bottom-7,1,2);
  if(door?.top){
    rect(c,'#ad8e6e',x-11,top-12,22,10);
    rect(c,dist(g.p,door)<34?'#2d221b':'#6d4c38',x-8,top-10,16,8);
  }
  for(const wx of style==='industrial'?[l+8,l+25,l+w-35,l+w-17]:[l+11,l+w-22]){
    rect(c,'#453125',wx-2,bottom-17,14,13);
    rect(c,night?'#f5c177':'#6b7b76',wx,bottom-15,10,9);
    rect(c,'#654c3a',wx+4,bottom-15,1,9);
  }
  const signWidth=name.length*4+10;
  rect(c,'#38291f',x-signWidth/2,y+12,signWidth,10);
  c.fillStyle='#efd1a0';c.font='bold 6px monospace';c.textAlign='center';c.fillText(name,x,y+19);
  rect(c,'#9b7958',l-3,bottom,w+6,7);
  for(let xx=l-1;xx<l+w;xx+=5) rect(c,'#c1946b',xx,bottom,3,7);
}
function object(c,o,t,clock,g) {
  const {x,y,kind,variant}=o;
  if(kind==='building'){building(c,o,t,clock,g);return;}
  if(kind==='site'){siteArt(c,o,clock);return;}
  if(kind==='ridge'){ridge(c,o,biome(x,y)==='snow');return;}
  if(kind==='grass'){grass(c,x,y,1+Math.floor(variant*3));return;}
  shadow(c,x+5,y+3,o.r||5,(o.r||5)*.48);
  if(kind==='pine'||kind==='snowpine'||kind==='oak'){
    const h=32+Math.floor((variant||.5)*25),snow=kind==='snowpine';
    rect(c,'#433a2b',x-2,y-14,4,14);
    for(let i=0;i<3;i++){
      const yy=y-h+i*9,ww=10+i*4;
      poly(c,i%2?'#40533e':'#354636',kind==='oak'?[[x-ww*.7,yy+6],[x+ww*.75,yy+5],[x+ww,yy+16],[x+ww*.5,yy+24],[x-ww*.65,yy+23],[x-ww,yy+15]]:
        [[x,yy],[x-ww,yy+22],[x+ww,yy+22]]);
      poly(c,snow?'#b8c5c0':'#657252',[[x,yy+2],[x-ww+4,yy+18],[x+1,yy+15]]);
    }
  }else if(kind==='cactus') cactus(c,x,y,1+Math.floor(variant*1.6));
  else if(kind==='rock'){
    poly(c,'#655849',[[x-13,y-1],[x-8,y-11],[x+3,y-15],[x+13,y-6],[x+12,y+4],[x-8,y+5]]);
    poly(c,'#92816a',[[x-8,y-11],[x+3,y-15],[x+10,y-7],[x-3,y-4],[x-13,y-1]]);
  }else if(kind==='tent'){
    poly(c,'#bc956e',[[x-23,y+8],[x-11,y-22],[x+13,y-22],[x+25,y+8]]);
    poly(c,'#6f503e',[[x-23,y+8],[x-11,y-22],[x+2,y+8]]);
    poly(c,'#382922',[[x-20,y+7],[x-11,y-15],[x-4,y+7]]);
    rect(c,'#e2b486',x-11,y-22,24,2);
  }else if(kind==='lamp'){
    rect(c,'#40352a',x,y-27,3,27);rect(c,'#352924',x-4,y-29,11,3);
    rect(c,'#f1c57b',x-2,y-26,7,6);
  }else if(kind==='fire'){
    rect(c,'#4c3627',x-7,y-3,15,4);
    rect(c,'#e47b36',x-5,y-8,10,7);rect(c,'#ecad57',x-2,y-11-Math.sin(clock*10)*3,5,9);
    rect(c,'#ffdb8d',x,y-7,2,5);
    for(let i=0;i<6;i++) rect(c,'#79645b50',x+Math.sin(clock+i)*i,y-15-((clock*9+i*7)%41),2+i,2+i);
  }else if(kind==='crate'){
    rect(c,'#5c412c',x-7,y-10,15,13);rect(c,'#9b734c',x-6,y-9,12,9);
    rect(c,'#c39762',x-5,y-8,10,1);rect(c,'#745338',x-1,y-9,2,10);
  }else if(kind==='fence'){
    rect(c,'#76573d',x-21,y-10,42,3);rect(c,'#9f764d',x-21,y-5,42,2);
    for(const dx of [-20,0,20]) rect(c,'#59422e',x+dx,y-14,3,15);
  }else if(kind==='wagon'){
    rect(c,'#4e392d',x-19,y-9,38,12);rect(c,'#a0754b',x-18,y-13,36,9);
    for(const dx of [-12,11]){rect(c,'#372720',x+dx-4,y-3,9,9);rect(c,'#987456',x+dx-2,y-1,5,5);}
  }else if(kind==='trough'){
    rect(c,'#5e4630',x-13,y-6,26,10);rect(c,'#638484',x-11,y-5,22,4);
  }else if(kind==='well'){
    rect(c,'#756b5a',x-11,y-7,23,12);rect(c,'#3e4743',x-8,y-6,17,5);
    rect(c,'#755639',x-11,y-23,2,19);rect(c,'#755639',x+9,y-23,2,19);
    poly(c,'#9a6548',[[x-14,y-20],[x,y-31],[x+14,y-20]]);
  }else if(kind==='bench'||kind==='hitch'){
    rect(c,'#4b382d',x-10,y-9,3,10);rect(c,'#4b382d',x+8,y-9,3,10);
    rect(c,'#b08960',x-13,y-8,26,3);
    if(kind==='bench') rect(c,'#78553e',x-11,y-3,22,4);
  }else if(kind==='barrel'){
    rect(c,'#886446',x-6,y-12,13,13);rect(c,'#57463a',x-6,y-9,13,2);rect(c,'#57463a',x-6,y-3,13,2);
    rect(c,'#aa8054',x-4,y-13,9,3);
  }else{
    rect(c,'#72533c',x-17,y-5,34,8);rect(c,'#a98256',x-14,y-8,27,3);
    rect(c,'#bd986b',x+12,y-6,5,8);
  }
}
export function person(c,e) {
  const {x,y}=e, step=Math.round(Math.sin(e.walk||0)*2), facing=Math.cos(e.angle||0)<0?-1:1;
  if(e.hp<=0){
    shadow(c,x,y,12,4);rect(c,'#382e2a',x-10,y-2,7,4);rect(c,e.coat,x-6,y-4,12,6);
    rect(c,'#c38f68',x+5,y-3,5,4);rect(c,e.hat,x+7,y-4,4,5);
    if(e.down==='knockout') rect(c,'#edca76',x+6,y-10,2,2);
    if(e.down==='bound') rect(c,'#c5a27e',x-1,y-4,2,6);
    return;
  }
  shadow(c,x+3,y+1,9,4);
  rect(c,'#332c29',x-4+step,y-6,3,6);rect(c,'#332c29',x+1-step,y-6,3,6);
  rect(c,'#1e1b1b',x-5+step,y-1,4,2);rect(c,'#1e1b1b',x+1-step,y-1,4,2);
  rect(c,e.hit>0?'#e7b08d':e.coat,x-5,y-16,10,11);
  rect(c,'#392b28',x-5,y-8,10,2);rect(c,'#bf9361',x-1,y-8,2,2);
  rect(c,'#d3986c',x-3,y-21,6,6);rect(c,'#51352c',x+2*facing,y-19,1,1);
  rect(c,e.hat,x-4,y-24,8,5);rect(c,e.hat,x-7,y-20,14,2);
  rect(c,'#b78456',x-4,y-21,8,1);
  if(e.surrendered){
    for(const dir of [-1,1]){
      rect(c,e.coat,x+dir*6-1,y-19,3,7);rect(c,'#c18a65',x+dir*7-1,y-22,3,4);
    }
  }else if(e.swing>0||e.mode==='melee'||e.gun==='fists'){
    c.save();c.translate(x,y-11);c.rotate(e.angle);
    const extended=e.swing>0?Math.round(Math.sin(e.swing/(e.heavy?.34:.24)*Math.PI)*6)+5:1;
    const fist=e.aim||e.block>0?9:5+extended;
    rect(c,e.coat,0,1,6,3);rect(c,'#c18a65',5,1,3,3);
    rect(c,e.coat,1,-4,fist-1,3);rect(c,'#d7a47c',fist,-4,4,4);
    if(e.aim||e.block>0) rect(c,'#d9b795',8,2,4,4);
    c.restore();
  }else if(e.gun){
    c.save();c.translate(x,y-12);c.rotate(e.angle);
    rect(c,e.coat,1,-2,7,3);rect(c,'#c18a65',6,-2,3,3);
    const long=e.gun==='rifle'||e.gun==='repeater';
    rect(c,'#302c2c',8,-2,long?13:7,3);
    rect(c,'#aaabaa',9,-2,long?11:5,1);
    if(e.flash>0) poly(c,'#ffd590',[[14,0],[22,-4],[20,-1],[26,1],[20,3]]);
    c.restore();
  }
}
function horse(c,x,y,dir,walk,coat='#73513e'){
  const s=Math.round(Math.sin(walk)*3);
  shadow(c,x+4,y,17,6);
  c.save();c.translate(Math.floor(x),Math.floor(y));c.scale(dir,1);
  rect(c,'#332b26',-11+s,-11,3,11);rect(c,'#382d27',-5-s,-10,3,10);
  rect(c,'#332b26',6-s,-10,3,10);rect(c,'#382d27',10+s,-11,3,11);
  rect(c,coat,-14,-19,27,12);rect(c,'#9d7050',-13,-19,23,3);
  rect(c,'#402e29',-15,-16,3,10);rect(c,'#402e29',-17,-13,3,8);
  rect(c,coat,9,-25,7,15);rect(c,coat,13,-26,8,8);
  rect(c,'#3f2a28',10,-28,3,12);rect(c,coat,16,-29,2,4);
  rect(c,'#302725',17,-24,2,2);rect(c,'#382b26',20,-21,2,3);
  rect(c,'#a3764b',-5,-19,11,7);rect(c,'#53332b',-6,-20,12,3);
  c.restore();
}
function animal(c,e){
  const d=Math.cos(e.angle)<0?-1:1;
  shadow(c,e.x,e.y,9,4);
  if(e.hp<=0){rect(c,e.coat,e.x-9,e.y-4,17,5);return;}
  rect(c,'#4a362c',e.x-6,e.y-5,2,5);rect(c,'#4a362c',e.x+4,e.y-5,2,5);
  rect(c,e.coat,e.x-8,e.y-10,15,7);
  rect(c,e.coat,e.x+d*7-2,e.y-14,6,7);
  if(e.species==='олень'&&e.hp>0){
    rect(c,'#c8a47f',e.x+d*7,e.y-19,1,6);
    rect(c,'#c8a47f',e.x+d*7-2,e.y-18,5,1);
  }
  if(e.predator) rect(c,e.coat,e.x-d*9,e.y-11,5,2);
}
function diamond(c,x,y,color,size=5){
  poly(c,color,[[x,y-size],[x+size,y],[x,y+size],[x-size,y]]);
}
export function render(canvas,g,cam) {
  const c=canvas.getContext('2d'), w=canvas.width,h=canvas.height;
  const left=Math.round(cam.x-w/2),top=Math.round(cam.y-h/2);
  const {p,state,horse:mount,bullets,particles,tracks,room}=g;
  c.clearRect(0,0,w,h);rect(c,room?'#201815':'#6e5c46',0,0,w,h);c.save();c.translate(-left,-top);
  if(room) interiorBase(c,room,state.time);
  else for(let y=Math.max(0,Math.floor(top/CHUNK));y<=Math.min(CHUNK_COUNT-1,Math.floor((top+h)/CHUNK));y++){
    for(let x=Math.max(0,Math.floor(left/CHUNK));x<=Math.min(CHUNK_COUNT-1,Math.floor((left+w)/CHUNK));x++) c.drawImage(tile(x,y),x*CHUNK,y*CHUNK);
  }
  const visible=e=>e.x>left-110&&e.x<left+w+110&&e.y>top-140&&e.y<top+h+140;
  const scenery=room?room.objects:nearby(left-110,top-140,left+w+110,top+h+140).filter(visible);
  const drawables=scenery.map(o=>({depth:o.kind==='rug'?-1:o.y+(o.h||0)/2,draw:()=>room?furniture(c,o,room,g.clock):object(c,o,state.time,g.clock,g)}));
  for(const e of g.actorsNear(cam,Math.max(w,h)/2+100).filter(visible)){
    if(e.kind==='bottle'||e.kind==='target'){
      if(e.hp>0) drawables.push({depth:e.y,draw:()=>{
        rect(c,'#674a36',e.x-5,e.y-3,10,5);
        rect(c,e.kind==='target'?'#d7ad79':'#456e58',e.x-3,e.y-13,6,10);
        rect(c,e.kind==='target'?'#9c4939':'#759a76',e.x-1,e.y-10,2,3);
      }});
    }else if(e.kind==='clue'||e.kind==='cache'){
      if(!e.used) drawables.push({depth:e.y,draw:()=>{
        rect(c,e.kind==='clue'?'#cfbd89':'#815138',e.x-5,e.y-3,11,7);
        rect(c,'#deb778',e.x-4,e.y-3,9,2);
      }});
    }else if(e.kind==='site'){
      if(!state.claimed[e.id]&&!e.event) drawables.push({depth:e.y,draw:()=>{
        rect(c,'#6b4934',e.x-7,e.y-6,14,9);rect(c,'#c29762',e.x-6,e.y-5,12,2);
        rect(c,'#ddbd80',e.x-1,e.y-3,2,3);
      }});
    }else if(e.kind!=='service') drawables.push({depth:e.y,draw:()=>e.kind==='animal'?animal(c,e):person(c,e)});
  }
  if(!room&&g.state.ownHorse&&visible(mount)) drawables.push({depth:mount.y,draw:()=>horse(c,mount.x,mount.y,Math.cos(mount.angle||0)<0?-1:1,mount.walk,breeds[mount.breed][4])});
  drawables.push({depth:p.y+.1,draw:()=>person(c,p.mounted?{...p,y:p.y-14}:g.search?{...p,y:p.y+3,swing:.11,gun:'fists'}:p)});
  drawables.sort((a,b)=>a.depth-b.depth).forEach(o=>o.draw());
  for(const b of bullets) rect(c,b.enemy?'#edb982':'#ffe6a5',b.x,b.y-10,3,2);
  for(const a of particles) rect(c,a.color,a.x,a.y,a.size,a.size);
  for(const t of g.traces){
    c.strokeStyle=t.life>.07?'#ffe9b7':'#f1bb7777';c.lineWidth=1;c.beginPath();c.moveTo(t.x,t.y);c.lineTo(t.tx,t.ty);c.stroke();
  }
  const dark=room?.id? .12 : clamp((Math.abs(state.time-12)-4)/7,0,1);
  if(dark) rect(c,`rgba(30,34,64,${dark*.55})`,left,top,w,h);
  if(dark>.14){
    c.globalCompositeOperation='screen';
    for(const o of scenery){
      if(!['lamp','fire','building'].includes(o.kind)) continue;
      const y=o.kind==='lamp'?o.y-22:o.kind==='building'?o.y+o.h/2-9:o.y;
      const radius=o.kind==='fire'?46:30;
      const glow=c.createRadialGradient(o.x,y,2,o.x,y,radius);
      glow.addColorStop(0,`rgba(246,140,51,${dark*.55})`);glow.addColorStop(1,'#f68c3300');
      rect(c,glow,o.x-radius,y-radius,radius*2,radius*2);
    }
    c.globalCompositeOperation='source-over';
  }
  if(p.eagle||p.dead){
    if(p.dead){
      c.globalCompositeOperation='color';
      rect(c,'#986d43a8',left,top,w,h);
      c.globalCompositeOperation='source-over';
      rect(c,'#74431224',left,top,w,h);
    }else rect(c,'#1a283475',left,top,w,h);
    if(p.eagle){
      for(const a of tracks.filter(visible)){
        c.globalAlpha=clamp(a.life/12,.15,1);
        rect(c,a.animal?'#f6d673':'#80dbe2',a.x,a.y,3,2);
        rect(c,a.animal?'#f6d673':'#80dbe2',a.x+4,a.y+3,2,2);
      }
      c.globalAlpha=1;
      for(const e of g.interactions().filter(visible)){
        if(canLoot(e)){
          c.strokeStyle='#e9cf8a';c.lineWidth=1;c.strokeRect(e.x-12,e.y-7,24,12);
        }
        diamond(c,e.x,e.y-9-Math.sin(g.clock*5)*3,canLoot(e)?'#ffcd78':'#f9d181');
      }
    }
  }
  const marker=g.goal();
  if(marker&&visible(marker)) diamond(c,marker.x,marker.y-32-Math.sin(g.clock*4)*3,'#ffe29a');
  if(!room&&g.state.pin&&visible(g.state.pin)) diamond(c,g.state.pin.x,g.state.pin.y-20,'#9cdae5');
  for(const id of g.marks.length?g.marks:p.sequence){
    const e=g.entity(id);
    if(!e||!visible(e)||e.hp<=0) continue;
    c.strokeStyle='#ff5345';c.lineWidth=2;c.beginPath();c.moveTo(e.x-5,e.y-16);c.lineTo(e.x+5,e.y-6);
    c.moveTo(e.x+5,e.y-16);c.lineTo(e.x-5,e.y-6);c.stroke();
  }
  c.restore();
  if((p.aim||p.dead)&&g.mouse.inside){
    const {x,y}=g.mouse;
    const color=p.dead?'#ff8b67':'#ffefd2';
    rect(c,color,x-9,y,5,1);rect(c,color,x+5,y,5,1);rect(c,color,x,y-9,1,5);rect(c,color,x,y+5,1,5);rect(c,color,x,y,1,1);
  }else if(g.mouse.inside){
    rect(c,'#231915',g.mouse.x-2,g.mouse.y-2,5,5);
    rect(c,'#ffebc5',g.mouse.x-1,g.mouse.y-1,3,3);
  }
}
export function portrait(canvas,who){
  const c=canvas.getContext('2d');c.scale(2,2);
  rect(c,'#5f4933',0,0,35,35);
  for(let i=0;i<32;i++) rect(c,'#a27d4a47',noise(i,105)*35,noise(i,106)*35,2,1);
  c.save();c.translate(-8,-9);c.scale(1.45,1.45);
  person(c,{...who,x:18,y:34,angle:0,walk:0,gun:null});c.restore();
}

export function chart(canvas,g,center,extent,global=false){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,s=w/extent;
  const x0=center.x-extent/2,y0=center.y-extent*h/w/2;
  rect(c,'#262018',0,0,w,h);
  const project=o=>({x:(o.x-x0)*s,y:(o.y-y0)*s});
  const dot=(e,color,r)=>{const a=project(e);diamond(c,a.x,a.y,color,r);};
  const room=!global&&g.room;
  const player=global&&g.room?g.exterior||doorById.get(g.room.id):g.p;
  if(room){
    const scale=Math.min((w-18)/room.w,(h-18)/room.h),padX=(w-room.w*scale)/2,padY=(h-room.h*scale)/2;
    rect(c,'#7c634d',padX,padY,room.w*scale,room.h*scale);
    for(const o of room.objects) if(o.kind!=='rug') rect(c,'#47382f',
      padX+(o.x-o.w/2)*scale,padY+(o.y-o.h/2)*scale,o.w*scale,o.h*scale);
    diamond(c,padX+room.exit.x*scale,padY+room.exit.y*scale,'#e1ba7d',5);
    orient(c,padX+g.p.x*scale,padY+g.p.y*scale,g.p.angle);
    return;
  }
  const cell=global?4:5;
  const palettes={city:'#a78760',valley:'#808758',woods:'#5c6e50',desert:'#a17a55',snow:'#a6acad'};
  const known=o=>g.explored.has(`${Math.floor(o.x/CHUNK)},${Math.floor(o.y/CHUNK)}`);
  for(let y=0;y<h;y+=cell) for(let x=0;x<w;x+=cell){
    const wx=x0+(x+cell/2)/s,wy=y0+(y+cell/2)/s;
    if(wx<0||wy<0||wx>SIZE||wy>SIZE) continue;
    const colorBase=palettes[biome(wx,wy)];
    let color=colorBase;
    if(road(wx,wy)) color='#c9a775';
    if(Math.abs(wx-river(wy))<36) color=bridge(wy)?'#dfbe86':'#567f80';
    if(lake(wx,wy)) color='#567f80';
    rect(c,color,x,y,cell,cell);
    if(global&&!known({x:wx,y:wy})) rect(c,'#231b14cc',x,y,cell,cell);
  }
  if(global){
    c.strokeStyle='#e7c18680';c.lineWidth=extent>3000?1:1.6;c.setLineDash(extent>3000?[3,3]:[]);
    for(const route of routes){
      c.beginPath();
      route.forEach(([x,y],i)=>{
        const q=project({x,y});
        if(i) c.lineTo(q.x,q.y);else c.moveTo(q.x,q.y);
      });
      c.stroke();
    }
    c.setLineDash([]);
    if(extent>4400) for(const [id,x,y] of regionLabels){
      const q=project({x,y});label(c,regionNames[id],q.x,q.y,'#ecd3a5',12);
    }
  }
  for(const o of buildings){
    if(o.x<x0-80||o.x>x0+extent+80||o.y<y0-80||o.y>y0+h/s+80||global&&!known(o)) continue;
    rect(c,'#503b2d',(o.x-o.w/2-x0)*s,(o.y-o.h/2-y0)*s,Math.max(2,o.w*s),Math.max(2,o.h*s));
  }
  if(global) for(const o of places){
    if(!g.discovered.has(o.id)) continue;
    dot(o,g.state.claimed[o.id]?'#b3b38b':'#e3bd83',4);
    if(extent<2900){const q=project(o);label(c,o.name,q.x+7,q.y+4,'#ecd3a5',10);}
  }
  if(!global) for(const e of g.actorsNear(g.p,extent/2)){
    if(e.hp>0&&!e.pacified&&!e.surrendered&&['bandit','law'].includes(e.kind)) dot(e,'#f27356',3);
    if(e.kind==='site'&&g.discovered.has(e.id)) dot(e,g.state.claimed[e.id]?'#b3b38b':'#e3bd83',3);
  }
  function tracked(location,color,size){
    if(!location) return;
    const goal=location;
    const dx=goal.x-center.x,dy=goal.y-center.y,range=Math.hypot(dx,dy);
    if(!global&&range>extent*.43){
      diamond(c,w/2+dx/range*w*.43,h/2+dy/range*h*.43,color,size);
    }else dot(goal,color,size);
  }
  tracked(g.goal(global),'#ffe099',global?6:5);
  tracked(g.state.pin,'#9cdae5',4);
  if(g.state.ownHorse&&!g.p.mounted) dot(g.horse,'#d5e0dc',4);
  const q=project(player);
  orient(c,q.x,q.y,g.p.angle);
}
function label(c,text,x,y,color,size){
  c.font='bold '+size+'px Georgia';c.textAlign='left';c.lineWidth=3;c.strokeStyle='#31251c';
  c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y);
}
function orient(c,x,y,angle){
  c.save();c.translate(x,y);c.rotate(angle);
  poly(c,'#fff6db',[[8,0],[-5,5],[-3,0],[-5,-5]]);
  c.restore();
}

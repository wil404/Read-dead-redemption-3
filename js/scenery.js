import {rect,poly,shadow} from './pixels.js';
import {noise} from './world.js';

export function ridge(c,o,snow){
  const {x,y,variant:s}=o;
  const pts=points=>points.map(([dx,dy])=>[x+dx*s,y+dy*s]);
  shadow(c,x+12,y+4,62*s,13*s);
  poly(c,snow?'#626c71':'#6d5144',pts([[-48,8],[-44,-17],[-31,-29],[-20,-51],[-5,-38],[7,-74],[17,-71],[31,-41],[48,-14],[50,7]]));
  poly(c,snow?'#939f9e':'#ac7757',pts([[-48,8],[-44,-17],[-31,-29],[-20,-51],[-5,-38],[-7,-18],[-18,-9],[-21,4]]));
  poly(c,snow?'#d4dbd3':'#d19773',pts([[-13,-30],[7,-74],[17,-71],[31,-41],[35,-34],[23,-39],[18,-34],[12,-42],[5,-34],[-2,-41]]));
  poly(c,snow?'#aab8b7':'#9a654b',pts([[14,-32],[31,-39],[48,-14],[50,7],[20,5],[26,-4],[17,-13]]));
  for(let i=0;i<9;i++){
    const dx=noise(x,i)*70-35,dy=noise(y,i)*26-19;
    rect(c,snow?'#dfe4dc65':'#c8997278',x+dx*s,y+dy*s,(3+i%4)*s,1);
  }
}

export function siteArt(c,o,clock){
  const {x,y,style,variant}=o;
  shadow(c,x+6,y+3,34,11);
  switch(style){
    case 'mine':case 'cave':case 'canyon':{
      const shade=style==='mine'?'#524b47':style==='cave'?'#8f5d44':'#a16a4a';
      poly(c,shade,[[x-44,y+7],[x-36,y-23],[x-20,y-29],[x-12,y-44],[x+19,y-38],[x+42,y-16],[x+45,y+6]]);
      poly(c,'#d7ae8866',[[x-37,y-15],[x-18,y-25],[x-10,y-39],[x+16,y-36],[x+28,y-24],[x+12,y-24]]);
      for(let i=0;i<5;i++) rect(c,'#5d3f3366',x-31+i*4,y-15-i*4,55-i*6,2);
      if(style!=='canyon'){
        poly(c,'#332823',[[x-13,y+8],[x-12,y-9],[x-4,y-18],[x+7,y-18],[x+14,y-6],[x+14,y+8]]);
        if(style==='mine'){
          rect(c,'#745239',x-15,y-16,31,5);rect(c,'#b38959',x-15,y-12,5,21);rect(c,'#b38959',x+11,y-12,5,21);
          for(let i=0;i<6;i++) rect(c,'#70513b',x-10,y+5+i*4,21,2);
          rect(c,'#8e8d7f',x-7,y+6,2,23);rect(c,'#b5a488',x+6,y+6,2,23);
        }
      }break;
    }
    case 'camp':{
      for(const dx of [-29,7]){
        poly(c,dx<0?'#ab8058':'#817655',[[x+dx-14,y+5],[x+dx-3,y-18],[x+dx+16,y-17],[x+dx+24,y+5]]);
        poly(c,'#4d3a31',[[x+dx-12,y+4],[x+dx-3,y-13],[x+dx+5,y+4]]);
      }
      rect(c,'#b57542',x+3,y+8,12,4);rect(c,'#f3a652',x+6,y+5+Math.sin(clock*6)*2,6,6);
      for(let i=0;i<4;i++) rect(c,'#e1bd8955',x+7+i*2,y+5-(clock*9+i*8)%34,2+i,2+i);
      break;
    }
    case 'ruin':{
      poly(c,'#6a5140',[[x-34,y+10],[x-32,y-17],[x-16,y-24],[x-7,y-20],[x-6,y-3],[x+10,y-4],[x+13,y-25],[x+29,y-19],[x+31,y+10]]);
      for(let i=0;i<12;i++){
        rect(c,i%2?'#966b49':'#563d31',x-30+noise(i,x)*60,y-8+noise(i,y)*19,4+noise(x,i)*10,2+noise(y,i)*4);
      }
      rect(c,'#45362c',x+19,y-23,5,25);
      break;
    }
    case 'pasture':case 'ranch':case 'farm':case 'cabin':case 'mill':{
      const cabin=style==='cabin',mill=style==='mill',pasture=style==='pasture';
      if(!pasture){
        const w=cabin?50:64;
        rect(c,'#75533c',x-w/2,y-15,w,26);poly(c,'#544335',[[x-w/2-5,y-14],[x-11,y-40],[x+w/2-8,y-33],[x+w/2+6,y-14]]);
        rect(c,'#b17f52',x-w/2,y-13,w,3);rect(c,'#3b2d26',x-7,y-9,13,20);
        rect(c,'#c09861',x+w/2-18,y-7,10,8);
        if(mill){
          const cx=x+33,cy=y-1;
          c.save();c.translate(cx,cy);c.rotate(clock*.8);
          for(let i=0;i<4;i++){c.rotate(Math.PI/4);rect(c,'#a77b51',-12,-1,24,3);}
          c.restore();rect(c,'#6f4a34',cx-3,cy-3,6,6);
        }
      }
      if(!cabin&&!mill){
        rect(c,'#a1815b',x-40,y+14,86,3);
        for(let i=0;i<6;i++) rect(c,'#705238',x-41+i*17,y+8,3,14);
        if(pasture) rect(c,'#9b7955',x-32,y-6,64,7);
      }break;
    }
    case 'graves':{
      for(let i=0;i<7;i++){
        const xx=x-31+(i%4)*21,yy=y-14+Math.floor(i/4)*24;
        const col=i%3?'#a69878':'#655449';
        shadow(c,xx+4,yy,7,3);rect(c,col,xx-3,yy-12,7,12);rect(c,col,xx-1,yy-15,4,14);
        if(i%3===0) rect(c,col,xx-6,yy-11,13,2);
      }break;
    }
    case 'dock':case 'bridge':
      rect(c,'#765941',x-34,y-8,68,22);
      for(let i=0;i<12;i++) rect(c,'#b89065',x-34+i*6,y-7,4,20);
      poly(c,'#584235',[[x-23,y-13],[x-10,y-25],[x+19,y-25],[x+30,y-13]]);
      rect(c,'#ba946b',x-12,y-19,32,3);break;
    case 'well':
      rect(c,'#8f806b',x-18,y-6,37,24);rect(c,'#3f3831',x-13,y-4,27,13);
      rect(c,'#6f4d36',x-17,y-28,4,33);rect(c,'#6f4d36',x+13,y-28,4,33);
      poly(c,'#7c523e',[[x-23,y-20],[x,y-38],[x+23,y-20]]);break;
    default:
      rect(c,'#735541',x-24,y-6,46,16);rect(c,'#a67d56',x-22,y-12,42,11);
      rect(c,'#685044',x-17,y+6,9,10);rect(c,'#685044',x+10,y+6,9,10);
      rect(c,'#caa475',x-11,y-15,24,3);break;
  }
  const fenceX=x+(variant<.5?-1:1)*(41+Math.floor(variant*10));
  const tint=['#8d744d','#746655','#a3865d','#b19169'][Math.min(3,Math.floor(variant*4))];
  for(let i=0;i<4;i++){
    const dx=Math.round(noise(i,x)*17)-8,dy=Math.round(noise(i,y)*10);
    rect(c,tint,fenceX+dx,y+dy,1+i%3,2+i%4);
  }
}

export function interiorBase(c,room,time){
  const {w,h,colors:[floor,wall,trim]}=room;
  rect(c,'#30241d',0,0,w,h);
  rect(c,floor,14,24,w-28,h-34);
  for(let y=28;y<h-11;y+=8){
    rect(c,'#34272055',15,y,w-30,1);
    for(let x=19+Math.floor(noise(y,w)*23);x<w-22;x+=37) rect(c,'#3027184a',x,y,1,7);
  }
  rect(c,wall,9,5,w-18,24);rect(c,trim,10,10,w-20,2);rect(c,'#301e1a',10,26,w-20,3);
  rect(c,wall,7,27,10,h-32);rect(c,wall,w-17,27,10,h-32);
  rect(c,trim,15,28,2,h-39);rect(c,trim,w-17,28,2,h-39);
  rect(c,wall,9,h-10,w/2-26,9);rect(c,wall,w/2+17,h-10,w/2-26,9);
  rect(c,'#ba8b5a',w/2-16,h-13,32,5);rect(c,'#5d4334',w/2-16,h-7,32,6);
  const daylight=time>=6&&time<19;
  for(let x=52;x<w-40;x+=88){
    rect(c,'#3c2b26',x-3,9,33,16);rect(c,daylight?'#e7c591':'#65778c',x,11,27,11);
    rect(c,trim,x+13,11,2,11);rect(c,trim,x,16,27,1);
    if(daylight) poly(c,'#f6d79433',[[x,28],[x+26,28],[x+50,70],[x+26,70]]);
  }
}
export function furniture(c,o,room,clock){
  const {x,y,w,h,kind}=o,l=x-w/2,t=y-h/2,trim=room.colors[2];
  if(kind==='rug'){
    rect(c,'#69423d',l,t,w,h);rect(c,'#9f6b51',l+3,t+3,w-6,h-6);rect(c,'#75524c',l+6,t+6,w-12,h-12);
    poly(c,'#b18366',[[x,t+7],[l+w-8,y],[x,t+h-7],[l+8,y]]);return;
  }
  if(kind==='wall'||kind==='bars'){
    rect(c,kind==='wall'?room.colors[1]:'#433533',l,t,w,h);
    if(kind==='bars') for(let a=l;a<l+w;a+=8) rect(c,'#716a67',a,t-13,3,h+14);
    else rect(c,trim,l+w-3,t,2,h);return;
  }
  shadow(c,x+3,y+h/3,w*.55,h*.44);
  rect(c,'#47342b',l,t,w,h);rect(c,'#92684c',l+1,t+1,w-2,h-4);rect(c,'#bd9267',l+2,t+2,w-4,2);
  if(kind==='bed'){
    rect(c,'#b79675',l+3,t+4,w-6,h-12);rect(c,'#dbc7a6',l+5,t+6,w-10,9);
    rect(c,'#985f52',l+3,t+19,w-6,h-24);rect(c,'#d4b28d',l+3,t+19,w-6,3);
  }else if(['shelf','mail','rack','display','noticeboard'].includes(kind)){
    for(let i=0;i<Math.floor(w/9);i++){
      const tint=['#c39d64','#77534c','#878562','#69473b'][i%4];
      rect(c,tint,l+4+i*8,t+3,5,Math.max(3,h-7));
      if(kind==='rack') rect(c,'#414447',l+6+i*8,t-3,2,10);
    }
  }else if(kind==='vault'){
    rect(c,'#62605d',l+3,t-10,w-6,h+7);
    for(let i=0;i<6;i++){
      rect(c,'#353938',l+8+i*11,t-6,9,h);
      rect(c,'#c39a62',l+11+i*11,t+1,3,2);
    }
  }else if(kind==='hearth'){
    rect(c,'#6d5851',l+3,t-6,w-6,h+2);rect(c,'#44352e',l+w*.23,t+7,w*.54,h*.48);
    rect(c,'#c5784d',x-8,y+5,16,5);rect(c,'#fabe68',x-4,y+1+Math.sin(clock*6)*2,9,8);
  }else if(kind==='table'||kind==='counter'){
    rect(c,'#4d392f',l+3,t+h-4,w-6,2);rect(c,'#b88e64',x-3,y-4,7,5);rect(c,'#57463a',x-1,y-5,3,3);
  }else if(kind==='stairs'||kind==='hay'){
    for(let i=3;i<h-2;i+=5) rect(c,kind==='hay'?'#bd9859':'#594135',l+2,t+i,w-4,2);
  }else if(kind==='anvil'){
    poly(c,'#4a4948',[[l,t+2],[l+w,t+2],[x+11,y+2],[x+6,y+3],[x+9,y+8],[x-10,y+8],[x-6,y+2]]);
  }else if(kind==='barrel'){
    rect(c,'#4b4039',l,t+5,w,3);rect(c,'#4b4039',l,t+h-6,w,2);
  }
}

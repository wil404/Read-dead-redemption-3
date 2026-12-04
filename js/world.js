import {bridges,lakes,routes,regionNames,newCityBuildings,places} from './frontier.js';

export const SIZE = 15360;
export const CHUNK = 256;
export const CHUNK_COUNT = SIZE/CHUNK;
export const TOWN = {x:3930,y:4350};
export const CAMP = {x:4940,y:3990};
export const BRIDGE = 4255;
export const clamp = (n,min,max) => Math.max(min,Math.min(n,max));
export const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
export const noise = (x,y) => {
  let n = Math.imul(x,374761393)+Math.imul(y,668265263);
  n = Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
};

export const river = y => 4535 + Math.sin(y/380)*118 + Math.sin(y/113)*19;
export const bridge = y => bridges.some(crossing=>Math.abs(y-crossing)<35);
export const nearestBridge = y=>bridges.reduce((best,value)=>Math.abs(y-value)<Math.abs(y-best)?value:best,BRIDGE);
export const lake = (x,y) => lakes.some(o=>((x-o.x)/o.rx)**2+((y-o.y)/o.ry)**2<1);
export const water = (x,y) => lake(x,y)||Math.abs(x-river(y))<36&&!bridge(y);
export const inTown = (x,y) => x>3290&&x<4400&&y>3970&&y<4875;
export function biome(x,y){
  if(inTown(x,y)) return 'city';
  if(x>11080+Math.sin(y/800)*220&&y<5050+Math.sin(x/1100)*530) return 'snow';
  if(x>4590&&y<5290+Math.sin(x/730)*350||x>8000&&y<8650+Math.sin(x/530)*300) return 'woods';
  return x<4460&&y<13100||x<5600&&y<3300?'valley':'desert';
}
export const region=(x,y)=>regionNames[biome(x,y)];
const roadsByChunk=new Map();
for(const route of routes){
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i];
    for(let cy=Math.floor((Math.min(a[1],b[1])-32)/CHUNK);cy<=Math.floor((Math.max(a[1],b[1])+32)/CHUNK);cy++){
      for(let cx=Math.floor((Math.min(a[0],b[0])-32)/CHUNK);cx<=Math.floor((Math.max(a[0],b[0])+32)/CHUNK);cx++){
        const key=cy*CHUNK_COUNT+cx,segments=roadsByChunk.get(key)||[];
        segments.push([a,b]);roadsByChunk.set(key,segments);
      }
    }
  }
}
function segmentDistance(x,y,[ax,ay],[bx,by]) {
  const t = clamp(((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2),0,1);
  return Math.hypot(x-ax-(bx-ax)*t,y-ay-(by-ay)*t);
}
export function road(x,y) {
  const segments=roadsByChunk.get(Math.floor(y/CHUNK)*CHUNK_COUNT+Math.floor(x/CHUNK));
  return segments?.some(([a,b])=>segmentDistance(x,y,a,b)<24)||false;
}
export const railway = (x,y) => Math.abs(y-(4548+Math.sin((x-3940)/330)*42))<10 && x<4400;

const building = (id,x,y,w,h,name,color,style) => ({id,x,y,w,h,name,color,style,kind:'building'});
export const buildings = [
  building('saloon',3745,4277,105,66,'САЛУН','#a6553d','tower'),
  building('sheriff',3870,4277,104,69,'ШЕРИФ','#826c52','porch'),
  building('general',4015,4273,112,71,'ЛАВКА','#a47a4f','awning'),
  building('post',4129,4270,81,62,'ПОЧТА','#8b6653','porch'),
  building('stable',3760,4432,138,69,'КОНЮШНЯ','#886547','barn'),
  building('station',3910,4488,134,48,'СТАНЦИЯ','#b4865f','awning'),
  building('storage',4127,4453,74,60,'СКЛАД','#826757','industrial'),
  building('farm',3590,3790,93,65,'ФЕРМА','#875542','barn'),
  ...newCityBuildings.map(args=>building(...args))
];
const prop = (x,y,kind,r=0) => ({x,y,kind,r});
const ridges=[
  [11240,670,1.3],[11763,1115,1.1],[12120,644,1.6],[12420,470,1.25],[12740,1153,1.45],
  [13353,610,1.5],[13620,1258,1.7],[13764,622,1.45],[14274,748,1.45],[14522,1110,1.2],
  [14902,1450,1.6],[14642,2090,1.4],[13822,1950,1.2],[13230,2275,1.2],[12218,2722,1.35],
  [12269,4290,1.4],[12805,4250,1.25],[13434,4770,1.6],[14210,4480,1.1],
  [6490,7532,1.28],[6734,7242,1.4],[6745,7440,1.45],[9470,10820,1.7],[9750,11200,1.35],
  [12120,11720,1.4],[12484,10990,1.5],[13770,10530,1.6]
];
const landmarks = [
  ...buildings,
  prop(4947,3940,'tent',23),prop(5030,3979,'tent',23),prop(4925,4050,'tent',23),
  prop(4975,3992,'fire'),prop(4870,3970,'log',15),prop(5011,4038,'log',15),
  prop(3799,4320,'lamp'),prop(3915,4320,'lamp'),prop(4085,4320,'lamp'),prop(3984,4440,'lamp'),
  prop(3810,4388,'trough',9),prop(4151,4412,'crate',8),prop(4169,4407,'crate',8),
  prop(4140,4394,'crate',8),prop(3670,4318,'wagon',19),prop(4074,4492,'wagon',19),
  prop(3570,3835,'fence',15),prop(3612,3835,'fence',15),prop(3654,3835,'fence',15),
  prop(3880,4418,'fence',15),prop(3922,4418,'fence',15),prop(3652,4395,'well',13),
  prop(3619,4336,'hitch',7),prop(3682,4339,'bench',9),prop(3784,4330,'barrel',6),prop(4104,4220,'bench',8),
  prop(4275,4399,'hitch',7),prop(3557,4638,'pine',9),prop(3790,4656,'well',10),prop(4170,4587,'wagon',19),
  prop(3475,4139,'pine',9),prop(3633,4080,'pine',9),prop(3438,4600,'barrel',7),prop(4191,4715,'crate',8),
  ...ridges.map(([x,y,variant])=>({...prop(x,y,'ridge',34),variant})),
  ...places.flatMap(o=>[
    {...prop(o.x,o.y-30,'site',['mine','cave','mill','cabin','ranch','farm'].includes(o.style)?12:0),
      style:o.style,variant:noise(o.x,o.y),name:o.name},
    {...prop(o.x-40,o.y+7,o.style==='pasture'?'fence':o.style==='graves'?'rock':'grass',o.style==='pasture'?9:0),variant:.6}
  ])
];
const staticChunks=new Map();
for(const object of landmarks){
  const key=Math.floor(object.y/CHUNK)*CHUNK_COUNT+Math.floor(object.x/CHUNK);
  const objects=staticChunks.get(key)||[];
  objects.push(object);staticChunks.set(key,objects);
}
const siteClearings=new Map();
for(const o of places){
  const cx=Math.floor(o.x/CHUNK),cy=Math.floor(o.y/CHUNK);
  for(let y=cy-1;y<=cy+1;y++) for(let x=cx-1;x<=cx+1;x++){
    const key=y*CHUNK_COUNT+x,group=siteClearings.get(key)||[];
    group.push(o);siteClearings.set(key,group);
  }
}
const chunks = new Map();
export function chunk(cx,cy) {
  const key = cy*CHUNK_COUNT+cx;
  if(cy<0 || cy>=CHUNK_COUNT || cx<0 || cx>=CHUNK_COUNT) return [];
  if(chunks.has(key)) return chunks.get(key);
  const objects = [...staticChunks.get(key)||[]];
  for(let i=0;i<30;i++){
    const seed = cx*37+i;
    const x = Math.floor(cx*CHUNK+noise(seed,cy*5)*CHUNK);
    const y = Math.floor(cy*CHUNK+noise(seed,cy*5+1)*CHUNK);
    if(road(x,y)||railway(x,y)||Math.abs(x-river(y))<69||lake(x,y)||
      inTown(x,y)||dist({x,y},CAMP)<165||dist({x,y},{x:3590,y:3790})<110||
      siteClearings.get(key)?.some(o=>dist(o,{x,y})<100)) continue;
    const chance = noise(seed,cy*5+2);
    let kind = chance<.13 ? 'rock' : chance<.46 ? 'grass' : 'cactus';
    const climate=biome(x,y);
    if(climate==='woods') kind=chance<.68?'pine':chance<.90?'grass':'rock';
    if(climate==='snow') kind=chance<.32?'snowpine':chance<.70?'rock':'grass';
    if(climate==='valley') kind=chance<.14?'oak':chance<.86?'grass':'rock';
    const r = {pine:9,snowpine:9,oak:10,rock:12,cactus:5,grass:0}[kind];
    objects.push({...prop(x,y,kind,r),variant:chance});
  }
  chunks.set(key,objects);
  if(chunks.size>180) chunks.delete(chunks.keys().next().value);
  return objects;
}
export function nearby(x0,y0,x1,y1) {
  const objects = [];
  for(let cy=Math.max(0,Math.floor(y0/CHUNK));cy<=Math.min(CHUNK_COUNT-1,Math.floor(y1/CHUNK));cy++){
    for(let cx=Math.max(0,Math.floor(x0/CHUNK));cx<=Math.min(CHUNK_COUNT-1,Math.floor(x1/CHUNK));cx++) objects.push(...chunk(cx,cy));
  }
  return objects;
}
export function solid(x,y,r=0) {
  if(x<r||y<r||x>SIZE-r||y>SIZE-r) return true;
  return nearby(x-90,y-80,x+90,y+80).some(o => o.kind==='building'
    ? Math.abs(x-o.x)<o.w/2+r && Math.abs(y-o.y)<o.h/2+r
    : o.r && Math.hypot(o.x-x,o.y-y)<r+o.r);
}
export const blocked=(x,y,r=6)=>water(x,y)||solid(x,y,r);
export function move(unit,dx,dy,r=6,collision=blocked) {
  const steps = Math.max(1,Math.ceil(Math.hypot(dx,dy)/5));
  const x = unit.x, y = unit.y;
  for(let i=0;i<steps;i++){
    if(!collision(unit.x+dx/steps,unit.y,r)) unit.x+=dx/steps;
    if(!collision(unit.x,unit.y+dy/steps,r)) unit.y+=dy/steps;
  }
  return Math.hypot(unit.x-x,unit.y-y);
}
export function intersectsBox(a,b,o){
  let near=0,far=1;
  for(const [start,delta,min,max] of [
    [a.x,b.x-a.x,o.x-o.w/2,o.x+o.w/2],
    [a.y,b.y-a.y,o.y-o.h/2,o.y+o.h/2]
  ]){
    if(delta===0){if(start<min||start>max) return false;continue;}
    const first=(min-start)/delta,last=(max-start)/delta;
    near=Math.max(near,Math.min(first,last));far=Math.min(far,Math.max(first,last));
    if(near>far) return false;
  }
  return true;
}
export function clearLine(a,b,collision=null,step=3) {
  if(!collision){
    if([a,b].some(p=>p.x<0||p.y<0||p.x>SIZE||p.y>SIZE)) return false;
    const props=nearby(Math.min(a.x,b.x)-92,Math.min(a.y,b.y)-80,Math.max(a.x,b.x)+92,Math.max(a.y,b.y)+80);
    const from=[a.x,a.y],to=[b.x,b.y];
    return !props.some(o=>o.kind==='building'?intersectsBox(a,b,o):
      o.r&&(a.x===b.x&&a.y===b.y?dist(o,a):segmentDistance(o.x,o.y,from,to))<o.r);
  }
  const steps=Math.max(1,Math.ceil(dist(a,b)/step));
  for(let i=1;i<=steps;i++) if(collision(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps)) return false;
  return true;
}
export function pathTo(start,goal) {
  const step = 25;
  const key = (x,y) => y*1024+x;
  const gx=Math.round(goal.x/step), gy=Math.round(goal.y/step);
  const make = (x,y,g,parent) => ({x,y,g,f:g+Math.abs(gx-x)+Math.abs(gy-y),parent});
  const open = [make(Math.round(start.x/step),Math.round(start.y/step),0,null)];
  const costs = new Map([[key(open[0].x,open[0].y),0]]);
  let best = open[0];
  for(let i=0;open.length&&i<1100;i++){
    open.sort((a,b)=>b.f-a.f || a.g-b.g);
    const here=open.pop();
    if(here.g!==costs.get(key(here.x,here.y))) continue;
    if(here.f-here.g<best.f-best.g) best=here;
    if(Math.hypot(gx-here.x,gy-here.y)<=1){best=here;break;}
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=here.x+dx,y=here.y+dy,id=key(x,y);
      if((costs.get(id)??Infinity)<=here.g+1 || blocked(x*step,y*step,11) ||
        blocked((here.x+x)*step/2,(here.y+y)*step/2,11)) continue;
      costs.set(id,here.g+1);
      open.push(make(x,y,here.g+1,here));
    }
  }
  const path=[];
  while(best.parent){path.push({x:best.x*step,y:best.y*step});best=best.parent;}
  return path.reverse();
}

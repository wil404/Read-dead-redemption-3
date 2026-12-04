import {dist,clamp} from './world.js';

export const guns={
  revolver:{name:'Револьвер Холта',damage:37,range:315,spread:.10,delay:.31,mag:6,reload:1.04,speed:515,price:29},
  rifle:{name:'Винтовка «Дозор»',damage:67,range:520,spread:.057,delay:.58,mag:5,reload:1.46,speed:790,price:48},
  marshal:{name:'Револьвер «Маршал»',damage:47,range:355,spread:.079,delay:.36,mag:6,reload:1.15,speed:550,price:68},
  repeater:{name:'Карабин «Перевал»',damage:55,range:450,spread:.066,delay:.40,mag:8,reload:1.68,speed:685,price:86}
};
export const weapon=(id,reserve)=>({id,ammo:guns[id].mag,reserve,condition:100});
const humanKinds=new Set(['civil','bandit','law','fighter']);
const targetKinds=new Set([...humanKinds,'animal','target','bottle']);
export const isHuman=e=>humanKinds.has(e.kind);
const targetable=e=>e&&e.hp>0&&targetKinds.has(e.kind);
const radius=e=>e.kind==='bottle'?6:e.kind==='animal'?11:9;
const markCost=6;

export function reload(g){
  const p=g.p,w=p.weapons[p.gun];
  if(!w||w.ammo>=guns[w.id].mag||!w.reserve||p.reload>0||p.sequence.length) return;
  p.reload=guns[w.id].reload;
  if(p.dead) endDead(g,false);
  g.audio.play('reload');
}
export function refreshCombat(g,dt){
  const p=g.p,w=p.weapons[p.gun];
  for(const key of ['cool','flash','hit','swing','stun','comboLeft']) p[key]=Math.max(0,(p[key]||0)-dt);
  p.recoil=Math.max(0,p.recoil-dt*3);
  if(p.reload>0){
    p.reload-=dt;
    if(p.reload<=0&&w){
      const rounds=Math.min(w.reserve,guns[w.id].mag-w.ammo);
      w.ammo+=rounds;w.reserve-=rounds;g.audio.play('reload');
    }
  }
  if(p.sequence.length&&p.cool<=0){
    while(p.sequence.length&&w?.ammo>0){
      const target=g.entity(p.sequence.shift());
      if(!available(g,target,guns[w.id])) continue;
      const angle=Math.atan2(target.y-p.y,target.x-p.x);
      fireWeapon(g,w,angle,.18);
      g.traces.push({x:p.x,y:p.y-10,tx:target.x,ty:target.y-10,life:.115});
      damageTarget(g,target,guns[w.id].damage*1.38);
      break;
    }
    if(!w?.ammo) p.sequence.length=0;
  }
}
function fire(g,origin,angle,config,enemy,damage){
  const bullet=g.bulletPool.pop()||{};
  Object.assign(bullet,{x:origin.x,y:origin.y,
    dx:Math.cos(angle),dy:Math.sin(angle),speed:config.speed,remaining:config.range,damage,enemy});
  g.bullets.push(bullet);
}
function fireWeapon(g,w,angle,delay){
  const p=g.p;
  p.angle=angle;p.cool=delay;p.flash=.09;p.recoil=Math.min(1,p.recoil+.42);
  w.ammo--;w.condition=Math.max(25,w.condition-.14);
  g.shot={x:p.x,y:p.y,until:g.clock+2,enemy:false};
  g.audio.play(w.id==='marshal'?'revolver':w.id==='repeater'?'rifle':w.id);
  g.emit(p.x+Math.cos(angle)*16,p.y+Math.sin(angle)*16-10,5,'#edd0a0',26);
}
export function shoot(g){
  const p=g.p,w=p.weapons[p.gun];
  if(p.cool>0||p.reload>0||p.stun>0||p.sequence.length||!w) return;
  if(!w.ammo){reload(g);return;}
  const config=guns[w.id];
  const spread=config.spread*(p.aim ? .38 : 1)*(1+p.recoil+(100-w.condition)/65);
  const angle=p.angle+(Math.random()-.5)*spread;
  fireWeapon(g,w,angle,config.delay);
  fire(g,p,angle,config,false,config.damage*(p.aim&&Math.random()<.14?1.5:1));
}
export function enemyShot(g,e){
  const angle=Math.atan2(g.p.y-e.y,g.p.x-e.x)+(Math.random()-.5)*.24;
  e.angle=angle;e.flash=.1;
  fire(g,e,angle,{speed:380,range:305},true,e.kind==='law'?12:10);
  g.shot={x:e.x,y:e.y,until:g.clock+.8,enemy:true};
  g.audio.play('enemy');
}
function available(g,e,config){
  return targetable(e)&&dist(g.p,e)<=config.range&&g.line(g.p,e);
}
export function startDead(g){
  const p=g.p;
  if(p.dead){endDead(g,false);return;}
  if(p.deadEnergy<18||!p.weapons[p.gun]?.ammo||p.reload>0||p.sequence.length||p.stun>0){
    g.notice('Нужны заряженное оружие и запас Меткого глаза.');return;
  }
  p.eagle=false;p.dead=true;g.marks=[];g.audio.muffled(true);
  g.notice('Наведите курсор на цели и нажмите ЛКМ.');
}
export function endDead(g,commit){
  if(commit) g.p.sequence=[...g.marks];
  g.p.dead=false;g.marks=[];g.audio.muffled(false);
}
export function marksLeft(g){
  return Math.max(0,Math.min((g.p.weapons[g.p.gun]?.ammo||0)-g.marks.length,Math.floor(g.p.deadEnergy/markCost)));
}
export function mark(g,point){
  const w=g.p.weapons[g.p.gun];
  if(!g.p.dead||!w||!marksLeft(g)) return;
  let best=null, nearest=Infinity;
  for(const e of g.actorsNear(point,30)){
    if(!targetable(e)||g.marks.includes(e.id)) continue;
    const hitY=e.y-(e.kind==='animal'?6:11);
    const visualDistance=Math.hypot((e.x-point.x)*1.25,hitY-point.y);
    if(visualDistance>radius(e)+4||visualDistance>=nearest||!available(g,e,guns[w.id])) continue;
    nearest=visualDistance;best=e;
  }
  if(best){g.marks.push(best.id);g.p.deadEnergy-=markCost;g.audio.play('hit');}
}
function damageTarget(g,e,damage,melee=false){
  const before=e.hp;
  e.hp=Math.max(0,e.hp-damage);e.hit=.21;
  if(e.hp===0&&isHuman(e)){e.down=melee?'knockout':'dead';e.surrendered=false;}
  g.emit(e.x,e.y-8,melee?4:7,e.kind==='bottle'?'#9ccab2':'#d7ad87',45);
  g.audio.play(melee?'punch':'hit');
  if(e.kind==='civil') g.crime(e,e.hp||melee?1:2);
  if(e.kind==='law') g.crime(e,2,true);
  if(e.kind==='bandit'){
    e.mode='chase';e.alert=9;
    if(!e.hp) g.p.deadEnergy=clamp(g.p.deadEnergy+7,0,100);
  }
  if(e.kind==='fighter') g.fightResult(e,before);
  if(!e.hp&&e.kind==='bandit') g.notice(melee?'Бандит без сознания.':'Бандит обезврежен.');
}
export function wantsPunch(g){
  const p=g.p,w=p.weapons[p.gun];
  return !p.dead&&!p.sequence.length&&(!w||(!w.ammo&&!w.reserve));
}
export function punch(g,heavy=false){
  const p=g.p;
  if(p.mounted){g.notice('Спешьтесь для рукопашного боя.');return;}
  if(p.cool>0||p.stun>0||p.dodge>0) return;
  if(p.gun!=='fists') g.switchGun('fists');
  const cost=heavy?18:8;
  if(p.stamina<cost){g.notice('Не хватает выносливости.');return;}
  p.stamina-=cost;
  p.combo=heavy?0:p.comboLeft>0?(p.combo||0)%3+1:1;
  p.comboLeft=.82;p.swing=heavy?.34:.24;p.heavy=heavy;p.aim=false;
  p.cool=heavy?.63:p.combo===3?.40:.26;
  let closest=null,score=Infinity;
  for(const e of g.actorsNear(p,36)){
    if(!targetable(e)||!isHuman(e)) continue;
    const d=dist(p,e),a=Math.atan2(e.y-p.y,e.x-p.x);
    const alignment=Math.cos(a-p.angle);
    if(d>(heavy?31:26)||alignment<.31||!g.line(p,e)||d-alignment*8>=score) continue;
    closest=e;score=d-alignment*8;
  }
  if(!closest){g.audio.play('swing');return;}
  const e=closest,a=Math.atan2(e.y-p.y,e.x-p.x);
  p.angle=a;
  const guard=e.kind==='fighter'&&e.block>0&&!heavy;
  damageTarget(g,e,guard?6:heavy?39:p.combo===3?30:19,true);
  if(!guard){
    e.stun=heavy?.58:.28;
    g.move(e,Math.cos(a)*(heavy?13:7),Math.sin(a)*(heavy?13:7));
  }
}
export function enemyPunch(g,e){
  const p=g.p;
  if(p.dodge>0) return;
  const a=Math.atan2(p.y-e.y,p.x-e.x);
  e.angle=a;e.swing=.30;e.heavy=false;
  const facing=Math.cos(a+Math.PI-p.angle)>.34;
  const guard=p.gun==='fists'&&p.aim&&facing&&p.stamina>=7;
  if(guard){p.stamina-=7;g.audio.play('hit');return;}
  g.audio.play('punch');
  if(!g.hurt(e.kind==='fighter'?12:13)){
    p.stun=.16;g.move(p,Math.cos(a)*7,Math.sin(a)*7);
  }
}
export function projectiles(g,dt){
  if(!g.bullets.length) return;
  const targets=g.actorsNear(g.p,800);
  for(let i=g.bullets.length-1;i>=0;i--){
    const b=g.bullets[i],length=Math.min(b.remaining,b.speed*dt),steps=Math.ceil(length/4);
    let impact=false;
    for(let j=0;j<steps&&!impact;j++){
      b.x+=b.dx*length/steps;b.y+=b.dy*length/steps;
      if(g.projectileBlocked(b.x,b.y)){
        g.emit(b.x,b.y-10,4,'#e1ba91',30);impact=true;continue;
      }
      if(b.enemy){
        if(dist(b,g.p)<9&&g.p.dodge<=0){
          if(g.p.mounted) g.hurtHorse(b.damage*.45);
          if(g.hurt(b.damage)) return;
          impact=true;
        }else if(!g.room&&g.state.ownHorse&&dist(b,g.horse)<12){
          g.hurtHorse(b.damage);impact=true;
        }
      }else{
        const e=targets.find(e=>targetable(e)&&dist(b,e)<radius(e)&&g.line(b,e));
        if(e){damageTarget(g,e,b.damage);impact=true;}
      }
    }
    b.remaining-=length;
    if(impact||b.remaining<=0){
      g.bullets.splice(i,1);g.bulletPool.push(b);
    }
  }
}

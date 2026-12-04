import {SIZE,CHUNK,CHUNK_COUNT,CAMP,river,clamp,dist,biome,inTown,blocked,solid,move,clearLine,pathTo,nearestBridge} from './world.js';
import {makeEntities,chapters,scene,explore,activeInteraction} from './story.js';
import {weapon,guns,shoot,reload,projectiles,refreshCombat,startDead,endDead,mark,enemyShot,enemyPunch,punch,wantsPunch} from './combat.js';
import {doors,doorById,makeInteriors,indoorBlocked,indoorLine} from './interiors.js';
import {makeFrontierActors,visitSite,openService,railGoal,breeds,freePosition} from './activities.js';
import {canLoot,startSearch,updateSearch} from './loot.js';
import {ActorIndex} from './actor-index.js';
import {load,save} from './save.js';
import {Sound} from './audio.js';

const start={x:3650,y:4350};
const wantedNames=['','Подозрение','Местный розыск','Вооружённое преследование','Охотники за головами','Облава'];
export const fresh=()=>({
  phase:0,time:16.55,honor:0,money:12,ownHorse:false,side:{},items:{tonic:2,food:2,oats:3},
  wanted:{level:0,bounty:0,timer:0},pin:null,bank:0,claimed:{},encounters:{},fight:{active:false,won:false},lawSerial:0
});
const player=()=>({...start,hp:100,stamina:100,deadEnergy:100,eagleEnergy:100,angle:0,walk:0,coat:'#805033',
  hat:'#322c27',gun:'fists',weapons:{},reload:0,cool:0,flash:0,hit:0,recoil:0,dodge:0,aim:false,stun:0,
  mounted:false,eagle:false,dead:false,sequence:[]});
const horse=()=>({x:3808,y:4367,angle:Math.PI,walk:0,stamina:100,bond:0,hp:100,breed:'standard',follow:false,path:[],retry:0});
const persistedPlayer=['x','y','hp','stamina','deadEnergy','eagleEnergy','angle','gun','weapons','mounted'];
const persistedEntity=['id','x','y','hp','used','witness','kind','name','coat','hat','gun','homeX','homeY',
  'looted','down','surrendered','pacified','rounds','reserve','reportTimer'];
const pick=(entity,fields)=>Object.fromEntries(fields.filter(key=>entity[key]!==undefined).map(key=>[key,entity[key]]));

export class Game {
  constructor(){
    this.audio=new Sound();
    this.keys=new Set();this.mouse={x:0,y:0,inside:false};this.clock=0;
  }
  start(slot,restore){
    const saved=restore?load(slot):null;
    this.slot=slot;this.state={...fresh(),...saved?.state};
    this.p=Object.assign(player(),saved?.p);
    if(!this.p.weapons[this.p.gun]) this.p.gun='fists';
    this.horse=Object.assign(horse(),saved?.horse);
    this.outdoors=[...makeEntities(),...makeFrontierActors()];
    this.rooms=makeInteriors();
    this.room=this.rooms[saved?.room]||null;
    for(const entry of saved?.entities||[]){
      const e=this.outdoors.find(o=>o.id===entry.id);
      if(e) this.restoreActor(e,entry,blocked);
      else if(entry.kind==='law') this.outdoors.push({...entry,angle:0,walk:0,mode:'chase'});
    }
    for(const [id,entries] of Object.entries(saved?.indoors||{})){
      const room=this.rooms[id];
      if(!room) continue;
      for(const entry of entries){
        const actor=room.actors.find(e=>e.id===entry.id);
        if(actor) this.restoreActor(actor,entry,(x,y,r)=>indoorBlocked(room,x,y,r));
        else if(id==='saloon'&&entry.kind==='fighter') room.actors.push({...this.makeFighter(),...entry});
      }
    }
    if(this.state.fight.active&&this.room?.id!=='saloon') this.state.fight.active=false;
    if(this.state.fight.active&&!this.room.actors.some(e=>e.kind==='fighter')) this.room.actors.push(this.makeFighter());
    for(const room of Object.values(this.rooms)) room.index=new ActorIndex(room.actors);
    this.outdoorIndex=new ActorIndex(this.outdoors);
    this.witnesses=new Set([...this.outdoors,...Object.values(this.rooms).flatMap(room=>room.actors)]
      .filter(e=>e.witness).map(e=>e.id));
    this.exterior=saved?.exterior||null;
    Object.assign(this.p,freePosition(this.p,this.blocked.bind(this),this.p.mounted?10:6)||this.room?.spawn||start);
    Object.assign(this.horse,freePosition(this.horse,blocked,10)||horse());
    this.explored=new Set(saved?.explored||[]);
    this.discovered=new Set(saved?.discovered||[]);
    this.bullets=[];this.bulletPool=[];this.particles=[];this.particlePool=[];this.tracks=[];this.marks=[];
    this.traces=[];this.search=null;this.attackHeld=null;
    this.clock=0;this.nextSave=16;this.nextTrack=0;this.nextVisit=0;this.nextStep=0;this.lawDelay=3;
    this.cam=this.cameraTarget();this.shot=null;this.playing=true;this.audio.next=0;this.audio.muffled(false);
    if(!restore) this.persist();
  }
  restoreActor(actor,entry,collision){
    Object.assign(actor,entry);
    if(actor.hp<=0&&!actor.down) actor.down='dead';
    if(actor.kind!=='site'&&actor.hp>0) Object.assign(actor,freePosition(actor,collision)||{x:actor.homeX,y:actor.homeY});
  }
  get entities(){return this.room?.actors||this.outdoors;}
  get index(){return this.room?.index||this.outdoorIndex;}
  entity(id){return this.index.ids.get(id);}
  outdoorEntity(id){return this.outdoorIndex.ids.get(id);}
  actorsNear(point,r){return this.index.near(point,r);}
  blocked(x,y,r=6){return this.room?indoorBlocked(this.room,x,y,r):blocked(x,y,r);}
  projectileBlocked(x,y){return this.room?indoorBlocked(this.room,x,y,0):solid(x,y);}
  line(a,b){return this.room?indoorLine(this.room,a,b):clearLine(a,b);}
  move(e,dx,dy,r=6){
    const moved=move(e,dx,dy,r,this.blocked.bind(this));
    if(this.index.ids.get(e.id)===e) this.index.update(e);
    return moved;
  }
  steer(e,target,speed,dt,r=6){
    const a=Math.atan2(target.y-e.y,target.x-e.x),length=Math.min(speed*dt,dist(e,target));
    e.angle=a;
    const moved=this.move(e,Math.cos(a)*length,Math.sin(a)*length,r);
    e.walk+=moved*.22;
    return moved;
  }
  screenPoint(width,height){
    return {x:Math.round(this.cam.x-width/2)+this.mouse.x,y:Math.round(this.cam.y-height/2)+this.mouse.y};
  }
  cameraTarget(){
    if(!this.room) return {x:this.p.x,y:this.p.y};
    const {w,h}=this.room,{width,height}=this.viewport||{width:640,height:360};
    const axis=(value,dimension,viewport)=>viewport>=dimension?dimension/2:
      clamp(value,viewport/2,dimension-viewport/2);
    return {x:axis(this.p.x,w,width),y:axis(this.p.y,h,height)};
  }
  persist(){
    if(!this.playing||this.p.hp<=0) return false;
    return save(this.slot,{version:2,state:this.state,p:pick(this.p,persistedPlayer),room:this.room?.id||null,exterior:this.exterior,
      horse:pick(this.horse,['x','y','angle','stamina','bond','hp','breed']),
      entities:this.outdoors.map(e=>pick(e,persistedEntity)),
      indoors:Object.fromEntries(Object.values(this.rooms).map(room=>[room.id,room.actors.map(e=>pick(e,persistedEntity))])),
      explored:[...this.explored],discovered:[...this.discovered],updated:Date.now()});
  }
  checkpoint(text){
    if(text) this.notice(text);
    this.persist();
  }
  advance(text){this.state.phase=Math.min(chapters.length-1,this.state.phase+1);this.audio.play('quest');this.checkpoint(text);}
  objective(){return this.state.phase<6?chapters[this.state.phase]:railGoal(this);}
  goal(outdoors=false){
    const id=this.objective().id;
    if(this.room&&!outdoors){
      if(id===this.room.id){
        if(id==='bank'&&this.state.side.rail===1) return this.room.actors.find(e=>e.service==='vault');
        return this.room.actors.find(e=>e.service===({sheriff:'bounty',bank:'bank'})[id]);
      }
      return id?this.room.exit:null;
    }
    return doorById.get(id)||this.outdoorEntity(id);
  }
  interactions(radius=460){
    const items=this.actorsNear(this.p,radius).filter(e=>canLoot(e)||e.surrendered||e.kind==='site'||
      e.kind==='service'||activeInteraction(this,e));
    if(this.room) return [...items,this.room.exit];
    return [...items,...doors.filter(e=>dist(this.p,e)<=radius)];
  }
  nearest(){
    return this.interactions(34).filter(e=>dist(this.p,e)<33&&this.line(this.p,e)).sort((a,b)=>dist(this.p,a)-dist(this.p,b))[0];
  }
  interact(){
    const e=this.nearest();
    if(!e) return;
    if(canLoot(e)) startSearch(this,e);
    else if(e.kind==='door') this.enter(e);
    else if(e.kind==='exit') this.leave();
    else if(e.kind==='site'||e.siteId) visitSite(this,e.siteId?this.outdoorEntity(e.siteId):e);
    else if(e.service) openService(this,e.service,e);
    else if(e.surrendered) this.dealWith(e);
    else if(['civil','law'].includes(e.kind)) this.ui.dialogue(scene(this,e));
    else explore(this,e);
  }
  notice(text){this.ui?.notice(text);}
  gift(){
    this.p.weapons.revolver??=weapon('revolver',48);
    this.p.weapons.revolver.reserve+=this.state.items.ammo||0;
    delete this.state.items.ammo;this.switchGun('revolver');
  }
  equipRifle(){this.p.weapons.rifle??=weapon('rifle',40);}
  switchGun(id){
    if(id!=='fists'&&!this.p.weapons[id]) return;
    if(id!=='fists'&&this.state.fight.active){this.notice('В салунном бою разрешены только кулаки.');return;}
    endDead(this,false);
    this.p.sequence.length=0;this.p.reload=0;this.p.gun=id;
  }
  honor(value){this.state.honor=clamp(this.state.honor+value,-100,100);}
  cancelSearch(quiet=false){
    if(!this.search) return;
    this.search=null;
    if(!quiet) this.notice('Обыск прерван.');
  }
  enter(door,forced=false){
    const room=this.rooms[door.id];
    if(room.locked&&!forced&&!this.state.items.key){
      this.ui.services({title:room.name,text:'Дверь заперта. У Хиллов есть запасной ключ. Можно проникнуть тайком.',
        choices:[{label:'Проникнуть в дом',action:()=>this.enter(door,true)}]});return;
    }
    if(forced) this.crime({...door,hp:1},1);
    this.exterior={x:door.x,y:door.y};
    if(this.p.mounted){this.p.mounted=false;this.horse.x=this.p.x;this.horse.y=this.p.y;}
    this.setScene(room,room.spawn);
    this.checkpoint();
  }
  leave(){
    const door=doorById.get(this.room?.id);
    if(!door) return;
    if(this.state.fight.active) this.endFight(false);
    const returnTo=this.exterior||door;
    this.setScene(null,freePosition(returnTo)||start);
    this.exterior=null;this.checkpoint();
  }
  setScene(room,position){
    this.cancelSearch(true);this.attackHeld=null;this.keys.clear();
    this.p.aim=false;this.p.sequence.length=0;this.p.reload=0;this.p.dodge=0;this.p.stun=0;
    endDead(this,false);
    this.bulletPool.push(...this.bullets);this.bullets.length=0;
    this.particles.length=0;this.tracks.length=0;this.traces.length=0;this.shot=null;
    this.room=room;Object.assign(this.p,{x:position.x,y:position.y});this.cam=this.cameraTarget();
  }
  travel(place){
    if(this.state.wanted.level||this.state.fight.active){this.notice('Сначала завершите бой или уйдите от преследования.');return false;}
    const location=freePosition({x:place.x,y:place.y+20})||start;
    this.p.mounted=false;this.setScene(null,location);this.exterior=null;
    if(this.state.ownHorse){
      const horseSpot=freePosition({x:location.x-34,y:location.y+12},blocked,10)||location;
      Object.assign(this.horse,{...horseSpot,follow:false,path:[]});
    }
    this.state.time=(this.state.time+3)%24;
    this.notice('Прибытие · '+place.name);
    return true;
  }
  buyHorse(id){
    const pos=freePosition({x:3808,y:4367},blocked,10)||start;
    this.state.ownHorse=true;
    Object.assign(this.horse,horse(),pos,{breed:id,hp:breeds[id][3]});
  }
  dealWith(e){
    this.ui.services({title:e.name||'Сдавшийся бандит',text:'Он опустил оружие и больше не сопротивляется.',choices:[
      {label:'Отпустить',action:()=>{e.pacified=true;e.mode='mercy';e.surrendered=false;this.honor(7);this.checkpoint('Вы отпустили противника.');}},
      {label:'Связать и обыскать',action:()=>{e.hp=0;e.down='bound';e.surrendered=false;this.honor(4);startSearch(this,e);this.checkpoint();}}
    ]});
  }
  makeFighter(){
    return {id:'saloon-challenger',kind:'fighter',name:'Джед · кулачный боец',x:198,y:143,homeX:198,homeY:143,
      hp:94,coat:'#a86f55',hat:'#503c31',mode:'melee',angle:Math.PI/2,walk:0,looted:true};
  }
  beginFight(){
    if(this.room?.id!=='saloon'||this.state.fight.active) return;
    const previous=this.entity('saloon-challenger'),fighter=this.makeFighter();
    if(previous){this.index.remove(previous);this.room.actors.splice(this.room.actors.indexOf(previous),1);}
    this.room.actors.push(fighter);this.index.add(fighter);
    this.state.fight.active=true;this.switchGun('fists');
    this.p.hp=Math.max(this.p.hp,75);this.p.stamina=100;
    Object.assign(this.p,{x:186,y:203});this.cam=this.cameraTarget();
    this.checkpoint('Бой начался. ЛКМ · удар, ПКМ · блок.');
  }
  fightResult(e,before){
    if(e.hp<=0&&before>0&&this.state.fight.active) this.endFight(true);
  }
  endFight(won){
    const fight=this.state.fight;
    if(won&&!fight.won){fight.won=true;this.state.money+=20;this.honor(4);}
    const e=this.entity('saloon-challenger');
    if(e&&!won){
      this.index.remove(e);this.room.actors.splice(this.room.actors.indexOf(e),1);
    }
    fight.active=false;
    this.checkpoint(won?'Джед в нокауте. Бой окончен.':'Поединок завершён.');
  }
  crime(victim,level,law=false){
    this.honor(victim.hp===0&&victim.down!=='knockout'?-16:-8);
    const witness=law?victim:this.actorsNear(victim,140).find(e=>e.kind==='civil'&&e.id!==victim.id&&e.hp>0&&dist(e,victim)<140&&this.line(e,victim));
    if(!witness){this.notice('Честь снижена. Свидетелей нет.');return;}
    if(law){this.report(level);return;}
    witness.witness=(witness.witness||0)+level;witness.mode='report';
    this.witnesses.add(witness.id);
    this.notice('Свидетель спешит к шерифу.');
  }
  report(level){
    const w=this.state.wanted;
    w.level=clamp(w.level+level,1,5);w.bounty+=level*9;w.timer=14+w.level*5;
    this.notice(wantedNames[w.level]+' · награда $'+w.bounty);
  }
  payBounty(){
    if(this.state.money<this.state.wanted.bounty){this.notice('Не хватает денег для уплаты штрафа.');return;}
    this.state.money-=this.state.wanted.bounty;this.clearWanted();this.checkpoint('Штраф уплачен.');
  }
  clearWanted(){
    Object.assign(this.state.wanted,{level:0,timer:0,bounty:0});
    this.withdrawLaw();
  }
  withdrawLaw(){
    for(let i=this.outdoors.length-1;i>=0;i--){
      const e=this.outdoors[i];
      if(e.kind==='law'&&e.hp>0){this.outdoorIndex.remove(e);this.outdoors.splice(i,1);}
    }
  }
  surrender(){
    this.state.money=Math.max(0,this.state.money-this.state.wanted.bounty);
    this.clearWanted();this.recover('Вы сдались. Штраф удержан.');
  }
  recover(message){
    const p=this.p,s=this.state;
    p.hp=100;p.stamina=100;p.deadEnergy=100;p.eagleEnergy=100;
    p.mounted=false;p.eagle=false;
    this.setScene(null,start);this.exterior=null;
    s.time=(s.time+6)%24;
    this.restoreContacts();
    for(const w of Object.values(p.weapons)){w.reserve=Math.max(w.reserve,18);w.ammo=guns[w.id].mag;}
    this.checkpoint(message);
  }
  hurt(amount){
    this.cancelSearch();
    this.p.hp=Math.max(0,this.p.hp-amount);this.p.hit=.3;
    if(!this.p.hp){
      if(this.state.fight.active){
        this.p.hp=48;this.p.stamina=80;this.endFight(false);return true;
      }
      this.state.money=Math.max(0,this.state.money-5);
      this.recover('Вас выходили в Нью-Хоупе. Потеряно до $5.');
      return true;
    }
    return false;
  }
  hurtHorse(damage){
    const h=this.horse;
    if(h.hp<=0) return;
    h.hp=Math.max(0,h.hp-Math.ceil(damage));
    if(h.hp===0){
      h.follow=false;h.stamina=0;
      if(this.p.mounted) this.mount();
      this.notice('Лошадь ранена. Помогите ей овсом или обратитесь в конюшню.');
      this.persist();
    }
  }
  use(item){
    const s=this.state,p=this.p;
    if(!s.items[item]) return;
    if(item==='tonic'||item==='medicine') p.hp=Math.min(100,p.hp+(item==='medicine'?65:45));
    else if(item==='food'||item==='venison'||item==='meat'){
      p.hp=Math.min(100,p.hp+15);p.deadEnergy=Math.min(100,p.deadEnergy+27);
    }else if(item==='tobacco'||item==='alcohol'){
      p.deadEnergy=Math.min(100,p.deadEnergy+(item==='alcohol'?40:23));
      p.stamina=clamp(p.stamina+(item==='alcohol'?-12:6),0,100);
    }else if(item==='oats'){
      if(this.room||!s.ownHorse||dist(p,this.horse)>45){this.notice('Подойдите к лошади.');return;}
      const h=this.horse;h.hp=Math.min(breeds[h.breed][3],h.hp+35);h.stamina=100;h.bond=Math.min(10,h.bond+1);
    }else return;
    s.items[item]--;this.checkpoint('Предмет использован.');
  }
  rest(paid=false){
    if(!this.room&&!inTown(this.p.x,this.p.y)||this.state.fight.active||this.state.wanted.level||
        this.actorsNear(this.p,225).some(e=>e.kind==='bandit'&&e.hp>0&&!e.pacified&&!e.surrendered)){
      this.notice('Отдохнуть можно в городе после прекращения розыска.');return false;
    }
    const p=this.p;
    p.hp=100;p.stamina=100;p.deadEnergy=100;p.eagleEnergy=100;
    this.state.time=(this.state.time+(paid?7:6))%24;
    this.restoreContacts();
    for(const w of Object.values(p.weapons)) w.reserve=Math.max(18,w.reserve);
    this.checkpoint('Отдых завершён. Базовый запас патронов пополнен.');
    return true;
  }
  restoreContacts(){
    for(const e of this.outdoors){
      if(['holt','ada','may','sam'].includes(e.id)&&e.hp<=0){
        Object.assign(e,{hp:100,x:e.homeX,y:e.homeY,mode:'idle',witness:0,down:undefined});
        this.outdoorIndex.update(e);this.witnesses.delete(e.id);
      }
    }
  }
  mount(){
    const p=this.p,h=this.horse;
    if(this.room){this.notice('Лошадь ждёт снаружи.');return;}
    if(!this.state.ownHorse){this.notice('Лошадь можно получить у Ады.');return;}
    if(p.mounted){
      const offsets=[[0,21],[0,-21],[23,0],[-23,0],[24,24],[-24,24]];
      const place=offsets.find(([dx,dy])=>!blocked(p.x+dx,p.y+dy));
      if(!place){this.notice('Для спешивания нужно больше места.');return;}
      p.x+=place[0];p.y+=place[1];p.mounted=false;
    }else if(dist(p,h)<36){
      if(!h.hp){this.notice('Сначала вылечите лошадь.');return;}
      if(blocked(h.x,h.y,10)){this.notice('Подзовите лошадь к свободному месту.');return;}
      p.mounted=true;h.follow=false;h.path=[];p.x=h.x;p.y=h.y;
    }else this.notice('Лошадь слишком далеко. Подзовите её свистом.');
  }
  callHorse(){
    if(this.room||!this.state.ownHorse||this.p.mounted) return;
    if(!this.horse.hp){this.notice('Лошадь ранена и ждёт на месте.');return;}
    this.horse.follow=true;this.horse.path=[];this.horse.retry=0;this.audio.play('whistle');
    this.notice('Лошадь идёт на свист.');
  }
  eagle(){
    const p=this.p;
    if(p.eagle){p.eagle=false;return;}
    if(p.eagleEnergy<16){this.notice('Орлиное зрение восстанавливается.');return;}
    if(p.dead) endDead(this,false);
    p.eagle=true;
  }
  action(action){
    const p=this.p;
    switch(action){
      case 'interact':this.interact();break;
      case 'mount':this.mount();break;
      case 'call':this.callHorse();break;
      case 'reload':reload(this);break;
      case 'dead':startDead(this);break;
      case 'eagle':this.eagle();break;
      case 'dodge':if(p.stamina>=18&&!p.mounted&&!p.dodge&&!p.stun){this.cancelSearch();p.stamina-=18;p.dodge=.24;}break;
      case 'weapons':case 'bag':case 'map':case 'journal':case 'pause':this.ui.open(action);break;
    }
  }
  fire(){
    this.cancelSearch();
    if(this.p.dead){endDead(this,true);return;}
    if(wantsPunch(this)) punch(this);
    else shoot(this);
  }
  pressAttack(){
    if(wantsPunch(this)){
      if(this.p.gun!=='fists'){
        this.switchGun('fists');this.notice('Боеприпасы закончились. Выбраны кулаки.');
      }
      this.attackHeld=this.clock;
    }else this.fire();
  }
  releaseAttack(){
    if(this.attackHeld===null) return;
    const duration=this.clock-this.attackHeld;
    this.attackHeld=null;
    this.cancelSearch();
    punch(this,duration>=.34);
  }
  emit(x,y,count,color,speed){
    for(let i=0;i<count&&this.particles.length<150;i++){
      const a=this.particlePool.pop()||{},angle=Math.random()*Math.PI*2;
      Object.assign(a,{x,y,color,dx:Math.cos(angle)*speed*Math.random(),dy:Math.sin(angle)*speed*Math.random(),
        life:.18+Math.random()*.42,size:1+Math.floor(Math.random()*2)});
      this.particles.push(a);
    }
  }
  update(dt,width,height){
    const p=this.p,h=this.horse,s=this.state;
    this.viewport={width,height};
    this.clock+=dt;
    const worldDt=p.dead ? dt*.24 : dt;
    s.time=(s.time+worldDt*.032)%24;
    const cursor=this.screenPoint(width,height);
    if(this.mouse.inside&&!p.sequence.length&&p.flash<=0) p.angle=Math.atan2(cursor.y+10-p.y,cursor.x-p.x);
    if(p.dead){
      p.deadEnergy=Math.max(0,p.deadEnergy-dt*11);
      if(!p.deadEnergy) endDead(this,this.marks.length>0);
      else if(this.mouse.inside) mark(this,cursor);
    }else if(!p.sequence.length) p.deadEnergy=Math.min(100,p.deadEnergy+dt*.85);
    if(p.eagle){p.eagleEnergy=Math.max(0,p.eagleEnergy-dt*10);if(!p.eagleEnergy) p.eagle=false;}
    else p.eagleEnergy=Math.min(100,p.eagleEnergy+dt*4);
    refreshCombat(this,dt);
    const dx=Number(this.keys.has('right'))-Number(this.keys.has('left'));
    const dy=Number(this.keys.has('down'))-Number(this.keys.has('up'));
    const moving=dx||dy,sprint=this.keys.has('run')&&(p.mounted?h.stamina>2:p.stamina>2)&&moving&&!p.aim;
    const breedSpeed=breeds[h.breed][2];
    const speed=p.dodge>0?255:p.mounted?(sprint?222+h.bond*3+breedSpeed:143+breedSpeed*.55):p.aim?56:sprint?137:91;
    updateSearch(this,dt,moving);
    if(p.dodge>0){
      if(p.dodge===.24) p.dodgeAngle=moving?Math.atan2(dy,dx):p.angle;
      p.dodge=Math.max(0,p.dodge-dt);
    }
    if((moving||p.dodge>0)&&p.stun<=0){
      const angle=p.dodge>0?p.dodgeAngle:Math.atan2(dy,dx);
      if(!this.mouse.inside) p.angle=angle;
      const moved=this.move(p,Math.cos(angle)*speed*dt,Math.sin(angle)*speed*dt,p.mounted?10:6);
      p.walk+=moved*.23;
      if(moved>0&&this.clock>this.nextStep){
        this.nextStep=this.clock+(sprint?.17:.29);this.audio.play(p.mounted?'hoof':'step');
        this.emit(p.x,p.y,2,'#dab184',21);
      }
    }
    p.stamina=clamp(p.stamina+dt*(sprint&&!p.mounted?-18:10),0,100);
    h.stamina=clamp(h.stamina+dt*(sprint&&p.mounted?-13:12),0,100);
    if(p.mounted){h.x=p.x;h.y=p.y;h.walk=p.walk;h.angle=moving?Math.atan2(dy,dx):p.angle;}
    else if(h.follow&&!this.room) this.updateHorse(worldDt);
    this.updateActors(worldDt);
    projectiles(this,worldDt);
    for(let i=this.particles.length-1;i>=0;i--){
      const part=this.particles[i];part.x+=part.dx*dt;part.y+=part.dy*dt;part.life-=dt;
      if(part.life<=0){this.particlePool.push(part);this.particles.splice(i,1);}
    }
    this.tracks=this.tracks.filter(t=>(t.life-=worldDt)>0);
    this.traces=this.traces.filter(t=>(t.life-=dt)>0);
    if(this.clock>=this.nextTrack){
      this.nextTrack=this.clock+.31;
      for(const e of this.actorsNear(p,530)) if(e.active&&e.hp>0&&(e.kind==='animal'||e.kind==='bandit'||e.walkAround)){
        if(e.trackX===undefined||Math.hypot(e.x-e.trackX,e.y-e.trackY)>9){
          this.tracks.push({x:e.x,y:e.y,animal:e.kind==='animal',life:40});e.trackX=e.x;e.trackY=e.y;
        }
      }
    }
    if(!this.room&&this.clock>=this.nextVisit){
      this.nextVisit=this.clock+.4;
      const cx=Math.floor(p.x/CHUNK),cy=Math.floor(p.y/CHUNK);
      for(let y=cy-1;y<=cy+1;y++) for(let x=cx-1;x<=cx+1;x++){
        if(x>=0&&x<CHUNK_COUNT&&y>=0&&y<CHUNK_COUNT) this.explored.add(`${x},${y}`);
      }
      for(const e of this.actorsNear(p,115)) if(e.kind==='site'&&!this.discovered.has(e.id)){
        this.discovered.add(e.id);this.notice('Открыто место · '+e.name);
      }
    }
    if(this.clock>this.nextSave){this.nextSave=this.clock+16;this.persist();}
    if(this.clock>this.audio.next){
      this.audio.next=this.clock+2+Math.random()*4;
      this.audio.play(this.room||dist(p,CAMP)<130?'fire':s.time>6&&s.time<18&&['woods','valley'].includes(biome(p.x,p.y))?'bird':'wind');
    }
    const smoothing=1-Math.exp(-dt*(p.mounted?4:6));
    const camera=this.cameraTarget();
    this.cam.x+=(camera.x-this.cam.x)*smoothing;this.cam.y+=(camera.y-this.cam.y)*smoothing;
  }
  updateHorse(dt){
    const p=this.p,h=this.horse;
    if(dist(p,h)<27){h.follow=false;return;}
    if(dist(h,p)<300&&clearLine(h,p,(x,y)=>blocked(x,y,10),8)&&this.steer(h,p,157,dt,10)>0) return;
    h.retry-=dt;
    if(h.retry<=0){
      h.retry=h.path.length?1.6:.8;
      const bank=Math.sign(h.x-river(h.y)),otherBank=Math.sign(p.x-river(p.y));
      const y=nearestBridge((h.y+p.y)/2);
      const crossing={x:river(y)+otherBank*67,y};
      const goal=bank!==otherBank?crossing:p;
      const angle=Math.atan2(goal.y-h.y,goal.x-h.x);
      const waypoint={x:h.x+Math.cos(angle)*Math.min(dist(h,goal),540),y:h.y+Math.sin(angle)*Math.min(dist(h,goal),540)};
      h.path=pathTo(h,waypoint);
    }
    if(h.path.length){
      const next=h.path[0];
      if(dist(h,next)<7) h.path.shift();
      else this.steer(h,next,150,dt,10);
    }
  }
  updateLaw(dt){
    const p=this.p,w=this.state.wanted;
    if(!w.level) return;
    w.timer-=dt;
    if(w.timer<=0){w.level=0;this.withdrawLaw();this.notice('Преследователи потеряли след.');return;}
    if(this.room||(this.lawDelay-=dt)>0) return;
    this.lawDelay=4;
    if(w.level===1&&inTown(p.x,p.y)) w.level=2;
    const lawCount=this.outdoors.filter(e=>e.kind==='law'&&e.hp>0).length;
    if(lawCount>=w.level-1) return;
    const a=Math.random()*Math.PI*2;
    const x=clamp(p.x+Math.cos(a)*235,20,SIZE-20),y=clamp(p.y+Math.sin(a)*235,20,SIZE-20);
    if(blocked(x,y,9)) return;
    const law={id:'law-v2-'+ ++this.state.lawSerial,kind:'law',x,y,homeX:x,homeY:y,hp:74,coat:'#5f6979',
      hat:'#3c3533',name:'Помощник шерифа',gun:'revolver',mode:'chase',angle:0,walk:0};
    this.outdoors.push(law);this.outdoorIndex.add(law);
  }
  updateActors(dt){
    const p=this.p;
    this.updateLaw(dt);
    const active=this.actorsNear(p,705);
    for(const e of active){
      e.active=e.hp>0;
      if(!e.active||e.surrendered||e.pacified||!['civil','bandit','law','fighter','animal'].includes(e.kind)) continue;
      for(const key of ['hit','flash','swing','stun','block']) e[key]=Math.max(0,(e[key]||0)-dt);
      if(e.stun>0) continue;
      const range=dist(p,e);
      const heard=this.shot&&this.clock<this.shot.until&&dist(e,this.shot)<265;
      if(e.kind==='civil') this.updateCivil(e,dt,heard);
      else if(e.kind==='animal') this.updateAnimal(e,dt,heard,range);
      else this.updateHostile(e,dt,heard,range);
    }
    // Witnesses who already saw a crime can finish reporting while the player is elsewhere.
    for(const id of this.witnesses){
      const e=this.findWitness(id);
      if(!e?.witness||e.hp<=0){this.witnesses.delete(id);continue;}
      const local=this.entity(id)===e;
      const office=local&&this.room?this.room.exit:{x:3917,y:4328};
      e.reportTimer=(e.reportTimer??10)-dt;
      if(e.reportTimer<=0||local&&dist(e,office)<23){
        this.report(e.witness);e.witness=0;e.reportTimer=undefined;this.witnesses.delete(id);
      }
    }
  }
  findWitness(id){
    const outdoor=this.outdoorEntity(id);
    if(outdoor) return outdoor;
    return Object.values(this.rooms).find(room=>room.index.ids.has(id))?.index.ids.get(id);
  }
  updateAnimal(e,dt,heard,range){
    const p=this.p;
    if(e.predator&&range<135&&!heard){
      e.shotDelay=(e.shotDelay||0)-dt;
      if(range<19&&e.shotDelay<=0&&this.line(e,p)){e.shotDelay=1.3;enemyPunch(this,e);}
      else if(range>17) this.steer(e,p,91,dt);
      return;
    }
    const a=Math.atan2(e.y-p.y,e.x-p.x);
    if(heard||range<78){
      const retreat={x:e.x+Math.cos(a)*105,y:e.y+Math.sin(a)*105};
      if(this.steer(e,retreat,e.species==='олень'?82:65,dt)<7*dt){
        this.steer(e,{x:e.x+Math.cos(a+1.55)*90,y:e.y+Math.sin(a+1.55)*90},68,dt);
      }
    }else this.steer(e,{x:e.homeX+Math.cos(this.clock*.27)*52,y:e.homeY+Math.sin(this.clock*.27)*48},28,dt);
  }
  updateHostile(e,dt,heard,range){
    const p=this.p,fighter=e.kind==='fighter';
    const sees=range<300&&this.line(e,p);
    const saw=sees&&range<(this.state.time>20||this.state.time<5?130:190);
    e.alert=Math.max(0,(e.alert||0)-dt);
    if(saw||heard&&!this.shot.enemy||e.kind==='law'||fighter) e.alert=8;
    if(!e.alert){
      e.mode='patrol';
      const a=this.clock*.25+e.homeX;
      this.steer(e,{x:e.homeX+Math.cos(a)*22,y:e.homeY+Math.sin(a)*18},29,dt);
      return;
    }
    e.shotDelay=(e.shotDelay||0)-dt;
    e.rounds??=5;e.reserve??=5;
    if(!fighter&&!e.rounds&&e.reserve>0&&e.mode!=='reload'){
      e.mode='reload';e.shotDelay=1.8;
    }
    if(e.mode==='reload'){
      if(e.shotDelay>0){e.angle=Math.atan2(p.y-e.y,p.x-e.x);return;}
      e.rounds=Math.min(5,e.reserve);e.reserve-=e.rounds;e.mode='chase';
    }
    if(!fighter&&e.kind==='bandit'&&e.hp<=28&&range<115&&sees&&(!e.rounds||e.hp<20)){
      e.surrendered=true;e.mode='surrender';e.flash=0;e.block=0;
      this.notice('Противник сдался. Можно связать или отпустить его.');return;
    }
    if(fighter||!e.rounds){
      e.mode='melee';
      if(range<24&&sees){
        e.angle=Math.atan2(p.y-e.y,p.x-e.x);
        if(e.shotDelay<=0){enemyPunch(this,e);e.shotDelay=fighter?1.12:1.04;}
        else if(fighter&&e.shotDelay<.46&&e.shotDelay>.22) e.block=.12;
      }else if(!fighter&&e.hp<36){
        const away=Math.atan2(e.y-p.y,e.x-p.x);
        this.steer(e,{x:e.x+Math.cos(away)*80,y:e.y+Math.sin(away)*80},78,dt);
      }else this.hostileMove(e,p,fighter?70:82,dt);
      return;
    }
    if(sees&&range<218&&e.shotDelay<=0){
      e.mode='shoot';enemyShot(this,e);e.rounds--;e.shotDelay=1.6+Math.random()*.8;
    }else{
      e.mode='chase';
      const a=Math.atan2(p.y-e.y,p.x-e.x);
      const target=range>155||!sees?p:{x:e.x+Math.cos(a+1.57)*38,y:e.y+Math.sin(a+1.57)*38};
      this.hostileMove(e,target,52,dt);
    }
  }
  hostileMove(e,target,speed,dt){
    const a=Math.atan2(target.y-e.y,target.x-e.x);
    if(this.steer(e,target,speed,dt)<8*dt){
      this.steer(e,{x:e.x+Math.cos(a+1.42)*70,y:e.y+Math.sin(a+1.42)*70},speed,dt);
    }
  }
  updateCivil(e,dt,heard){
    const p=this.p;
    if(e.witness){
      const office=this.room?this.room.exit:{x:3917,y:4328};
      this.hostileMove(e,office,87,dt);return;
    }
    if(heard||p.aim&&p.gun!=='fists'&&dist(p,e)<75) e.fear=3;
    e.fear=Math.max(0,(e.fear||0)-dt);
    if(e.fear){
      const a=Math.atan2(e.y-p.y,e.x-p.x);
      e.mode='flee';
      this.hostileMove(e,{x:e.x+Math.cos(a)*85,y:e.y+Math.sin(a)*85},75,dt);return;
    }
    if(!e.walkAround) return;
    const time=this.state.time,a=this.clock*.22+e.homeX;
    const day=time>=7&&time<18,night=time>=21||time<6;
    const destination=night?{x:e.homeX,y:e.homeY}:day&&e.work?e.work:e.work?{x:3744+(e.homeX%6)*12,y:4339+(e.homeY%3)*12}:
      {x:e.homeX+Math.cos(a)*38,y:e.homeY+Math.sin(a)*24};
    e.mode=night?'home':day&&e.work?'work':'wander';
    if(dist(e,destination)<7) return;
    if(!this.room&&e.work&&!clearLine(e,destination,(x,y)=>blocked(x,y,6),10)){
      e.nextPath=(e.nextPath||0)-dt;
      if(e.nextPath<=0){
        e.nextPath=2.5;
        const goal=freePosition(destination)||destination;
        e.path=pathTo(e,goal);
      }
      if(e.path?.length){
        const next=e.path[0];
        if(dist(e,next)<7) e.path.shift();else this.steer(e,next,33,dt);
        return;
      }
    }
    this.hostileMove(e,destination,31,dt);
  }
  wantedLabel(){return wantedNames[this.state.wanted.level];}
}

import {places,townResidents} from './frontier.js';
import {blocked} from './world.js';
import {guns,weapon} from './combat.js';
import {itemNames,resale,addReward} from './loot.js';

const actor=(id,name,x,y,extra={})=>({id,name,x,y,homeX:x,homeY:y,angle:0,walk:0,mode:'idle',
  kind:'civil',hp:100,coat:'#987256',hat:'#594536',...extra});
export const terminalIds=new Set(['frostmill','burntpost','cotton','drytown']);
const townStation={x:3910,y:4530,name:'Нью-Хоуп'};
const railStops=places.filter(p=>terminalIds.has(p.id));
const eventText={
  wagon:['У Освальда завязло колесо. Остаться и помочь ему?','Помочь вытолкнуть телегу','Возница делится провизией и благодарит за помощь.'],
  traveler:['Путник прячет часы от грабителей. Он просит проводить его до дороги.','Провести путника до дороги','В благодарность путник отдаёт найденные часы.'],
  hunter:['Охотник перевязал ногу обрывком рубахи. У него нет лекарства.','Отдать тоник','Охотник достаёт из тайника запасной тоник и делится патронами.'],
  lost:['На картах путника нет Белой тропы. Он уже дважды прошёл мимо станции.','Указать дорогу','Путник благодарит за дорогу и делится флягой.'],
  mail:['После поломки почтовой телеги письма рассыпались по обочине. Возница просит помочь собрать их.','Собрать почту','Почта собрана. Возница отдаёт свою запасную провизию.'],
  medicine:['На обочине сидит путник с перевязанным плечом. Ему нужно лекарство.','Отдать лекарство','Путник благодарит за лекарство и оставляет серебряную монету.'],
  missing:['Странник не может найти тропу к дому Лисьего Лога. Он просит подсказать путь.','Подсказать дорогу','Странник записывает дорогу и оставляет охотничий припас.'],
  cold:['Путник уронил флягу в сугроб и просит еды до ближайшей хижины.','Поделиться провизией','Путник делится обронённой кем-то старой флягой.']
};
const alternatives={wagon:'mail',traveler:'medicine',hunter:'missing',lost:'cold'};
const eventSupplies={hunter:'tonic',medicine:'medicine',cold:'food'};
export function freePosition(position,isBlocked=blocked,r=6){
  if(!isBlocked(position.x,position.y,r)) return {x:position.x,y:position.y};
  for(let range=8;range<=240;range+=8){
    for(let i=0;i<16;i++){
      const a=i/16*Math.PI*2,x=position.x+Math.cos(a)*range,y=position.y+Math.sin(a)*range;
      if(!isBlocked(x,y,r)) return {x,y};
    }
  }
  return null;
}
export function makeFrontierActors(){
  const result=townResidents.map(([id,name,x,y,coat,role,rx,ry])=>actor(id,name,x,y,{
    coat,role,walkAround:true,work:{x:rx,y:ry},nextPath:x%17/10,service:role==='criminal'?'fence':undefined
  }));
  for(const p of places){
    result.push({...p,kind:'site',label:p.event?'Поговорить · '+p.name:'Исследовать · '+p.name,hp:1});
    for(let n=0;n<(p.guards||0);n++){
      const id=p.id+(n?'-guard-'+n:'-chief');
      const pos=freePosition({x:p.x-12+n*47,y:p.y+36+(n%2)*18});
      if(pos) result.push(actor(id,n?'Банда с почтовой дороги':'Главарь · '+p.name,pos.x,pos.y,{
        kind:'bandit',hp:n?74:97,gun:'revolver',lootRole:n?'bandit':'chief',coat:n?'#926746':'#9a5146'
      }));
    }
    if(p.event){
      const pos=freePosition({x:p.x+24,y:p.y-9});
      if(pos) result.push(actor(p.id+'-guest',({hunter:'Ли · охотник',wagon:'Освальд · возница',lost:'Путник с перевала',traveler:'Дуг · путник'})[p.event],
        pos.x,pos.y,{siteId:p.id,role:p.event==='hunter'?'hunter':'traveler'}));
    }
    if(p.herd||p.predator){
      for(let n=0;n<(p.herd?4:2);n++){
        const pos=freePosition({x:p.x-44+n*37,y:p.y+83+n*9});
        if(pos) result.push(actor(p.id+'-animal-'+n,p.predator?'Горный волк':'Олень',pos.x,pos.y,{
          kind:'animal',species:p.predator?'волк':'олень',predator:p.predator,hp:p.predator?55:38,coat:p.predator?'#687277':'#ad7959'
        }));
      }
    }
    if(['ranch','farm','cabin','mill'].includes(p.style)&&!p.predator){
      const pos=freePosition({x:p.x+55,y:p.y+12});
      if(pos) result.push(actor(p.id+'-resident',p.style==='cabin'?'Охотник':'Рабочий на заимке',pos.x,pos.y,
        {walkAround:true,role:p.style==='cabin'?'hunter':'farmer'}));
    }
  }
  return result;
}

const option=(label,action,price=0)=>({label,action,price});
const menu=(title,text,choices)=>({title,text,choices});
const jump=(g,service,who)=>()=>openService(g,service,who);
export const chapterTwo=[
  {name:'IV. Плата за рельсы',task:'Обратитесь в банк Нью-Хоупа. Мортон ищет свидетеля по делу о грузах.',id:'bank'},
  {name:'IV. Плата за рельсы',task:'Осмотрите банковское хранилище.',id:'bank'},
  {name:'IV. Плата за рельсы',task:'Отправляйтесь на рудник Серебряная Жила в Ред-Роке. Добудьте ведомость и рудную пробу.',id:'rail-mine'},
  {name:'IV. Плата за рельсы',task:'Верните улики Холту или продайте их банкиру Мортону.',id:'sheriff'},
  {name:'Свободное путешествие',task:'Западные территории открыты для исследования.'}
];
const railStep=(g,step,msg)=>{g.state.side.rail=step;g.audio.play('quest');g.checkpoint(msg);};
function railFinish(g,publicCase){
  for(const item of ['oreProof','bankReceipt','freightOrder']) delete g.state.items[item];
  addReward(g,'money',publicCase?70:115);g.honor(publicCase?18:-20);
  g.state.railOutcome=publicCase?'public':'sealed';
  railStep(g,4,publicCase?'Дело передано Холту. Город получит копии ведомостей.':'Мортон забрал улики и выплатил $115.');
}
export const railGoal=g=>chapterTwo[g.state.side.rail||0];

export function visitSite(g,e){
  const s=g.state,items=s.items;
  const opts=[];
  if(e.event&&!s.claimed[e.id]){
    const type=s.encounters[e.id]??=(Math.random()<.54?e.event:alternatives[e.event]);
    g.persist();
    const [text,label,thanks]=eventText[type],need=eventSupplies[type];
    opts.push(option(label,()=>{
      if(need&&!items[need]){g.notice('Нужен предмет · '+itemNames[need]);return;}
      if(need) items[need]--;
      if(type==='hunter') addReward(g,'ammo',8);
      s.claimed[e.id]=true;g.honor(7);addReward(g,type==='medicine'?'silver':e.item);
      g.checkpoint(thanks);
    }),option('Потребовать плату за помощь',()=>{
      s.claimed[e.id]=true;addReward(g,'money',10);g.honor(-4);g.checkpoint('Вы взяли плату за помощь · $10.');
    }));
    g.ui.services(menu(e.name,text,opts));return;
  }
  const take=()=>{
    if(e.guards&&Array.from({length:e.guards},(_,n)=>g.entity(e.id+(n?'-guard-'+n:'-chief'))).some(o=>o&&o.hp>0&&!o.surrendered&&!o.pacified)){
      g.notice('Лагерь ещё охраняется.');return;
    }
    if(e.requires&&!items[e.requires]){g.notice('Карта к колодцу спрятана в Пещере Койота.');return;}
    if(e.oldCamp&&s.phase<5){g.notice('Сначала завершите дело о почтовом фургоне.');return;}
    if(e.chapter&&s.side.rail===2){
      addReward(g,'freightOrder');addReward(g,'oreProof');
      railStep(g,3,'Улики найдены. Вернитесь в Нью-Хоуп.');
    }
    if(s.claimed[e.id]) return;
    s.claimed[e.id]=true;
    const found=addReward(g,e.memorial?'memorialLetter':e.item,e.item==='ammo'?12:1);
    if(e.money) addReward(g,'money',e.money);
    if(e.memorial) g.honor(4);
    g.checkpoint('Найдено · '+found+(e.money?' и $'+e.money:''));
  };
  if(!s.claimed[e.id]||e.chapter&&s.side.rail===2) opts.push(option(
    e.chapter&&s.side.rail===2?'Забрать ведомость и рудную пробу':e.memorial?'Взять письмо для почты':'Осмотреть тайник',take));
  if(terminalIds.has(e.id)) opts.push(option('Билет до Нью-Хоупа',()=>g.travel(townStation),8));
  g.ui.services(menu(e.name,s.claimed[e.id]?'Это место уже исследовано. '+e.description:e.description,opts));
}

const wage={grullo:['Дымка · резвая кобыла',58,25,105,'#787269'],draft:['Медник · тяжеловоз',64,-14,150,'#805938']};
export const breeds={standard:['Уголёк',0,0,100,'#73513e'],...wage};
export function openService(g,id,who){
  const s=g.state,p=g.p,items=s.items;
  let page;
  const spend=(title,id,qty,price)=>option(title,()=>addReward(g,id,qty),price);
  switch(id){
    case 'gunshop':
      page=menu('Оружейная лавка','Хорошая патронная сумка важнее красивой рукояти.',[
        ...Object.entries(guns).filter(([id])=>!p.weapons[id]).map(([id,w])=>option(w.name,()=>{
          p.weapons[id]=weapon(id,18+(s.items.ammo||0));delete s.items.ammo;g.switchGun(id);
        },w.price)),
        ...Object.values(p.weapons).map(w=>option(guns[w.id].name+' · 18 патронов',()=>{w.reserve+=18;},7)),
        ...(!Object.keys(p.weapons).length?[spend('Пачка патронов × 18','ammo',18,7)]:[])
      ]);break;
    case 'general':
      page=menu('Лавка Винтеров','Провизия для дороги и скупка ценностей.',[
        spend('Провизия × 2','food',2,5),spend('Лекарство','medicine',1,8),spend('Овёс × 2','oats',2,4),
        spend('Табак','tobacco',1,3),...Object.entries(resale).filter(([id])=>items[id]>0)
          .map(([id,price])=>option('Продать · '+itemNames[id]+' · $'+price,()=>{items[id]--;s.money+=price;g.checkpoint('Выручка · $'+price);}))
      ]);break;
    case 'fence':
      page=menu('Айрис · скупщица','На переулок у склада редко заглядывает закон. Айрис скупает дорогие безделушки и знает, где спрятана карта.',[
        ...Object.entries(resale).filter(([id])=>items[id]>0&&['jewel','ring','watch','silver'].includes(id))
          .map(([id,price])=>option('Сбыть · '+itemNames[id]+' · $'+(price+4),()=>{
            items[id]--;s.money+=price+4;g.honor(-3);g.checkpoint('Сделка в переулке завершена.');
          })),
        ...(!items.treasureMap?[option('Узнать о Пещере Койота',()=>g.ui.services(menu('Пещера Койота',
          'От Серебряной Жилы держитесь восточной дороги. В пещере ищите жестяную коробку. Ищите метку пещеры на карте.',[
          option('Поставить отметку',()=>{
            const cave=places.find(o=>o.id==='coyotecave');
            s.pin={x:cave.x,y:cave.y};g.checkpoint('Отмечена Пещера Койота.');
          })
        ])))]:[])
      ]);break;
    case 'hotel':
      page=menu('Гостиница «Фонарь»','Свежая постель, умывальник и семь часов сна.',[
        option('Переночевать и сохранить игру',()=>g.rest(true),6)
      ]);break;
    case 'doctor':
      page=menu('Кабинет доктора','Брукс лечит раны и продаёт перевязь.',[
        option('Обработать раны',()=>{p.hp=100;},10),spend('Тоник','tonic',1,7),spend('Лекарство × 2','medicine',2,12)
      ]);break;
    case 'stable':
      page=menu('Конюшня Мёрфи','Руфус лечит лошадей и может подобрать другую породу.',[
        ...Object.entries(wage).filter(([id])=>g.horse.breed!==id).map(([id,[label,price]])=>
          option('Купить · '+label,()=>g.buyHorse(id),price)),
        ...(s.ownHorse?[option('Вылечить и накормить лошадь',()=>{
          g.horse.hp=breeds[g.horse.breed][3];g.horse.stamina=100;
        },6)]:[]),spend('Овёс × 2','oats',2,4)
      ]);break;
    case 'station':
      page=menu('Станция Нью-Хоупа','У каждого удалённого полустанка есть обратный рейс.',railStops
        .map(stop=>option('Билет · '+stop.name,()=>g.travel(stop),8)));break;
    case 'forge':
      page=menu('Кузница Кобба','Выправленные затворы и свежая смазка уменьшают разброс изношенного оружия.',
        Object.values(p.weapons).filter(w=>w.condition<100)
          .map(w=>option('Обслужить · '+guns[w.id].name,()=>{w.condition=100;},6)));break;
    case 'post':
      page=menu('Почтовая контора',s.railOutcome==='public'?'Редактор просит копию новых протоколов.':'Входящие письма и уплата штрафов.',[
        ...(s.wanted.bounty?[option('Уплатить штраф · $'+s.wanted.bounty,()=>g.payBounty())]:[]),
        ...(items.memorialLetter?[option('Передать письмо почтальона семье',()=>{
          delete items.memorialLetter;addReward(g,'money',12);g.honor(8);g.checkpoint('Письмо отправлено. Семья приняла весть.');
        })]:[]),
        option('Прочитать объявление о рейсах',()=>g.ui.services(menu('Объявление','Из Нью-Хоупа идут поезда к Сгоревшей станции, Верхней лесопилке, Хлопковой заимке и в Уотер-Крик.',[])))
      ]);break;
    case 'church':
      page=menu('Церковь на холме','Отец Марк собирает деньги на вдов и просит разыскать письмо пропавшего почтальона.',[
        ...(!s.side.donation?[option('Пожертвовать вдовам',()=>{s.side.donation=1;g.honor(8);},5)]:[]),
        option('Расспросить о почтальоне',()=>g.ui.services(menu('Пропавший почтальон','Старые вещи почтовой семьи оставили у надгробия на юго-западе города. Письмо ждут в почтовой конторе.',[])))
      ]);break;
    case 'rose':
      page=menu('Письмо на столе','Роуз пишет, что Хиллы оставили свои рабочие вещи у Пустой подковы.',[
        ...(!items.houseLetter?[option('Взять записку о ключе',()=>{addReward(g,'houseLetter');g.checkpoint('Улика · записка Роуз');})]:[])
      ]);break;
    case 'hill':
      page=menu('Старинный комод','В ящике хранятся часы семьи Хилл.',[
        ...(!s.claimed.hill?[option('Украсть часы',()=>{s.claimed.hill=true;addReward(g,'watch');g.crime(who,1);g.checkpoint('Взяты часы Хиллов.');})]:[])
      ]);break;
    case 'bounty':{
      const target=g.outdoorEntity('blackcamp-chief');
      const ready=target&&(target.hp<=0||target.surrendered||target.pacified);
      page=menu('Доска розыска',s.side.bounty===2?'Дело закрыто.':'Разыскивается главарь Чёрного костра в Блэквуде. Живым его показания стоят дороже.',[
        ...(!s.side.bounty?[option('Взять объявление',()=>{s.side.bounty=1;g.checkpoint('Открыта охота за главарём Чёрного костра.');})]:[]),
        ...(s.side.bounty===1&&ready?[option('Подтвердить поимку главаря',()=>{
          const alive=target.surrendered||target.down==='knockout'||target.down==='bound';
          s.side.bounty=2;s.money+=alive?42:target.pacified?15:25;g.honor(alive?12:5);g.checkpoint('Награда за дело получена.');
        })]:[]),
        ...(s.side.rail===3?[option('Передать Холту все улики',()=>railFinish(g,true))]:[])
      ]);break;
    }
    case 'saloon':
      page=menu('Салун «Ржавая подкова»','Бармен знает, где пропадают обозы и кто ищет помощников.',[
        spend('Купить виски','alcohol',1,3),option('Отдышаться у стойки',()=>{p.stamina=100;p.deadEnergy=Math.min(100,p.deadEnergy+30);},3),
        option('Слухи о тайниках',()=>g.ui.services(menu('Слухи','Когда-то проводник спрятал карту в Пещере Койота. Контору рудника Серебряная Жила заняли люди, нанятые подрядчиком.',[]))),
        option('Узнать о боях',jump(g,'fight',who))
      ]);break;
    case 'fight':
      page=menu('Бой в салуне','Побеждает тот, кто отправит соперника в нокаут. Оружие на ринге запрещено.',[
        ...(!s.fight.active?[option(s.fight.won?'Провести тренировочный бой':'Принять вызов · награда $20',()=>g.beginFight())]:[])
      ]);break;
    case 'vault':
      page=menu('Архив за решёткой',s.side.rail===1?'Мортон оставил банковскую копию накладной в ячейке № 4.':'Ячейки хранят бумаги банка и вклады клиентов.',[
        ...(s.side.rail===1?[option('Забрать копию накладной',()=>{
          addReward(g,'bankReceipt');railStep(g,2,'Накладная ведёт к руднику Серебряная Жила.');
        })]:[])
      ]);break;
    case 'bank':
      page=menu('Банк Нью-Хоупа','Вклад $'+s.bank+' · Мортон отвечает за счета железнодорожного подрядчика.',[
        option('Положить $10 на счёт',()=>{
          if(s.money<10){g.notice('Не хватает денег.');return;}
          s.money-=10;s.bank+=10;g.checkpoint('Вклад пополнен на $10.');
        }),
        ...(s.bank>=10?[option('Снять $10 со счёта',()=>{s.bank-=10;s.money+=10;g.checkpoint('Вы получили $10 со счёта.');})]:[]),
        ...(s.phase===6&&!s.side.rail?[option('Выслушать Мортона о пропавших накладных',()=>{
          railStep(g,1,'Ячейка № 4 в хранилище. Отойдите к правой кассе.');
        })]:[]),
        ...(s.side.rail===3?[option('Продать Мортону улики за $115',()=>railFinish(g,false))]:[])
      ]);break;
    default:return;
  }
  g.ui.services(page);
}

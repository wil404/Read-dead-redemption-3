import {buildings,intersectsBox} from './world.js';

const furnishing=(kind,x,y,w,h)=>({kind,x,y,w,h});
const table=(x,y)=>furnishing('table',x,y,33,24);
const chair=(x,y)=>furnishing('chair',x,y,10,10);
const bed=(x,y)=>furnishing('bed',x,y,28,47);
const counter=(x,y,w=100)=>furnishing('counter',x,y,w,16);
const shelf=(x,y,w=60)=>furnishing('shelf',x,y,w,12);
const wall=(x,y,w,h)=>furnishing('wall',x,y,w,h);
const npc=(name,x,y,coat,role)=>({name,x,y,coat,role,kind:'civil',hp:100,hat:'#534030'});
const station=(label,x,y,service)=>({label,x,y,service,kind:'service'});
const room=(name,colors,objects,people,extra={})=>({name,colors,objects,people,...extra});

export const floorPlans={
  saloon:room('Салун «Ржавая подкова»',['#826144','#624734','#c18b51'],[
    counter(186,78,211),shelf(184,40,198),table(100,145),table(270,150),chair(100,122),chair(270,174),
    table(75,215),chair(51,214),furnishing('stairs',325,42,37,44),furnishing('rug',186,177,76,105)
  ],[
    {...npc('Барт · бармен',183,101,'#986c51','bartender'),service:'saloon'},
    npc('Айра · завсегдатай',110,178,'#856344','cowboy'),
    {...npc('Том · распорядитель боёв',272,212,'#62734f','cowboy'),service:'fight'}
  ]),
  sheriff:room('Кабинет шерифа',['#756353','#53473b','#d4b28a'],[
    counter(107,83,78),shelf(90,44),wall(265,57,9,92),furnishing('bars',310,110,92,9),
    bed(326,67),chair(128,116),furnishing('noticeboard',247,38,47,12)
  ],[
    {...npc('Помощник Рид',136,117,'#687181','deputy'),service:'bounty'},
    npc('Шериф Холт',89,64,'#465d65','deputy'),station('Читать доску розыска',245,58,'bounty')
  ]),
  gunshop:room('Оружейная лавка',['#77583d','#5c4336','#c89560'],[
    counter(181,83,204),furnishing('rack',186,39,194,15),shelf(311,53,44),furnishing('crate',49,160,29,25),
    furnishing('display',265,155,82,29),furnishing('rug',162,200,119,42)
  ],[
    {...npc('Эзра · оружейник',177,104,'#7c6848','merchant'),service:'gunshop'},
    npc('Кит · покупатель',289,187,'#8e7757','hunter')
  ]),
  general:room('Лавка Винтеров',['#8c6b4d','#674933','#ceb985'],[
    counter(135,89,145),shelf(112,38,144),shelf(290,59,114),furnishing('display',293,127,82,29),
    furnishing('crate',46,130,26,26),furnishing('barrel',304,192,24,24)
  ],[
    {...npc('Эм Винтер',133,110,'#9b7954','merchant'),service:'general'},
    npc('Сайлас · возчик',298,177,'#74684f','worker')
  ]),
  hotel:room('Гостиница «Фонарь»',['#74574a','#593f38','#d3a779'],[
    counter(100,125,79),wall(187,43,9,85),wall(99,86,170,9),wall(296,86,155,9),bed(65,49),bed(307,49),
    chair(98,171),table(301,171),furnishing('rug',185,206,102,53)
  ],[
    {...npc('Грейс · хозяйка',100,149,'#a46b6a','merchant'),service:'hotel'},
    station('Снять комнату',229,55,'hotel')
  ]),
  bank:room('Банк Нью-Хоупа',['#9b8c76','#6e6457','#dad0b6'],[
    counter(123,97,145),counter(286,97,75),furnishing('vault',306,37,81,15),wall(229,52,10,74),
    chair(54,143),chair(54,162),furnishing('rug',186,165,148,72)
  ],[
    {...npc('Мортон · кассир',122,120,'#6f736b','merchant'),service:'bank'},
    npc('Мерсер · охранник',266,166,'#687287','deputy'),station('Осмотреть хранилище',308,61,'vault'),
    station('Банковские книги',208,120,'bank')
  ]),
  doctor:room('Кабинет доктора',['#7e7c63','#5e584a','#cbcaba'],[
    shelf(136,44,138),counter(134,94,105),bed(292,83),bed(295,168),chair(242,83),
    furnishing('display',66,165,49,26)
  ],[
    {...npc('Доктор Брукс',134,117,'#988e7c','doctor'),service:'doctor'}
  ]),
  post:room('Почтовая контора',['#876951','#5b463b','#c4a26b'],[
    shelf(123,44,152),furnishing('mail',297,56,95,21),counter(172,95,205),
    furnishing('crate',57,154,32,31),chair(305,176)
  ],[
    {...npc('Фрэнк · почтмейстер',173,120,'#74715d','worker'),service:'post'}
  ]),
  stable:room('Конюшня Мёрфи',['#795e45','#5d4937','#c29262'],[
    wall(93,64,7,93),wall(184,64,7,93),wall(274,64,7,93),
    furnishing('hay',46,54,30,29),furnishing('hay',234,53,33,29),furnishing('hay',319,118,36,32),
    counter(102,146,73),furnishing('barrel',95,204,25,24)
  ],[
    {...npc('Руфус · конюх',103,170,'#8b7460','worker'),service:'stable'},
    npc('Бен · коневод',308,186,'#927153','cowboy')
  ]),
  station:room('Станция Нью-Хоуп',['#92765a','#66503b','#cda572'],[
    counter(172,86,203),furnishing('mail',155,40,138,20),furnishing('bench',74,168,75,18),
    furnishing('bench',299,174,75,18),furnishing('crate',310,111,25,20)
  ],[
    {...npc('Финч · кассир',169,111,'#816c53','worker'),service:'station'},
    npc('Нэн · пассажирка',285,199,'#9b6c66','traveler')
  ]),
  forge:room('Кузница Кобба',['#725b4f','#4d4036','#a18b71'],[
    furnishing('hearth',286,63,82,59),counter(105,72,98),furnishing('anvil',198,112,40,27),
    shelf(81,38),furnishing('barrel',70,184,30,29)
  ],[
    {...npc('Кобб · кузнец',169,142,'#836657','worker'),service:'forge'}
  ]),
  church:room('Церковь на холме',['#95836a','#70614c','#d7bb8d'],[
    furnishing('altar',186,53,88,31),furnishing('bench',95,124,111,16),furnishing('bench',276,124,111,16),
    furnishing('bench',95,169,111,16),furnishing('bench',276,169,111,16),furnishing('rug',186,166,45,121)
  ],[
    {...npc('Отец Марк',185,85,'#776b75','priest'),service:'church'},
    npc('Анна · прихожанка',116,196,'#8a6e78','farmer')
  ]),
  'housing-rose':room('Дом Роуз',['#866f56','#65533e','#d1b987'],[
    bed(62,61),wall(112,53,9,75),shelf(274,43,116),furnishing('hearth',324,81,42,31),
    table(274,162),chair(274,136),furnishing('rug',128,187,115,57),furnishing('display',91,121,37,17)
  ],[
    station('Прочитать записку Роуз',92,145,'rose'),npc('Флора · соседка',272,194,'#987467','farmer')
  ]),
  'housing-hill':room('Дом Хиллов',['#8c6d55','#553e33','#c6a674'],[
    bed(65,53),wall(129,56,10,82),shelf(270,40,95),table(250,126),chair(278,125),
    furnishing('hearth',326,72,52,33),furnishing('display',73,147,30,22),furnishing('rug',167,202,132,44)
  ],[
    station('Осмотреть комод',73,172,'hill'),npc('Рут Хилл',267,179,'#92615b','farmer')
  ],{locked:true})
};

const size={w:374,h:274};
export const indoorProps=new Set(['rug']);
export const doors=buildings.filter(b=>floorPlans[b.id]).map(b=>{
  const top=b.id==='stable';
  return {id:b.id,x:b.x,y:b.y+(top?-1:1)*(b.h/2+17),frontY:b.y+b.h/2,
    top,kind:'door',label:'Войти · '+floorPlans[b.id].name};
});
export const doorById=new Map(doors.map(o=>[o.id,o]));
export function makeInteriors(){
  return Object.fromEntries(Object.entries(floorPlans).map(([id,plan])=>[id,{
    ...plan,id,...size,
    spawn:{x:187,y:220},
    exit:{id:'exit',x:187,y:251,kind:'exit',label:'Выйти на улицу'},
    actors:plan.people.map((p,i)=>({...p,id:id+'-guest-'+i,homeX:p.x,homeY:p.y,angle:0,walk:0,mode:'idle'}))
  }]));
}
export function indoorBlocked(room,x,y,r=6){
  if(x-r<16||x+r>room.w-16||y-r<27||y+r>room.h-10) return true;
  return room.objects.some(o=>!indoorProps.has(o.kind)&&Math.abs(o.x-x)<o.w/2+r&&Math.abs(o.y-y)<o.h/2+r);
}
export function indoorLine(room,a,b){
  if([a,b].some(({x,y})=>x<16||x>room.w-16||y<27||y>room.h-10)) return false;
  return !room.objects.some(o=>!indoorProps.has(o.kind)&&intersectsBox(a,b,o));
}

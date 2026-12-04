import {CAMP} from './world.js';

export const chapters = [
  {name:'I. Возвращение',task:'Поговорите с шерифом Холтом у конторы.',id:'holt'},
  {name:'I. Возвращение',task:'Заберите лошадь у Ады в конюшне.',id:'ada'},
  {name:'II. След на переправе',task:'Осмотрите следы у западного края моста. Орлиное зрение покажет улики.',id:'hoofprints'},
  {name:'II. След на переправе',task:'Осмотрите обрывок синей ткани на опушке.',id:'fabric'},
  {name:'III. Долг перед городом',task:'Одолейте бандитов и заберите книгу перевозок из лагеря.',id:'ledger'},
  {name:'III. Долг перед городом',task:'Верните книгу перевозок шерифу Холту.',id:'holt'},
  {name:'Свободное путешествие',task:'Нью-Хоуп в безопасности. Исследуйте регион и завершите побочные дела.'}
];
export const sideJobs = [
  {id:'shoot',name:'Пристрелка',goal:'Сбейте три бутылки у восточной ограды и вернитесь к Сэму.',from:'sam'},
  {id:'find',name:'Сундук старателя',goal:'По записке Ады найдите сундук к югу от станции. Загляните в орлиное зрение.',from:'ada'},
  {id:'hunt',name:'Ужин на двоих',goal:'Выследите оленя на северо-западной тропе, снимите шкуру и принесите мясо Мэй.',from:'may'}
];
const citizen=(id,name,x,y,coat,hat,walk=false)=>({id,name,x,y,coat,hat,walkAround:walk,kind:'civil',hp:100});
const bandit=(id,x,y,coat)=>({id,x,y,coat,hat:'#422a28',kind:'bandit',hp:82,gun:'revolver'});
const pick=(id,label,x,y,kind='clue')=>({id,label,x,y,kind,hp:1});
const localLines={
  cowboy:'На торговой улице много народу. Если ведёшь коня, держись середины дороги.',
  farmer:'Коров гонят к западу от города. Если хочешь добраться до фермы, держись вдоль столбов.',
  merchant:'Запасайся провизией перед дорогой. В Ред-Роке между заимками долго ехать.',
  worker:'После вечернего гудка я иду домой. До этого ищи меня возле грузовых сараев.',
  traveler:'Карта показывает, что у меня за спиной. Куда дорога выведет дальше, увидим.',
  hunter:'В Блэквуде тропы расходятся у озёр. Ищи отпечатки там, где грязь мягче.',
  priest:'Старое кладбище за южной улицей. Иногда люди оставляют там письма.',
  deputy:'Список разыскиваемых рядом с камерами. Хочешь помочь закону, начни с него.'
};

export function makeEntities(){
  return [
    citizen('holt','Шериф Холт',3917,4328,'#465d65','#332d30'),
    citizen('ada','Ада Мёрфи',3790,4391,'#a16c4e','#6d492e'),
    citizen('sam','Сэм Бишоп',4197,4350,'#705a7b','#4a3830'),
    citizen('may','Мэй Винтер',3762,4323,'#8e574e','#473232'),
    citizen('dot','Дотти',3960,4366,'#a16949','#523a32',true),
    citizen('elias','Элиас',4076,4330,'#546a63','#594631',true),
    citizen('rose','Роуз',3699,4334,'#936570','#513732',true),
    citizen('ward','Ной',3650,3863,'#737551','#4c3f31',true),
    {...bandit('rust',4871,3992,'#9b5544'),lootRole:'chief'},bandit('morris',4975,3968,'#83634c'),
    bandit('reed',5008,4022,'#6d564b'),bandit('cole',4930,4016,'#804e45'),
    {id:'stag',x:3690,y:3930,kind:'animal',species:'олень',coat:'#bb845ddf',hp:38},
    {id:'doe',x:3780,y:3970,kind:'animal',species:'олень',coat:'#a97a57',hp:38},
    {id:'fox',x:4690,y:4140,kind:'animal',species:'лиса',coat:'#b96d46',hp:26},
    {id:'hare',x:5165,y:3690,kind:'animal',species:'заяц',coat:'#927e6b',hp:20},
    pick('hoofprints','Осмотреть следы копыт',4466,4254),
    pick('fabric','Осмотреть обрывок ткани',4792,4188),
    pick('ledger','Забрать книгу перевозок',CAMP.x+40,CAMP.y+20),
    pick('cache','Открыть сундук',3993,4650,'cache'),
    ...[0,1,2].map(i=>({...pick('bottle'+i,'Бутылка',4235+i*19,4310,'bottle'),hp:15})),
    ...[0,1].map(i=>({...pick('target'+i,'Мишень',4242+i*27,4269,'target'),hp:45}))
  ].map(e=>({...e,homeX:e.x,homeY:e.y,angle:0,walk:0,mode:'idle'}));
}

export function scene(g,e){
  const {state:s}=g;
  const option=(label,action)=>({label,action});
  const speak=(text,choices=[])=>({who:e,text,choices:[...choices,option('Уйти',()=>{})]});
  const finishJob=(job,reward,honor)=>{s.side[job]=2;s.money+=reward;g.honor(honor);g.checkpoint('Дело выполнено · $'+reward);};
  if(e.kind==='law'&&s.wanted.level) return speak('Руки так, чтобы я их видел, Уорд.',[
    option('Сдаться',()=>g.surrender())
  ]);
  if(e.id==='holt'){
    if(s.phase===0) return speak('На станции говорят, что видели тебя ещё на рассвете. Послушай, Джек. Люди в синих платках увели наш почтовый фургон. Возьми мой запасной револьвер. Ада держит для тебя коня.',[
      option('Помогу вернуть почту.',()=>{g.gift();g.honor(5);g.advance('Получен револьвер.');}),
      option('За работу полагается плата.',()=>{g.gift();s.money+=8;g.advance('Получен револьвер и аванс.');})
    ]);
    if(s.phase===5) return speak('Это их книга. Тут и наш фургон, и подписи железнодорожных агентов. Похоже, я задолжал тебе больше, чем думал.',[
      option('Оставь часть денег семьям почтальонов.',()=>{delete s.items.ledger;s.money+=30;g.honor(18);g.advance('Глава завершена · $30');}),
      option('Я заслужил полную награду.',()=>{delete s.items.ledger;s.money+=55;g.honor(8);g.advance('Глава завершена · $55');})
    ]);
    const text=s.phase===6?'Ты можешь остаться в Нью-Хоупе, Джек. После сегодняшнего этого никто не оспорит.':'Мост к лесу лежит к востоку, прямо по почтовой дороге.';
    return speak(text,s.wanted.bounty?[option('Уплатить штраф · $'+s.wanted.bounty,()=>g.payBounty())]:[]);
  }
  if(e.id==='ada'){
    if(s.phase===1) return speak('Гнедого зовут Уголёк. Свистни, если он отстанет. На упряжи висит старая винтовка. За мостом ищи свежие следы копыт.',[
      option('Забрать Уголька и винтовку.',()=>{s.ownHorse=true;g.equipRifle();g.advance('Уголёк и винтовка теперь с вами.');})
    ]);
    if(!s.side.find) return speak('Отец прятал вещи в сундуке к югу от станции. От путей иди прямо на юг, до старого выгона. Забери себе всё, кроме письма. Мне дорого только оно.',[
      option('Поищу сундук.',()=>{s.side.find=1;g.checkpoint('Новое дело · Сундук старателя');})
    ]);
    if(s.side.find===1&&s.items.letter) return speak('Да, вот его почерк. Я уже и забыла, как он подписывал письма.',[
      option('Отдать письмо.',()=>{delete s.items.letter;finishJob('find',15,9);})
    ]);
    return speak(s.side.find===2?'Спасибо за письмо, Джек.':'Ищи к югу от станции. Далеко от рельсов уходить не надо.');
  }
  if(e.id==='sam'){
    if(!s.side.shoot) return speak('Три бутылки на востоке, рядом с тяговой дорогой. Посмотрим, помнишь ли ты, каким концом держат револьвер.',[
      option('Попробую сбить все три.',()=>{s.side.shoot=1;g.checkpoint('Новое дело · Пристрелка');})
    ]);
    if(s.side.shoot===1&&g.entities.filter(o=>o.kind==='bottle').every(o=>o.hp<=0)) return speak('Все три, ни одной целой. Держи патроны и монеты.',[
      option('Принять награду.',()=>{g.p.weapons.revolver.reserve+=18;finishJob('shoot',12,4);})
    ]);
    return speak(s.side.shoot===2?'Руку набил, можно идти в лес.':'Бутылки ждут у дороги к мосту.');
  }
  if(e.id==='may'){
    if(!s.side.hunt) return speak('С утра никто не привёз дичи. Принесёшь оленины? Стадо держится на северо-западной тропе к ферме.',[
      option('Принесу оленину.',()=>{s.side.hunt=1;g.checkpoint('Новое дело · Ужин на двоих');})
    ]);
    if(s.side.hunt===1&&s.items.venison) return speak('Хватит и на кухню, и на ужин семье Ноя. Спасибо, Джек.',[
      option('Отдать оленину.',()=>{s.items.venison--;finishJob('hunt',18,12);})
    ]);
    return speak(s.side.hunt===2?'Первую миску оставлю тебе.':'По северной дороге от города. Золотые следы выдадут оленя.');
  }
  return speak(s.honor < -20?'Люди шепчутся о тебе, Уорд. Я бы на твоём месте ехал дальше.':
    s.honor>20?'В городе говорят, что тебе можно доверять.':localLines[e.role]||
      'По мосту до леса пять минут верхом. До темноты успеешь.');
}

export function explore(g,e){
  const s=g.state;
  if(e.id==='hoofprints'&&s.phase===2) g.advance('Следы ведут на опушку.');
  if(e.id==='fabric'&&s.phase===3) g.advance('Синие лоскуты ведут к лагерю.');
  if(e.id==='ledger'&&s.phase===4){
    if(['rust','morris','reed','cole'].some(id=>{
      const e=g.outdoorEntity(id);
      return e.hp>0&&!e.surrendered&&!e.pacified;
    })){g.notice('Сначала обезвредьте бандитов у почтовой дороги.');return;}
    s.items.ledger=1;g.advance('Книга найдена. Вернитесь в Нью-Хоуп.');
  }
  if(e.id==='cache'&&s.side.find===1&&!e.used){
    e.used=true;s.items.letter=1;s.money+=9;g.checkpoint('В сундуке лежат письмо и $9.');
  }
  if(e.kind==='animal'&&e.hp<=0&&!e.used){
    e.used=true;
    const meat=e.species==='олень'?'venison':'meat';
    s.items[meat]=(s.items[meat]||0)+1;
    s.items.hide=(s.items.hide||0)+1;
    g.checkpoint('Добыча получена · мясо и шкура.');
  }
}

export function activeInteraction(g,e){
  const {phase,side}=g.state;
  if(e.kind==='civil') return e.hp>0;
  if(e.kind==='law') return e.hp>0&&g.state.wanted.level>0;
  if(e.kind==='animal') return e.hp<=0&&!e.used;
  if(e.id==='cache') return side.find===1&&!e.used;
  return chapters[phase].id===e.id;
}

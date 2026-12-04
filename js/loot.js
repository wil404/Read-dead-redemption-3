import {noise,dist} from './world.js';
import {guns,weapon,isHuman} from './combat.js';

export const itemNames={
  tonic:'Тоник',medicine:'Лекарство',food:'Провизия',oats:'Овёс',venison:'Оленина',meat:'Дичь',hide:'Шкура',
  letter:'Письмо старателя',ledger:'Книга перевозок',tobacco:'Табак',alcohol:'Виски',watch:'Карманные часы',
  ring:'Кольцо',jewel:'Драгоценность',silver:'Серебро',amber:'Янтарь',note:'Записка',treasureMap:'Карта Сухого колодца',
  key:'Запасной ключ Хиллов',armyPaper:'Служебное предписание',gangLetter:'Письмо главаря',
  freightOrder:'Ведомость вывоза руды',bankReceipt:'Банковская копия накладной',
  oreProof:'Рудная проба',houseLetter:'Письмо Роуз',memorialLetter:'Письмо почтальона',ammo:'Патроны'
};
export const consumables=new Set(['tonic','medicine','food','oats','venison','meat','alcohol','tobacco']);
export const resale={watch:14,ring:11,jewel:24,silver:16,amber:9,hide:5};

const tables={
  bandit:[['money',1,3,9],['ammo',.84,4,10],['food',.29,1,1],['tobacco',.24,1,1],['tonic',.19,1,1]],
  chief:[['money',1,14,25],['ammo',.91,8,15],['gangLetter',1,1,1],['ring',.55,1,1],['marshal',.26,1,1]],
  hunter:[['money',.6,2,7],['ammo',.88,5,10],['meat',.69,1,2],['hide',.48,1,1]],
  merchant:[['money',1,7,17],['watch',.47,1,1],['ring',.30,1,1],['food',.52,1,2],['medicine',.18,1,1]],
  criminal:[['money',1,9,16],['ring',.58,1,1],['watch',.36,1,1],['alcohol',.27,1,1]],
  law:[['money',.85,3,9],['ammo',1,6,12],['armyPaper',.78,1,1],['marshal',.20,1,1]],
  traveler:[['money',.8,1,5],['food',.76,1,2],['alcohol',.24,1,1],['note',.32,1,1]],
  contact:[['money',1,2,6],['note',.65,1,1],['tonic',.30,1,1]],
  fighter:[['money',.7,1,4],['tobacco',.7,1,1],['alcohol',.35,1,1]]
};
const contacts={holt:'armyPaper',ada:'note',sam:'ammo',may:'food'};
export const canLoot=e=>isHuman(e)&&e.hp<=0&&!e.looted;
export function lootFor(e){
  const hash=[...e.id].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)|0,314);
  const type=e.lootRole||({law:'law',bandit:'bandit',fighter:'fighter'}[e.kind])||
    (contacts[e.id]?'contact':tables[e.role]?e.role:'traveler');
  const found=tables[type].flatMap(([id,prob,low,high],i)=>{
    if(noise(hash,i*2)>prob) return [];
    return [[id,low+Math.floor(noise(hash,i*2+1)*(high-low+1))]];
  });
  if(contacts[e.id]) found.push([contacts[e.id],e.id==='sam'?6:1]);
  return found.length?found:[['note',1]];
}
export function addReward(g,id,qty=1){
  const s=g.state;
  if(id==='money'){s.money+=qty;return '$'+qty;}
  if(id==='ammo'){
    const w=g.p.weapons[g.p.gun]||Object.values(g.p.weapons)[0];
    if(w) w.reserve+=qty;
    else s.items.ammo=(s.items.ammo||0)+qty;
  }else if(guns[id]){
    if(!g.p.weapons[id]) g.p.weapons[id]=weapon(id,5);
    else g.p.weapons[id].reserve+=guns[id].mag;
  }else s.items[id]=(s.items[id]||0)+qty;
  return (itemNames[id]||guns[id].name)+(qty>1?' × '+qty:'');
}
export function startSearch(g,e){
  if(g.p.mounted){g.notice('Спешьтесь, чтобы обыскать тело.');return;}
  if(!canLoot(e)||g.search||!g.line(g.p,e)) return;
  g.search={id:e.id,elapsed:0,duration:1.55};
  g.p.aim=false;
}
export function updateSearch(g,dt,moving){
  if(!g.search) return;
  const e=g.entity(g.search.id);
  if(!e||!canLoot(e)||moving||dist(e,g.p)>33||!g.line(g.p,e)){
    g.cancelSearch();return;
  }
  g.search.elapsed+=dt;
  if(g.search.elapsed<g.search.duration) return;
  g.search=null;e.looted=true;
  const found=lootFor(e).map(([id,qty])=>addReward(g,id,qty));
  if(e.kind==='civil') g.crime(e,1);
  g.checkpoint('Добыча · '+found.join(', '));
}

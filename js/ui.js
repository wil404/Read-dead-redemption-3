import {chart,portrait} from './art.js';
import {SIZE,region,clamp,inTown} from './world.js';
import {chapters,sideJobs} from './story.js';
import {guns,marksLeft} from './combat.js';
import {canLoot,itemNames,consumables} from './loot.js';
import {breeds,railGoal} from './activities.js';
import {places} from './frontier.js';
import {doorById} from './interiors.js';
import {slots,load,erase,settings,saveSettings,keyNames,keyLabel,defaultKeys} from './save.js';

const $=id=>document.getElementById(id);
const make=(tag,text,className)=>Object.assign(document.createElement(tag),{
  textContent:text||'',className:className||''
});
const panelNames={pause:'Пауза',bag:'Сумка Джека',journal:'Журнал заданий',weapons:'Колесо оружия',map:'Карта региона'};

export class UI {
  constructor(g){
    this.g=g;this.panel=$('panel');this.view=null;this.lastHud=0;
    const saved=settings();
    this.settings={volume:saved?.volume??.55,minimap:saved?.minimap??'auto',keys:{...defaultKeys,...saved?.keys}};
    g.audio.setVolume(this.settings.volume);
    $('new-game').onclick=()=>{
      const empty=slots.find(slot=>!load(slot));
      if(slots.every(slot=>!load(slot))) this.start(empty,false);
      else this.slotPicker(false);
    };
    $('continue-game').onclick=()=>this.slotPicker(true);
    $('title-settings').onclick=()=>this.options('title');
    this.panel.addEventListener('cancel',e=>{e.preventDefault();this.close();});
    this.refreshTitle();
  }
  key(action){return keyLabel(this.settings.keys[action]);}
  isOpen(){return this.panel.open;}
  button(label,fn,details='',style=''){
    const button=make('button',label,style);
    button.type='button';button.onclick=fn;
    if(details) button.append(make('small',details));
    return button;
  }
  line(text,style=''){return make('p',text,style);}
  freshPanel(title,view){
    this.view=view;this.capture=null;this.g.keys.clear();this.g.attackHeld=null;
    if(this.g.p) this.g.p.aim=false;
    this.panel.className=view==='map'?'map-panel':'';
    const head=make('header','','panel-head'),heading=make('h2',title);
    heading.id='panel-title';
    const cross=this.button('×',()=>this.close());cross.setAttribute('aria-label','Закрыть');
    head.append(heading,cross);
    const body=make('div','','panel-body');
    this.panel.replaceChildren(head,body);
    if(!this.panel.open) this.panel.showModal();
    return body;
  }
  close(){
    this.capture=null;this.view=null;
    if(this.panel.open) this.panel.close();
  }
  back(origin){
    if(origin==='pause') this.open('pause');
    else this.close();
  }
  refreshTitle(){
    $('continue-game').disabled=!slots.some(slot=>load(slot));
  }
  start(slot,restore){
    this.close();this.g.audio.unlock();this.g.start(slot,restore);
    $('title-screen').hidden=true;$('hud').hidden=false;
    this.lastHud=-1;
    if(!restore) this.notice('Подойдите к Холту у конторы шерифа.');
  }
  notice(message){
    clearTimeout(this.toastTimer);$('toast').textContent=message;
    this.toastTimer=setTimeout(()=>$('toast').textContent='',2900);
  }
  slotPicker(restore){
    const body=this.freshPanel(restore?'Продолжить':'Выберите слот','slots');
    for(const slot of slots){
      const saved=load(slot),label='Слот '+slot;
      if(!saved){
        const button=this.button(label,()=>this.start(slot,false),'Свободен');button.disabled=restore;body.append(button);
      }else{
        const description=(saved.state.phase<6?chapters[saved.state.phase].name:railGoal({state:saved.state}).name)+
          ' · '+new Date(saved.updated).toLocaleString('ru-RU');
        body.append(this.button(label,()=>restore?this.start(slot,true):this.confirm('Начать заново в слоте '+slot+'?',()=>this.start(slot,false),()=>this.slotPicker(false)),description));
        body.append(this.button('Удалить сохранение '+slot,()=>this.confirm('Удалить сохранение '+slot+'?',()=>{
          if(!erase(slot)) this.notice('Не удалось удалить сохранение.');
          this.refreshTitle();this.slotPicker(restore);
        },()=>this.slotPicker(restore))));
      }
    }
  }
  confirm(question,yes,no){
    const body=this.freshPanel(question,'confirm');
    body.append(this.button('Подтвердить',yes,'','primary'),this.button('Отмена',no));
  }
  options(origin){
    const body=this.freshPanel('Настройки','settings');
    const label=make('label','Громкость ');
    const slider=make('input');slider.type='range';slider.min=0;slider.max=100;slider.value=this.settings.volume*100;
    slider.oninput=()=>{
      this.settings.volume=Number(slider.value)/100;
      this.g.audio.unlock();this.g.audio.setVolume(this.settings.volume);
      saveSettings(this.settings);
    };
    label.append(slider);body.append(label);
    const keys=make('div','','key-list');
    for(const [id,title] of Object.entries(keyNames)){
      const button=this.button(title+' · '+this.key(id),()=>{
        if(this.capture) this.options(origin);
        else{
          button.textContent=title+' · нажмите клавишу';
          this.capture=code=>{
            const old=this.settings.keys[id];
            const conflict=Object.keys(this.settings.keys).find(other=>other!==id&&this.settings.keys[other]===code);
            if(conflict) this.settings.keys[conflict]=old;
            this.settings.keys[id]=code;saveSettings(this.settings);this.options(origin);
          };
        }
      });
      keys.append(button);
    }
    body.append(keys,this.button('Сбросить клавиши',()=>{
      this.settings.keys={...defaultKeys};saveSettings(this.settings);this.options(origin);
    }),this.button('Назад',()=>this.back(origin)));
  }
  dialogue(data){
    const body=this.freshPanel(data.who.name,'dialogue'),row=make('div','','portrait-row');
    const canvas=make('canvas');canvas.width=canvas.height=70;
    portrait(canvas,data.who);row.append(canvas,this.line(data.text));body.append(row);
    data.choices.forEach((choice,i)=>body.append(this.button(choice.label,()=>{this.close();choice.action();},'',i===0&&data.choices.length>1?'primary':'')));
  }
  services(data){
    const body=this.freshPanel(data.title,'service'),g=this.g;
    body.append(this.line(data.text));
    for(const choice of data.choices){
      const cost=choice.price?Math.max(1,Math.round(choice.price*(1-g.state.honor*.0015))):0;
      const button=this.button(choice.label+(cost?' · $'+cost:''),()=>{
        if(cost>g.state.money){this.notice('Не хватает денег.');return;}
        this.close();
        g.state.money-=cost;
        const result=choice.action();
        if(result===false) g.state.money+=cost;
        else if(cost) g.checkpoint();
      });
      body.append(button);
    }
    body.append(this.button('Закрыть',()=>this.close()));
  }
  open(view){
    const g=this.g,s=g.state,p=g.p;
    if(!g.playing) return;
    const body=this.freshPanel(panelNames[view],view);
    if(view==='pause'){
      body.append(this.button('Продолжить',()=>this.close(),'','primary'),
        this.button('Сохранить · слот '+g.slot,()=>this.notice(g.persist()?'Игра сохранена.':'Браузер заблокировал сохранение.')),
        this.button('Отдых в городе',()=>{g.rest();this.close();},'Восстанавливает силы и минимальный запас патронов'),
        this.button('Настройки',()=>this.options('pause')),
        this.button('Главное меню',()=>{
          this.close();g.persist();g.playing=false;g.audio.muffled(false);
          $('hud').hidden=true;$('title-screen').hidden=false;this.refreshTitle();
        }));
    }
    if(view==='bag'){
      body.append(this.line('Деньги $'+s.money+' · Честь '+(s.honor>0?'+':'')+s.honor+' · Награда $'+s.wanted.bounty));
      const meter=make('meter');meter.min=-100;meter.max=100;meter.low=-25;meter.high=25;meter.optimum=100;meter.value=s.honor;
      meter.setAttribute('aria-label','Честь');body.append(meter);
      for(const [id,qty] of Object.entries(s.items)){
        if(!qty) continue;
        const label=(itemNames[id]||id)+' × '+qty;
        if(consumables.has(id)) body.append(this.button(label,()=>{g.use(id);this.open('bag');}));
        else body.append(this.line(label,'muted'));
      }
      if(s.ownHorse) body.append(this.line(breeds[g.horse.breed][0]+' · Выносливость '+Math.ceil(g.horse.stamina)+'% · Здоровье '+g.horse.hp+'/'+breeds[g.horse.breed][3]+' · Привязанность '+g.horse.bond+'/10','muted'));
    }
    if(view==='journal'){
      chapters.filter((entry,i)=>i<6&&(i===0||entry.name!==chapters[i-1].name)).forEach(entry=>{
        const last=chapters.findLastIndex(o=>o.name===entry.name),first=chapters.indexOf(entry);
        const text=s.phase>last?'Завершено':s.phase>=first?chapters[s.phase].task:'Откроется по сюжету';
        body.append(this.entry(entry.name,text));
      });
      body.append(this.entry('IV. Плата за рельсы',s.phase<6?'Откроется после возвращения книги перевозок.':
        s.side.rail===4?(s.railOutcome==='public'?'Улики переданы Холту.':'Банк выкупил улики.'):railGoal(g).task));
      sideJobs.forEach(job=>{
        const known=s.side[job.id];
        body.append(this.entry(job.name,known===2?'Завершено':known===1?job.goal:'Поговорите с '+({ada:'Адой',may:'Мэй',sam:'Сэмом'}[job.from])+' в Нью-Хоупе.'));
      });
      const chief=places.find(o=>o.id==='blackcamp');
      body.append(this.entry('Главарь Чёрного костра',s.side.bounty===2?'Завершено':
        s.side.bounty===1?'Найдите главаря в Блэквуде, затем вернитесь к доске розыска.':'Проверьте доску объявлений в кабинете шерифа.'));
      if(s.side.bounty===1) body.append(this.button('Отметить Чёрный костёр на карте',()=>{
        s.pin={x:chief.x,y:chief.y};g.persist();this.open('map');
      }));
      body.append(this.entry('Бой в салуне',s.fight.won?'Победа над Джедом. Доступны тренировочные бои.':'Поговорите с Томом внутри салуна.'));
    }
    if(view==='weapons'){
      const list=Object.values(p.weapons);
      if(!list.length) body.append(this.line('Первое оружие можно получить у шерифа Холта.'));
      body.append(this.button((p.gun==='fists'?'◆ ':'')+'Кулаки',()=>{g.switchGun('fists');this.close();},
        'ЛКМ · удар, удержание ЛКМ · тяжёлый удар, ПКМ · блок'));
      for(const w of list){
        const gun=guns[w.id];
        body.append(this.button((p.gun===w.id?'◆ ':'')+gun.name,()=>{g.switchGun(w.id);this.close();},
          'Патроны '+w.ammo+' / '+w.reserve+' · Дальность '+gun.range+' · Состояние '+Math.ceil(w.condition)+'%'));
      }
    }
    if(view==='map') this.map(body);
  }
  entry(title,details){
    const node=make('article');node.append(make('strong',title),this.line(details,'muted'));return node;
  }
  map(body){
    const g=this.g,canvas=make('canvas');canvas.id='map-canvas';canvas.width=canvas.height=424;
    canvas.setAttribute('aria-label','Глобальная карта региона');
    const playerLocation=()=>g.room?g.exterior||doorById.get(g.room.id):g.p;
    let extent=2400,center={...playerLocation()},drag=null;
    const draw=()=>chart(canvas,g,center,extent,true);
    const zoom=factor=>{extent=clamp(extent*factor,420,SIZE);draw();};
    canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?.8:1.25);};
    canvas.onpointerdown=e=>{
      canvas.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY,center:{...center},moved:false};
    };
    canvas.onpointermove=e=>{
      if(!drag) return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)>4) drag.moved=true;
      if(!drag.moved) return;
      const s=extent/canvas.getBoundingClientRect().width;
      center={x:clamp(drag.center.x-dx*s,0,SIZE),y:clamp(drag.center.y-dy*s,0,SIZE)};draw();
    };
    canvas.onpointercancel=()=>{drag=null;};
    canvas.onpointerup=e=>{
      if(drag&&!drag.moved){
        const box=canvas.getBoundingClientRect();
        g.state.pin={x:clamp(center.x+((e.clientX-box.left)/box.width-.5)*extent,0,SIZE),
          y:clamp(center.y+((e.clientY-box.top)/box.height-.5)*extent,0,SIZE)};
        g.persist();draw();
      }
      drag=null;
    };
    const controls=make('div','','map-controls');
    controls.append(this.button('+',()=>zoom(.8)),this.button('−',()=>zoom(1.25)),
      this.button('К игроку',()=>{center={...playerLocation()};extent=2400;draw();}),
      this.button('Все земли',()=>{center={x:SIZE/2,y:SIZE/2};extent=SIZE;draw();}),
      this.button('Снять метку',()=>{g.state.pin=null;g.persist();draw();}));
    const options=make('div','','map-controls');
    const zoomMode=make('select');zoomMode.setAttribute('aria-label','Масштаб мини-карты');
    for(const [id,title] of [['auto','Автомасштаб мини-карты'],['near','Мини-карта · ближе'],['far','Мини-карта · дальше']]){
      const item=make('option',title);item.value=id;zoomMode.append(item);
    }
    zoomMode.value=this.settings.minimap;
    zoomMode.onchange=()=>{this.settings.minimap=zoomMode.value;saveSettings(this.settings);};
    const discovered=make('select');discovered.setAttribute('aria-label','Открытые места');
    const placeholder=make('option','Открыто мест · '+g.discovered.size+'/'+places.length);
    placeholder.value='';discovered.append(placeholder);
    for(const o of places.filter(o=>g.discovered.has(o.id)).sort((a,b)=>a.name.localeCompare(b.name,'ru'))){
      const item=make('option',o.name);item.value=o.id;discovered.append(item);
    }
    discovered.onchange=()=>{
      const o=places.find(o=>o.id===discovered.value);
      if(o){center={x:o.x,y:o.y};extent=1800;draw();}
    };
    options.append(zoomMode,discovered);
    body.append(canvas,controls,options,this.line('Перетащите карту для обзора. Нажмите на карту, чтобы поставить метку.','muted'));
    draw();
  }
  hud(){
    const g=this.g,{p,state:s}=g;
    if(g.clock-this.lastHud<.17) return;
    this.lastHud=g.clock;
    const pad=n=>String(n).padStart(2,'0');
    $('region').textContent=g.room?.name||region(p.x,p.y);
    $('world-clock').textContent=pad(Math.floor(s.time))+':'+pad(Math.floor(s.time%1*60))+' · 1887';
    const chapter=g.objective();
    const goal=g.goal();
    $('objective').replaceChildren(make('span',s.fight.active?'КУЛАЧНЫЙ БОЙ':'СЮЖЕТ'),
      make('strong',s.fight.active?'Поединок с Джедом':chapter.name),
      this.line(s.fight.active?'ЛКМ · удар · ПКМ · блок · пробел · уклонение':goal?.hp===0?'Контакт ранен. Отдохните в городе, чтобы возобновить разговор.':chapter.task));
    $('wanted').hidden=!s.wanted.level;
    $('wanted').textContent=g.wantedLabel()+' · $'+s.wanted.bounty;
    const w=p.weapons[p.gun];
    $('weapon').replaceChildren(make('span',w?guns[p.gun].name:'Рукопашная'),
      make('strong',w?p.reload>0?'Перезарядка…':w.ammo+' / '+w.reserve:p.aim?'Блок':'Кулаки'));
    if(p.dead||p.sequence.length) $('weapon').append(make('span',p.dead?
      'Метки '+g.marks.length+' · осталось '+marksLeft(g):'Целей в серии · '+p.sequence.length));
    const stats=[
      ['♥','Здоровье',p.hp,'#d8775f'],['ϟ',p.mounted?'Выносливость лошади':'Выносливость',p.mounted?g.horse.stamina:p.stamina,'#e1bd79'],
      ['◉','Меткий глаз',p.deadEnergy,'#e18a5e'],['✧','Орлиное зрение',p.eagleEnergy,'#9cc9ce']
    ];
    $('meters').replaceChildren(...stats.map(([icon,name,value,color])=>{
      const node=make('div','','meter'),track=make('i'),fill=make('b');
      node.title=name+' '+Math.round(value)+'%';fill.style.width=value+'%';fill.style.background=color;
      track.append(fill);node.append(make('span',icon),track);return node;
    }));
    const e=g.nearest(),prompt=$('prompt');
    prompt.replaceChildren();
    if(g.search){
      const progress=make('progress');progress.max=g.search.duration;progress.value=g.search.elapsed;
      progress.setAttribute('aria-label','Прогресс обыска');prompt.append('Обыск… ',progress);
    }else if(e) prompt.append(make('kbd',this.key('interact')),' '+(canLoot(e)?'Обыскать':
      e.surrendered?'Принять сдачу':e.label||(e.kind==='animal'?'Осмотреть добычу':e.name)));
    else if(!g.room&&s.ownHorse&&(p.mounted||Math.hypot(p.x-g.horse.x,p.y-g.horse.y)<36)) prompt.append(make('kbd',this.key('mount')),p.mounted?' Спешиться':' Сесть на лошадь');
    $('shortcuts').replaceChildren(make('kbd',this.key('map')),' Карта　',make('kbd',this.key('journal')),' Журнал　',make('kbd',this.key('pause')),' Меню');
    const minimap=$('minimap');
    minimap.closest('.minimap').classList.toggle('indoors',Boolean(g.room));
    const auto=p.mounted?740:inTown(p.x,p.y)?370:515;
    chart(minimap,g,p,this.settings.minimap==='near'?310:this.settings.minimap==='far'?820:auto);
  }
}

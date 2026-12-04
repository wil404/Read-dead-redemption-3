const prefix='last-frontier-v1:';
export const slots=[1,2,3];
function read(key){
  try{return JSON.parse(localStorage.getItem(prefix+key));}catch{return null;}
}
function write(key,value){
  try{localStorage.setItem(prefix+key,JSON.stringify(value));return true;}catch{return false;}
}
export const load=slot=>read('slot'+slot);
export const save=(slot,state)=>write('slot'+slot,state);
export const settings=()=>read('settings');
export const saveSettings=value=>write('settings',value);
export function erase(slot){
  try{localStorage.removeItem(prefix+'slot'+slot);return true;}catch{return false;}
}
export const keyNames={
  up:'Вверх',down:'Вниз',left:'Влево',right:'Вправо',run:'Бег / галоп',dodge:'Уклонение',
  interact:'Взаимодействие',mount:'Лошадь',call:'Свист',reload:'Перезарядка',dead:'Меткий глаз',
  eagle:'Орлиное зрение',weapons:'Колесо оружия',bag:'Инвентарь',map:'Карта',journal:'Журнал',pause:'Пауза'
};
export const defaultKeys={
  up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD',run:'ShiftLeft',dodge:'Space',
  interact:'KeyE',mount:'KeyF',call:'KeyH',reload:'KeyR',dead:'KeyQ',eagle:'KeyV',
  weapons:'Tab',bag:'KeyB',map:'KeyM',journal:'KeyJ',pause:'Escape'
};
export const keyLabel=code=>({Escape:'Esc',Space:'Пробел',ShiftLeft:'Shift',ShiftRight:'Прав. Shift',ControlLeft:'Ctrl',ControlRight:'Прав. Ctrl'}[code]||code.replace(/^Key|^Digit|^Arrow/,''));

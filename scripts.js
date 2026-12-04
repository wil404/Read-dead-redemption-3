import {Game} from './js/game.js';
import {UI} from './js/ui.js';
import {cover,render} from './js/art.js';
import {clamp} from './js/world.js';

const game=new Game();
const ui=game.ui=new UI(game);
const canvas=document.getElementById('world');
cover(document.getElementById('cover'));

function resize(){
  const scale=clamp(window.innerWidth/650,1,2.4);
  canvas.width=Math.round(window.innerWidth/scale);canvas.height=Math.round(window.innerHeight/scale);
}
window.addEventListener('resize',resize);
resize();

function actionFor(code){
  return Object.keys(ui.settings.keys).find(action=>ui.settings.keys[action]===code);
}
window.addEventListener('keydown',e=>{
  if(ui.capture){
    e.preventDefault();e.stopPropagation();
    if(!e.repeat) ui.capture(e.code);
    return;
  }
  const action=actionFor(e.code);
  if(ui.isOpen()){
    if(e.code==='Escape'||action==='pause'||action===ui.view){
      e.preventDefault();if(!e.repeat) ui.close();
    }
    return;
  }
  if(!game.playing||!action) return;
  e.preventDefault();
  game.audio.unlock();
  game.keys.add(action);
  if(!e.repeat) game.action(action);
});
window.addEventListener('keyup',e=>game.keys.delete(actionFor(e.code)));
window.addEventListener('blur',()=>{
  game.keys.clear();game.mouse.inside=false;
  game.attackHeld=null;
  if(game.p) game.p.aim=false;
});
window.addEventListener('pagehide',()=>game.persist());
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){game.keys.clear();game.persist();}
});
canvas.oncontextmenu=e=>e.preventDefault();
function point(e){
  const box=canvas.getBoundingClientRect();
  game.mouse={x:(e.clientX-box.left)*canvas.width/box.width,y:(e.clientY-box.top)*canvas.height/box.height,inside:true};
}
canvas.onpointermove=point;
canvas.onpointerleave=()=>{game.mouse.inside=false;};
canvas.onpointerdown=e=>{
  if(!game.playing||ui.isOpen()) return;
  e.preventDefault();point(e);game.audio.unlock();
  const target=game.screenPoint(canvas.width,canvas.height);
  if(!game.p.sequence.length) game.p.angle=Math.atan2(target.y+10-game.p.y,target.x-game.p.x);
  if(e.button===0) game.pressAttack();
  if(e.button===2) game.p.aim=true;
};
window.addEventListener('pointerup',e=>{
  if(!game.playing) return;
  if(e.button===2) game.p.aim=false;
  if(e.button===0&&!ui.isOpen()){
    point(e);
    const target=game.screenPoint(canvas.width,canvas.height);
    if(game.attackHeld!==null) game.p.angle=Math.atan2(target.y+10-game.p.y,target.x-game.p.x);
    game.releaseAttack();
  }
});
let then=performance.now();
function frame(now){
  const dt=Math.min(.04,(now-then)/1000);
  then=now;
  if(game.playing){
    if(!ui.isOpen()) game.update(dt,canvas.width,canvas.height);
    render(canvas,game,game.cam);ui.hud();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

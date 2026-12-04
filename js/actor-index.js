const step=160;
const key=(x,y)=>`${x},${y}`;
export class ActorIndex {
  constructor(actors){
    this.cells=new Map();this.positions=new Map();this.ids=new Map();
    for(const actor of actors) this.add(actor);
  }
  add(actor){
    this.ids.set(actor.id,actor);this.update(actor);
  }
  update(actor){
    const cell=key(Math.floor(actor.x/step),Math.floor(actor.y/step));
    const previous=this.positions.get(actor);
    if(previous===cell) return;
    this.cells.get(previous)?.delete(actor);
    this.positions.set(actor,cell);
    if(!this.cells.has(cell)) this.cells.set(cell,new Set());
    this.cells.get(cell).add(actor);
  }
  remove(actor){
    this.cells.get(this.positions.get(actor))?.delete(actor);
    this.positions.delete(actor);this.ids.delete(actor.id);
  }
  near(point,r){
    const hits=[];
    for(let cy=Math.floor((point.y-r)/step);cy<=Math.floor((point.y+r)/step);cy++){
      for(let cx=Math.floor((point.x-r)/step);cx<=Math.floor((point.x+r)/step);cx++){
        for(const e of this.cells.get(key(cx,cy))||[]){
          if(Math.abs(e.x-point.x)<=r&&Math.abs(e.y-point.y)<=r) hits.push(e);
        }
      }
    }
    return hits;
  }
}

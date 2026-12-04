export class Sound {
  constructor(){this.volume=.55;this.next=0;}
  unlock(){
    if(!this.context){
      const Context=window.AudioContext||window.webkitAudioContext;
      if(!Context) return;
      const ctx=this.context=new Context();
      this.out=ctx.createGain();this.filter=ctx.createBiquadFilter();this.filter.type='lowpass';
      this.filter.frequency.value=18000;this.filter.connect(this.out).connect(ctx.destination);
      this.out.gain.value=this.volume;
      this.noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
      const data=this.noise.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    }
    if(this.context.state==='suspended') this.context.resume().catch(()=>{});
  }
  setVolume(volume){this.volume=volume;if(this.out) this.out.gain.value=volume;}
  muffled(on){if(this.filter) this.filter.frequency.setTargetAtTime(on?680:18000,this.context.currentTime,.08);}
  play(name){
    if(!this.context||this.context.state!=='running') return;
    const ctx=this.context,t=ctx.currentTime;
    const config={
      revolver:[.25,1000,.55,115],rifle:[.35,800,.72,80],enemy:[.21,760,.19,80],
      reload:[.15,2500,.14,220],step:[.09,420,.10,67],hoof:[.12,560,.21,115],
      hit:[.08,1300,.12,130],punch:[.13,340,.27,85],swing:[.12,630,.09,0],wind:[.8,250,.065,0],fire:[.05,1900,.05,0],
      bird:[.22,0,.065,1220],whistle:[.55,0,.18,930],quest:[.28,0,.12,520]
    }[name];
    if(!config) return;
    const [duration,cutoff,volume,pitch]=config;
    const envelope=ctx.createGain();
    envelope.gain.setValueAtTime(.001,t);envelope.gain.exponentialRampToValueAtTime(volume,t+.012);
    envelope.gain.exponentialRampToValueAtTime(.001,t+duration);envelope.connect(this.filter);
    if(cutoff){
      const source=ctx.createBufferSource(), tone=ctx.createBiquadFilter();
      source.buffer=this.noise;tone.type='lowpass';tone.frequency.value=cutoff;
      source.connect(tone).connect(envelope);source.start(t,Math.random()*.14,duration);
    }
    if(pitch){
      const oscillator=ctx.createOscillator(), gain=ctx.createGain();
      oscillator.type='sine';oscillator.frequency.setValueAtTime(pitch,t);
      oscillator.frequency.exponentialRampToValueAtTime(name==='whistle'||name==='quest'?pitch*1.35:pitch*.51,t+duration);
      gain.gain.value=cutoff?.32:1;
      oscillator.connect(gain).connect(envelope);oscillator.start(t);oscillator.stop(t+duration);
    }
  }
}

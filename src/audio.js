const path = '/xinqingnian/assets/audio/';
const clips = {
  drawerSlide: ['drawer-slide.wav', .32],
  pressClamp: ['brass-detent.wav', .18, 1.22],
  pressHinge: ['creak.m4a', .20, .77, {cutoff:1500,pan:.22}],
  detent: ['brass-detent.wav', .4],
  paperAlign: ['paper-align.wav', .32],
  case2:['case-2.m4a',.78],
  case3:['case-3.m4a',.78],
  case4:['case-4.m4a',.78],
  piano: ['piano.m4a', 0.7],
  tone: ['tone.m4a', 0.24],
  knob: ['knob.m4a', 0.48],
  creak: ['creak.m4a', 0.58],
  switch: ['switch.m4a', 0.37],
  buzz: ['buzz.m4a', 0.17],
  type: ['type.m4a', 0.045],
  select: ['switch.m4a', 0.2, 1.18],
  connect: ['line-connect.wav', 0.38],
  paper: ['paper.m4a', 0.43],
  folder: ['folder.m4a', 0.52],
  putdown: ['putdown.m4a', 0.36],
  stamp: ['stamp.m4a', 0.63],
  shut: ['shut.m4a', 0.53],
  unlock: ['unlock.m4a', 0.46],
  editorialBell: ['editorial-bell.wav', .36],
  editorialType: ['type.m4a', .14, .95, { cutoff: 1800, pan: .28 }],
  editorialPage: ['paper.m4a', .20, .92, { cutoff: 2100, pan: .12 }],
  assignmentSeal: ['paper-align.wav', .17, 1.18],
  bindingPull: ['paper-align.wav', .19, .78, {cutoff:2200,pan:0}],
  assignmentSlide: ['folder.m4a', .20, 1.1],
  assignmentUnfold: ['paper.m4a', .26, .96],
  editorialChair: ['drawer-slide.wav', .36, .76],
};

export class Soundscape {
  #context;
  #music;
  #chapterTrack='piano';
  #trackBus;
  #trackRequest;
  #ambience;
  #effects;
  #settings;
  #mix = [0, 0];
  #buffers = new Map();
  #looping = new Map();
  #playing = new Map();

  constructor(settings) {
    this.#settings = settings;
  }

  unlock() {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    if (!this.#context) {
      this.#context = new AudioContext();
      this.#music = this.#bus();
      this.#ambience = this.#bus();
      this.#effects = this.#bus();
      for (const name of Object.keys(clips)) if(!name.startsWith('case'))this.#load(name);
      this.mix(...this.#mix);
    }
    if (this.#context.state === 'suspended') this.#context.resume().catch(() => {});
  }

  #bus() {
    const bus = this.#context.createGain();
    bus.gain.value = 0;
    bus.connect(this.#context.destination);
    return bus;
  }

  #load(name) {
    const [file] = clips[name];
    if (!this.#buffers.has(file)) {
      this.#buffers.set(file, fetch(path + file).then(response => {
        if (!response.ok) throw new Error(file);
        return response.arrayBuffer();
      }).then(bytes => this.#context.decodeAudioData(bytes)).catch(() => null));
    }
    return this.#buffers.get(file);
  }

  update(settings) {
    this.#settings = settings;
    this.mix(...this.#mix);
  }

  mix(musicLevel, roomLevel) {
    this.#mix = [musicLevel, roomLevel];
    if (!this.#context) return;
    const now = this.#context.currentTime;
    this.#music.gain.setTargetAtTime(musicLevel * this.#settings.music / 100, now, 0.22);
    this.#ambience.gain.setTargetAtTime(roomLevel * this.#settings.effects / 100, now, 0.27);
    this.#effects.gain.setTargetAtTime(this.#settings.effects / 100, now, 0.06);
    if (musicLevel && !this.#trackBus) this.#startTrack();
    if (roomLevel) this.#loop('tone', this.#ambience);
  }

  chapter(n) {
    const track=n>1?'case'+n:'piano';
    if(track===this.#chapterTrack)return;
    this.#chapterTrack=track;
    if(this.#context && (this.#trackBus || this.#mix[0]))this.#startTrack();
  }
  #startTrack() {
    const name=this.#chapterTrack;
    if(this.#trackRequest?.name===name)return;
    if(this.#trackBus?.name===name){this.#trackRequest=null;return;}
    const request={name};
    this.#trackRequest=request;
    this.#load(name).then(buffer=>{
      if(this.#trackRequest!==request)return;
      this.#trackRequest=null;
      if(!buffer)return;
      const old=this.#trackBus,now=this.#context.currentTime;
      const bus=this.#context.createGain();
      bus.name=name;
      bus.gain.value=0;bus.connect(this.#music);this.#trackBus=bus;
      bus.source=this.#playBuffer(name,buffer,bus,true);
      bus.gain.setTargetAtTime(1,now,.45);
      if(old){
        old.gain.cancelScheduledValues(now);
        old.gain.setTargetAtTime(0,now,.45);
        old.source.stop(now+2.4);
        old.source.addEventListener('ended',()=>old.disconnect(),{once:true});
      }
    });
  }

  #loop(name, bus) {
    if (this.#looping.has(name)) return;
    const job = this.#load(name).then(buffer => {
      if (!buffer) return;
      this.#playBuffer(name, buffer, bus, true);
    });
    this.#looping.set(name, job);
  }

  #playBuffer(name, buffer, bus, loop = false) {
    const [, volume, rate = 1, distance] = clips[name];
    const player = this.#context.createBufferSource();
    const gain = this.#context.createGain();
    player.buffer = buffer;
    player.loop = loop;
    player.playbackRate.value = rate;
    gain.gain.value = volume;
    player.connect(gain);
    if (distance) {
      const filter = this.#context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = distance.cutoff;
      const position = this.#context.createStereoPanner();
      position.pan.value = distance.pan;
      gain.connect(filter).connect(position).connect(bus);
    } else gain.connect(bus);
    player.start();
    return player;
  }

  effect(name, active = () => true) {
    if (!this.#context || !this.#settings.effects || this.#playing.has(name)) return;
    const started = performance.now();
    this.#playing.set(name, true);
    this.#load(name).then(buffer => {
      if (!buffer || !active() || performance.now() - started > 280) {
        this.#playing.delete(name);
        return;
      }
      const player = this.#playBuffer(name, buffer, this.#effects);
      player.onended = () => this.#playing.delete(name);
    });
  }
}

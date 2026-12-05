const path = '/xinqingnian/assets/audio/';
const clips = {
  drawerSlide: ['drawer-slide.wav', .32],
  detent: ['brass-detent.wav', .4],
  paperAlign: ['paper-align.wav', .32],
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
};

export class Soundscape {
  #context;
  #music;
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
      for (const name of Object.keys(clips)) this.#load(name);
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
    if (musicLevel) this.#loop('piano', this.#music);
    if (roomLevel) this.#loop('tone', this.#ambience);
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
    const [, volume, rate = 1] = clips[name];
    const player = this.#context.createBufferSource();
    const gain = this.#context.createGain();
    player.buffer = buffer;
    player.loop = loop;
    player.playbackRate.value = rate;
    gain.gain.value = volume;
    player.connect(gain).connect(bus);
    player.start();
    return player;
  }

  effect(name) {
    if (!this.#context || !this.#settings.effects || this.#playing.has(name)) return;
    const started = performance.now();
    this.#playing.set(name, true);
    this.#load(name).then(buffer => {
      if (!buffer || performance.now() - started > 280) {
        this.#playing.delete(name);
        return;
      }
      const player = this.#playBuffer(name, buffer, this.#effects);
      player.onended = () => this.#playing.delete(name);
    });
  }
}

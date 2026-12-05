export class SceneClock {
  #pending = new Set();
  #animations = new Set();
  #paused = false;

  after(delay, fn) {
    const beat = { delay, fn, id: null, start: 0 };
    this.#pending.add(beat);
    if (!this.#paused) this.#start(beat);
    return () => {
      clearTimeout(beat.id);
      this.#pending.delete(beat);
    };
  }

  #start(beat) {
    beat.start = performance.now();
    beat.id = setTimeout(() => {
      this.#pending.delete(beat);
      beat.fn();
    }, beat.delay);
  }

  play(animation) {
    this.#animations.add(animation);
    animation.finished.catch(() => {}).finally(() => this.#animations.delete(animation));
    if (this.#paused) animation.pause();
    return animation.finished.catch(() => {});
  }

  pause() {
    if (this.#paused) return;
    this.#paused = true;
    for (const beat of this.#pending) {
      clearTimeout(beat.id);
      beat.delay = Math.max(0, beat.delay - (performance.now() - beat.start));
    }
    this.#animations.forEach(animation => animation.pause());
  }

  resume() {
    if (!this.#paused) return;
    this.#paused = false;
    this.#pending.forEach(beat => this.#start(beat));
    this.#animations.forEach(animation => animation.play());
  }

  wait(delay) {
    return new Promise(resolve => this.after(delay, resolve));
  }
}

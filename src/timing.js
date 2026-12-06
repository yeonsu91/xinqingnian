const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });

export function typeDialogue(text, element, { clock, delay, key, finish }) {
  const glyphs = Array.from(segmenter.segment(text), item => item.segment);
  let count = 0;
  let cancel;
  const tick = () => {
    count += 1;
    element.textContent = glyphs.slice(0, count).join('');
    if (count === glyphs.length) {
      finish();
      return;
    }
    if (count % 3 === 1 && glyphs[count - 1].trim()) key();
    cancel = clock.after(delay(), tick);
  };
  if (delay() === 0) finish();
  else cancel = clock.after(delay(), tick);
  return () => cancel?.();
}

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

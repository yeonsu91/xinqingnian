import { artFiles, preload } from './art.js';
import { roomRevealed } from './epilogue-state.js';

const daylightArt = {
  dawn: '/xinqingnian/assets/art/archive-light/dawn.webp',
  morning: '/xinqingnian/assets/art/archive-light/morning.webp',
};

export function warmArchiveLight(throughMorning) {
  return throughMorning ? preload(...Object.values(daylightArt)) : preload(daylightArt.dawn);
}

export function archiveLightingMarkup(completed, revealing, epilogue) {
  const time = roomRevealed(epilogue) ? 'morning' : completed && !revealing ? 'dawn' : 'night';
  const entries = time === 'night' ? [['dawn', daylightArt.dawn]] : Object.entries(daylightArt);
  const layers = entries.map(([light, src]) =>
    `<img class="plate" src="${src}" data-light="${light}" alt="" draggable="false">`).join('');
  return `<div class="archive-lighting" data-daylight="${time}" aria-hidden="true">
    <img class="plate" src="${artFiles.archive}" alt="" draggable="false">
    ${layers}
    <div class="archive-shade"></div>
  </div>`;
}

export function shiftArchiveLight(scene, clock, time, duration) {
  const lighting = scene.querySelector('.archive-lighting');
  if (!lighting || lighting.dataset.daylight === time) return Promise.resolve();
  const shade = lighting.querySelector('.archive-shade');
  const previousShade = getComputedStyle(shade).opacity;
  lighting.dataset.daylight = time;
  const layer = lighting.querySelector(`[data-light="${time}"]`);
  const options = { duration, easing: 'ease-in-out' };
  return Promise.all([
    clock.play(layer.animate([{ opacity: 0 }, { opacity: 1 }], options)),
    clock.play(shade.animate([{ opacity: previousShade }, { opacity: getComputedStyle(shade).opacity }], options)),
  ]);
}

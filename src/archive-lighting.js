import { artFiles, preload } from './art.js';
import { roomRevealed } from './epilogue-state.js';

const morningArt = '/xinqingnian/assets/art/archive-light/morning-approved.png';

export function warmArchiveLight() {
  return preload(morningArt);
}

export function archiveLightingMarkup(epilogue) {
  const time = roomRevealed(epilogue) ? 'morning' : 'night';
  return `<div class="archive-lighting" data-daylight="${time}" aria-hidden="true">
    <img class="plate" src="${artFiles.archive}" alt="" draggable="false">
    ${epilogue ? `<img class="plate" src="${morningArt}" data-light="morning" alt="" draggable="false">` : ''}
    <div class="archive-shade"></div>
  </div>`;
}

export function shiftArchiveToMorning(scene, clock, duration) {
  const lighting = scene.querySelector('.archive-lighting');
  if (!lighting || lighting.dataset.daylight === 'morning') return Promise.resolve();
  const layer = lighting.querySelector('[data-light="morning"]');
  if (!layer?.naturalWidth) return Promise.resolve();
  const shade = lighting.querySelector('.archive-shade');
  const previousShade = getComputedStyle(shade).opacity;
  lighting.dataset.daylight = 'morning';
  const options = { duration, easing: 'ease-in-out' };
  return Promise.all([
    clock.play(layer.animate([{ opacity: 0 }, { opacity: 1 }], options)),
    clock.play(shade.animate([{ opacity: previousShade }, { opacity: getComputedStyle(shade).opacity }], options)),
  ]);
}

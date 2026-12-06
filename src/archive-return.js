import { archiveCompletionLighting, warmArchiveLight } from './archive-lighting.js';

export function archiveReturn({ state, scene, clock, sound, reduced, fade, paintArchive, write }) {
  // The room calls this after committing its own completion and confirming the exit.
  return async ({ room, completed = false }) => {
    const epilogue = state.room02.puzzle.final.report?.epilogue;
    const transition = completed ? archiveCompletionLighting(room, epilogue, state.archiveReturn) : null;
    const loading = transition ? warmArchiveLight(transition.to) : undefined;
    const short = reduced();
    sound.mix(0, 0);
    await fade(0, 1, short ? 85 : 220);
    await loading;

    if (transition) {
      state.archiveReturn = room;
      state.screen = 'archive';
      if (write() === false) return false;
    }

    paintArchive(false, transition);
    sound.mix(.55, 0);
    await fade(1, 0, short ? 100 : 305);
    if (transition) await shiftArchiveLight(scene, clock, transition.to, short ? 130 : 850);
    return true;
  };
}

export async function shiftArchiveLight(scene, clock, time, duration) {
  const lighting = scene.querySelector('.archive-lighting');
  if (!lighting || lighting.dataset.daylight === time) return;
  const layer = Array.from(lighting.querySelectorAll('[data-light]')).find(image => image.dataset.light === time);
  if (!layer) return;
  try { await layer.decode(); } catch { return; }

  const previousLayer = lighting.querySelector('[data-light][data-active]');
  const shade = lighting.querySelector('.archive-shade');
  const previousShade = getComputedStyle(shade).opacity;
  lighting.dataset.daylight = time;
  layer.dataset.active = '';
  const options = { duration, easing: 'ease-in-out' };
  await Promise.all([
    clock.play(layer.animate([{ opacity: 0 }, { opacity: 1 }], options)),
    clock.play(shade.animate([{ opacity: previousShade }, { opacity: getComputedStyle(shade).opacity }], options)),
  ]);
  previousLayer?.removeAttribute('data-active');
}

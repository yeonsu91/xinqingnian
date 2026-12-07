import { openDoor } from './printing-house.js';
import { createIssueThumbnailRenderer } from './printing-issue.js';

const thumbnail = createIssueThumbnailRenderer();

export async function paintExhibitionCutaway(opening, handoff) {
  if (!opening?.isConnected || !handoff?.publication) return;
  try {
    const { canvas } = await thumbnail(handoff.publication);
    if (!opening.isConnected) return;
    opening.querySelector('.exhibition-opening__page').replaceChildren(canvas);
    opening.dataset.ready = 'true';
  } catch { /* The approved room art remains visible in the building. */ }
}

export async function revealExhibitionCutaway({ scene, clock, sound, reduced }) {
  const doors = scene.querySelector('.doors[data-exhibition-reveal]');
  const door = doors?.querySelector('[data-door="05"]');
  const interior = door?.querySelector('.exhibition-opening');
  if (!interior) return;
  await clock.wait(reduced() ? 90 : 690);
  doors.dataset.exhibitionReveal = 'opening';
  if (reduced()) {
    await clock.play(interior.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 }));
  } else {
    sound.effect('pressHinge', () => doors.isConnected);
    await openDoor(door, scene, clock, 1350);
    door.querySelector('.print-doorway')?.remove();
  }
  delete doors.dataset.exhibitionReveal;
  await clock.wait(reduced() ? 700 : 2430);
}

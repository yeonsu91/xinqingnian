import { artFiles, preload } from './art.js';
import { nextRoomLit, roomRevealed } from './epilogue-state.js';

const plates = {
  morning: '/xinqingnian/assets/art/archive-light/morning-approved.png',
  noon: '/xinqingnian/assets/art/archive-light/noon-v2.webp',
  afternoon: '/xinqingnian/assets/art/archive-light/afternoon-v2.webp',
  sunset: '/xinqingnian/assets/art/archive-light/sunset-v2.webp',
};
const completedReturns = ['03', '04', '05'];
const returnTimes = ['noon', 'afternoon', 'sunset'];

export function archiveReturnIndex(room) {
  return completedReturns.indexOf(room);
}

export function archiveTime(epilogue, lastReturn) {
  const laterTime = returnTimes[archiveReturnIndex(lastReturn)];
  if (laterTime && nextRoomLit(epilogue)) return laterTime;
  return roomRevealed(epilogue) ? 'morning' : 'night';
}

export function archiveCompletionLighting(room, epilogue, lastReturn) {
  const index = archiveReturnIndex(room);
  if (!nextRoomLit(epilogue) || index < 0 || index !== archiveReturnIndex(lastReturn) + 1) return null;
  return { from: archiveTime(epilogue, lastReturn), to: returnTimes[index] };
}

export function warmArchiveLight(time) {
  return preload(plates[time]);
}

export function archiveLightingMarkup(epilogue, lastReturn, transition) {
  const time = transition?.from ?? archiveTime(epilogue, lastReturn);
  const next = transition?.to ?? (time === 'night' && epilogue?.phase === 'returning' ? 'morning' : null);
  const layers = [...new Set([time, next])].filter(layer => Object.hasOwn(plates, layer));
  return `<div class="archive-lighting" data-daylight="${time}" aria-hidden="true">
    <img class="plate" src="${artFiles.archive}" alt="" draggable="false">
    ${layers.map(layer => `<img class="plate" src="${plates[layer]}" data-light="${layer}" ${layer === time ? 'data-active' : ''} alt="" draggable="false">`).join('')}
    <div class="archive-shade"></div>
  </div>`;
}

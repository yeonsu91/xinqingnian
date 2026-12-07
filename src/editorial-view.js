import { place } from './art.js';
import { backIcon } from './investigation-icons.js';
import { dialogueMarkup } from './view.js';

export const editorialArt = '/xinqingnian/assets/art/room03/';
export const editorialFront = editorialArt + 'bg_r03_editorial_v02.png';

const desktop = [
  [280, 725], [479, 542], [1706, 545], [1879, 744], [1869, 756],
  [1251, 756], [1247, 712], [1223, 690], [1196, 701], [1116, 720],
  [1032, 727], [947, 720], [886, 698], [861, 686], [837, 690],
  [828, 709], [834, 750], [302, 750],
];
const outline = desktop.map(([x, y]) => x + ',' + y).join(' ');
const hitShape = desktop.map(([x, y]) => x / 19.2 + '% ' + y / 10.8 + '%').join(',');
const back = '<button type="button" class="editorial-back settings-button" data-editorial-back aria-label="복귀" title="복귀">' + backIcon + '</button>';
const guide = '<p class="editorial-guide" role="status" hidden></p>';

export function editorialFrontMarkup() {
  return `<div class="editorial-front"><img class="plate" src="${editorialFront}" alt="" draggable="false"></div>
    <div class="editorial-target" hidden>
      <button type="button" data-editorial-seat aria-label="편집 작업대에 앉기" style="clip-path:polygon(${hitShape})"></button>
      <svg viewBox="0 0 1920 1080" aria-hidden="true"><polygon points="${outline}"/></svg>
    </div>
    ${dialogueMarkup({ label: '편집국 도입 내레이션' })}
    ${back}${guide}`;
}

export function editorialDeskMarkup({ base, objects }) {
  const layers = objects.map(({ id, file, logical: { x, y, w, h }, z }) =>
    `<img class="editorial-desk-layer" ${id ? `data-editorial-prop="${id}"` : ''} ${file.endsWith('assignment_envelope_v01_contact_shadow.png') ? 'data-assignment-shadow' : ''} ${file.endsWith('incoming_letters_v01_contact_shadow.png') ? 'data-incoming-shadow' : ''} alt="" draggable="false"
       src="${editorialArt + file}" style="${place([x, y, w, h])};z-index:${z}">`).join('');
  return `<div class="editorial-desk" aria-label="편집국 작업대"><img class="plate editorial-base"
    src="${editorialArt + base}" alt="">${layers}</div>${back}${guide}`;
}

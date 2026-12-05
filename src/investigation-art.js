export const art = '/xinqingnian/assets/art/';
export const bundle = art + 'room02/case01-desk-objects/';
export const common = art + 'room02/case01-common-interaction/';
export const leaf = art + 'room02/case01-investigation-board/report/leaf.png';
export const rect = ([x,y,w,h]) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
export const picture = (url,box,cls='') => `<img class="r2-layer ${cls}" draggable="false" alt="" src="${url}" style="${rect(box)}">`;


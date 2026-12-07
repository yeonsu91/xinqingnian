const art = '/xinqingnian/assets/art/';
export const artFiles = {
  archive: art + 'archive.png',
  room: art + 'interrogation.png',
  cutaway: art + 'interrogation-cutaway.png',
  roomTwoCutaway: art + 'investigation-cutaway.png',
  exhibition: art + 'room05/approved/exhibition-background.png',
  cover: art + 'new-youth-cover.png',
  report: art + 'report-paper.png',
  permit: art + 'permit-paper.png',
};

export const stageSize = [1920, 1080];
const [artWidth, artHeight] = [1672, 941];

function designBox([x, y, w, h]) {
  const [width, height] = stageSize;
  return [x * width / artWidth, y * height / artHeight, w * width / artWidth, h * height / artHeight];
}

// Bays and props are mapped onto the same 1920 × 1080 design plane.
export const doors = [
  { id: '01', name: '취조실', box: designBox([435, 628, 343, 215]), light: art + 'door-01-light.png' },
  { id: '02', name: '기록 수사실', box: designBox([904, 629, 334, 214]), light: art + 'door-02-light.png' },
  { id: '03', name: '편집국', box: designBox([478, 415, 286, 170]) },
  { id: '04', name: '인쇄소', box: designBox([906, 415, 288, 170]) },
  { id: '05', name: '전시관', box: designBox([531, 211, 610, 164]) },
];

export const props = {
  magazine: {
    label: '잡지 표지 조사', image: art + 'desk-magazine.png', box: designBox([1140, 619, 347, 158]),
    shape: 'polygon(1.15% 11.39%, 2.88% 9.49%, 53.03% 3.16%, 59.94% 1.90%, 62.54% 5.70%, 97.41% 77.22%, 98.56% 84.18%, 98.27% 88.61%, 33.43% 97.47%, 28.24% 97.47%, 25.94% 94.94%, 23.92% 89.24%, 0.86% 17.72%)',
  },
  report: {
    label: '서류철 조사', image: art + 'desk-report.png', box: designBox([142, 615, 442, 163]),
    shape: 'polygon(0.90% 81.60%, 33.94% 6.13%, 37.33% 1.84%, 55.20% 1.23%, 56.11% 5.52%, 71.72% 5.52%, 91.63% 6.13%, 92.31% 10.43%, 97.74% 12.27%, 98.87% 16.56%, 81.45% 90.80%, 79.64% 95.71%, 74.89% 97.55%, 3.17% 92.02%, 0.68% 88.34%)',
  },
};

export function place([x, y, w, h]) {
  const [width, height] = stageSize;
  return `left:${x / width * 100}%;top:${y / height * 100}%;width:${w / width * 100}%;height:${h / height * 100}%`;
}

const preloaded = new Map();
export function preload(...urls) {
  return Promise.all(urls.map(url => {
    if (!preloaded.has(url)) {
      const picture = new Image();
      picture.src = url;
      const decoded = picture.decode().catch(() => preloaded.delete(url));
      preloaded.set(url, decoded);
    }
    return preloaded.get(url);
  }));
}

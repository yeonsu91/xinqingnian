export const caseViews = ['application', 'index', 'drawer', 'sheet', 'lock', 'cabinet'];
export const caseHintKeys = ['열람 신청서', '판독지 발견', '판독지 방향', '숫자 자물쇠'];
const destinations = ['room', 'desk'];
export const unlockCode = '9718';

export function restoreCabinet(data = {}) {
  data ??= {};
  const wheels = Array.from({length: 4}, (_, i) => {
    const n = data.wheels?.[i];
    return Number.isInteger(n) && n >= 0 && n <= 9 ? n : 0;
  });
  const location = ['slot', 'mounted'].includes(data.stencil) ? data.stencil : 'world';
  const unlocked = data.unlocked === true || wheels.join('') === unlockCode;
  return {
    request: data.request === true,
    volume: Number.isInteger(data.volume) && data.volume >= 3 && data.volume <= 8 ? data.volume : 3,
    rows: Array.isArray(data.rows) ? [...new Set(data.rows.filter(i => Number.isInteger(i) && i >= 0 && i < 38))] : [],
    lastRow: Number.isInteger(data.lastRow) && Array.isArray(data.rows) && data.lastRow>=0 && data.lastRow<38 && data.rows.includes(data.lastRow) ? data.lastRow : null,
    drawerOpen: data.drawerOpen === true,
    drawerCaller: destinations.includes(data.drawerCaller) ? data.drawerCaller : 'desk',
    requestCaller: destinations.includes(data.requestCaller) ? data.requestCaller : 'desk',
    sheetSeen: data.sheetSeen === true || location === 'mounted',
    stencil: location,
    turn: location !== 'world' && [0,1,2,3].includes(data.turn) ? data.turn : 1,
    aligned: location !== 'world' && data.aligned === true,
    wheels: unlocked ? [9,7,1,8] : wheels,
    unlocked,
  };
}

export function caseCaller(view, c) {
  if (view === 'drawer') return c.drawerCaller;
  if (view === 'sheet') return 'drawer';
  if (view === 'application') return c.requestCaller;
  return 'bookcase';
}

export const caseEvents = {
  application: '열람 신청서 열람', index: '게재 색인 열람', drawer: '중앙 서랍 열기',
  sheet: '보관 번호표 열람', stencil: '판독지 획득', mount: '판독지 장착',
  aligned: '판독지 방향 일치', cabinet: '숫자 보관함 개방',
};


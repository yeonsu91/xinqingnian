import { stageSize } from './art.js';
import { createIssueThumbnailRenderer } from './printing-issue.js';

const middleRow = 1;
const centerX = 885;
const configurations = {
  7: { frameWidth: 104, columnPitch: 172 },
  9: { frameWidth: 94, columnPitch: 129 },
};

export function exhibitionSlots(handoff, publicIssues, columns = 7) {
  const own = handoff?.publication;
  if (handoff !== null && (!handoff?.room05Unlocked || !handoff.published || !handoff.acquiredAt || !own?.id)) {
    throw Error('전시할 특별호의 인계 기록을 확인할 수 없습니다.');
  }

  const centerColumn = (columns - 1) / 2;
  const config = configurations[columns];
  if (!config) throw Error('지원하는 전시벽 배치를 선택해 주세요.');

  const vacancies = [];
  for (const row of [middleRow, 0, 2]) {
    if (row !== middleRow) vacancies.push({ row, column: centerColumn });
    for (let step = 1; step <= centerColumn; step++) {
      vacancies.push({ row, column: centerColumn - step }, { row, column: centerColumn + step });
    }
  }

  const center = { row: middleRow, column: centerColumn };
  const ordered = own ? [{ ...center, publication: own, own: true }] : [];
  const seen = new Set(own ? [own.id] : []);
  if (!own) vacancies.unshift(center);
  for (const publication of publicIssues) {
    if (ordered.length === columns * 3) break;
    if (!publication?.id || seen.has(publication.id)) continue;
    seen.add(publication.id);
    ordered.push({ ...vacancies.shift(), publication, own: false });
  }

  return ordered.map(slot => ({
    ...slot,
    x: centerX + (slot.column - centerColumn) * config.columnPitch,
    y: 266 + 168 * slot.row + (104 - config.frameWidth) * 0.7,
    frameWidth: config.frameWidth,
  }));
}

function element(name, className, text) {
  const node = document.createElement(name);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function mountExhibitionWall(host, {
  handoff, publicIssues = [], columns = 7, showOwn = true, onInspect, signal, readPublication,
}) {
  const [width, height] = stageSize;
  const wall = element('section', 'exhibition-wall');
  wall.setAttribute('aria-label', '특별호 전시벽');

  const sign = element('p', 'exhibition-wall__sign');
  sign.lang = 'zh-Hant';
  sign.append(element('span', 'exhibition-wall__lettering', '新青年 2026'));
  for (const corner of ['top-start', 'top-end', 'bottom-start', 'bottom-end']) {
    const screw = element('i', 'exhibition-wall__screw');
    screw.dataset.corner = corner;
    screw.setAttribute('aria-hidden', 'true');
    sign.append(screw);
  }
  wall.append(sign);
  host.replaceChildren(wall);

  const cards = new Map();
  const previews = new Map();
  const thumbnail = createIssueThumbnailRenderer();

  function createCard(slot) {
    const card = element(onInspect ? 'button' : 'article', 'exhibition-wall__work');
    card.dataset.issue = slot.publication.id;
    card.dataset.own = String(slot.own);
    const picture = element('span', 'exhibition-wall__picture');
    const page = element('span', 'exhibition-wall__page');
    page.setAttribute('aria-hidden', 'true');
    picture.append(page);
    const caption = element('span', 'exhibition-wall__caption');
    const title = element('strong', 'exhibition-wall__title');
    const byline = element('span', 'exhibition-wall__byline');
    caption.append(title, byline);
    card.append(picture, caption);
    const record = { card, page, title, byline, controller: new AbortController() };
    if (onInspect) {
      card.type = 'button';
      card.addEventListener('click', () => onInspect(record.publication, card));
    }
    return record;
  }

  function cache(id, canvas) {
    previews.delete(id);
    previews.set(id, canvas);
    if (previews.size > 42) previews.delete(previews.keys().next().value);
  }

  function keepPreviews(ids) {
    for (const id of previews.keys()) {
      if (id !== handoff?.publication.id && !ids.has(id)) previews.delete(id);
    }
  }

  function mayDraw(record) {
    return !signal?.aborted && !record.controller.signal.aborted && host.contains(wall);
  }

  async function draw(slot, record) {
    if (!mayDraw(record)) return;
    const { id } = slot.publication;
    try {
      let canvas = previews.get(id);
      if (!canvas) {
        const publication = !slot.own && readPublication
          ? await readPublication(id, record.controller.signal) : slot.publication;
        if (!mayDraw(record)) return;
        if (publication?.id !== id) throw Error('전시 지면을 확인할 수 없습니다.');
        ({ canvas } = await thumbnail(publication));
      }
      if (!mayDraw(record)) return;
      cache(id, canvas);
      record.page.replaceChildren(canvas);
      record.card.dataset.render = 'ready';
    } catch {
      if (!mayDraw(record)) return;
      record.card.dataset.render = 'error';
      record.page.textContent = '지면을 불러오지 못했습니다.';
    }
  }

  function setPublicIssues(issues, includeOwn = showOwn) {
    if (signal?.aborted) return Promise.resolve();
    const slots = exhibitionSlots(handoff, issues, columns).filter(slot => includeOwn || !slot.own);
    const next = new Set(slots.map(slot => slot.publication.id));
    for (const [id, record] of cards) {
      if (next.has(id)) continue;
      record.controller.abort();
      record.card.remove();
      cards.delete(id);
    }
    for (const slot of slots) {
      const { id, title, byline } = slot.publication;
      const record = cards.get(id) ?? createCard(slot);
      const editor = byline?.trim() || '익명의 편집자';
      record.publication = slot.publication;
      record.title.textContent = title;
      record.byline.textContent = editor;
      record.card.title = title + ' · ' + editor;
      record.card.dataset.row = String(slot.row);
      record.card.dataset.column = String(slot.column);
      record.card.style.left = slot.x / width * 100 + '%';
      record.card.style.top = slot.y / height * 100 + '%';
      record.card.style.width = slot.frameWidth / width * 100 + '%';
      cards.set(id, record);
    }
    const ordered = slots.slice().sort((a, b) => a.row - b.row || a.column - b.column);
    let previous = sign;
    for (const slot of ordered) {
      const { card } = cards.get(slot.publication.id);
      if (card !== previous.nextElementSibling) previous.after(card);
      previous = card;
    }

    // Load a few current-page previews in parallel and never redraw cards that are still present.
    const pending = slots.flatMap(slot => {
      const record = cards.get(slot.publication.id);
      return record.job ? [] : [{ slot, record }];
    });
    let index = 0;
    for (const item of pending) item.record.job = new Promise(resolve => { item.finish = resolve; });
    async function runWorker() {
      while (index < pending.length) {
        const item = pending[index++];
        await draw(item.slot, item.record);
        item.finish();
      }
    }
    void Promise.all(Array.from({ length: Math.min(3, pending.length) }, runWorker));
    return Promise.all(slots.map(slot => cards.get(slot.publication.id).job));
  }

  signal?.addEventListener('abort', () => {
    for (const record of cards.values()) record.controller.abort();
    previews.clear();
  }, { once: true });

  const ready = setPublicIssues(publicIssues);
  return { wall, ready, setPublicIssues, keepPreviews, whenReady: id => cards.get(id)?.job };
}

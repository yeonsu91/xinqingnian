import { mountExhibitionWall } from './exhibition-gallery.js';
import { renderSpecialIssue } from './printing-issue.js';
import { showIssueViewer } from './printing-viewer.js';

const notExhibited = '이 특별호는 현재 전시되어 있지 않습니다.';
const failedListing = '공동 전시를 불러오지 못했습니다. 내 특별호는 계속 감상할 수 있습니다.';
const emptyListing = '아직 전시되지 않은 이야기들이 있습니다.\n당신의 이야기에 이어 새로운 이야기들이 이곳을 채워 갈 것입니다.';

function shuffled(ids, random) {
  const result = [...ids];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function mergeExhibitionOrder(previous, fresh, random = Math.random) {
  if (previous === null) return shuffled(fresh, random);
  const current = new Set(fresh);
  const remaining = previous.filter(id => current.has(id));
  const retained = new Set(remaining);
  return remaining.concat(fresh.filter(id => !retained.has(id)));
}

// A catalogue supplies successive authorized snapshots and resolves an issue only while it is visible.
// The subscriptions, reads and thumbnails below last for a single visit.
export function mountExhibitionBrowsing({ root, handoff, catalog, focus, available, reduced,
  animate, effect, say, manage }) {
  const ownId = handoff?.publication.id;
  const pageSize = ownId ? 20 : 21;
  const wallHost = root.querySelector('.exhibition-entry__wall');
  const viewer = root.querySelector('.exhibition-entry__viewer');
  const controls = root.querySelector('.exhibition-entry__controls');
  const status = root.querySelector('.exhibition-entry__status');
  const prev = root.querySelector('[data-exhibition-page=previous]');
  const next = root.querySelector('[data-exhibition-page=next]');
  const exit = root.querySelector('[data-exhibition-exit]');
  const note = root.querySelector('.exhibition-browsing__note');
  const abort = new AbortController();
  let publicWorks = new Map();
  let previousOrder = null;
  let order = [];
  let page = 0;
  let ownHung = false;
  let listing = catalog ? 'loading' : 'unavailable';
  let detail;
  let warning = '';
  let revision = -1;

  function readPublication(id, signal) {
    return catalog.read(id, { signal });
  }

  const gallery = mountExhibitionWall(wallHost, {
    handoff, showOwn: false, onInspect: inspect, signal: abort.signal, readPublication,
  });

  const countPages = () => Math.max(1, Math.ceil(order.length / pageSize));
  const pageOf = id => Math.floor(order.indexOf(id) / pageSize);
  const findCard = id => [...gallery.wall.querySelectorAll('.exhibition-wall__work')]
    .find(card => card.dataset.issue === id);
  const firstCard = () => findCard(ownId) ?? gallery.wall.querySelector('.exhibition-wall__work') ?? exit;
  const failureText = ownId ? failedListing : '공동 전시를 불러오지 못했습니다. 잠시 뒤 다시 방문해 주세요.';

  function hint(text = '') {
    status.textContent = text;
    status.hidden = !text;
  }

  function paint() {
    page = Math.max(0, Math.min(page, countPages() - 1));
    prev.disabled = page === 0;
    next.disabled = page === countPages() - 1;
    root.dataset.page = String(page + 1);
    root.dataset.catalog = listing;
    root.dataset.pages = String(countPages());
    note.textContent = {
      loading: '공동 전시를 불러오고 있습니다.',
      unavailable: failureText,
      ready: order.length ? '' : ownId ? emptyListing : '아직 공개된 특별호가 없습니다.',
    }[listing];
    note.hidden = !note.textContent;
    const start = page * pageSize;
    void gallery.setPublicIssues(order.slice(start, start + pageSize).map(id => publicWorks.get(id)), ownHung);
  }

  function focusWall(lastFocus, requestedId) {
    const target = requestedId && findCard(requestedId);
    const arrow = lastFocus === prev ? prev : lastFocus === next ? next : null;
    if (target) focus(target);
    else if (arrow) focus(!arrow.disabled ? arrow : [prev, next].find(button => !button.disabled) ?? firstCard());
    else if (requestedId || !lastFocus?.isConnected) focus(firstCard());
  }

  function closeDetail(message = '') {
    if (!detail) return;
    const active = detail;
    active.controller.abort();
    detail = undefined;
    if (active.id !== ownId && publicWorks.has(active.id)) page = pageOf(active.id);
    viewer.replaceChildren();
    viewer.hidden = true;
    wallHost.inert = false;
    controls.hidden = false;
    root.dataset.phase = 'wall';
    paint();
    hint(message || warning);
    focusWall(null, active.id);
  }

  function replaceList(nextWorks, state) {
    if (abort.signal.aborted) return;
    const active = document.activeElement;
    const activeId = wallHost.contains(active) ? active.dataset.issue : undefined;
    publicWorks = nextWorks;
    listing = state;
    if (state === 'ready') previousOrder = mergeExhibitionOrder(previousOrder, [...nextWorks.keys()]);
    order = state === 'ready' ? previousOrder : [];
    gallery.keepPreviews(new Set(nextWorks.keys()));
    if (detail && detail.id !== ownId && !publicWorks.has(detail.id)) {
      closeDetail(state === 'ready' ? notExhibited : failureText);
      return;
    }
    if (activeId && activeId !== ownId && publicWorks.has(activeId)) page = pageOf(activeId);
    paint();
    if (root.dataset.phase === 'wall' && (activeId || active === prev || active === next)) {
      focusWall(active, activeId);
    }
  }

  function accept(rows) {
    if (!Array.isArray(rows)) return replaceList(new Map(), 'unavailable');
    const records = new Map();
    for (const row of rows) {
      if (typeof row?.id !== 'string' || !row.id || row.id === ownId || records.has(row.id)
        || typeof row.title !== 'string' || !row.title.trim()) continue;
      records.set(row.id, { id: row.id, title: row.title, byline: typeof row.byline === 'string' ? row.byline : '' });
    }
    replaceList(records, 'ready');
  }

  function turn(change) {
    if (!available() || root.dataset.phase !== 'wall') return;
    const target = page + change;
    if (target < 0 || target >= countPages()) return;
    const active = document.activeElement;
    const activeId = wallHost.contains(active) ? active.dataset.issue : undefined;
    page = target;
    paint();
    hint(warning);
    effect('editorialPage');
    if (!reduced()) {
      for (const card of gallery.wall.querySelectorAll('[data-own=false]')) {
        void animate(card, [{ opacity: 0 }, { opacity: 1 }], 400);
      }
    }
    if (activeId || active === prev || active === next) focusWall(active, activeId);
    say('전시벽 ' + (page + 1) + ' / ' + countPages() + ' 페이지');
  }

  prev.onclick = () => turn(-1);
  next.onclick = () => turn(1);
  root.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || !available()) return;
    if (event.key === 'Escape' && detail) {
      event.preventDefault();
      closeDetail();
    } else if (root.dataset.phase === 'wall' && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      turn(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });

  function managementAction() {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'issue-tab exhibition-browsing__manage';
    button.disabled = true;
    button.textContent = { private: '공동 전시하기', published: '공동 전시 철회',
      unconfirmed: '공동 전시 상태 확인' }[root.dataset.mode];
    button.title = '공동 전시 연결을 준비 중입니다.';
    return button;
  }

  async function inspect(record) {
    if (!available() || root.dataset.phase !== 'wall' || detail) return;
    const own = record.id === ownId;
    if (!own && (!catalog || !publicWorks.has(record.id))) return;
    const controller = new AbortController();
    const request = { id: record.id, controller };
    const active = () => detail === request && !abort.signal.aborted && !controller.signal.aborted;
    detail = request;
    root.dataset.phase = 'inspection';
    controls.hidden = true;
    wallHost.inert = true;
    hint('');
    viewer.hidden = false;
    const loading = document.createElement('div');
    loading.className = 'exhibition-browsing__loading';
    const label = document.createElement('span');
    label.textContent = '특별호를 펼치고 있습니다.';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'issue-tab';
    cancel.textContent = '전시벽으로 돌아가기';
    cancel.onclick = () => closeDetail();
    loading.append(label, cancel);
    viewer.replaceChildren(loading);
    focus(cancel);
    try {
      const publication = own ? handoff.publication : await readPublication(record.id, controller.signal);
      if (!active()) return;
      if (!publication || publication.id !== record.id) {
        if (!own) {
          const remaining = [...publicWorks.values()].filter(item => item.id !== record.id);
          accept(remaining);
        } else closeDetail('특별호를 펼치지 못했습니다. 액자를 다시 선택해 주세요.');
        return;
      }
      const rendered = await renderSpecialIssue(publication, { cache: own });
      if (!active()) return;
      loading.remove();
      await showIssueViewer({ plane: viewer, pub: publication, rendered, first: false,
        reduced, cue: effect, leave: () => closeDetail(), leaveLabel: '전시벽으로 돌아가기',
        canSave: own, action: own ? manage?.(controller.signal) ?? managementAction() : undefined });
    } catch {
      if (active()) closeDetail('특별호를 펼치지 못했습니다. 액자를 다시 선택해 주세요.');
    }
  }

  function hangOwn() {
    ownHung = true;
    paint();
    return { wall: gallery.wall, own: findCard(ownId), ready: gallery.whenReady(ownId) };
  }

  function showControls(message) {
    controls.hidden = false;
    paint();
    setWarning(message);
    focus(firstCard());
  }

  function setWarning(message) {
    warning = message;
    if (!detail) hint(warning);
  }

  function refocus(previousFocus) {
    if (previousFocus?.isConnected && !previousFocus.disabled
      && (viewer.contains(previousFocus) || controls.contains(previousFocus) || wallHost.contains(previousFocus))) {
      focus(previousFocus);
    } else if (detail) {
      focus(viewer.querySelector('.issue-unzoom:not([hidden])')
        ?? viewer.querySelector('.issue-article[tabindex="0"]')
        ?? viewer.querySelector('.exhibition-browsing__loading button'));
    } else focus(firstCard());
  }

  function stop() {
    detail?.controller.abort();
    abort.abort();
  }

  function pauseForFinale() {
    controls.hidden = true;
    wallHost.inert = true;
    hint();
  }

  function resumeAfterFinale() {
    wallHost.inert = false;
    showControls(warning);
  }

  paint();
  if (catalog) {
    const receive = snapshot => {
      if (!Number.isSafeInteger(snapshot?.revision) || snapshot.revision <= revision) return;
      revision = snapshot.revision;
      accept(snapshot.issues);
    };
    const fail = failure => {
      if (Number.isSafeInteger(failure?.revision)) {
        if (failure.revision <= revision) return;
        revision = failure.revision;
      }
      replaceList(new Map(), 'unavailable');
    };
    try {
      Promise.resolve(catalog.subscribe({ signal: abort.signal, onSnapshot: receive, onError: fail })).catch(fail);
    } catch { fail(); }
  }
  return { hangOwn, showControls, setWarning, refocus, stop, pauseForFinale, resumeAfterFinale,
    listing: () => listing === 'ready' && order.length ? 'populated' : listing };
}

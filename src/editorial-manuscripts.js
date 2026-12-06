import { catalog } from './manuscript-catalog.js';
import { editorialArt } from './editorial-view.js';

const byId = new Map(catalog.map(work => [work.id, work]));
export function validBatch(ids) {
  return Array.isArray(ids) && ids.length === 3 && new Set(ids).size === 3
    && ids.every(id => byId.has(id)) ? ids : null;
}

const pick = list => list[Math.floor(Math.random() * list.length)];
export function firstManuscripts(letter) {
  const matches = catalog.filter(work => work.high.includes(letter));
  const discovery = catalog.filter(work => !work.high.includes(letter));
  const nonfiction = discovery.filter(work => work.nonfiction);
  const match = pick(nonfiction.length ? matches : matches.filter(work => work.nonfiction));
  const second = pick(match.nonfiction ? discovery : nonfiction);
  const third = pick(discovery.filter(work => work !== second));
  const ids = [match.id, second.id, third.id];
  for (let n = ids.length - 1; n > 0; n--) {
    const j = Math.floor(Math.random() * (n + 1));
    [ids[n], ids[j]] = [ids[j], ids[n]];
  }
  return ids;
}

function cover(id) {
  const work = byId.get(id);
  const el = document.createElement('article');
  el.className = 'manuscript-cover';
  const art = new Image();
  art.src = editorialArt + 'manuscripts/' + work.art;
  art.alt = '';
  art.draggable = false;
  const line = document.createElement('p');
  line.textContent = work.coverLine;
  const region = document.createElement('small');
  region.textContent = work.region;
  el.append(art, line, region);
  return el;
}

export function manuscriptDelivery({clock, reduced, phase, lock, cue, focus, say, progress, reserve}) {
  let desk, bell, pile;
  let loading = false;
  let reviewing = false;
  const stablePhase = () => pile ? 'manuscripts-spread' : 'manuscripts-ready';
  function review(active) {
    reviewing = active;
    if (bell) bell.hidden = active || !!pile;
    if (pile) pile.hidden = active;
  }
  function retry() {
    pile?.remove();
    pile = null;
    review(reviewing);
    if (!reviewing) {
      phase(stablePhase());
      say('원고 삽화를 불러오지 못했습니다. 호출벨을 다시 눌러 주십시오.');
      focus('.manuscript-bell');
    }
  }
  function layout(ids) {
    const row = document.createElement('section');
    row.className = 'manuscript-spread';
    row.tabIndex = -1;
    row.ariaLabel = '새로 도착한 원고 세 편';
    row.append(...ids.map(cover));
    desk.append(row);
    pile = row;
    return row;
  }
  async function ring() {
    if (loading || bell.hidden || reviewing || pile) return;
    loading = true;
    lock(true);
    phase('manuscripts-delivering');
    try {
      const ids = reserve();
      bell.hidden = true;
      cue('editorialBell');
      const cap = desk.querySelector('[data-editorial-prop="PROP-R03-BELL-BUTTON"]');
      const press = clock.play(cap.animate([{transform:'scale(1)'},{transform:'scale(.90)',offset:.36},{transform:'scale(1)'}],
        {duration:reduced() ? 40 : 180}));
      const row = layout(ids);
      row.style.visibility = 'hidden';
      await Promise.all([press, ...Array.from(row.querySelectorAll('img'), img => img.decode())]);
      row.style.visibility = '';
      const origin = desk.querySelector('[data-editorial-prop="PROP-R03-INCOMING-TRAY"]').getBoundingClientRect();
      cue('assignmentSlide');
      await Promise.all(Array.from(row.children, (card, index) => {
        const dest = card.getBoundingClientRect();
        const dx = origin.left + origin.width / 2 - dest.left - dest.width / 2;
        const dy = origin.top + origin.height / 2 - dest.top - dest.height / 2;
        const start = 'translate('+dx+'px,'+dy+'px) scale(.42) rotate(-5deg)';
        const frames = reduced() ? [{opacity:0},{opacity:1}] : [
          {transform:start,opacity:0}, {transform:start,opacity:1,offset:.14},
          {transform:'translateY(-1.8%) scale(1.015)',offset:.83}, {transform:'none'}];
        return clock.play(card.animate(frames,{duration:reduced()?110:940,delay:reduced()?0:index*80,
          easing:'ease-in-out',fill:'backwards'}));
      }));
      cue('paperAlign');
      phase(stablePhase());
      say('새로운 원고가 도착했습니다.');
    } catch {
      retry();
    } finally {
      loading = false;
      lock(false);
      focus(pile ? '.manuscript-spread' : '.manuscript-bell');
    }
  }
  function bind(surface) {
    desk = surface;
    pile = null;
    reviewing = false;
    const prop = desk.querySelector('[data-editorial-prop="PROP-R03-BELL"]');
    bell = document.createElement('button');
    bell.type = 'button';
    bell.className = 'commission-hit manuscript-bell';
    bell.ariaLabel = bell.title = '호출벨로 원고 세 편 요청하기';
    bell.style.cssText = prop.style.cssText;
    bell.onclick = ring;
    desk.append(bell);
    if (progress()) {
      const row = layout(progress());
      bell.hidden = true;
      Promise.all(Array.from(row.querySelectorAll('img'), img => img.decode())).catch(() => {
        if (row.isConnected && pile === row) retry();
      });
    }
    phase(stablePhase());
  }
  return {bind, review, stablePhase};
}

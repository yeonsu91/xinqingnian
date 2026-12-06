import { adoptionStation } from './editorial-adoption.js';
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
  const el = document.createElement('button');
  el.type = 'button';
  el.dataset.manuscript = id;
  el.setAttribute('aria-haspopup', 'dialog');
  el.className = 'manuscript-cover';
  const art = new Image();
  art.src = editorialArt + 'manuscripts/' + work.art;
  art.alt = '';
  art.draggable = false;
  const line = document.createElement('span');
  line.className = 'cover-line';
  line.textContent = work.coverLine;
  const region = document.createElement('small');
  region.textContent = work.region;
  el.append(art, line, region);
  return el;
}

export function manuscriptDelivery({clock, reduced, phase, lock, cue, focus, say, progress, reserve, opened, remember, adopted, adopt}) {
  let desk, bell, pile, reader, station;
  let loading = false;
  let reviewing = false;
  const stablePhase = () => reader ? 'manuscript-reading' : pile ? 'manuscripts-spread' : 'manuscripts-ready';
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
  function openBook(button, restore = false) {
    if (reader || reviewing || loading || !button || button.disabled) return;
    const work = byId.get(button.dataset.manuscript);
    const overlay = document.createElement('div');
    overlay.className = 'manuscript-reader';
    overlay.innerHTML = `<article class="manuscript-book" role="dialog" aria-labelledby="manuscript-title">
      <div class="book-plate"></div>
      <div class="book-text">
        <header><div lang="zh-Hant" class="book-original"></div><h2 id="manuscript-title"></h2>
          <p class="book-author"></p></header>
        <div class="book-intro"></div><footer class="book-region"></footer>
      </div>
      <button class="book-close" type="button" aria-label="원고 닫기">×</button>
    </article>`;
    const find = selector => overlay.querySelector(selector);
    const art = button.querySelector('img').cloneNode();
    art.alt = work.title.ko + ' 삽화';
    find('.book-plate').append(art);
    find('.book-original').textContent = work.title.zh;
    find('h2').textContent = work.title.ko;
    find('.book-author').textContent = work.author;
    find('.book-region').textContent = work.region;
    for (const paragraph of work.intro.split(/\n\s*\n/)) {
      const p = document.createElement('p');
      p.textContent = paragraph;
      find('.book-intro').append(p);
    }

    const bundle = desk.querySelector('.bundle-hit');
    pile.inert = true;
    if (bundle) bundle.inert = true;
    station.prepare(overlay, async () => {
      if (loading || reader !== overlay || !adopt(work.id)) return;
      loading = true;
      lock(true);
      phase('manuscript-stamping');
      button.disabled = true;
      try {
        await station.file(overlay, work);
      } finally {
        dismiss();
        loading = false;
        lock(false);
        say(work.title.ko + ' 원고를 채택했습니다.');
        focus(pile.querySelector(':enabled') ? '.manuscript-cover:enabled' : '.bundle-hit');
      }
    });
    desk.append(overlay);
    reader = overlay;
    if (!restore) {
      remember(work.id);
      cue('assignmentUnfold');
      if (!reduced()) {
        const book = find('.manuscript-book');
        const from = button.getBoundingClientRect(), to = book.getBoundingClientRect();
        const dx = from.left + from.width / 2 - to.left - to.width / 2;
        const dy = from.top + from.height / 2 - to.top - to.height / 2;
        clock.play(book.animate([
          {transform:'translate('+dx+'px,'+dy+'px) scale(.32,.66)', opacity:.6},
          {transform:'none',opacity:1}
        ], {duration:320,easing:'ease-out'}));
        clock.play(find('.book-plate').animate([
          {transform:'perspective(1300px) rotateY(68deg)'},{transform:'none'}
        ], {duration:320,easing:'ease-out'}));
      }
    }
    phase(stablePhase());
    function dismiss() {
      reader.remove();
      reader = null;
      pile.inert = false;
      if (bundle) bundle.inert = false;
      phase(stablePhase());
    }
    find('.book-close').onclick = () => {
      if (loading) return;
      remember(null);
      dismiss();
      cue('editorialPage');
      focus('[data-manuscript="'+work.id+'"]');
    };
    focus('.book-close');
  }
  function layout(ids) {
    const row = document.createElement('section');
    row.className = 'manuscript-spread';
    row.tabIndex = -1;
    row.ariaLabel = '새로 도착한 원고 세 편';
    for (const id of ids) {
      const card = cover(id);
      card.disabled = adopted().includes(id);
      row.append(card);
    }
    row.onclick = event => {
      const button = event.target.closest('.manuscript-cover');
      if (button && !row.inert) openBook(button);
    };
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
    station = adoptionStation(desk, {clock, reduced, cue});
    for (const id of adopted()) station.shelve(byId.get(id));
    pile = null;
    reader = null;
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
      if (opened()) openBook(row.querySelector('[data-manuscript="'+opened()+'"]'), true);
      Promise.all(Array.from(row.querySelectorAll('img'), img => img.decode())).catch(() => {
        if (row.isConnected && pile === row && !reader) retry();
      });
    }
    phase(stablePhase());
  }
  return {bind, review, stablePhase};
}

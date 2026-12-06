import { publicationDesk } from './editorial-bundle.js';
import { adoptionStation } from './editorial-adoption.js';
import { representativeProof } from './editorial-proof.js';
import { editorialTray } from './editorial-tray.js';
import { works, proofPhase } from './editorial-circulation.js';
import { manuscriptFile, chooseReplacement } from './editorial-file.js';
import { editorialArt } from './editorial-view.js';

function cover(id) {
  const work = works.get(id);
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

export function manuscriptDelivery({clock, reduced, phase, lock, cue, focus, say, state, reserve, remember, adopt, viewTray, withdraw, finalize, selectRepresentative, editProof, completeIssue, advanceBundle, exitWithBundle}) {
  let desk, bell, pile, reader, station, file, notice, tray, proof, publication;
  let loading = false, reviewing = false, retryBatch = false;
  const stablePhase = () => proofPhase(state()) ?? (reader ? 'manuscript-reading' : state().finalManuscripts ? 'manuscripts-finalized'
    : state().trayOpen ? 'adopted-tray' : state().filePage !== null ? 'manuscript-file'
    : pile ? 'manuscripts-spread' : 'manuscripts-ready');
  function sync() {
    const {trayOpen,adoptedManuscripts}=state();
    const inFile = state().filePage !== null;
    desk.classList.toggle('viewing-tray',trayOpen);
    tray.hit.hidden = reviewing || !!reader || trayOpen;
    tray.hit.disabled = loading || adoptedManuscripts.length === 0;
    tray.hit.querySelector('.tray-index-tab').hidden = adoptedManuscripts.length !== 4 || loading;
    tray.panel.hidden = !trayOpen || !!reader || reviewing || !!state().editingId || !!state().issueResult;
    const exhausted = state().deliveredManuscripts.length === works.size && !retryBatch;
    bell.hidden = reviewing || trayOpen || inFile || !!reader;
    bell.disabled = exhausted || loading;
    file.tab.hidden = !state().manuscripts || reviewing;
    file.tab.inert = inFile || trayOpen || !!reader || loading;
    file.panel.hidden = !inFile || trayOpen || !!reader || reviewing;
    notice.hidden = !exhausted || reviewing || trayOpen || inFile || !!reader || loading;
    if (pile) {
      pile.hidden = reviewing || inFile || trayOpen;
      pile.inert = !!reader || loading;
      for (const card of pile.children) card.disabled = state().vacatedSlots.includes(card.dataset.manuscript);
    }
    const bundle = desk.querySelector('.bundle-hit');
    if (bundle) bundle.inert = trayOpen || inFile || !!reader || loading;
  }
  function review(active) {
    reviewing = active;
    sync();
  }
  function showTray() {
    if (loading || reviewing || reader || state().trayOpen || !state().adoptedManuscripts.length) return;
    viewTray(true);
    tray.render();
    sync();
    tray.spread();
    phase(stablePhase());
    cue('assignmentUnfold');
    focus('[data-tray-work]');
  }

  function closeTray() {
    if (loading || reader || state().finalManuscripts) return;
    viewTray(false);
    file.render();
    sync();
    phase(stablePhase());
    cue('editorialPage');
    focus('.tray-hit');
  }

  async function changeSelection(id, expected) {
    if (loading || !state().trayOpen || state().finalManuscripts) return;
    loading = true;
    lock(true);
    try {
      const changed = id ? await withdraw(id) : await finalize(expected);
      if (!changed) return;
      if (id) {
        desk.querySelector('[data-filed="'+id+'"]')?.remove();
        say(works.get(id).title.ko + '의 채택을 취소했습니다.');
      } else {
        say('특별호에 수록할 원고 네 편을 확정했습니다.');
      }
      reader?.remove();
      reader = null;
      cue('paperAlign');
    } finally {
      tray.resetPrompt();
      tray.render();
      file.render();
      loading = false;
      lock(false);
      sync();
      phase(stablePhase());
      focus(state().trayOpen ? '[data-tray-work]' : state().filePage !== null ? '.file-entry' : '.manuscript-file-tab');
    }
  }
  async function select(id) {
    if (loading || reader || !state().finalManuscripts?.includes(id) || state().representativeId) return;
    loading = true;
    lock(true);
    try {
      if (!await selectRepresentative(id)) return;
      phase('representative-selecting');
      await proof.unfold(id,tray.panel);
      say(works.get(id).title.ko + ' 대표 원고의 편집안을 비교할 수 있습니다.');
    } finally {
      loading = false;
      lock(false);
      sync();
      phase(stablePhase());
      if (state().representativeId) focus('.rep-option');
    }
  }
  async function changeProof(action,id,option) {
    if (loading) return;
    loading = true;
    lock(true);
    try {
      if (!await editProof(action,id,option)) return;
      if (action === 'open-proof') {
        sync();
        proof.show(id);
        cue('assignmentUnfold');
        focus(state().previewOption ? '.rep-option[aria-pressed="true"]' : '.rep-option');
      } else {
        const rect = proof.close();
        tray.render();
        sync();
        tray.spread(id,rect);
        cue('paperAlign');
        focus('[data-edit-work="'+id+'"]');
        if (action === 'confirm-proof') say(works.get(id).title.ko+'의 편집안 '+option+'를 확정했습니다.');
      }
    } finally {
      loading = false;
      lock(false);
      sync();
      phase(stablePhase());
    }
  }
  async function finishEditing() {
    if (loading || stablePhase() !== 'issue-editing') return;
    loading = true;
    lock(true);
    try {
      if (!await completeIssue()) return;
      sync();
      publication.show();
      cue('assignmentUnfold');
      say('최종 편집을 완료했습니다.');
    } finally {
      loading = false;
      lock(false);
      phase(stablePhase());
    }
  }
  function turn(page) {
    if (loading || reader || reviewing || state().trayOpen) return;
    remember(null,page);
    file.render();
    sync();
    phase(stablePhase());
    cue('editorialPage');
    focus(page===null ? '.manuscript-file-tab' : '.file-entry');
  }
  function retry() {
    pile?.remove();
    pile = null;
    retryBatch = true;
    sync();
    phase(stablePhase());
    say('원고 삽화를 불러오지 못했습니다. 호출벨을 다시 눌러 주십시오.');
  }
  function openBook(id, button, restore = false) {
    if (reader || reviewing || loading || !button || button.disabled) return;
    const work = works.get(id);
    const fromTray = state().trayOpen;
    const fromFile = !fromTray && state().filePage !== null;
    const wasAdopted = state().adoptedManuscripts.includes(id);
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

    const returnTarget = fromTray ? '[data-tray-work="'+id+'"]' : fromFile ? '[data-file-work="'+id+'"]' : '[data-manuscript="'+id+'"]';
    async function stamp(replace) {
      if (loading || reader !== overlay) return;
      loading = true;
      lock(true);
      try {
        if (!await adopt(id,replace)) return;
        phase('manuscript-stamping');
        if (replace) desk.querySelector('[data-filed="'+replace+'"]')?.remove();
        sync();
        await station.file(overlay, work);
        dismiss();
        say(work.title.ko+' 원고를 채택했습니다.');
      } finally {
        loading = false;
        lock(false);
        sync();
        focus(reader ? '.adoption-stamp' : fromFile ? returnTarget
          : pile?.querySelector(':enabled') ? '.manuscript-cover:enabled' : '.manuscript-file-tab');
      }
    }
    if (wasAdopted) {
      find('.book-text').insertAdjacentHTML('beforeend','<span class="adoption-imprint book-imprint signed" lang="zh-Hant">採用</span>');
      if (fromTray && !state().finalManuscripts) {
        const undo = document.createElement('button');
        undo.type = 'button';
        undo.className = 'tray-undo book-undo';
        undo.textContent = '채택 취소';
        undo.onclick = () => changeSelection(id);
        find('.book-text').append(undo);
      }
    } else {
      station.prepare(overlay, () => {
        if (loading || overlay.querySelector('.manuscript-exchange')) return;
        if (state().adoptedManuscripts.length===4) {
          chooseReplacement(overlay,state().adoptedManuscripts,work,stamp,()=>focus('.adoption-stamp'));
        } else stamp();
      });
    }
    const from = button.getBoundingClientRect();
    desk.append(overlay);
    reader = overlay;
    if (!restore) remember(id);
    sync();
    if (!restore) {
      cue('assignmentUnfold');
      if (!reduced()) {
        const book = find('.manuscript-book');
        const to = book.getBoundingClientRect();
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
      file.render();
      sync();
      phase(stablePhase());
    }
    find('.book-close').onclick = () => {
      if (loading) return;
      remember(null);
      dismiss();
      cue('editorialPage');
      focus(returnTarget);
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
      card.disabled = state().vacatedSlots.includes(id);
      row.append(card);
    }
    row.onclick = event => {
      const button = event.target.closest('.manuscript-cover');
      if (button && !row.inert) openBook(button.dataset.manuscript,button);
    };
    desk.append(row);
    pile = row;
    return row;
  }
  async function collectPrevious(row) {
    if (!row) return;
    const tab = file.tab.getBoundingClientRect();
    const cards = [...row.children].filter(card => !card.disabled);
    if (cards.length) cue('editorialPage');
    await Promise.all(cards.map((card,index) => {
      const box=card.getBoundingClientRect();
      const dx=tab.left+tab.width/2-box.left-box.width/2, dy=tab.top+tab.height/2-box.top-box.height/2;
      return clock.play(card.animate(reduced() ? [{opacity:1},{opacity:0}] :
        [{transform:'none',opacity:1},{transform:'translate('+dx+'px,'+dy+'px) scale(.2)',opacity:0}],
        {duration:reduced()?65:350,delay:reduced()?0:index*35,easing:'ease-in',fill:'forwards'}));
    }));
    row.remove();
  }
  async function ring() {
    if (loading || bell.hidden || bell.disabled || reader || reviewing) return;
    loading = true;
    lock(true);
    phase('manuscripts-delivering');
    const previous=pile;
    try {
      const ids = retryBatch && state().manuscripts ? state().manuscripts : await reserve();
      if (!ids) return;
      cue('editorialBell');
      const cap = desk.querySelector('[data-editorial-prop="PROP-R03-BELL-BUTTON"]');
      const press = clock.play(cap.animate([{transform:'scale(1)'},{transform:'scale(.90)',offset:.36},{transform:'scale(1)'}],
        {duration:reduced() ? 40 : 180}));
      await collectPrevious(previous);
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
      retryBatch = false;
      cue('paperAlign');
      phase(stablePhase());
      say(state().deliveredManuscripts.length===works.size ? notice.textContent : '새로운 원고가 도착했습니다.');
    } catch {
      retry();
    } finally {
      loading = false;
      lock(false);
      sync();
      focus(pile ? '.manuscript-spread' : '.manuscript-bell');
    }
  }
  function bind(surface) {
    desk = surface;
    publication = publicationDesk(desk,{state,advance:advanceBundle,exit:exitWithBundle,clock,reduced,cue,phase,lock,focus});
    station = adoptionStation(desk, {clock, reduced, cue});
    for (const id of state().adoptedManuscripts) station.shelve(works.get(id));
    pile = reader = null;
    reviewing = retryBatch = loading = false;
    file=manuscriptFile(desk,{state,turn,openWork:openBook,onClose:()=>turn(null)});
    proof=representativeProof(desk,{state,clock,reduced,cue,
      preview:(id,option)=>!loading && editProof('preview-proof',id,option),
      confirm:(id,option)=>changeProof('confirm-proof',id,option),back:id=>changeProof('leave-proof',id)});
    tray=editorialTray(desk,{state,select,complete:finishEditing,edit:id=>changeProof('open-proof',id),open:showTray,close:closeTray,read:openBook,
      withdraw:id=>changeSelection(id),finish:ids=>changeSelection(null,ids),clock,reduced,focus,cue});
    if (state().trayOpen) tray.render();
    notice=document.createElement('p');
    notice.className='manuscript-exhausted';
    notice.textContent='모든 원고가 도착했습니다. 열람 원고 파일에서 이전 원고를 다시 확인할 수 있습니다.';
    desk.append(notice);
    const prop = desk.querySelector('[data-editorial-prop="PROP-R03-BELL"]');
    bell = document.createElement('button');
    bell.type = 'button';
    bell.className = 'commission-hit manuscript-bell';
    bell.ariaLabel = bell.title = '호출벨로 원고 세 편 요청하기';
    bell.style.cssText = prop.style.cssText;
    bell.onclick = ring;
    desk.append(bell);
    if (state().manuscripts) {
      const row = layout(state().manuscripts);
      file.render();
      const id=state().openedManuscript;
      if (id) {
        const selector=state().trayOpen ? '[data-tray-work="'+id+'"]' : state().filePage !== null ? '[data-file-work="'+id+'"]' : '[data-manuscript="'+id+'"]';
        openBook(id,desk.querySelector(selector),true);
      }
      Promise.all(Array.from(row.querySelectorAll('img'), img => img.decode())).catch(() => {
        if (row.isConnected && pile === row && !reader && !state().trayOpen) retry();
      });
    }
    sync();
    phase(stablePhase());
    if (state().issueResult) {
      publication.show();
    } else if (state().editingId) {
      proof.show(state().editingId);
      focus(state().previewOption ? '.rep-option[aria-pressed="true"]' : '.rep-option');
    } else if (state().trayOpen && !reader) focus('[data-tray-work]');
  }
  return {bind, review, stablePhase, refreshProof:()=>proof?.renderChoice()};
}

import { preload } from './art.js';
import { mountExhibitionBrowsing } from './exhibition-browsing.js';
import { exhibitionManagement } from './exhibition-management.js';
import { exhibitionFinale } from './exhibition-finale.js';
import { openDoor } from './printing-house.js';
import { currentGame, exhibitionProgressPrefix, exhibitionVisitKey } from './progress-reset.js';
import { typeDialogue } from './timing.js';

const firstLines = [
  '한 세기 전, 수많은 이야기가 서로 다른 언어와 국경을 건너 『신청년』에 모였습니다.',
  '그리고 오늘, 당신이 선택한 이야기들도 하나의 특별호가 되었습니다.',
];
const closingLines = {
  populated: ['같은 기록에서 출발한 다른 편집자들은 어떤 세계를 발견했을까요?', '이제 그들의 이야기를 만나보십시오.'],
  ready: ['아직 전시되지 않은 이야기들이 있습니다. 이제 당신이 만든 특별호를 만나보십시오.'],
  unavailable: ['이제 당신이 만든 특별호를 만나보십시오.'],
};
const finalLineHold = 2650;
const art = '/xinqingnian/assets/art/room05/approved/';
const settledModes = ['private', 'published', 'unconfirmed'];
const guestVisit = 'guest';

function activeVisit(id) {
  try {
    if (id === undefined) return sessionStorage.getItem(exhibitionVisitKey);
    if (id) sessionStorage.setItem(exhibitionVisitKey, id);
    else sessionStorage.removeItem(exhibitionVisitKey);
  } catch { /* A tab can still finish the visit without session storage. */ }
}

function registrationMarkup() {
  return `<section class="exhibition-entry__paper" role="dialog" aria-labelledby="exhibition-register-title"
                  aria-describedby="exhibition-duties">
    <div class="exhibition-entry__paper-copy">
      <header>
        <p lang="zh-Hant">新青年 記錄館</p>
        <h2 id="exhibition-register-title" lang="zh-Hant" tabindex="-1">展示登錄書</h2>
        <p lang="en">EXHIBITION REGISTRATION</p>
      </header>
      <dl><div><dt>특별호 제목</dt><dd data-publication-title></dd></div>
          <div><dt>편집자</dt><dd data-publication-editor></dd></div></dl>
      <div id="exhibition-duties">
        <p>당신이 발견하고 선택한 이야기를 다른 편집자들에게도 소개하시겠습니까?</p>
        <p>공동 전시를 선택하면 특별호 지면과 지면에 표시된 편집자 정보를 전시 링크를 아는 누구나 열람할 수 있습니다. 이후 전시를 철회할 수 있습니다.</p>
      </div>
      <div class="exhibition-entry__choices">
        <button type="button" data-register-public>공동 전시하기</button>
        <button type="button" data-register-private>개인 소장하기</button>
      </div>
      <p class="exhibition-entry__registration-note" data-registration-note role="status"></p>
    </div>
    <span class="exhibition-entry__stamp" lang="zh-Hant" hidden>登錄</span>
  </section>`;
}

export function exhibitionEntry({ stage, scene, settings, speed, clock, sound, reduced,
  lock, setScreen, fade, paintArchive, say, readHandoff, publish, catalog, service, archiveEnding }) {
  let current;
  const memory = new Map();
  const finale = archiveEnding && exhibitionFinale({ scene, settings, clock, sound, reduced, speed, focus,
    say, lock, setScreen, archiveEnding });

  function read(id) {
    if (memory.has(id)) return memory.get(id);
    try {
      const saved = JSON.parse(localStorage.getItem(exhibitionProgressPrefix + id));
      if (saved?.phase === 'intro' && Number.isInteger(saved.line)
          && saved.line >= 0 && saved.line < 4) return saved;
      if (saved?.phase === 'registration') return saved;
      if (saved?.phase === 'wall' && settledModes.includes(saved.mode)) return saved;
    } catch { /* Recover from the first line if the checkpoint is unreadable. */ }
    return { phase: 'intro', line: 0 };
  }

  function save(record) {
    const { id } = current.handoff.publication;
    if (!currentGame()) return false;
    try {
      localStorage.setItem(exhibitionProgressPrefix + id, JSON.stringify(record));
      memory.delete(id);
      return true;
    } catch {
      memory.set(id, record);
      return false;
    }
  }

  function focus(node) {
    if (!settings.open && !scene.inert) node?.focus({ preventScroll: true });
  }

  function effect(name) {
    if (!settings.open) sound.effect(name, () => !settings.open && stage.dataset.screen === 'exhibition');
  }

  function animate(element, frames, duration) {
    if (reduced()) return Promise.resolve();
    return clock.play(element.animate(frames, { duration, easing: 'ease-in-out' }));
  }

  function phase(name) {
    current.root.dataset.phase = name;
  }

  function editionMode(visit, mode) {
    visit.root.dataset.mode = mode;
    visit.edition.textContent = { private: '개인 소장본', published: '공동 전시본', unconfirmed: '내 특별호' }[mode];
  }

  function verifiedOwner(visit, record) {
    if (current !== visit || !currentGame()) return;
    if (record.publicationId === visit.handoff.publication.id && ['published','withdrawn','hidden'].includes(record.status)) {
      visit.owned = true;
      const mode = record.status === 'published' ? 'published' : 'private';
      editionMode(visit, mode);
      save({ phase: 'wall', mode, owned: true });
      visit.browsing.setWarning('');
    } else if (visit.owned && ['lost','unavailable','unconfirmed'].includes(record.status)) editionMode(visit, 'unconfirmed');
  }

  function showLine(index) {
    const visit = current;
    const button = visit.root.querySelector('.exhibition-entry__continue');
    const text = visit.lines[index];
    const speech = button.querySelector('.speech');
    const arrow = button.querySelector('.dialogue-arrow');
    const lastLine = index + 1 === visit.lines.length;
    let complete = false;
    speech.textContent = '';
    arrow.hidden = true;
    button.setAttribute('aria-label', '입장 내레이션 계속');
    const finishIntro = () => {
      if (current !== visit || visit.root.dataset.phase !== 'intro') return;
      visit.finishIntro?.();
      button.onclick = null;
      button.parentElement.hidden = true;
      save({ phase: 'registration' });
      void showRegistration();
    };
    const reveal = () => {
      if (complete) return;
      visit.stopTyping?.();
      complete = true;
      speech.textContent = text;
      arrow.hidden = false;
      say(text);
      if (lastLine) visit.finishIntro = clock.after(finalLineHold, finishIntro);
    };
    button.onclick = () => {
      if (settings.open || performance.now() - visit.lastAdvance < 150) return;
      visit.lastAdvance = performance.now();
      if (!complete) return reveal();
      if (lastLine) finishIntro();
      else {
        save({ phase: 'intro', line: index + 1, branch: visit.branch });
        showLine(index + 1);
      }
    };
    visit.reveal = reveal;
    visit.stopTyping = typeDialogue(text, speech, { clock, delay: speed, key: () => effect('type'), finish: reveal });
    button.parentElement.hidden = false;
    phase('intro');
    focus(button);
  }

  async function showRegistration(uncertain = false, restored = false) {
    const visit = current;
    visit.root.insertAdjacentHTML('beforeend', registrationMarkup());
    const paper = visit.root.querySelector('.exhibition-entry__paper');
    const pub = visit.handoff.publication;
    const title = paper.querySelector('#exhibition-register-title');
    const publicButton = paper.querySelector('[data-register-public]');
    const privateButton = paper.querySelector('[data-register-private]');
    const note = paper.querySelector('[data-registration-note]');
    const stamp = paper.querySelector('.exhibition-entry__stamp');
    paper.querySelector('[data-publication-title]').textContent = pub.title;
    paper.querySelector('[data-publication-editor]').textContent = pub.byline?.trim() || '익명의 편집자';
    let pending = true;
    function updateChoices() {
      publicButton.disabled = pending || uncertain;
      privateButton.disabled = pending;
      privateButton.textContent = uncertain ? '내 특별호 관람하기' : '개인 소장하기';
    }
    function reportUnknown() {
      uncertain = true;
      note.textContent = '공동 전시 요청의 결과를 확인하지 못했습니다. 내 특별호는 계속 관람할 수 있습니다.';
    }
    async function completeRegistration() {
      const saved = save({ phase: 'wall', mode: 'published', ...(!publish && { owned: true }) });
      visit.owned = !publish;
      await clock.wait(0);
      if (current !== visit || !currentGame()) return;
      note.textContent = '공동 전시 등록이 확인됐습니다.';
      stamp.hidden = false;
      effect('stamp');
      await animate(stamp, [{ opacity: 0, transform: 'rotate(-9deg) scale(1.32)' },
        { opacity: 1, transform: 'rotate(-9deg) scale(1)' }], 600);
      if (reduced()) await clock.wait(500);
      await settle('published', paper, saved);
    }
    if (uncertain) reportUnknown();
    updateChoices();
    phase('registration');
    if (!restored) {
      effect('paper');
      await animate(paper, [{ opacity: 0, transform: 'translateY(3%) scale(.985)' }, { opacity: 1 }], 600);
    }
    pending = false;
    updateChoices();
    focus(title);

    privateButton.onclick = () => {
      if (pending || settings.open) return;
      pending = true;
      updateChoices();
      const mode = uncertain ? 'unconfirmed' : 'private';
      if (uncertain && service && !publish) visit.owned = true;
      const saved = save({ phase: 'wall', mode, ...(visit.owned && { owned: true }) });
      void settle(mode, paper, saved);
    };

    publicButton.onclick = async () => {
      if (pending || uncertain || settings.open) return;
      pending = true;
      updateChoices();
      if (!publish && !await service?.configured()) {
        pending = false;
        updateChoices();
        note.textContent = '공동 전시 연결을 준비 중입니다. 지금은 개인 소장을 선택할 수 있습니다.';
        return;
      }
      if (current !== visit) return;
      const requestId = crypto.randomUUID();
      if (!save({ phase: 'registration', uncertain: true, requestId })) {
        pending = false;
        updateChoices();
        note.textContent = '전시 요청 상태를 이 브라우저에 저장할 수 없습니다. 개인 소장을 선택해 주세요.';
        return;
      }
      pending = true;
      updateChoices();
      note.textContent = '공동 전시 등록을 확인하고 있습니다.';
      const signal = AbortSignal.any([visit.controller.signal, AbortSignal.timeout(8000)]);
      let result;
      try {
        result = await Promise.race([
          (publish ?? service.register)(pub, { signal, requestId }),
          new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })),
        ]);
      } catch { /* A missing response may follow a completed write. */ }
      if (!currentGame() || current !== visit) return;
      if (result?.status === 'published' && result.publicationId === pub.id) {
        await completeRegistration();
        return;
      }
      if (result?.status === 'rejected') {
        save({ phase: 'registration' });
        note.textContent = result.code === 'edition' ? '공개용 지면을 확인하지 못했습니다. 개인 소장으로 계속할 수 있습니다.'
          : ['PT429', '429', 'over_request_rate_limit'].includes(result.code) ? '등록 요청이 많습니다. 잠시 뒤 다시 시도해 주세요.'
          : '공동 전시에 등록하지 못했습니다. 다시 시도하거나 개인 소장을 선택할 수 있습니다.';
      } else reportUnknown();
      pending = false;
      updateChoices();
      if (!settings.open) focus(uncertain ? privateButton : publicButton);
    };
    if (uncertain && service && !publish) {
      const signal = AbortSignal.any([visit.controller.signal, AbortSignal.timeout(8000)]);
      const result = await service.status(pub.id, { known: true, signal });
      if (current === visit && !pending && result.status === 'published' && result.publicationId === pub.id) {
        pending = true;
        updateChoices();
        await completeRegistration();
      }
    }
  }

  async function settle(mode, paper, saved = true) {
    const visit = current;
    const moving = Boolean(paper && !reduced());
    phase('settling');
    lock(true);
    if (paper) {
      await animate(paper, [{ opacity: 1 }, { opacity: 0 }], 260);
      paper.remove();
    }
    const { wall, own, ready } = visit.browsing.hangOwn();
    const page = own.querySelector('.exhibition-wall__page');
    const caption = own.querySelector('.exhibition-wall__caption');
    if (moving) {
      page.style.visibility = 'hidden';
      caption.style.visibility = 'hidden';
      wall.style.transformOrigin = '46.09375% 48%';
      await animate(wall, [{ transform: 'scale(1)' }, { transform: 'scale(1.72)' }], 700);
      wall.style.transform = 'scale(1.72)';
    }
    await ready;
    if (moving) {
      page.style.visibility = 'visible';
      effect('paperAlign');
      await animate(page, [{ opacity: 0, transform: 'translateY(7%)' }, { opacity: 1, transform: 'none' }], 1200);
      caption.style.visibility = 'visible';
      await animate(caption, [{ opacity: 0 }, { opacity: 1 }], 260);
      await animate(wall, [{ transform: 'scale(1.72)' }, { transform: 'scale(1)' }], 800);
      wall.style.transform = '';
    }
    editionMode(visit, mode);
    phase('wall');
    const warning = !saved ? '이 브라우저에 전시 선택을 저장하지 못했습니다. 새로고침하면 다시 선택해야 할 수 있습니다.'
      : mode === 'unconfirmed' ? '공동 전시 상태를 확인하지 못했습니다.' : '';
    lock(false);
    visit.browsing.showControls(warning);
  }

  function enter(handoff, restoring = false) {
    if (!handoff?.room05Unlocked || !handoff.published || !handoff.acquiredAt || !handoff.publication?.id) return false;
    return enterVisit(handoff, restoring);
  }

  async function enterVisit(handoff, restoring = false) {
    if (current || stage.dataset.busy === 'true') return false;
    const visit = { handoff, lastAdvance: -Infinity, controller: new AbortController() };
    current = visit;
    const id = handoff?.publication.id;
    activeVisit(id ?? guestVisit);
    const record = id && read(id);
    visit.owned = Boolean(record?.owned || (record?.mode === 'published' && service && !publish) || record?.mode === 'unconfirmed');
    lock(true);
    if (!restoring) {
      const door = scene.querySelector('[data-door="05"]');
      const light = door?.querySelector('.door-light');
      const load = handoff ? preload(art + 'exhibition-background.png', art + 'registration-paper.png')
        : preload(art + 'exhibition-background.png');
      effectAtDoor('knob');
      sound.mix(0, 0);
      await clock.wait(reduced() ? 0 : 100);
      effectAtDoor('creak');
      if (door && !reduced()) await Promise.all([
        openDoor(door, scene, clock, 420),
        light && animate(light, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.55)' }], 420),
      ]);
      await Promise.all([load, fade(0, 1, reduced() ? 110 : 880)]);
    }
    const root = document.createElement('section');
    root.className = 'exhibition-entry';
    root.setAttribute('aria-label', 'ROOM 05 전시관');
    root.innerHTML = `<div class="exhibition-entry__wall"></div>
      <div class="dialogue exhibition-entry__dialogue" hidden><button type="button" class="conversation exhibition-entry__continue">
        <span class="speech"></span><span class="dialogue-arrow" aria-hidden="true" hidden></span></button></div>
      <div class="exhibition-entry__controls" hidden>
        <nav class="exhibition-browsing__pages" aria-label="전시벽 페이지">
          <button type="button" data-exhibition-page="previous" aria-label="이전 전시 페이지"></button>
          <button type="button" data-exhibition-page="next" aria-label="다음 전시 페이지"></button>
        </nav>
        <p class="exhibition-browsing__note" role="status" hidden></p>
        <div class="exhibition-entry__footer"><button type="button" data-exhibition-exit>관람 마치기</button>
          <span data-exhibition-edition></span></div>
      </div>
      <p class="exhibition-entry__status" role="status" hidden></p><div class="exhibition-entry__viewer" hidden></div>`;
    Object.assign(visit, { root, edition: root.querySelector('[data-exhibition-edition]') });
    root.querySelector('[data-exhibition-exit]').onclick = () => finishVisit();
    setScreen('exhibition');
    scene.replaceChildren(root);
    phase('arrival');
    visit.browsing = mountExhibitionBrowsing({
      root, handoff, catalog: catalog ?? service?.catalog, focus, reduced, animate, effect, say,
      manage: handoff && service && (signal => exhibitionManagement({ service, publication: handoff.publication, signal,
        known: () => visit.owned, onState: status => verifiedOwner(visit, status) })),
      available: () => current === visit && !settings.open && stage.dataset.busy !== 'true',
    });
    sound.chapter(1);
    syncSound();
    if (!restoring) {
      await fade(1, 0, reduced() ? 140 : 740);
      await clock.wait(reduced() ? 80 : 360);
    }
    lock(false);
    if (!handoff) {
      visit.root.dataset.mode = 'guest';
      visit.edition.textContent = '공개 특별호 관람';
      phase('wall');
      visit.browsing.showControls();
    } else if (record.phase === 'wall') {
      const check = visit.owned && !publish && await service?.configured();
      await settle(check ? 'unconfirmed' : record.mode, null, !memory.has(id));
      if (check) {
        const signal = AbortSignal.any([visit.controller.signal, AbortSignal.timeout(8000)]);
        void service.status(id, { known: true, signal }).then(status => verifiedOwner(visit, status));
      }
      const progress = finale?.read(id);
      if (progress && progress.phase !== 'done' && (restoring || !archiveEnding.completed())) void finishVisit(progress);
    }
    else if (record.phase === 'registration') await showRegistration(record.uncertain, true);
    else {
      const listing = visit.browsing.listing();
      visit.branch = Object.hasOwn(closingLines, record.branch) ? record.branch
        : record.line === 0 && listing !== 'loading' ? listing : 'unavailable';
      visit.lines = [...firstLines, ...closingLines[visit.branch]];
      const line = Math.min(record.line, visit.lines.length - 1);
      showLine(line);
    }
    return true;
  }

  function effectAtDoor(name) {
    if (!settings.open) sound.effect(name, () => !settings.open && stage.dataset.screen === 'archive');
  }

  async function restore() {
    const id = activeVisit();
    if (!id) return false;
    if (id === guestVisit) return enterVisit(null, true);
    const handoff = await readHandoff().catch(() => null);
    if (handoff?.publication?.id === id) return enter(handoff, true);
    activeVisit(null);
    return false;
  }

  async function finishVisit(progress) {
    const visit = current;
    if (!visit || visit.root.dataset.phase !== 'wall' || settings.open || stage.dataset.busy === 'true') return;
    if (!visit.handoff || !finale || (!progress && archiveEnding.completed())) { await leave(); return; }
    const recovery = progress ?? finale.read(visit.handoff.publication.id);
    phase('ending');
    visit.browsing.pauseForFinale();
    await finale.start({ id: visit.handoff.publication.id, root: visit.root, listing: visit.browsing.listing(),
      progress: recovery?.phase !== 'done' ? recovery : null,
      onFacade: () => { visit.controller.abort(); visit.browsing.stop(); },
      onClose: () => { current = undefined; activeVisit(null); },
      onBack: () => { setScreen('exhibition'); phase('wall'); syncSound(); visit.browsing.resumeAfterFinale(); },
    });
  }

  async function leave() {
    if (!current || stage.dataset.busy === 'true') return;
    lock(true);
    current.stopTyping?.();
    current.finishIntro?.();
    current.controller.abort();
    current.browsing.stop();
    current = undefined;
    activeVisit(null);
    sound.mix(0, 0);
    await fade(0, 1, reduced() ? 110 : 270);
    paintArchive();
    sound.effect('shut');
    sound.mix(.55, 0);
    await fade(1, 0, reduced() ? 130 : 330);
    lock(false);
    focus(scene.querySelector('[data-door="05"]'));
  }

  function syncSound() {
    if (stage.dataset.screen === 'exhibition') sound.mix(settings.open ? 0 : .46, settings.open ? 0 : .13);
    else if (stage.dataset.screen === 'exhibition-ending') finale?.syncMusic();
  }

  function settingsClosed(previousFocus) {
    if (stage.dataset.screen === 'exhibition-ending') { finale?.settingsClosed(); return; }
    if (!current || stage.dataset.screen !== 'exhibition') return;
    syncSound();
    const name = current.root.dataset.phase;
    if (name === 'intro' && !speed()) current.reveal?.();
    if (name === 'wall' || name === 'inspection') current.browsing.refocus(previousFocus);
    else {
      const target = { intro: '.exhibition-entry__continue', registration: '#exhibition-register-title' }[name];
      if (target) focus(current.root.querySelector(target));
    }
  }

  return { enter, enterGuest: () => enterVisit(null), restore, leave, syncSound, settingsClosed };
}

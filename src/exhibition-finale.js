import { currentGame, exhibitionEndingPrefix } from './progress-reset.js';
import { typeDialogue } from './timing.js';

const durations = [6000, 9000, 7000];
const closeReadingTime = 2600;
const musicLevels = [.46, .54, .65];
const perspective = ['scale(1)', 'scale(1.035)', 'scale(1.016)', 'scale(1)'];

export function exhibitionVerses(listing) {
  return [
    '한 세기 전, 누군가가 발견한 이야기가\n낯선 언어를 건너 『신청년』에 도착했습니다.',
    '그리고 오늘,\n당신은 그 이야기들 가운데 네 편을 골랐습니다.\n' +
      (listing === 'populated' ? '다른 누군가는 또 다른 이야기를 골랐습니다.' : '당신의 특별호에 그 선택이 담겼습니다.'),
    '언어의 장벽이 점차 낮아지는 시대.\n우리는 어떤 이야기를 발견하고,\n누구에게, 어떤 의미를 전하고 싶은 것일까요?',
  ];
}

const listings = ['populated', 'ready', 'unavailable'];

export function exhibitionFinale({ scene, settings, clock, sound, reduced, speed, focus, say, lock,
  setScreen, archiveEnding }) {
  let playback;
  const memory = new Map();

  function read(id) {
    if (memory.has(id)) return memory.get(id);
    try {
      const value = JSON.parse(localStorage.getItem(exhibitionEndingPrefix + id));
      if (!value || !listings.includes(value.listing)) return null;
      if (['returning', 'card', 'done'].includes(value.phase)) return value;
      if (value.phase === 'verses' && durations[value.index]) return value;
    } catch { /* An unreadable checkpoint can be restarted from the gallery. */ }
    return null;
  }

  function save(visit, phase, index) {
    if (!currentGame()) return false;
    const progress = { phase, listing: visit.listing, ...(index === undefined ? {} : { index }) };
    try {
      localStorage.setItem(exhibitionEndingPrefix + visit.id, JSON.stringify(progress));
      memory.delete(visit.id);
      return true;
    } catch {
      memory.set(visit.id, progress);
      return false;
    }
  }

  function syncMusic() {
    if (playback) sound.mix(settings.open ? 0 : playback.level, 0);
  }

  function settingsClosed() {
    if (!playback) return;
    syncMusic();
    if (!speed()) playback.reveal?.();
    focus(playback.target);
  }

  function showVerse(visit, index) {
    save(visit, 'verses', index);
    visit.level = musicLevels[index];
    syncMusic();
    const { sequence, caption, arrow, advance } = visit;
    sequence.dataset.beat = String(index + 1);
    caption.textContent = '';
    arrow.hidden = true;
    visit.target = advance;
    const text = exhibitionVerses(visit.listing)[index];
    const wall = visit.root.querySelector('.exhibition-entry__wall');
    let camera;
    if (!reduced()) {
      camera = wall.animate([{ transform: perspective[index] }, { transform: perspective[index + 1] }],
        { duration: durations[index], easing: 'ease-in-out', fill: 'both' });
      void clock.play(camera);
    }

    let elapsed = false;
    let readable = false;
    let typed = false;
    let proceeded = false;
    let stopReading;
    let stopTyping;
    const advanceReady = () => { if (elapsed && readable) next(); };
    const stopDuration = clock.after(durations[index], () => { elapsed = true; advanceReady(); });

    function next() {
      if (proceeded || playback !== visit) return;
      proceeded = true;
      stopDuration();
      stopReading?.();
      stopTyping?.();
      camera?.cancel();
      visit.reveal = undefined;
      if (index + 1 === durations.length) void returnFacade(visit);
      else showVerse(visit, index + 1);
    }

    function reveal() {
      if (typed) return;
      typed = true;
      stopTyping?.();
      caption.textContent = text;
      arrow.hidden = false;
      say(text);
      stopReading = clock.after(1800, () => { readable = true; advanceReady(); });
    }

    visit.reveal = reveal;
    advance.onclick = () => {
      if (settings.open || performance.now() - visit.lastPress < 165) return;
      visit.lastPress = performance.now();
      if (typed) next();
      else reveal();
    };
    stopTyping = typeDialogue(text, caption, { clock, delay: speed, key: () => {}, finish: reveal });
    focus(advance);
  }

  function clear(visit) {
    visit.onClose();
    playback = undefined;
  }

  function showCard(visit) {
    save(visit, 'card');
    setScreen('exhibition-ending');
    const doors = scene.querySelector('.doors');
    doors.inert = true;
    const card = document.createElement('section');
    card.className = 'exhibition-ending__card';
    card.setAttribute('aria-labelledby', 'exhibition-ending-title');
    card.innerHTML = `<p class="exhibition-ending__game"><span lang="zh-Hant">新青年 事件簿</span> : 사상의 흔적</p>
      <h1 id="exhibition-ending-title" tabindex="-1">번역 그 너머</h1>
      <p class="exhibition-ending__question">AI 시대, 우리는 무엇을 어떻게 전할 것인가?</p>
      <button type="button" class="entrance" disabled>기록관으로 돌아가기</button>`;
    scene.append(card);
    const close = card.querySelector('button');
    visit.level = .42;
    visit.target = card.querySelector('h1');
    visit.reveal = undefined;
    lock(false);
    syncMusic();
    focus(visit.target);
    say('번역 그 너머. AI 시대, 우리는 무엇을 어떻게 전할 것인가?');
    if (!reduced()) void clock.play(card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 560 }));
    clock.after(closeReadingTime, () => { close.disabled = false; });

    close.onclick = () => {
      if (settings.open || playback !== visit) return;
      save(visit, 'done');
      doors.inert = false;
      card.remove();
      clear(visit);
      setScreen('archive');
      sound.mix(.55, 0);
      focus(doors.querySelector('[data-door="05"]'));
    };
  }

  async function returnFacade(visit) {
    save(visit, 'returning');
    lock(true);
    if (visit.sequence) visit.sequence.hidden = true;
    visit.level = .46;
    const revealed = await archiveEnding.reveal(visit.id);
    if (revealed) {
      visit.onFacade();
      showCard(visit);
      return;
    }

    lock(false);
    visit.sequence.hidden = false;
    visit.sequence.dataset.beat = 'retry';
    visit.caption.textContent = '기록관 복귀를 저장하지 못했습니다. 다시 시도하거나 전시를 계속 관람할 수 있습니다.';
    visit.arrow.hidden = true;
    visit.advance.setAttribute('aria-label', '기록관 복귀 다시 시도');
    visit.advance.onclick = () => { void returnFacade(visit); };
    const back = visit.sequence.querySelector('.exhibition-ending__back') ?? document.createElement('button');
    back.className = 'exhibition-ending__back';
    back.type = 'button';
    back.textContent = '전시 계속 관람';
    back.onclick = () => {
      playback = undefined;
      visit.sequence.remove();
      visit.onBack();
    };
    visit.sequence.append(back);
    visit.target = visit.advance;
    focus(visit.target);
    say(visit.caption.textContent);
  }

  async function start({ id, root, listing, progress, onClose, onBack, onFacade }) {
    if (playback) return;
    const visit = { id, root, listing: progress?.listing ?? (listings.includes(listing) ? listing : 'unavailable'),
      onClose, onBack, onFacade, level: .46, lastPress: -Infinity };
    playback = visit;
    setScreen('exhibition-ending');
    if (archiveEnding.completed()) {
      lock(true);
      await archiveEnding.showArchive();
      onFacade();
      showCard(visit);
      return;
    }

    const sequence = document.createElement('section');
    sequence.className = 'exhibition-ending__sequence';
    sequence.setAttribute('aria-label', '전시관 에필로그');
    sequence.innerHTML = `<button type="button" class="conversation" aria-label="에필로그 대사 진행">
      <span class="speech"></span><span class="dialogue-arrow" aria-hidden="true" hidden></span>
    </button>`;
    root.append(sequence);
    Object.assign(visit, { sequence, advance: sequence.querySelector('.conversation'),
      caption: sequence.querySelector('.speech'), arrow: sequence.querySelector('.dialogue-arrow') });
    if (progress?.phase === 'returning' || progress?.phase === 'card') await returnFacade(visit);
    else showVerse(visit, progress?.index ?? 0);
  }

  return { read, start, syncMusic, settingsClosed };
}

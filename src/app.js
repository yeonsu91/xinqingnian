import {epiloguePlayer} from './epilogue.js';
import { archiveReturnIndex, warmArchiveLight } from './archive-lighting.js';
import { archiveReturn } from './archive-return.js';
import { paintExhibitionCutaway, revealExhibitionCutaway } from './archive-exhibition.js';
import { printingHouse, readExhibitionHandoff } from './printing-house.js';
import { exhibitionEntry } from './exhibition-entry.js';
import { createRoom05Service } from './exhibition-supabase.js';
import { editorial } from './editorial.js';
import { investigation } from './investigation.js';
import { artFiles, doors, preload, props } from './art.js';
import { Soundscape } from './audio.js';
import { readSave, writeSave, writeSettings, writeExhibitionReturn } from './save.js';
import { canCloseEvidence, choices, dialogue, evidence, newVisit, updateVisit } from './story.js';
import { SceneClock, typeDialogue } from './timing.js';
import { archiveMarkup, evidenceMarkup, exteriorMarkup, roomMarkup } from './view.js';

import {requestRestart} from './progress-reset.js';

const byId = id => document.getElementById(id);
const stage = byId('stage');
const scene = byId('scene');
const blackout = byId('blackout');
const hud = byId('hud');
const announcer = byId('announcer');
const settings = byId('settings');
const settingsButton = byId('open-settings');
const returnButton = byId('return-archive');
const fullscreenButton = byId('fullscreen');
const quickEntryDialog = byId('quick-entry-dialog');
const quickEntryParagraphs = byId('quick-entry-description').querySelectorAll('p');
const quickEntryCopy = {
  '03': [
    '편집국 먼저 체험하기',
    '기록수사실에서는 번역의 시대적 배경을 살피고,\n『신청년』이 어떤 이야기를 전했는지 알아봅니다.',
    '지금 입장하면 그 이야기를 건너뛰고\n특별호 편집부터 시작합니다.',
  ],
  '05': [
    '전시관 먼저 둘러보기',
    '지금은 다른 편집자들의 공개 특별호를 둘러볼 수 있습니다.',
    '편집국과 인쇄소에서 자신의 특별호를 만든 뒤 돌아오면,\n입장 이야기부터 듣고 자신의 작품을 전시할 수 있습니다.',
  ],
};
const media = matchMedia('(prefers-reduced-motion: reduce)');
const clock = new SceneClock();
const state = readSave();
const sound = new Soundscape(state.settings);
const ease = 'cubic-bezier(0.23, 1, 0.32, 1)';
const returnableScreens = ['interrogation', 'investigation', 'editorial', 'printing', 'exhibition'];

let busy = false;
let opening = false;
let activeLine = '';
let typingCancel;
let activeEvidence;
let activeChoices = false;
let permitVisible = false;
let permitReady = false;
let permitCancel;
let settlingCancel;
let noticeCancel;
let lastAdvance = -Infinity;
let settingsFocus;
let quickEntryDoor;

function find(query) { return scene.querySelector(query); }
function reduced() { return state.settings.reduced || media.matches; }
function visit() { return state.replay ?? state.main; }
function write() { return writeSave(state); }
function say(text) { announcer.textContent = text; }

const roomAssets = [artFiles.room, artFiles.cover, artFiles.report, artFiles.permit,
  props.magazine.image, props.report.image, artFiles.cutaway];
function ensureRoom() { return preload(...roomAssets); }

function opacity(element, from, to, duration) {
  element.style.opacity = to;
  if (!duration) return Promise.resolve();
  return clock.play(element.animate([{ opacity: from }, { opacity: to }], { duration, easing: ease }));
}

function setBusy(value) {
  busy = value;
  scene.inert = value;
  stage.dataset.busy = value;
  returnButton.disabled = value || !returnableScreens.includes(stage.dataset.screen);
}

function setScreen(screen) {
  stage.dataset.screen = screen;
  hud.hidden = screen === 'exterior';
  returnButton.disabled = busy || !returnableScreens.includes(screen);
}

function paintExterior() {
  setScreen('exterior');
  scene.innerHTML = exteriorMarkup();
  preload(artFiles.archive, ...doors.flatMap(door => door.light ? [door.light] : []));
}

function paintArchive(reveal = false, transition) {
  sound.chapter(1);
  setScreen('archive');
  scene.innerHTML = archiveMarkup(state.main.farewell, reveal, state.room02.puzzle.final.report?.epilogue,
    state.archiveReturn, transition, !!roomThree.collectedIssue(), state.printingPublicationId);
  const exhibition = find('.exhibition-opening');
  if (exhibition) void readExhibitionHandoff(state, roomThree.collectedIssue())
    .then(handoff => paintExhibitionCutaway(exhibition, handoff)).catch(() => {});
  ensureRoom();
  roomThree.warm();
}

// A second tab can collect the packet while this one is looking at the facade.
window.addEventListener('storage', event => {
  const archiveVisible = stage.dataset.screen === 'archive' && !busy;
  if (archiveVisible && state.archiveReturn && event.key === 'new-youth-archive:editorial:v1') {
    const door = find('[data-door="04"]');
    if (door && door.disabled === !!roomThree.collectedIssue()) paintArchive();
    return;
  }
  if (event.key !== 'new-youth-archive:v1') return;
  let next;
  try { next = JSON.parse(event.newValue); } catch { return; }
  if (archiveReturnIndex(next?.archiveReturn) <= archiveReturnIndex(state.archiveReturn)) return;
  state.archiveReturn = next.archiveReturn;
  state.printingPublicationId = next.printingPublicationId;
  if (archiveVisible) paintArchive();
});

function resetRoomView() {
  typingCancel?.();
  permitCancel?.();
  settlingCancel?.();
  noticeCancel?.();
  activeLine = '';
  activeEvidence = undefined;
  activeChoices = false;
  permitVisible = false;
  permitReady = false;
}

function paintRoom(isOpening = false) {
  resetRoomView();
  opening = isOpening;
  setScreen('interrogation');
  scene.innerHTML = roomMarkup();
  if (!isOpening) updateRoom();
}

function focus(query) {
  find(query)?.focus({ preventScroll: true });
}

function focusGame() {
  if (stage.dataset.screen !== 'interrogation' || busy) return;
  if (permitVisible && !permitReady) return;
  const close = find('[data-close-evidence]:not([hidden])');
  const options = find('.choices:not([hidden])');
  const target = find('[data-take-permit]:not([hidden])');
  const prop = find('[data-prop-holder]:not([hidden]) button');
  (close ?? options ?? target ?? prop ?? find('.dialogue:not([hidden]) .conversation'))?.focus({ preventScroll: true });
}

function enablePermit() {
  if (!permitVisible) return;
  permitReady = true;
  const target = find('[data-take-permit]');
  target.hidden = false;
  if (state.replay) target.setAttribute('aria-label', '기록 열람 허가증 확인');
  if (!settings.open && !busy) target.focus({ preventScroll: true });
}

function displayPermit() {
  const stamp = find('.permit-stamp');
  if (state.replay || visit().stamped) {
    stamp.hidden = false;
    enablePermit();
    return;
  }
  permitCancel = clock.after(reduced() ? 170 : 430, () => {
    state.main = { ...state.main, stamped: true };
    write();
    stamp.hidden = false;
    sound.effect('stamp');
    if (!reduced()) {
      clock.play(stamp.animate([
        { transform: 'translateY(-18%) rotate(-11deg) scale(1.38)', opacity: 0.27 },
        { transform: 'translateY(0%) rotate(-11deg) scale(1)', opacity: 1 },
      ], { duration: 180, easing: ease }));
    }
    settlingCancel = clock.after(reduced() ? 0 : 180, enablePermit);
  });
}

function syncEvidence(progress) {
  const name = evidence(progress);
  const layer = find('.evidence-layer');
  if (name !== activeEvidence) {
    activeEvidence = name;
    layer.innerHTML = name ? evidenceMarkup(name) : '';
    layer.hidden = !name;
  }
  if (name) {
    const close = find('[data-close-evidence]');
    const ready = canCloseEvidence(progress);
    const newlyReady = ready && close.hidden;
    close.hidden = !ready;
    if (newlyReady && !settings.open && !busy) close.focus({ preventScroll: true });
  }
  const showPermit = progress.step === 'permit';
  if (permitVisible !== showPermit) {
    permitVisible = showPermit;
    permitReady = false;
    find('.permit-layer').hidden = !showPermit;
    if (showPermit) displayPermit();
  }
  find('[data-prop-holder="magazine"]').hidden = progress.step !== 'waitMagazine';
  find('[data-prop-holder="report"]').hidden = progress.step !== 'waitReport';
}

function finishTyping() {
  typingCancel?.();
  send({ type: 'reveal' });
}

function updateRoom() {
  if (opening) return;
  const progress = visit();
  const text = dialogue(progress)?.[progress.line];
  const dialoguePanel = find('.dialogue');
  const conversation = find('.conversation');
  const speech = find('.speech');
  const options = find('.choices');
  const offered = choices(progress);
  const hasChoices = offered.length > 0;
  const key = text ? progress.step + ':' + progress.line : '';
  const newLine = activeLine !== key;
  const closeEvidence = canCloseEvidence(progress);
  if (newLine) {
    typingCancel?.();
    activeLine = key;
    speech.textContent = '';
  }
  syncEvidence(progress);
  dialoguePanel.hidden = !text;
  conversation.setAttribute('aria-disabled', hasChoices || closeEvidence);
  find('.dialogue-arrow').hidden = !progress.revealed || hasChoices || closeEvidence;
  if (hasChoices !== activeChoices) {
    options.innerHTML = hasChoices ? offered.map((option, index) =>
      `<button type="button" data-choice="${index}" style="--order:${index}">${option}</button>`).join('') : '';
    options.hidden = !hasChoices;
    activeChoices = hasChoices;
  }
  if (text && progress.revealed) {
    speech.textContent = text;
    say('수사관. ' + text);
  } else if (text && newLine) {
    typingCancel = typeDialogue(text, speech, {
      clock,
      delay: () => state.settings.speed,
      key: () => sound.effect('type'),
      finish: finishTyping,
    });
  }
}

function send(action) {
  const previous = visit();
  const next = updateVisit(previous, action);
  if (previous === next) return;
  const replaying = Boolean(state.replay);
  if (replaying) state.replay = next.step === 'done' ? null : next;
  else state.main = next;

  if (next.step === 'done') {
    leaveRoom(!replaying);
    return;
  }
  write();
  updateRoom();
  if (previous.step !== next.step || next.line !== previous.line || next.revealed) focusGame();
}

function advance() {
  if (busy || settings.open || opening || !dialogue(visit())) return;
  if (performance.now() - lastAdvance < 135) return;
  lastAdvance = performance.now();
  if (visit().revealed) send({ type: 'advance' });
  else finishTyping();
}

async function enterArchive() {
  if (busy) return;
  setBusy(true);
  state.entered = true;
  state.screen = 'archive';
  write();
  const short = reduced();
  await opacity(blackout, 0, 1, short ? 95 : 220);
  await clock.wait(short ? 50 : 500);
  paintArchive();
  sound.mix(0.55, 0);
  await opacity(blackout, 1, 0, short ? 115 : 360);
  setBusy(false);
  if (!settings.open) focus('[data-door="01"]');
}

async function enterRoom() {
  if (busy) return;
  setBusy(true);
  if (state.main.farewell && !state.replay) state.replay = newVisit();
  state.screen = 'interrogation';
  write();

  const short = reduced();
  sound.effect('knob');
  sound.mix(0, 0);
  const loading = ensureRoom();
  await opacity(blackout, 0, 1, short ? 105 : 300);
  sound.effect('creak');
  await Promise.all([loading, clock.wait(short ? 450 : 1090)]);
  paintRoom(true);
  const unlit = find('.unlit');
  sound.effect('switch');
  if (!short) sound.effect('buzz');
  const darkness = short ? [] : [
    { opacity: .8, offset: 0 }, { opacity: .62, offset: .18 },
    { opacity: .24, offset: .3 }, { opacity: .48, offset: .4 },
    { opacity: .19, offset: .51 }, { opacity: .37, offset: .59 },
    { opacity: 0, offset: 1 },
  ];
  const reveal = opacity(blackout, 1, 0, short ? 185 : 310);
  if (!reduced() && darkness.length) {
    await clock.play(unlit.animate(darkness, { duration: 1060, easing: 'linear' }));
  }
  await reveal;
  sound.mix(0, 1);
  await clock.wait(short ? 450 : 1000);
  opening = false;
  setBusy(false);
  sound.mix(.69, 1);
  updateRoom();
  focusGame();
}

async function revealCutaway() {
  const first = find('[data-door="01"]');
  const second = find('[data-door="02"]');
  first.dataset.mode = 'opened';
  first.setAttribute('aria-label', '01 취조실, 완료, 재방문 가능');
  const duration = reduced() ? 180 : 550;
  await opacity(first.querySelector('.cutaway'), 0, 1, duration);
  second.dataset.mode = 'lit';
  second.disabled = false;
  second.setAttribute('aria-label', '02 기록 수사실, 입장 가능');
  sound.effect('unlock');
  say('기록 수사실 입장 가능');
}

async function leaveRoom(reveal) {
  if (busy) return;
  setBusy(true);
  state.screen = 'archive';
  write();
  resetRoomView();
  const short = reduced();
  sound.mix(0, 0);
  await opacity(blackout, 0, 1, short ? 120 : 300);
  sound.effect('shut');
  await clock.wait(short ? 95 : 275);
  paintArchive(reveal);
  sound.mix(.55, 0);
  await opacity(blackout, 1, 0, short ? 140 : 365);
  if (reveal) await revealCutaway();
  setBusy(false);
  if (!settings.open) focus(reveal ? '[data-door="02"]' : '[data-door="01"]');
}

const ending=epiloguePlayer({state,scene,settings,clock,sound,write,paintArchive,setScreen,lock:setBusy,
  fade:(from,to,ms)=>opacity(blackout,from,to,ms),reduced});
const roomTwo = investigation({state,scene,stage,clock,sound,settings,reduced,lock:setBusy,
  fade:(from,to,ms)=>opacity(blackout,from,to,ms),setScreen,paintArchive,write,writeAssistance:()=>writeSave(state,true,{protectSnapshot:true}),say,isBusy:()=>busy,ending});
const returnToArchive = archiveReturn({ state, scene, clock, sound, reduced, paintArchive, write,
  fade: (from, to, ms) => opacity(blackout, from, to, ms) });
const roomThree = editorial({ state, stage, scene, clock, sound, settings, reduced, lock: setBusy,
  isBusy: () => busy, setScreen, paintArchive, returnToArchive, fade: (from, to, ms) => opacity(blackout, from, to, ms), say });

const roomFour = printingHouse({
  state, stage, scene, clock, sound, settings, reduced, setScreen, lock:setBusy, write, say,
  collectedIssue:roomThree.collectedIssue, paintArchive, returnToArchive,
  fade:(from,to,ms)=>opacity(blackout,from,to,ms)
});

const roomFive = exhibitionEntry({
  service: createRoom05Service(),
  stage, scene, settings, clock, sound, reduced, lock: setBusy, setScreen, paintArchive, say,
  speed: () => state.settings.speed,
  fade: (from, to, ms) => opacity(blackout, from, to, ms),
  readHandoff: () => readExhibitionHandoff(state, roomThree.collectedIssue()),
  archiveEnding: {
    completed: () => state.archiveReturn === '05',
    async showArchive() {
      await Promise.all([warmArchiveLight('sunset'), preload(artFiles.exhibition)]);
      paintArchive();
    },
    reveal: id => returnToArchive({ room: '05', completed: true,
      commitReturn: transition => Boolean(transition || state.archiveReturn === '05') && writeExhibitionReturn(state, id),
      revealCompletion: () => revealExhibitionCutaway({ scene, clock, sound, reduced }),
    }),
  },
});
stage.addEventListener('room05-entry-request', event => {
  if (stage.dataset.screen !== 'archive' || busy) return;
  event.preventDefault();
  void roomFive.enter(event.detail);
});

function confirmQuickEntry(door) {
  const id = door.dataset.door;
  const [title, first, second] = quickEntryCopy[id];
  quickEntryDoor = id;
  byId('quick-entry-title').textContent = title;
  quickEntryParagraphs[0].textContent = first;
  quickEntryParagraphs[1].textContent = second;
  quickEntryDialog.returnValue = '';
  quickEntryDialog.showModal();
}

quickEntryDialog.addEventListener('close', () => {
  const id = quickEntryDoor;
  quickEntryDoor = undefined;
  if (!id || stage.dataset.screen !== 'archive' || busy) return;
  const door = find('[data-door="' + id + '"]');
  if (quickEntryDialog.returnValue !== 'enter') return door?.focus({preventScroll:true});
  if (id === '03') void roomThree.enter();
  else if (door?.hasAttribute('data-quick-entry')) void roomFive.enterGuest();
  else void roomFour.selectExhibition();
});

function acceptPermit() {
  if (!permitReady || visit().step !== 'permit') return;
  const replaying = Boolean(state.replay);
  sound.effect('paper');
  send({ type: 'takePermit' });
  if (replaying) return;
  const notice = find('.permit-notice');
  notice.hidden = false;
  noticeCancel = clock.after(2500, () => { notice.hidden = true; });
}

scene.addEventListener('click', event => {
  if (busy || settings.open || quickEntryDialog.open) return;
  const button = event.target.closest('button');
  if (button?.disabled) return;
  if (button?.matches('[data-enter]')) enterArchive();
  else if (button?.hasAttribute('data-quick-entry')) confirmQuickEntry(button);
  else if (button?.dataset.door === '01') enterRoom();
  else if (button?.dataset.door === '02') {
    roomTwo.enter();
  } else if (button?.dataset.door === '03' && ['lit','opened'].includes(button.dataset.mode)) roomThree.enter();
  else if (button?.dataset.door === '04' && ['lit','opened'].includes(button.dataset.mode)) roomFour.enter();
  else if (button?.dataset.door === '05' && ['lit','opened'].includes(button.dataset.mode)) roomFour.selectExhibition();
  else if (button?.matches('[data-print-back]')) roomFour.leave();
  else if (stage.dataset.screen === 'editorial') {
    if (button?.matches('[data-editorial-seat]')) roomThree.sit();
    else if (button?.matches('[data-editorial-back]')) roomThree.leave();
    else if (button?.matches('.conversation')) roomThree.advance();
  } else if (button?.dataset.choice !== undefined) {
    sound.effect('select');
    send({ type: 'choose', index: Number(button.dataset.choice) });
  } else if (button?.dataset.prop) {
    sound.effect(button.dataset.prop === 'magazine' ? 'paper' : 'folder');
    send({ type: 'inspect', name: button.dataset.prop });
  } else if (button?.matches('[data-close-evidence]')) {
    sound.effect('putdown');
    send({ type: 'closeEvidence' });
  } else if (button?.matches('[data-take-permit]')) acceptPermit();
  else if (stage.dataset.screen === 'interrogation') advance();
});

function toggleFullscreen() {
  const exiting = Boolean(document.fullscreenElement);
  const request = exiting ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
  return request?.then(() => {
    if (settings.open) settings.close();
  }).catch(() => {
    say(exiting ? '전체 화면을 종료할 수 없습니다.' : '이 브라우저에서 전체 화면을 시작할 수 없습니다.');
  });
}

document.addEventListener('fullscreenchange', () => {
  fullscreenButton.textContent = document.fullscreenElement ? '전체 화면 종료' : '전체 화면으로 전환';
});

function syncSettings() {
  byId('music').value = state.settings.music;
  byId('effects').value = state.settings.effects;
  byId('music-value').value = state.settings.music + '%';
  byId('effects-value').value = state.settings.effects + '%';
  byId('speed').value = state.settings.speed;
  byId('reduced').checked = state.settings.reduced;
  stage.dataset.reduced = reduced();
}

settingsButton.addEventListener('click', () => {
  settingsFocus = document.activeElement;
  ending.suspend();
  clock.pause();
  stage.dataset.paused = 'true';
  settings.showModal();roomFour.syncMedia();
  roomFive.syncSound();
  if (stage.dataset.screen === 'editorial' || stage.dataset.editorialPhase === 'entering') roomThree.roomMix();
  byId('settings-title').focus();
});
const restartDialog = byId('restart-dialog');
byId('ask-restart').addEventListener('click', () => {
  byId('restart-error').textContent = '';
  restartDialog.showModal();
  byId('cancel-restart').focus();
});
byId('cancel-restart').addEventListener('click', () => restartDialog.close());
byId('confirm-restart').addEventListener('click', () => {
  try { requestRestart(state.settings); }
  catch { byId('restart-error').textContent = '기록을 지울 수 없습니다. 브라우저의 저장 권한을 확인한 뒤 다시 시도해 주세요.'; }
});
settings.querySelector('[data-close-settings]').addEventListener('click', () => settings.close());
settings.addEventListener('close', () => {
  stage.dataset.paused = 'false';
  clock.resume();ending.resumeMedia();roomFour.syncMedia();
  if (stage.dataset.screen === 'editorial' || stage.dataset.editorialPhase === 'entering') roomThree.onSettingsClosed();
  if (!opening && stage.dataset.screen === 'interrogation' && !busy && !visit().revealed
      && state.settings.speed === 0 && dialogue(visit())) finishTyping();
  if (stage.dataset.screen === 'interrogation' && !busy) focusGame();
  else if (['exhibition','exhibition-ending'].includes(stage.dataset.screen)) roomFive.settingsClosed(settingsFocus);
  else settingsFocus?.focus({ preventScroll: true });
});

settings.addEventListener('input', event => {
  const { id, value, checked } = event.target;
  if (!Object.hasOwn(state.settings, id)) return;
  state.settings[id] = id === 'reduced' ? checked : Number(value);
  syncSettings();
  sound.update(state.settings);ending.syncVolume();roomFour.syncMedia();
  writeSettings(state);
});
returnButton.addEventListener('click', () => {
  settings.close();
  if (stage.dataset.screen === 'investigation') roomTwo.leave();
  else if (stage.dataset.screen === 'editorial') roomThree.leave();
  else if (stage.dataset.screen === 'printing') roomFour.leave();
  else if (stage.dataset.screen === 'exhibition') roomFive.leave();
  else leaveRoom(false);
});
fullscreenButton.addEventListener('click', toggleFullscreen);
fullscreenButton.disabled = !document.documentElement.requestFullscreen || document.fullscreenEnabled === false;
media.addEventListener('change', syncSettings);

document.addEventListener('pointerdown', () => sound.unlock(), { capture: true });
document.addEventListener('keydown', event => {
  if (restartDialog.open || quickEntryDialog.open) return;
  if (event.isTrusted) sound.unlock();
  if (event.key.toLowerCase() === 'f' && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey
      && !event.target.closest('input, select, textarea')) {
    event.preventDefault();
    toggleFullscreen();
    return;
  }
  if (![' ', 'Enter'].includes(event.key) || settings.open) return;
  if (event.key === ' ' && event.target.closest('.choices:not([hidden])')) {
    event.preventDefault();
    return;
  }
  if (event.repeat) {
    event.preventDefault();
    return;
  }
  if (event.target.closest('button, a, input, select, textarea')) return;
  if (stage.dataset.screen === 'editorial') {
    event.preventDefault();
    roomThree.advance();
  } else if (stage.dataset.screen === 'interrogation') {
    event.preventDefault();
    advance();
  }
});

async function resumeInvestigation(){
  stage.dataset.screen='loading';
  hud.hidden=true;
  scene.textContent='';
  await roomTwo.enter(true);
  if(['investigation','epilogue'].includes(stage.dataset.screen))return;
  const retry=document.createElement('button');
  retry.className='resume-retry';
  retry.textContent='조사 화면 다시 불러오기';
  retry.addEventListener('click',resumeInvestigation,{once:true});
  scene.replaceChildren(retry);retry.focus();
}

syncSettings();
if(state.screen==='epilogue')ending.restore();
else if (state.screen === 'printing') roomFour.enter(true);
else if (state.screen === 'exterior') paintExterior();
else if (state.screen === 'archive') {
  roomFive.restore().then(restored => restored || roomThree.restore()).then(restored => {
    if (restored) return;
    paintArchive();
    sound.mix(.55, 0);
  });
} else if (state.screen === 'investigation') {
  resumeInvestigation();
} else {
  ensureRoom();
  paintRoom();
  sound.mix(.69, 1);
}

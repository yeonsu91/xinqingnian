import {currentGame} from './progress-reset.js';
import { finishIssue } from './issue-result.js';
import { manuscriptDelivery } from './editorial-manuscripts.js';
import { manuscriptState, nextManuscripts } from './editorial-circulation.js';
import { editorialExperiment, experimentState } from './editorial-experiment.js';
import { readerLetters, readerState, readerImages } from './editorial-letters.js';
import { assignment, assignmentImages } from './editorial-assignment.js';
import { nextRoomLit } from './epilogue-state.js';
import { typeDialogue } from './timing.js';
import { editorialArt, editorialDeskMarkup, editorialFront, editorialFrontMarkup } from './editorial-view.js';

const narration = [
  '한 세기 전, 『신청년』의 편집자들은\n수많은 글 가운데 세상에 필요한 이야기를 찾아\n새로운 언어로 독자들에게 전했습니다.',
  '그리고 오늘,\n당신에게도 한 권의 잡지를 만들 기회가 주어졌습니다.',
  '당신이 전하고 싶은 세계를 담아 주십시오.',
];
const deskReady = narration.length;
const seated = deskReady + 1;
const reviewKey = 'new-youth-archive:room03:step02-c-review';
const reviewMode = location.hostname === '127.0.0.1' && location.port === '4273'
  && new URLSearchParams(location.search).has('room03-review');

const checkpointKey = reviewMode ? reviewKey : 'new-youth-archive:editorial:v1';
const statuses = ['sealed', 'reading', 'done'];
const instructions = {
  'desk-ready': '가운데 작업대를 눌러 앉으십시오.',
  'assignment-ready': '책상 위 편집 의뢰서 봉투를 여십시오.',
  'assignment-reading': '의뢰서를 읽은 뒤 오른쪽 위 ×를 눌러 닫으십시오.',
  'inbox-ready': '오른쪽 독자 편지 수신함을 눌러 편지를 펼치십시오.',
  'letters-ready': '편지를 읽고 함께할 독자의 편지에 황동 클립을 끼운 뒤 선택을 확정하십시오.',
  'letter-reading': '편지를 다 읽으면 ×를 눌러 다른 편지를 보십시오.',
  'reader-bundle-review': '보관했던 편지를 살펴본 뒤 ×를 눌러 작업으로 돌아가십시오.',
  'tarantella-ready': '도착한 업무 봉투를 여십시오.',
  'tarantella-instruction': '업무 지시서를 읽고 닫으면 편집안을 비교할 수 있습니다.',
  'tarantella-work': '세 편집안을 비교해 하나를 고른 뒤 확정하십시오.',
  'manuscripts-ready': '책상 위 호출 벨을 눌러 원고를 받으십시오.',
  'manuscripts-spread': '도착한 원고를 눌러 읽으십시오. 호출 벨로 다음 원고를 받을 수 있습니다.',
  'manuscript-file': '열람 원고 파일에서 다시 살펴볼 작품을 고르십시오.',
  'manuscript-reading': '원고를 읽고 특별호에 싣고 싶으면 채택 도장을 찍으십시오.',
  'adopted-tray': '채택한 원고를 살펴보고, 네 편을 골랐으면 수록을 확정하십시오.',
  'manuscripts-finalized': '수록할 네 편 가운데 대표 원고 한 편을 고르십시오.',
  'representative-proof': '대표 원고의 편집안을 비교하고 하나를 확정하십시오.',
  'manuscript-proof': '편집안을 고른 뒤 확정해 지면에 반영하십시오.',
  'issue-editing': '원고별 문안을 살펴보고 편집을 마치면 특별호를 완성하십시오.',
  'issue-result': '완성한 특별호를 살펴보고 인쇄소에 보낼 원고를 묶으십시오.',
  'bundle-ready': '원고 묶음을 집어 들어 인쇄소로 넘기십시오.',
};
function readCheckpoint() {
  try {
    const saved = JSON.parse(localStorage.getItem(checkpointKey));
    if (typeof saved?.inside === 'boolean' && Number.isInteger(saved.beat)
        && saved.beat >= 0 && saved.beat <= seated) {
      const experiment=experimentState(saved.assignment==='done' && saved.letters?.confirmed ? saved.experiment : null);
      const collection = manuscriptState(experiment.status === 'complete' ? saved : {});
      return { ...collection, experiment, inside:saved.inside, beat:saved.beat,
        letters:readerState(saved.assignment==='done' ? saved.letters : null,experiment.status,collection),
        assignment: saved.beat === seated && statuses.includes(saved.assignment) ? saved.assignment : 'sealed' };
    }
  } catch { /* storage unavailable */ }
  return { ...manuscriptState(), experiment:experimentState(null), inside: false, beat: 0, assignment: 'sealed', letters:readerState(null) };
}

export function editorial({ state, stage, scene, clock, sound, settings, reduced, lock, isBusy,
  setScreen, paintArchive, returnToArchive, fade, say }) {
  let checkpoint = readCheckpoint();
  let unsaved = false;
  let deskArt;
  let cancelTyping;
  let cancelAmbience;
  let revealed = false;
  let running = false;
  let ambient = false;
  let lastAdvance = -Infinity;
  const images = new Map();
  const find = selector => scene.querySelector(selector);
  const here = () => stage.dataset.screen === 'editorial';
  const allowed = () => state.main.farewell && nextRoomLit(state.room02.puzzle.final.report?.epilogue);
  function phase(value) {
    stage.dataset.editorialPhase = value;
    const guide = find('.editorial-guide');
    if (!guide) return;
    const adopted = value === 'manuscript-reading' && checkpoint.adoptedManuscripts.includes(checkpoint.openedManuscript);
    const text = adopted ? '원고를 다 읽으면 ×를 눌러 작업대로 돌아가십시오.' : instructions[value] || '';
    if (guide.textContent !== text) guide.textContent = text;
    guide.hidden = !text;
  }
  const canHear = () => running && !settings.open;

  function currentCollection(saved) {
    return unsaved || saved.deliveredManuscripts.length < checkpoint.deliveredManuscripts.length ? checkpoint : saved;
  }

  function commit(beat, inside = true, status = checkpoint.assignment, next = checkpoint.letters, nextExperiment = checkpoint.experiment, changes = {}) {
    if (!currentGame()) return;
    const saved = readCheckpoint();
    const experiment = saved.experiment.status==='complete' ? saved.experiment : nextExperiment;
    const collection = manuscriptState({
      ...currentCollection(saved),
      filePage:checkpoint.filePage, trayOpen:checkpoint.trayOpen, openedManuscript:checkpoint.openedManuscript,
      readManuscripts:[...saved.readManuscripts,...checkpoint.readManuscripts], ...changes
    });
    const letters = readerState({...next, confirmed:saved.letters.confirmed || next.confirmed,
      bundled:saved.letters.bundled || next.bundled,arrived:saved.letters.arrived || next.arrived,
      spread:next.spread || saved.letters.spread,
      read:[...next.read,...saved.letters.read],current:next.current},experiment.status,collection);
    checkpoint = { inside, letters, experiment, ...collection, beat:Math.max(saved.beat,beat),
      assignment: statuses[Math.max(statuses.indexOf(status), statuses.indexOf(saved.assignment))] };
    try { localStorage.setItem(checkpointKey, JSON.stringify(checkpoint)); unsaved=false; }
    catch { unsaved=true; }
  }

  function saveCollection(changes) {
    commit(seated,true,'done',checkpoint.letters,checkpoint.experiment,changes);
  }
  const pendingKey = checkpointKey + ':pending-manuscript';
  // Remember the click in this tab before waiting for another tab's write lock.
  // The expected delivery count and chosen IDs make replay after reload idempotent.
  function perform(intent) {
    if (!currentGame()) return Promise.resolve(false);
    const token = JSON.stringify(intent);
    try { sessionStorage.setItem(pendingKey,token); } catch { /* in-memory play */ }
    const apply = () => {
      const latest=currentCollection(readCheckpoint());
      if (intent.action==='prepare-bundle' || intent.action==='collect-bundle') {
        if (!latest.issueResult) return false;
        if (intent.action==='prepare-bundle') {
          if (latest.bundleStage) return false;
          saveCollection({bundleStage:'ready'});
        } else {
          if (latest.bundleStage!=='ready') return false;
          commit(seated,false,'done',checkpoint.letters,checkpoint.experiment,{bundleStage:'collected'});
        }
        return true;
      }
      if (latest.issueResult) return false;
      if (intent.action === 'finish-issue') {
        const final = latest.finalManuscripts;
        if (!final || latest.representativeId!==intent.lead || !final.every((id,i)=>
          intent.ids?.[i]===id && (latest.confirmedEdits[id] ?? null)===intent.options?.[i])) return false;
        const issueResult = finishIssue(latest);
        if (!issueResult) return false;
        saveCollection({issueResult,editingId:null,previewOption:null});
        return true;
      }
      if (intent.action === 'representative') {
        if (latest.representativeId || !latest.finalManuscripts?.includes(intent.id)) return false;
        saveCollection({representativeId:intent.id,previewOption:null,openedManuscript:null});
        return true;
      }
      const {editingId, representativeId, confirmedEdits} = latest;
      if (intent.action === 'open-proof') {
        if (editingId || !confirmedEdits[representativeId] || !latest.finalManuscripts.includes(intent.id)) return false;
        saveCollection({editingId:intent.id,previewOption:confirmedEdits[intent.id] ?? null});
        return true;
      }
      if (['preview-proof','confirm-proof','leave-proof'].includes(intent.action)) {
        if (!editingId || editingId !== intent.id) return false;
        if (intent.action === 'leave-proof') {
          if (!confirmedEdits[representativeId]) return false;
          saveCollection({editingId:null,previewOption:null});
        } else {
          if (!['A','B','C'].includes(intent.option)) return false;
          if (intent.action === 'preview-proof') {
            if (latest.previewOption === intent.option) return false;
            saveCollection({previewOption:intent.option});
          } else {
            if (latest.previewOption !== intent.option) return false;
            saveCollection({confirmedEdits:{...confirmedEdits,[editingId]:intent.option},editingId:null,previewOption:null});
          }
        }
        return true;
      }
      if (latest.finalManuscripts) return null;
      const ids = latest.adoptedManuscripts;
      if (intent.action === 'withdraw') {
        if (!ids.includes(intent.id)) return false;
        saveCollection({adoptedManuscripts:ids.filter(id => id !== intent.id),openedManuscript:null});
        return true;
      }
      if (intent.action === 'finalize') {
        if (ids.length !== 4 || !Array.isArray(intent.ids) || intent.ids.length !== 4
            || !ids.every((id,i) => intent.ids[i] === id)) return false;
        saveCollection({finalManuscripts:[...ids],trayOpen:true,filePage:null,openedManuscript:null});
        return true;
      }
      if (intent.action === 'deliver') {
        const received=latest.deliveredManuscripts;
        const next=received.length===intent.count ? nextManuscripts(checkpoint.letters.confirmed,received) : [];
        saveCollection({deliveredManuscripts:[...received,...next],openedManuscript:null,filePage:null});
        return checkpoint.manuscripts;
      }
      const {id,replace}=intent;
      if (intent.action !== 'adopt' || !latest.readManuscripts.includes(id) || ids.includes(id)
          || (ids.length===4 && !ids.includes(replace))) return false;
      saveCollection({adoptedManuscripts:[...ids.filter(old => old !== replace),id],openedManuscript:null});
      return true;
    };
    const finish = () => {
      const result=apply();
      try { if (sessionStorage.getItem(pendingKey) === token) sessionStorage.removeItem(pendingKey); } catch { /* in-memory play */ }
      return result;
    };
    return navigator.locks ? navigator.locks.request(checkpointKey + ':manuscripts', finish) : finish();
  }

  const delivery = manuscriptDelivery({clock, reduced, phase, lock, cue, focus, say,
    state: () => checkpoint,
    remember(id, filePage = checkpoint.filePage) {
      saveCollection({openedManuscript:id,filePage});
    },
    advanceBundle(action) {return perform({action});},
    exitWithBundle:()=>leave({completed:true}),
    completeIssue() {
      const {finalManuscripts:ids, representativeId:lead, confirmedEdits} = checkpoint;
      return perform({action:'finish-issue',ids,lead,options:ids.map(id=>confirmedEdits[id] ?? null)});
    },
    viewTray(trayOpen) { saveCollection({trayOpen,openedManuscript:null}); },
    withdraw(id) { return perform({action:'withdraw',id}); },
    selectRepresentative(id) { return perform({action:'representative',id}); },
    editProof(action,id,option) { return perform({action,id,option}); },
    finalize(ids) { return perform({action:'finalize',ids}); },
    adopt(id, replace) {
      return checkpoint.openedManuscript === id && perform({action:'adopt',id,replace});
    },
    reserve() {
      return perform({action:'deliver',count:checkpoint.deliveredManuscripts.length});
    }
  });
  const experiment = editorialExperiment({delivery,clock, lock, phase, focus, cue, reduced,
    progress:()=>checkpoint.experiment,save:value=>commit(seated,true,'done',checkpoint.letters,value)});
  const post = readerLetters({experiment,scene, clock, reduced, cue, lock, phase, focus,
    progress: () => checkpoint.letters, save: next => commit(seated,true,'done',next)});
  const commission = assignment({ scene, clock, reduced, cue, lock, phase, focus,
    post, isSpread: () => checkpoint.letters.spread, commit: status => commit(seated, true, status) });
  window.addEventListener('storage', event => {
    if (event.key !== checkpointKey) return;
    const saved = readCheckpoint();
    if (here() && (saved.bundleStage !== checkpoint.bundleStage || !!saved.issueResult !== !!checkpoint.issueResult || saved.representativeId !== checkpoint.representativeId || saved.editingId !== checkpoint.editingId || JSON.stringify(saved.confirmedEdits) !== JSON.stringify(checkpoint.confirmedEdits) || String(saved.finalManuscripts) !== String(checkpoint.finalManuscripts) || String(saved.adoptedManuscripts) !== String(checkpoint.adoptedManuscripts) || String(saved.manuscripts) !== String(checkpoint.manuscripts) || saved.experiment.status !== checkpoint.experiment.status || saved.experiment.option !== checkpoint.experiment.option || (saved.letters.confirmed !== checkpoint.letters.confirmed || saved.letters.tentative !== checkpoint.letters.tentative) || (saved.letters.spread && !checkpoint.letters.spread) || saved.letters.read.some(id=>!checkpoint.letters.read.includes(id)) || saved.beat > checkpoint.beat || statuses.indexOf(saved.assignment) > statuses.indexOf(checkpoint.assignment))) {
      location.reload();
    } else if (!here()) checkpoint = saved;
    else if (saved.representativeId && saved.previewOption !== checkpoint.previewOption) {
      checkpoint.previewOption = saved.previewOption;
      delivery.refreshProof();
    }
  });

  function loadImage(url) {
    if (!images.has(url)) {
      const image = new Image();
      image.src = url;
      images.set(url, image.decode().catch(error => {
        images.delete(url);
        throw error;
      }));
    }
    return images.get(url);
  }

  function prepareDesk() {
    if (!deskArt) {
      deskArt = fetch(editorialArt + 'desk-layers.json').then(response => {
        if (!response.ok) throw new Error('작업대 레이어 목록');
        return response.json();
      }).then(async layout => {
        await Promise.all([...assignmentImages,...readerImages].map(loadImage));
        await Promise.all([layout.base, ...layout.objects.map(o => o.file)].map(file => loadImage(editorialArt + file)));
        return layout;
      }).catch(error => {
        deskArt = undefined;
        throw error;
      });
    }
    return deskArt;
  }

  function warm() {
    if (!allowed()) return;
    loadImage(editorialFront).catch(() => {});
    prepareDesk().catch(() => {});
  }

  function cue(name) { sound.effect(name, canHear); }

  function roomMix() {
    if (running) sound.mix(0, !settings.open && ambient ? .34 : 0);
  }

  function cadence(delay) {
    cancelAmbience?.();
    cancelAmbience = clock.after(delay, () => {
      cue(Math.random() < .68 ? 'editorialType' : 'editorialPage');
      cadence(1900 + Math.random() * 3400);
    });
  }

  function focus(selector) {
    if (!settings.open) find(selector)?.focus({ preventScroll: true });
  }

  function paintFront() {
    setScreen('editorial');
    scene.innerHTML = editorialFrontMarkup();
  }

  function finishTyping() {
    cancelTyping?.();
    const text = narration[checkpoint.beat];
    find('.speech').textContent = text;
    find('.dialogue-arrow').hidden = false;
    revealed = true;
    say(text);
  }

  function showParagraph() {
    phase('intro');
    const panel = find('.dialogue');
    panel.hidden = false;
    const speech = find('.speech');
    speech.textContent = '';
    find('.dialogue-arrow').hidden = true;
    revealed = false;
    cancelTyping = typeDialogue(narration[checkpoint.beat], speech, {
      clock,
      delay: () => state.settings.speed,
      key: () => cue('type'),
      finish: finishTyping,
    });
    focus('.conversation');
  }

  function showDeskTarget() {
    phase('desk-ready');
    find('.dialogue').hidden = true;
    find('.editorial-target').hidden = false;
    focus('[data-editorial-seat]');
  }

  function showSeated() {
    commission.show(checkpoint.assignment);
    if (checkpoint.assignment === 'sealed') say('최초 편집 의뢰서가 작업대에 놓여 있습니다.');
  }

  function showStable() {
    if (checkpoint.beat === seated) showSeated();
    else if (checkpoint.beat === deskReady) showDeskTarget();
    else showParagraph();
  }

  function advance() {
    if (!here() || stage.dataset.editorialPhase !== 'intro' || isBusy() || settings.open) return;
    if (performance.now() - lastAdvance < 135) return;
    lastAdvance = performance.now();
    if (!revealed) {
      finishTyping();
      return;
    }
    commit(checkpoint.beat + 1);
    showStable();
  }

  function wash(className) {
    const node = document.createElement('div');
    node.className = 'editorial-wash ' + className;
    node.setAttribute('aria-hidden', 'true');
    stage.append(node);
    return node;
  }

  function animate(node, frames, duration) {
    return clock.play(node.animate(frames, { duration, easing: 'ease-in-out', fill: 'forwards' }));
  }

  async function enter() {
    if (isBusy() || !allowed() || stage.dataset.screen !== 'archive') return;
    lock(true);
    commit(checkpoint.beat);
    phase('entering');
    running = true;
    ambient = false;
    lastAdvance = -Infinity;
    const short = reduced();
    const light = wash('editorial-door-wash');
    const start = loadImage(editorialFront).then(() => true, () => false);
    const desk = checkpoint.beat === seated ? prepareDesk().catch(() => null) : null;
    sound.mix(0, 0);
    cue('knob');
    clock.after(short ? 35 : 110, () => cue('creak'));
    clock.after(short ? 95 : 575, () => {
      if (!running) return;
      ambient = true;
      roomMix();
      cue('editorialType');
    });
    clock.after(short ? 155 : 870, () => cue('editorialPage'));
    const [hasFront] = await Promise.all([start, animate(light, [
      { opacity: 0, maskSize: '12% 17%' },
      { opacity: .59, maskSize: '86% 113%', offset: .5 },
      { opacity: .97, maskSize: '250% 250%' },
    ], short ? 180 : 1000)]);
    let retryDesk = false;
    if (desk) {
      const layout = await desk;
      if (layout) {
        setScreen('editorial');
        scene.innerHTML = editorialDeskMarkup(layout);
      } else {
        retryDesk = true;
        paintFront();
      }
    } else paintFront();
    if (!hasFront && (!desk || retryDesk)) {
      running = false;
      commit(checkpoint.beat, false);
      delete stage.dataset.editorialPhase;
      paintArchive();
      sound.mix(.55, 0);
      await animate(light, [{ opacity: .97 }, { opacity: 0 }], short ? 150 : 350);
      light.remove();
      lock(false);
      focus('[data-door="03"]');
      say('편집국 화면을 불러오지 못했습니다. 문을 다시 눌러 주십시오.');
      return;
    }
    await animate(light, [{ opacity: .97 }, { opacity: 0 }], short ? 150 : 800);
    light.remove();
    cadence(1900);
    await clock.wait(short ? 170 : 700);
    lock(false);
    if (retryDesk) {
      showDeskTarget();
      say('작업대를 불러오지 못했습니다. 다시 눌러 주십시오.');
    } else showStable();
  }

  async function sit() {
    if (!here() || stage.dataset.editorialPhase !== 'desk-ready' || isBusy() || settings.open) return;
    lock(true);
    phase('sitting');
    const short = reduced();
    const loading = prepareDesk().catch(() => null);
    cue('editorialChair');
    find('.editorial-target').hidden = true;
    if (!short) {
      await animate(find('.editorial-front'), [
        { transform: 'none' }, { transform: 'translateY(-.6%) scale(1.075)' },
      ], 450);
    }
    const shade = wash('editorial-seat-wash');
    await animate(shade, [{ opacity: 0 }, { opacity: .69 }], short ? 105 : 250);
    const layout = await loading;
    if (!layout) {
      shade.remove();
      paintFront();
      lock(false);
      showDeskTarget();
      say('작업대를 불러오지 못했습니다. 다시 눌러 주십시오.');
      return;
    }
    scene.innerHTML = editorialDeskMarkup(layout);
    await animate(shade, [{ opacity: .69 }, { opacity: 0 }], short ? 155 : 500);
    shade.remove();
    find('.editorial-desk').dataset.assignment = 'arriving';
    await clock.wait(short ? 150 : 600);
    commit(seated);
    lock(false);
    showSeated();
  }

  async function restore() {
    if (!allowed() || state.screen !== 'archive') return false;
    let pending;
    try { pending=JSON.parse(sessionStorage.getItem(pendingKey)); } catch { /* storage unavailable */ }
    if (pending && checkpoint.inside && checkpoint.experiment.status === 'complete') {
      await perform(pending);
      if (!unsaved) checkpoint=readCheckpoint();
    }
    // Recover a pickup interrupted between the editorial save and the archive return.
    if (checkpoint.bundleStage==='collected' && !state.archiveReturn) {
      lock(true);
      try { return await returnToArchive({room:'03',completed:true}); }
      finally { lock(false); }
    }
    if (!checkpoint.inside) return false;
    lock(true);
    const layout = checkpoint.beat === seated ? await prepareDesk().catch(() => null) : null;
    if (!layout && !(await loadImage(editorialFront).then(() => true, () => false))) {
      lock(false);
      return false;
    }
    running = true;
    ambient = true;
    if (layout) {
      setScreen('editorial');
      scene.innerHTML = editorialDeskMarkup(layout);
    } else {
      paintFront();
    }
    roomMix();
    cadence(2400);
    lock(false);
    if (!layout && checkpoint.beat === seated) {
      showDeskTarget();
      say('작업대를 불러오지 못했습니다. 다시 눌러 주십시오.');
    } else showStable();
    return true;
  }

  async function leave({ completed = false } = {}) {
    if (!here() || isBusy()) return;
    lock(true);
    cancelTyping?.();
    cancelAmbience?.();
    commit(checkpoint.beat, false);
    running = false;
    delete stage.dataset.editorialPhase;
    let returned;
    try {
      returned = await returnToArchive({ room: '03', completed });
    } finally {
      lock(false);
    }
    if (returned) focus('[data-door="03"]');
  }

  function onSettingsClosed() {
    roomMix();
    if (here() && stage.dataset.editorialPhase === 'intro' && !revealed && state.settings.speed === 0) finishTyping();
  }

  function collectedIssue() {
    const latest = unsaved ? checkpoint : readCheckpoint();
    return latest.bundleStage === 'collected' ? latest.issueResult : null;
  }

  return { enter, advance, sit, leave, restore, warm, roomMix, onSettingsClosed, collectedIssue };
}

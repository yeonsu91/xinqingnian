import { originals } from './reader-records.js';
import { results } from './reader-state.js';
import { checked, secondChecks } from './final-state.js';

export const supportOptions = [
  ['support-hint', '힌트 요청하기', '현재 조사에 필요한 단서를 안내합니다.'],
  ['support-solve', '현재 조사 해결하기', '현재 퍼즐만 해결하고 나머지 조사는 직접 이어갑니다.'],
  ['support-case', '이번 사건의 기록 인수하기', '현재 사건의 남은 조사 기록을 전달받습니다.'],
  ['support-all', '남은 조사 기록 모두 인수하기', '남은 모든 사건의 조사 기록을 전달받습니다.'],
];

export function investigationMilestones(room) {
  const c = room.puzzle;
  const { study, board, reader, content, final } = c;
  const marks = new Set();
  const add = (group, items) => {
    for (const id of items) marks.add(group + ':' + id);
  };
  const flags = (group, state, keys) => add(group, keys.filter(key => state[key]));
  add('event', room.events);
  add('tool', room.held);
  add('index', c.rows);
  flags('case01', c, ['request', 'sheetSeen', 'aligned', 'unlocked']);
  add('document', study.seen);
  add('mark', study.captured);
  add('signature', study.identified);
  add('link', Object.keys(board.edges).filter(key => board.edges[key] === 'fixed'));
  add('folder-read', Object.keys(board.folderReads));
  add('folder-compared', Object.keys(board.folderReads).filter(id => board.folderReads[id] === 'compared'));
  add('folder-attached', board.attached);
  flags('board', board, ['reported']);
  for (const [id, draft] of Object.entries(reader.drafts)) {
    if (!originals[id]) continue;
    const result = results(originals[id], draft);
    add('reader:' + id, Object.keys(result).filter(key => result[key] === true));
  }
  add('reader-arrived', reader.arrived);
  add('reader-copy', reader.copies);
  flags('reader', reader, ['started', 'ledgerOpen', 'timelineReported']);
  flags('content', content, ['started', 'discovered', 'open', 'unsealed', 'registerOpen', 'themeReported']);
  if (content.key !== 'pocket') marks.add('content:key-acquired');
  if (content.key === 'lock') marks.add('content:key-inserted');
  for (const [id, checks] of Object.entries(content.checks)) {
    add('content-check:' + id, checks.flatMap((check, i) => check === 'pass' ? [i] : []));
  }
  add('content-arrived', Object.keys(content.arrivals));
  add('content-copy', content.copies);
  flags('final', final, ['started', 'active', 'complete']);
  if (final.started) {
    const first = checked(final, board);
    add('final-I', Object.keys(first).filter(key => first[key] === true));
  }
  if (final.second) {
    const second = secondChecks(final.second, board);
    add('final-II', Object.keys(second).filter(key => second[key] === true));
    flags('final-II', final.second, ['sorted', 'opened', 'firstClosed']);
  }
  if (final.report) marks.add('research:' + final.report.phase);
  return marks;
}

export function investigationSupport(stage, canInvestigate) {
  const idleDelay = 60_000;
  const cueDuration = 3000;
  let startedAt = null;
  let elapsed = 0;
  let idleFired = false;
  let idleTimer, cueTimer;
  let cue = null;
  let pendingWrong = false;
  let lastVerdict;

  function endCue() {
    clearTimeout(cueTimer);
    cue = null;
    delete stage.dataset.roomSupportCue;
  }

  function show(kind) {
    if (cue) return;
    cue = kind;
    stage.dataset.roomSupportCue = kind;
    cueTimer = setTimeout(endCue, cueDuration);
  }

  function pause() {
    if (startedAt !== null) elapsed += performance.now() - startedAt;
    startedAt = null;
    clearTimeout(idleTimer);
  }

  function sync() {
    if (!canInvestigate()) {
      pause();
      if (cue && cue !== 'intro') endCue();
      return;
    }
    if (pendingWrong) {
      pendingWrong = false;
      show('wrong');
    }
    if (idleFired || startedAt !== null) return;
    startedAt = performance.now();
    idleTimer = setTimeout(() => {
      pause();
      if (!canInvestigate()) return;
      idleFired = true;
      show('idle');
    }, Math.max(0, idleDelay - elapsed));
  }

  function progress() {
    pause();
    elapsed = 0;
    idleFired = false;
    pendingWrong = false;
    if (cue && cue !== 'intro') endCue();
    sync();
  }

  function verdict(puzzle, answer, correct) {
    if (correct) {
      lastVerdict = undefined;
      return;
    }
    if (lastVerdict?.puzzle === puzzle && lastVerdict.answer === answer) return;
    const count = lastVerdict?.puzzle === puzzle ? lastVerdict.count + 1 : 1;
    lastVerdict = { puzzle, answer, count };
    if (count === 2) {
      pendingWrong = true;
      sync();
    }
  }

  return {
    sync, progress, verdict,
    intro() { show('intro'); },
    endIntro() { if (cue === 'intro') endCue(); },
    dismiss() { pendingWrong = false; endCue(); },
  };
}

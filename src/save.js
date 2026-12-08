import { archiveReturnIndex } from './archive-lighting.js';
import { nextRoomLit } from './epilogue-state.js';
import { restoreInvestigation } from './investigation-state.js';
import { answers, dialogue, newVisit } from './story.js';

import {currentGame, gameSaveKey as key} from './progress-reset.js';
// Another open game tab can finish a committed delivery while this tab is idle.
let lastSnapshot;
function readerCheckpoint(reader){
  if(reader?.timelineReported)return 16;
  if(reader?.timeline==='running')return 15;
  if(reader?.batch==='filed')return 14;
  if(reader?.batch==='sending')return 1+(reader.copies?.length||0);
  return 0;
}
export const defaults = { music: 35, effects: 65, speed: 30, reduced: false };
export const speeds = [50, 30, 15, 0];

const steps = [
  'intro', 'branch', 'common', 'waitMagazine', 'magazine', 'waitReport', 'report',
  'mission', 'why', 'brief', 'permit', 'farewell', 'done',
];

function restoreVisit(value) {
  if (!value || typeof value !== 'object') return newVisit();
  const index = steps.indexOf(value.step);
  const hasAnswer = Number.isInteger(value.answer) && Boolean(answers[value.answer]);
  if (index < 0 || (index > 0 && !hasAnswer)) return newVisit();
  const visit = {
    step: value.step,
    line: 0,
    revealed: value.revealed === true,
    answer: index > 0 ? value.answer : null,
    magazine: index >= steps.indexOf('waitReport'),
    report: index >= steps.indexOf('mission'),
    mission: index >= steps.indexOf('brief'),
    permit: index >= steps.indexOf('farewell'),
    farewell: value.step === 'done',
    stamped: index >= steps.indexOf('permit') && (value.stamped === true || index >= steps.indexOf('farewell')),
  };
  const length = dialogue(visit)?.length ?? 1;
  if (Number.isInteger(value.line) && value.line >= 0 && value.line < length) visit.line = value.line;
  return visit;
}

function investigationRecords(room) {
  return JSON.stringify([room?.reportRead, room?.held, room?.events, room?.hints, room?.puzzle]);
}

function volume(value, fallback) {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : fallback;
}

export function readSave() {
  let data;
  try { lastSnapshot=localStorage.getItem(key);data=JSON.parse(lastSnapshot); } catch { /* storage may be disabled */ }
  const main = restoreVisit(data?.main);
  const completed = main.step === 'done';
  const entered = data?.entered === true || completed;
  const replay = completed && data?.replay ? restoreVisit(data.replay) : null;
  const room02 = restoreInvestigation(completed ? data?.room02 : {puzzle:{study:{order:data?.room02?.puzzle?.study?.order}}});
  const epilogue=room02.puzzle.final.report?.epilogue;
  const lastReturn = nextRoomLit(epilogue) && archiveReturnIndex(data?.archiveReturn) >= 0 ? data.archiveReturn : null;
  const current = epilogue && epilogue.phase!=='done' ? 'epilogue' : data?.screen === 'printing' && lastReturn ? 'printing' : completed && room02.entered && data?.screen === 'investigation' ? 'investigation' : entered && data?.screen === 'interrogation' && (!completed || replay)
    ? 'interrogation' : 'archive';
  return {
    entered,
    room02,
    ...(lastReturn ? { archiveReturn:lastReturn } : {}),
    ...(lastReturn && typeof data?.printingPublicationId === 'string' ? {printingPublicationId:data.printingPublicationId} : {}),
    screen: entered ? current : 'exterior',
    main,
    replay: replay?.step === 'done' ? null : replay,
    settings: {
      music: volume(data?.settings?.music, defaults.music),
      effects: volume(data?.settings?.effects, defaults.effects),
      speed: speeds.includes(data?.settings?.speed) ? data.settings.speed : defaults.speed,
      reduced: data?.settings?.reduced === true,
    },
  };
}

// Settings in an older tab must not move a player out of the room they just entered.
export function writeSettings(state) {
  if (!currentGame()) return false;
  try {
    const latest = localStorage.getItem(key);
    if (latest) {
      const saved = JSON.parse(latest);
      const next = JSON.stringify({...saved,settings:state.settings});
      localStorage.setItem(key,next);
      if (latest === lastSnapshot) lastSnapshot = next;
      return;
    }
  } catch { /* use the normal in-memory save path */ }
  return writeSave(state);
}

// Commit only the exterior checkpoint for the publication obtained in ROOM 04.
export function writeExhibitionReturn(state, publicationId) {
  if (!currentGame() || !publicationId) return false;
  try {
    const latest = localStorage.getItem(key);
    const saved = JSON.parse(latest);
    if (saved?.printingPublicationId !== publicationId || !saved.main?.farewell
      || !nextRoomLit(saved.room02?.puzzle?.final?.report?.epilogue)
      || !['04', '05'].includes(saved.archiveReturn)) return false;
    if (saved.archiveReturn === '04') {
      const next = JSON.stringify({ ...saved, archiveReturn: '05', screen: 'archive' });
      localStorage.setItem(key, next);
      if (latest === lastSnapshot) lastSnapshot = next;
    }
    state.archiveReturn = '05';
    state.screen = 'archive';
    return true;
  } catch { return false; }
}

export function writeSave(state, requireStorage = false, { protectSnapshot = false } = {}) {
  if (!currentGame()) return false;
  const complete = state.main.farewell && state.main.permit;
  try {
    const latest=localStorage.getItem(key);
    if(protectSnapshot && latest!==lastSnapshot){
      window.location.reload();
      return false;
    }
    if(latest && latest!==lastSnapshot){
      let puzzle,previous,newerArchive,newerTransfer,newerInvestigation;
      try {
        const saved = JSON.parse(latest);
        puzzle = saved?.room02?.puzzle;
        const previousRoom = JSON.parse(lastSnapshot)?.room02;
        previous = previousRoom?.puzzle;
        const protectedTransfer = transfer => transfer?.phase === 'accepted' || transfer?.phase === 'choice';
        newerTransfer = (protectedTransfer(saved?.room02?.caseTransfer) || protectedTransfer(previousRoom?.caseTransfer)) &&
          JSON.stringify(saved?.room02) !== JSON.stringify(previousRoom);
        // A stale tab can save even when it merely opens the phone. Compare the
        // recorded investigation against that tab's last read, including CASE 01.
        newerInvestigation = investigationRecords(saved?.room02) !== investigationRecords(previousRoom);
        newerArchive = nextRoomLit(puzzle?.final?.report?.epilogue)
          && archiveReturnIndex(saved?.archiveReturn) > archiveReturnIndex(state.archiveReturn);
      } catch { /* a damaged old save can be replaced */ }
      const otherContent=puzzle?.content;
      const newerContent=otherContent?.started && JSON.stringify(otherContent)!==JSON.stringify(previous?.content);
      const newerFinal=puzzle?.final?.started && JSON.stringify(puzzle.final)!==JSON.stringify(previous?.final);
      if(newerArchive || newerTransfer || newerInvestigation || newerFinal || newerContent || readerCheckpoint(puzzle?.reader)>readerCheckpoint(state.room02?.puzzle?.reader)){
        window.location.reload();
        return false;
      }
    }
    const next=JSON.stringify({
      ...state,
      interrogationComplete: complete,
      cutawayVisible: complete,
      investigationAccess: complete,
    });
    localStorage.setItem(key,next);lastSnapshot=next;
    if(requireStorage)return true;
  } catch { if (requireStorage) return false; /* other rooms may continue in memory */ }
}

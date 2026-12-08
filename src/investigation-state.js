import {restoreCaseTransfer} from './investigation-case-transfer.js';
import {restoreFinal} from './final-state.js';
import {finalHintKeys} from './final-hints.js';
import {themeReady} from './theme-register.js';
import {themes} from './content-records.js';
import {contentHints} from './content-hints.js';
import {contentNames,restoreContent} from './content-state.js';
import {restoreReader} from './reader-state.js';
import { caseViews, caseHintKeys, caseEvents, restoreCabinet } from './cabinet-state.js';
import {restoreBoard,foldersOpen} from './board-state.js';
import {restoreStudy,studyViews,complete} from './study-state.js';
export const surfaces = ['room', 'bookcase', 'desk', 'reader', 'board', ...caseViews,...studyViews,...Object.keys(contentNames)];
export const toolNames = { magnifier: '확대경', 'paper-knife': '페이퍼 나이프' };
export const tabs = { clues: '단서', people: '인물', log: '진행 기록' };
// An event publishes only its approved fields, independently on each notebook tab.
const notebookRecords = {
  enter: { log:'기록 수사실 입장' }, report: { log:'미완성 연구보고서 열람' },
  magnifier: { log:'확대경 획득' }, 'paper-knife': { log:'페이퍼 나이프 획득' },
};
export function notebookEntries(room, tab) {
  return room.events.map(event => notebookRecords[event]?.[tab] ?? (tab === 'log' ? caseEvents[event] : null)).filter(Boolean);
}

export function logOnce(room, event) {
  if (!room.events.includes(event)) room.events.push(event);
}

export function restoreInvestigation(value) {
  const entered = value?.entered === true;
  const read = entered && value.reportRead === true;
  const puzzle = restoreCabinet(read ? value.puzzle : undefined);
  puzzle.study=restoreStudy(value?.puzzle?.study,puzzle.unlocked);
  puzzle.board=restoreBoard(value?.puzzle?.board,puzzle.study);
  puzzle.reader=restoreReader(value?.puzzle?.reader,puzzle.board.reported,value?.panel==='hypothesis');
  puzzle.content=restoreContent(value?.puzzle?.content,puzzle.reader);
  if(puzzle.reader.timeline==='on'&&Object.hasOwn(puzzle.board.positions,value?.puzzle?.board?.focusPerson)&&value.puzzle.board.focusPerson.startsWith('TR-'))
    puzzle.board.focusPerson=value.puzzle.board.focusPerson;
  let view = read && surfaces.includes(value.view) ? value.view : 'room';
  const content=puzzle.content;
  const rawContent=value?.puzzle?.content;
  const ready=themeReady(content,puzzle.board,puzzle.study,puzzle.reader);
  const interruptedTheme=ready&&rawContent.analysis==='running'&&!rawContent.themeReported;
  if(Object.keys(content.arrivals).length && Object.hasOwn(themes,rawContent?.focusTheme))content.focusTheme=rawContent.focusTheme;
  if(ready){
    content.themeReported=rawContent.themeReported===true||interruptedTheme;
    content.analysis=content.themeReported&&['running','on'].includes(rawContent.analysis)?'on':'off';
    if(content.analysis==='on'&&/^TR-0[1-7]$/.test(value.puzzle.board.focusPerson))puzzle.board.focusPerson=value.puzzle.board.focusPerson;
    if(content.analysis==='on'&&/^VOL-0[3-8]$/.test(value.puzzle.reader.focusVolume))puzzle.reader.focusVolume=value.puzzle.reader.focusVolume;
  }
  puzzle.final=restoreFinal(value?.puzzle?.final,ready&&content.themeReported,puzzle.board);
  const final=puzzle.final;
  if(final.active){
    if(/^TR-0[1-7]$/.test(value?.puzzle?.board?.focusPerson))puzzle.board.focusPerson=value.puzzle.board.focusPerson;
    if(/^VOL-0[3-8]$/.test(value?.puzzle?.reader?.focusVolume))puzzle.reader.focusVolume=value.puzzle.reader.focusVolume;
  }
  if(final.started&&!final.active||interruptedTheme)view='board';
  if(Object.hasOwn(contentNames,view)&&!content.started)view='room';
  if(view==='packet'&&!content.open)view='keycab';
  const transferring=content.pending||content.register==='sending';
  if(transferring)view='reading';
  if(view==='reading'&&!content.unsealed)view='room';
  if (view === 'lock' && puzzle.unlocked) view = 'cabinet';
  if (view === 'cabinet' && !puzzle.unlocked) view = 'bookcase';
  if (['drawer','sheet'].includes(view) && !puzzle.drawerOpen) view = puzzle.drawerCaller;
  if(complete(puzzle.study,puzzle.study.doc)){
    if(['comparison','document'].includes(view))view='worktable';
    if(puzzle.study.bookFrom==='document')puzzle.study.bookFrom='worktable';
    puzzle.study.doc=null;puzzle.study.mark=null;
  }
  if(view==='folder'&&!foldersOpen(puzzle.board))view='worktable';
  if(studyViews.includes(view)){
    if(!puzzle.unlocked && (view!=='directory'||!['desk','room'].includes(puzzle.study.bookFrom)))view='desk';
    else if(['document','comparison'].includes(view)&&!puzzle.study.doc)view='worktable';
    else if(view==='comparison'&&!puzzle.study.mark)view='document';
  }
  const held = read && Array.isArray(value.held) ? [...new Set(value.held.filter(id => Object.hasOwn(toolNames, id)))] : [];
  const allowed = [...(entered ? ['enter'] : []), ...(read ? ['report'] : []), ...held];
  const facts = { application:puzzle.request, index:puzzle.rows.length || view==='index', drawer:puzzle.drawerOpen,
    sheet:puzzle.sheetSeen, stencil:puzzle.stencil!=='world', mount:puzzle.stencil==='mounted', aligned:puzzle.aligned, cabinet:puzzle.unlocked };
  const past = read && Array.isArray(value.events) ? value.events : [];
  for (const key of Object.keys(facts)) {
    if (facts[key] || (['drawer','index','mount'].includes(key) && past.includes(key))) allowed.push(key);
  }
  const events = Array.isArray(value?.events) ? value.events.filter(id => allowed.includes(id)) : [];
  const interruptedFirst=value?.puzzle?.reader?.timeline==='running' && !value?.puzzle?.reader?.timelineReported;
  const savedPanel=value?.panel;
  const reportPanel=view==='board'&&final.report&&(
    ['report-approving','report-approved'].includes(savedPanel)?(final.report.phase==='approved'?'report-approved':'final-report'):
    savedPanel==='report-sources'?'report-sources':['final-report','final-report-cover'].includes(savedPanel)?'final-report':null);
  const finalPanel=final.started&&!final.active?'final-intro':final.active&&value?.panel==='final-intro'&&['room','desk','board'].includes(view)?'final-intro':view==='board'&&final.active&&(
    value?.panel==='final-intro'||value?.panel==='final-detail'&&final.detail||
    value?.panel==='final-feedback'&&(final.second?final.second.tested:Object.keys(final.checked).length)||
    value?.panel==='historical-leaf'&&final.second?.opened&&final.second.source)?value.panel:null;
  const panel = reportPanel||finalPanel|| (view==='board'&&content.themeReported&&(value?.panel==='theme-result'||interruptedTheme)?'theme-result':content.started&&value?.panel==='content-report'&&['board','room','desk'].includes(view)?'content-report':view==='board'&&puzzle.reader.timelineReported&&(value?.panel==='timeline-result'||interruptedFirst)?'timeline-result':
    puzzle.reader.started && value?.panel==='hypothesis' && ['board','room','desk'].includes(view)?'hypothesis':
    view==='reader' && puzzle.reader.current && value?.panel==='reader-index'?'reader-index':
    view==='board'&&puzzle.board.resultOpen?'result':
    view==='board'&&value?.panel==='work-original'&&puzzle.reader.arrived.includes(puzzle.board.detail)?'work-original':
    view==='board'&&(puzzle.board.degree==='degree'||puzzle.reader.timeline==='on'||content.analysis==='on')&&puzzle.board.detail&&value?.panel==='work-detail'?'work-detail':value?.panel === 'report' && read && ['room','desk'].includes(view) ? 'report'
    : read && value?.panel === 'request-copy' && puzzle.request ? 'request-copy'
    : entered && value?.panel === 'notebook' && view !== 'board' ? 'notebook' : null);
  const hints = {};
  for (const [key,max] of [['report',4],...finalHintKeys.map(k=>[k,4]),...Object.keys(contentHints).map(key=>['content-'+key,key.startsWith('W-')?4:3]),...['판독기','게재 기록','글의 형식','판독 레버','오답','기록철','TIMELINE'].map(key=>['reader-'+key,4]),['magnifier',2],...['기본 사인','공동 번역','확대경','페이지 조사','붉은 실','기록철','DEGREE'].map(key=>[key,4]),...caseHintKeys.map(key=>[key,4])]) {
    const n = value?.hints?.[key];
    if (Number.isInteger(n) && n > 0) hints[key] = Math.min(max,n);
  }
  const phone = entered && ['hud','physical'].includes(value?.phone)
    ? (value.phone === 'physical' && !panel && ['room','desk'].includes(view) ? 'physical' : 'hud') : null;
  const room = { puzzle, tours:{room:value?.tours?.room===true,reader:value?.tours?.reader===true}, notePage:Number.isInteger(value?.notePage) ? Math.max(0,Math.min(10,value.notePage)) : 0, entered, reportRead: read, view, held, events:[...new Set([...events,...allowed])],
    panel:transferring?null:panel, phone:transferring||interruptedTheme?null:phone, hints, tab:Object.hasOwn(tabs,value?.tab) ? value.tab : 'clues' };
  restoreCaseTransfer(room,value?.caseTransfer);
  return room;
}

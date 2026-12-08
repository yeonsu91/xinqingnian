import { currentInvestigation } from './investigation-solve.js';
import { solveInvestigation } from './investigation-solve-run.js';

const cases = {
  '01': { id:'01', number:'CASE 01', title:'기록 속의 이름', end:'result', next:'02' },
  '02': { id:'02', number:'CASE 02', title:'시간의 흔적', end:'timeline-result', next:'03' },
  '03': { id:'03', number:'CASE 03', title:'지면 너머의 세계', end:'theme-result', next:'final' },
  final: { id:'final', number:'FINAL CASE', title:'보이지 않는 연결', end:null },
};

export function currentCase(room) {
  if(!room.reportRead)return null;
  const { final, content, reader }=room.puzzle;
  return cases[final.started?'final':content.started?'03':reader.started?'02':'01'];
}

export function caseComplete(room, id) {
  const { board, reader, content, final }=room.puzzle;
  return { '01':board.reported, '02':reader.timelineReported, '03':content.themeReported,
    final:final.second?.sorted === true }[id];
}

export function availableCase(room) {
  const current=currentCase(room);
  return current && !caseComplete(room,current.id) ? current : null;
}

export function availableAll(room) {
  const current=currentCase(room);
  return current && (current.next || !caseComplete(room,current.id)) ? current : null;
}

export function caseDecision(room) {
  const job=room.caseTransfer,current=currentCase(room);
  if(!job?.all || job.phase!=='choice' || job.id!==current?.id ||
    current.end!==room.panel || !caseComplete(room,current.id))return null;
  return caseById(current.next);
}

export function restoreCaseTransfer(room, value) {
  const current=currentCase(room);
  if(!current || !value)return;
  const done=caseComplete(room,current.id);
  const all=value.all===true;
  const sameCase=value.id===current.id;
  // A continued transfer is saved before turning the previous report page.
  const pendingTurn=all && done && current.next===value.id;
  if(value.phase==='accepted' && (sameCase || pendingTurn) ||
    value.phase==='receipt' && sameCase && room.phone && (!done || all && current.next) ||
    value.phase==='choice' && all && sameCase && done && current.next){
    room.caseTransfer={id:value.id,phase:value.phase,...(all?{all:true}:{})};
  }
}

export async function transferCase(id, context, { describe, guideReader }) {
  const { room, resources, act, move, panel }=context;
  const current=currentCase(room);
  if(current?.id!==id)throw Error('기록 인수 사건 변경');
  if(!caseComplete(room,id)){
    if(id==='02' && room.puzzle.reader.cuePending){
      if(room.panel)await act('close');
      if(room.view!=='room')await move('room');
      guideReader();
    }
    if(id==='final' && !room.puzzle.final.active){
      if(room.panel!=='final-intro')await panel('final-intro');
      await act('close');
    }

    // Recompute the next unsolved unit from the same saved state as ordinary
    // play. A case can contain at most fourteen distinct units.
    for(let count=0;count<14 && !caseComplete(room,id);count++){
      if(currentCase(room)?.id!==id)throw Error('기록 인수 범위 초과');
      const task=currentInvestigation(room,resources);
      if(!task)throw Error('남은 조사 기록을 찾지 못했습니다.');
      describe(task.label);
      await solveInvestigation(task,{...context, describe:text=>describe(task.label+' · '+text)});
    }
  }
  if(currentCase(room)?.id!==id || !caseComplete(room,id))throw Error('기록 인수 미완료');
  if(current.end && room.panel!==current.end)throw Error('조사보고서가 열리지 않았습니다.');
  describe(id==='final'?'복원 완료 · 역자 서문을 직접 열 수 있습니다.':'복원 완료 · 보고서의 다음 장에서 조사를 시작할 수 있습니다.');
}

export const caseById = id => Object.hasOwn(cases,id) ? cases[id] : null;

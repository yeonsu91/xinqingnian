import {originals} from './reader-records.js';
import {results} from './reader-state.js';
const hints={
  '판독기':['기록을 복원할 장치가 작동하기 시작한 듯합니다.','책상 위에 녹색 불빛이 보이는군요.','기록 판독기를 누르고 조사할 문서를 유리 위에 올려 보십시오.'],
  '게재 기록':['이 기록이 언제 소개되었는지 살펴보시지요.','판독기 위쪽의 게재 색인을 확인해 보십시오.','지금 살펴보고 있는 기록과 제목이 일치하는 항목을 찾아보십시오.'],
  '글의 형식':['무엇을 이야기하는지보다 어떤 방식으로 쓰인 글인지 살펴보시지요.','인물과 사건을 그리는지, 사실을 설명하거나 주장을 펴는지 읽어 보십시오.','글의 성격에 따라 문학 또는 비문학 스위치를 누르십시오.'],
  '판독 레버':['확인해야 할 정보가 남았는지 보십시오.','두 가지 기록이 모두 준비되어야 판독할 수 있습니다.','두 창을 채우고 오른쪽 황동 레버를 당기십시오.'],
  '기록철':['아직 통합할 기록이 남았습니다.','왼쪽 아래 리본이 풀린 기록철을 확인하십시오.','철을 유리 위에 올리고 기존 레버를 당기십시오.'],
  'TIMELINE':['이제 흩어진 기록을 시간의 흐름에 따라 살펴볼 차례입니다.','수사 보드에서 각 작품이 어느 권에 실렸는지 보십시오.','보드의 TIMELINE을 직접 작동하십시오.'],
  '오답':['창에 남은 기호와 글을 살펴보십시오.','재검토가 표시된 쪽만 다시 읽으시면 됩니다.','게재 기록을 다시 대조해 보십시오. 형식에도 재검토가 남았다면 문장이 쓰인 방식을 살펴보십시오.'],
};
export function readerHint(room){
  const r=room.puzzle.reader,d=r.drafts[r.current],w=originals[r.current];
  if(r.timelineReported)return {text:'수사 보드에서 게재 기록과 2차 조사보고서를 다시 살펴보실 수 있습니다.'};
  const checks=d?results(w,d):{};
  let name=r.arrived.length===5?(r.batch==='filed'?'TIMELINE':'기록철'):'판독기';
  if(d)name=checks.row===false||checks.form===false?'오답':!d.row?'게재 기록':!d.form?'글의 형식':'판독 레버';
  const key='reader-'+name,n=room.hints[key]||1,steps=hints[name];
  let text=steps[Math.min(n,3)-1];
  if(name==='오답'&&n===3){
    if(checks.row===true)text='게재 기록은 맞았습니다. 이번에는 글의 성격을 다시 살펴보시지요.';
    if(checks.form===true)text='게재 기록을 다시 대조해 보십시오. 지금 문서와 제목·권호가 일치합니까?';
  }
  const support=w&&['게재 기록','글의 형식','오답'].includes(name);
  if(n===4&&support)text=name==='글의 형식'||checks.row===true?'이 글의 형식은 '+w.form+'입니다. 해당 스위치를 누르고 레버를 당기십시오.':
    '「'+w.ko+'」의 게재 기록은 제'+w.volume+'권 '+w.issues.map(i=>'제'+i+'호').join('·')+'입니다. 색인에서 해당 제목을 선택하십시오.';
  return {key,text,next:n<3?'다음 힌트':n===3&&support?'최종 해결 지원':null};
}

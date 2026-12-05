import {evidenceDetail} from './content-view.js';
import {ledgerRack,ledgerSpread} from './ledger-view.js';
import {registeredWorks} from './reader-state.js';
import {publications} from './ledger-records.js';
import {rect} from './investigation-art.js';
import {indexSpread} from './cabinet-view.js';
import {boardLinks} from './board-state.js';
import {boardView} from './board-view.js';
import {originals} from './reader-records.js';
import {results,rowKey} from './reader-state.js';

export function hypothesis(){
  return '<article class="r2-leaf b1-hypothesis"><p class="r2-code" lang="en">FILE NO. NY-1915</p><h1>CASE 02. 시간의 흔적</h1>'+
    '<section><h2>연구 가설</h2><p>『신청년』에 소개된 번역문의 형식과 구성은 게재 시기에 따라 변화했을 것이다.</p></section>'+
    '<section><h2>조사 목표</h2><p>게재 기록을 찾고 글의 형식을 확인한다.</p></section></article>';
}
export function readerIndex(r,data){
  const draft=r.drafts[r.current];
  return indexSpread({volume:r.volume,lastRow:data.rows.findIndex(row=>rowKey(row)===draft?.row)},data);
}
export function power(view){
  const box={room:[643,679,11,10],desk:[301,250,11,10],reader:[765,704,33,28]}[view];
  return box?'<i aria-hidden="true" class="b1-power" style="'+rect(box)+'"></i>':'';
}
const button=(id,label,cls,body,attrs='')=>'<button type="button" data-r2="'+id+'" aria-label="'+label+'" class="'+cls+'" '+attrs+'>'+body+'</button>';
export function documentRackBox(id){
  const i=Object.keys(originals).indexOf(id);
  return [36+i*3,146+i*126,333,118];
}
function readingWindow(type,value,status,issue,full){
  const state=status===true?'확인':status===false?'재검토':'판독 대기';
  return '<section class="b1-window '+type+'" aria-label="'+(type==='issue'?'게재 기록':'글의 형식')+'"><small>'+(type==='issue'?'게재 기록':'글의 형식')+'</small>'+
    '<svg class="b1-bezel" viewBox="641 103 135 60" preserveAspectRatio="none" aria-hidden="true"><image href="/xinqingnian/assets/art/investigation-reader.png" width="960" height="540"/></svg>'+
    '<div class="b1-window-ink" title="'+full+'"><strong class="'+(value.length>15?'long':'')+'">'+value+'</strong>'+
    (issue?'<span>'+issue+'</span>':'')+'<em class="'+(status===true?'pass':status===false?'retry':'')+'"><i></i>'+state+'</em></div></section>';
}
// Move the photographed handle about its own axle. The two narrow masks only show during a pull.
function leverArtwork(){
  const url='/xinqingnian/assets/art/investigation-reader.png';
  const outline='M815 339 Q807 340 808 330 L868 132 Q849 122 853 101 Q856 78 879 76 Q901 73 910 96 Q919 119 895 134 L885 137 L823 334 Z';
  return '<svg class="b1-hardware" viewBox="0 0 960 540" aria-hidden="true"><defs><clipPath id="b1-handle-cut"><path d="'+outline+'"/></clipPath></defs>'+
    '<g clip-path="url(#b1-handle-cut)"><image href="'+url+'" x="50" width="960" height="540"/></g>'+
    '<g class="b1-lever-motion"><image href="'+url+'" width="960" height="540" clip-path="url(#b1-handle-cut)"/></g></svg>';
}
export function readerFace(room,data){
  const r=room.puzzle.reader;
  if(!r.started || room.view!=='reader')return '';
  const id=r.ledgerOpen?null:r.current,doc=originals[id],d=r.drafts[id],row=d&&data.case.rows.find(row=>rowKey(row)===d.row);
  const check=d?results(doc,d):{},label=row?'제'+row.volume+'권 제'+row.issue+'호':'';
  const tray=Object.entries(originals).filter(([key])=>key!==id&&!r.arrived.includes(key)).map(([key,w])=>
    button('read-'+key,w.ko+' 유리에 올리기','b1-slip','<span lang="zh-Hant">'+w.han+'</span><small>'+w.ko+'</small>',
      'style="'+rect(documentRackBox(key))+'"')).join('');
  const sheet=doc?'<article class="b1-sheet"><div class="b1-folio">'+id+'</div><h2 lang="zh-Hant">'+doc.han+'</h2><h3>'+doc.ko+'</h3><p>'+doc.summary+'</p>'+
    (r.pending?'<span class="b1-stamp">복원 완료</span>':'')+'</article>':'';
  const batch=r.ledgerOpen;
  const canPull=batch?!r.batch:id&&row&&d.form&&!r.pending;
  const lever=button('reader-lever','황동 판독 레버 당기기','b1-lever','',canPull?'':'disabled');
  return tray+sheet+ledgerSpread(r)+
    (batch?'':button('reader-index','게재 색인 펼치기','b1-index','<span>게재</span><span>색인</span>',id?'':'disabled'))+
    readingWindow('issue',batch?'기록철':row?.koreanTitle||'미선택',batch&&r.batch?true:check.row,batch?'열두 편':label,row?row.originalTitle+' · '+row.koreanTitle+' · '+label:'미선택')+
    readingWindow('form',batch?'통합 판독':d?.form||'미선택',batch&&r.batch?true:check.form,'',d?.form||'미선택')+
    ['문학','비문학'].map((f,i)=>button('reader-form-'+i,f,'b1-switch s'+i,'','aria-pressed="'+(d?.form===f)+'" '+(id?'':'disabled'))).join('')+
    leverArtwork()+lever+'<span class="b1-engraving">판독</span>'+
    '<div class="b1-preview" aria-label="수사 보드 미리보기">'+boardView(room.puzzle.study,room.puzzle.board,data.study,true)+'</div>'+
    ledgerRack(r);
}
export function restoredDetail(room,data){
  const r=room.puzzle.reader,id=room.puzzle.board.detail,doc=publications[id];
  if(!registeredWorks(r).includes(id))return '';
  const people=Object.keys(boardLinks(room.puzzle.board)).filter(k=>k.endsWith('/'+id)).map(k=>data.people[k.split('/')[0]].ko).join(' · ');
  return '<article class="r2-leaf b1-detail '+(room.puzzle.content.arrivals[id]||room.puzzle.content.copies.includes(id)?'c3-verified-detail':'')+'"><p class="r2-code">'+id+' · '+people+' · '+doc.form+'</p><h1><span lang="zh-Hant">'+doc.han+'</span> · '+doc.ko+'</h1><section><h2>게재 기록</h2><p>제'+doc.volume+'권 · '+doc.issues.map(i=>'제'+i+'호').join(' / ')+'</p></section><section><h2>내용 기록</h2><p>'+doc.summary+'</p></section>'+evidenceDetail(room.puzzle.content,id)+(originals[id]?'<button class="b1-original" data-r2="original-detail">원본 조사 문서 열기</button>':'')+'</article>';
}

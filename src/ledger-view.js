import {ledgerIds,ledgerRecords} from './ledger-records.js';
import {folderAvailable} from './reader-state.js';

const action=(id,label,face,disabled=false)=>'<button type="button" data-r2="'+id+'" aria-label="'+label+'" '+(disabled?'disabled':'')+'>'+face+'</button>';
export function ledgerRack(r){
  if(r.ledgerOpen)return '';
  return '<button type="button" data-r2="reader-file" class="b1-file '+(folderAvailable(r)?'loose':'')+'" '+(folderAvailable(r)?'':'disabled')+
    ' aria-label="'+(r.batch==='filed'?'통합 완료 기록철 다시 읽기':'기록철 유리에 올리기')+'"><span>기록철</span>'+(r.batch==='filed'?'<i>통합 완료</i>':'')+'</button>';
}
export function ledgerSpread(r){
  if(!r.ledgerOpen)return '';
  const entries=ledgerIds.slice(r.spread*2,r.spread*2+2).map((id,i)=>{
    const work=ledgerRecords[id];
    return '<section class="b2-entry" data-entry="'+id+'"><small>게재 기록 장부</small><h2 lang="zh-Hant">'+work.han+'</h2><h3>'+work.ko+
      '</h3><p>제'+work.volume+'권 제'+work.issues[0]+'호 · '+work.form+'</p><footer>'+(r.spread*2+i+1)+'</footer></section>';
  }).join('');
  return '<article class="b2-ledger" aria-label="기록철 원본 장부">'+entries+
    (r.batch?'<b class="b2-stamp">통합 완료</b>':'')+
    '<nav aria-label="장부 열람">'+action('ledger-prev','이전 두 쪽','‹ 이전',r.spread===0)+
    action('ledger-shelve','기록철 덮기','덮기')+action('ledger-next','다음 두 쪽','다음 ›',r.spread===5)+'</nav></article>';
}
export function timelineReport(decision){
  return '<article class="r2-leaf b2-result"><p class="r2-code" lang="en">FILE NO. NY-1915</p><h1>CASE 02. 시간의 흔적</h1><section><h2>2차 조사 완료</h2>'+
    '<p>복원한 기록에서 번역문의 구성은 게재 시기에 따라 다른 양상을 보였다.</p><p>제5권의 조사 자료에서는 문학 작품이, 제8권의 조사 자료에서는 비문학 작품이 두드러졌다.</p>'+
    '</section><section><p>서로 다른 형식으로 소개된 글들.</p><p>그 안에는 어떤 시대의 고민이 담겨 있었을까?</p></section>'+(decision || '<button class="c3-next" data-r2="report-next" aria-label="다음 장 · CASE 03 지면 너머의 세계">다음 장 <span aria-hidden="true">›</span></button>')+'</article>';
}

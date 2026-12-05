import {copy} from './research-copy.js';
import {reportCover} from './final-view.js';

export const reportNames = {
  'final-report':'최종 연구보고서', 'report-sources':'자료 출처 · 연구 방법',
  'report-approving':'보고서 승인 중', 'report-approved':'최종 승인 표지'
};
const typeset = s => s.replace(/[㐀-鿿]+/gu, text => '<span lang="zh-Hant">'+text+'</span>');
const p = s => '<p>'+typeset(s)+'</p>';
const code = s => '<small class="research-code" lang="en">'+s+'</small>';
function finding(index,body=''){
  const item=copy.findings[index];
  return '<section class="research-finding">'+code('RESEARCH FINDINGS / 0'+(index+1))+'<h2>'+item.title+'</h2>'+body+p(item.text)+'</section>';
}
function comparison(){
  return '<table class="research-table"><thead><tr><th>주제</th><th>제5권</th><th>제8권</th></tr></thead><tbody>'+
    [['연애, 결혼, 가족',4,1],['전쟁과 폭력',5,2],['노동, 빈곤, 계급',3,7],['사회주의와 혁명',0,12]].map(([theme,v5,v8])=>'<tr><th>'+theme+'</th><td>'+v5+'</td><td>'+v8+'</td></tr>').join('')+'</tbody></table>';
}
function spread(approved,replay){
  const people=[['震瀛(진영)',28],['周作人(주작인)',22],['胡適(호적)',6]];
  const bars='<div class="research-bars" aria-label="번역 관계 수">'+people.map(([name,n])=>'<div>'+typeset('<label>'+name+'</label>')+'<i style="width:'+n*13+'px"></i><b>'+n+'</b></div>').join('')+'</div>';
  const volumes='<div class="research-volumes">'+[[5,12,14,'문학 12/14편'],[8,5,56,'비문학 51/56편']].map(([v,a,b,t])=>'<div><label>제'+v+'권</label><i><em style="width:'+(100*a/b)+'%"></em></i><span>'+t+'</span></div>').join('')+'</div>';
  return '<article class="research-spread"><div class="research-page recto"><header>'+code(copy.code)+'<h1>'+typeset(copy.title)+'</h1><p>'+copy.subtitle+'</p></header>'+
    '<div class="research-totals"><strong>141</strong>개의 번역 항목 <i>·</i> <strong>173</strong>건의 게재 기록</div><section class="method">'+code('RESEARCH SCOPE &amp; METHODOLOGY')+'<h2>연구 대상 및 방법</h2>'+copy.methods.map(p).join('')+'</section>'+
    finding(0,bars)+finding(1,volumes)+'</div><div class="research-page verso">'+finding(2,comparison())+
    '<p class="research-footnote">권 안에서 같은 작품은 주제별 1회 집계. 본문·서문 및 동시대 해설 근거를 사용하고 잠정 분류는 제외했다.</p>'+
    finding(3)+'<section class="research-note">'+code('CURATORIAL NOTE')+'<h2>큐레이션 기획 의도</h2>'+p(copy.note)+'</section>'+
    '<footer><button data-r2="research-sources">자료 출처</button>'+(replay?'<button data-r2="research-replay">에필로그 다시 보기</button>':'')+'<button data-r2="'+(approved?'research-seal':'research-finish')+'">'+(approved?'승인 표지 열기':'보고서 완성하기')+'</button></footer></div></article>';
}
function sources(){
  return '<article class="research-source"><header>'+code('NY-1915 / SOURCES')+'<h1>자료 출처 · 연구 방법</h1></header>'+
    copy.source.map(([title,text])=>'<section><h2>'+title+'</h2>'+p(text)+'</section>').join('')+'</article>';
}
export function researchPane(room){
  const {phase,epilogue}=room.puzzle.final.report;
  if(room.panel==='final-report')return spread(phase==='approved',epilogue?.phase==='done');
  if(room.panel==='report-sources')return '<div inert aria-hidden="true">'+spread(phase==='approved',epilogue?.phase==='done')+'</div><div class="research-shade"></div>'+sources();
  return reportCover(phase);
}

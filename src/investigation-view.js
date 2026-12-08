import {cabinetFace,contentBackground,contentReport,contentSurface,keyImage} from './content-view.js';
import {contentNames} from './content-state.js';
import {researchPane,reportNames} from './research-report.js';
import {finalDetail,finalFeedback,finalIntro,historicalLeaf} from './final-view.js';
import {themeReport} from './theme-register-view.js';
import {timelineReport} from './ledger-view.js';
import {hypothesis,power,readerFace,readerIndex,restoredDetail} from './reader-view.js';
import { backIcon, phoneIcon, notebookIcon } from './investigation-icons.js';
import { notebookEntries, tabs, toolNames } from './investigation-state.js';
import { caseDecision } from './investigation-case-transfer.js';
import { supportOptions } from './investigation-support.js';

import { art, bundle, common, picture, rect } from './investigation-art.js';
import { caseBackground, caseLayers, caseTargets, caseControls, viewNames, stencilIcon, requestPage } from './cabinet-view.js';
export { common, bundle, leaf, rect } from './investigation-art.js';
import {workDetail,studyNames,studyArt,studyTargets,studyControls,studyNotebook} from './study-view.js';
import {boardView} from './board-view.js';
import {boardArt} from './folder-view.js';
const names = {...studyNames,...viewNames,...contentNames,room:'기록 수사실',desk:'책상',bookcase:'책장',reader:'기록 판독기',board:'수사 보드'};
export const backdrop = (id,c) => contentBackground[id] ?? (Object.hasOwn(studyNames,id)?studyArt+'shared/desk.png':caseBackground(id,c) ?? art + 'investigation-' + id + '.png');
function hit(id,label,d,transform='') {
  return `<path class="r2-hit" data-r2="${id}" aria-label="${label}" role="button" tabindex="0"
    transform="${transform}" d="${d}"><title>${label}</title></path>`;
}
const scale = 'scale(2.25882)';
const deskPaths = {
  room:'M 481 378 L 526 315 L 614 315 L 631 323 L 617 390 L 481 385 Z',
  desk:'M 645 188 Q 649 184 663 186 L 793 187 L 803 196 L 811 197 L 836 354 L 828 360 L 649 360 Z',
};
function targets(room,resources) {
  const view = room.view;
  const paths = [];
  if (room.reportRead && view === 'room') {
    paths.push(hit('desk',names.desk,'M 0 355 L 74 290 L 779 291 L 850 348 V 477 H 0 Z',scale),
      hit('bookcase',names.bookcase,'M 3 1 H 162 L 179 22 V 282 L 146 293 L 4 348 Z',scale),
      hit('board',names.board,'M 575 52 L 832 0 V 249 L 575 231 Z',scale));
  }
  if (view === 'bookcase') {
    // Middle wheels and lower escutcheon, measured on the approved 1672 × 941 shelf.
    const shelf = 'scale(1.148565)';
    if(!room.puzzle.unlocked) paths.push(hit('locked-number','숫자 보관함 잠금장치','M 841 421 L 993 420 L 994 520 L 842 521 Z',shelf));
    paths.push(hit('locked-key','열쇠 보관함 잠금장치','M 942 742 A 29 29 0 1 0 1000 742 A 29 29 0 1 0 942 742 Z',shelf));
  }
  if (view === 'room' || view === 'desk') {
    if (room.reportRead) {
      if(view==='room') paths.push(hit('reader',names.reader,'M 252 311 L 268 259 L 357 259 L 373 287 L 374 267 Q 371 252 383 255 Q 391 260 382 269 L 375 299 L 379 314 L 374 323 H 252 Z',scale));
      if(view==='desk') paths.push(hit('reader',names.reader,'M 100 119 L 111 53 L 215 53 L 226 84 L 229 68 Q 222 52 236 58 Q 243 64 233 72 L 228 100 L 231 127 L 101 134 Z',scale));
      const book=resources.objects.views[view].layers.dictionary;
      paths.push(hit('open-directory','번역가 사전 열람',book.silhouettePath,`scale(.75) translate(${book.pathOriginArt.join(' ')})`));
      for(const id of Object.keys(toolNames)) {
        if(room.held.includes(id)) continue;
        const l=resources.objects.views[view].layers[id];
        paths.push(hit(id,toolNames[id]+' 획득',l.silhouettePath,`scale(.75) translate(${l.pathOriginArt.join(' ')})`));
      }
    }
    paths.push(hit('report',room.puzzle.final.report?'최종 연구보고서 열기':room.puzzle.reader.started?'연구 가설 열기':'미완성 연구보고서 열기',deskPaths[view],scale));
    const p=resources.phones[view], [x,y,r,b]=p.receiverHitBoxLocal, [ox,oy]=p.patchXY;
    paths.push(hit('physical','전화기 수화기',`M ${x} ${y} H ${r} V ${b} H ${x} Z`,`scale(.75) translate(${ox} ${oy})`));
  }
  return `<svg class="r2-targets" viewBox="0 0 1920 1080" aria-label="${names[view]}">${paths.join('')}${caseTargets(room,resources.case,hit)}${studyTargets(room,resources.study,hit)}</svg>`;
}
function objects(room,resources,travel) {
  if(!['room','desk'].includes(room.view) || (!room.held.length&&!travel)) return '';
  const {layers}=resources.objects.views[room.view];
  return resources.objects.renderOrder.slice(1).filter(key=>{
    const id=key.replace('-shadow','');
    return !room.held.includes(id) && travel!==id;
  }).map(key=>picture(bundle+layers[key].file,layers[key].stageRect)).join('');
}
export function phoneLayers(view,resources) {
  if(!resources.phones[view])return '';
  const {patchXY,patchSize,rigidLiftXY}=resources.phones[view];
  const box=[...patchXY,...patchSize].map(n=>n*.75);
  return `<div class="r2-phone-layers" style="--lift-x:${rigidLiftXY[0]*.75}px;--lift-y:${rigidLiftXY[1]*.75}px">`+
    ['cradle-patch','lift-shadow','cord-lifted','handset'].map(id=>picture(common+'phone/'+view+'/'+id+'.png',box,'r2-'+id)).join('')+'</div>';
}
export function slots(room,resources,ui,force=false) {
  if(!force&&(room.view==='board'||['report','hypothesis','content-report'].includes(room.panel)))return '';
  return `<div class="r2-slots" aria-label="소지품">${[null,'stencil','magnifier','paper-knife','key'].map((id,i)=>{
    const hasTool=id==='stencil' ? room.puzzle.stencil==='slot' : id==='key'?room.puzzle.content.key==='slot':room.held.includes(id);
    const image=hasTool && !(id==='magnifier'&&ui.lens) ? `<img draggable="false" alt="" src="${id==='key'?keyImage:id==='stencil'?stencilIcon:bundle+resources.objects.inventory[id].retina}">` : '';
    const action=i===0?'notebook':hasTool?'slot-'+id:'';
    return `<button class="r2-slot" style="left:${24+i*72}px" aria-label="${i===0?'조사노트':hasTool?(id==='key'?'내용 검토 자료 보관함 열쇠':id==='stencil'?'판독지':toolNames[id]):'빈 소지품 칸'}" ${action?'data-r2="'+action+'"':'disabled'}>${i===0?notebookIcon:image}</button>`;
  }).join('')}</div>`;
}
function report() {
  return `<article class="r2-leaf"><p class="r2-code" lang="en">FILE NO. NY-1915</p><h1>미완성 연구보고서</h1>
    <section><h2>최초 가설</h2><p>중국 근대 번역의 주요 인물인 <span lang="zh-Hant">嚴復</span>(엄복)은 『신청년』의 번역 활동에서도 중심적인 역할을 했을 것이다.</p></section>
    <section><h2>조사 목표</h2><p>번역 기록에 남은 표식을 대조하고, 번역자와 작품 사이의 관계를 복원한다.</p></section></article>`;
}
function notebook(room,resources) {
  const tab=room.tab;
  const c=room.puzzle,all=notebookEntries(room,tab);
  if(tab==='clues'){
    if(c.request)all.push('<button data-r2="note-request" class="c1-note-link">열람 신청서 열기</button>');
    for(const i of c.rows){
      const r=resources.case.rows[i];
      all.push('<span lang="zh-Hant">'+r.originalTitle+'</span><small>'+r.koreanTitle+' · 제'+r.volume+'권 제'+r.issue+'호</small>');
    }
  }
  all.push(...studyNotebook(room,resources.study,tab));
  const page=Math.min(room.notePage,Math.max(0,Math.ceil(all.length/6)-1));
  const entries=all.slice(page*6,page*6+6);
  const paging=(left)=>'<span class="r2-page '+(left?'left':'right')+'">'+(page*2+(left?1:2))+'</span>'+
    ((left?page>0:(page+1)*6<all.length)?'<button class="c1-note-turn '+(left?'left':'right')+'" data-r2="'+(left?'note-prev':'note-next')+'">'+(left?'이전':'다음')+'</button>':'');
  const split=Math.ceil(entries.length/2);
  const column=(items,right)=>`<div class="r2-entries ${right?'right':''}">${items.map(title=>`<p>${title}</p>`).join('')}</div>`;
  return picture(common+'notebook/open-blank.png',resources.book.spread,'r2-spread')+
    resources.book.tabs.map(t=>{
      const active=t.key===tab;
      const box=[t.x,active?t.ySelected:t.yIdle,t.width,active?t.hSelected:t.hIdle];
      return `<button class="r2-tab" aria-pressed="${active}" data-r2="tab-${t.key}" style="${rect(box)};background-image:url('${common}notebook/${t.key}-${active?'selected':'idle'}.png')">${t.label}</button>`;
    }).join('')+
    `<h2 class="r2-notetitle"><small>조사 노트</small>${tabs[tab]}</h2>${column(entries.slice(0,split),false)}${column(entries.slice(split),true)}${paging(true)}${paging(false)}`;
}
function escapeDialogue(text) {
  return text.replace(/[&<>]/g, char=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[char]);
}
function transferReceipt(current, all) {
  const next=current.id==='final'?'교차 조사 기록을 정리합니다. 역자 서문과 후속 자료는 직접 열 수 있습니다.'
    :all?'보고서를 받을 때마다 다음 사건도 인수할지, 직접 조사할지 고를 수 있습니다.'
      :'현재 사건의 조사보고서를 전달합니다. 다음 사건은 보고서의 다음 장을 넘기면 시작됩니다.';
  const heading=all?'남은 조사 기록 인계서':'조사 기록 인계서';
  return `<section class="r2-callshade r2-transfer-shade" role="dialog" aria-modal="true" aria-label="${heading}">
    <div class="r2-call r2-transfer"><h2>${heading}</h2>
      <p class="r2-transfer-case"><strong>${escapeDialogue(current.number+' · '+current.title)}</strong></p>
      <p>이미 확보한 기록은 보존하고, ${all?'남은 사건의 기록을 한 사건씩 복원합니다.':'이 사건에 남아 있는 단서와 사본, 관계를 복원합니다.'}</p>
      <p>${next}</p>
      <div class="r2-call-actions"><button data-r2="support-case-confirm">기록 인수하기</button><button data-r2="support-case-cancel">취소</button></div>
    </div></section>`;
}
export function phoneCall(room, hint, preview, support={}) {
  const { offered, offeredCase, offeredAll, receipt, all, confirmation, reply } = support;
  if(receipt&&!reply)return transferReceipt(receipt,all);
  const menu = !hint && !confirmation && !reply;
  const enabled = id => id==='support-hint'||id==='support-solve'&&Boolean(offered)||id==='support-case'&&Boolean(offeredCase)||id==='support-all'&&Boolean(offeredAll);
  const options = preview ? supportOptions : supportOptions.filter(([id])=>enabled(id));
  const prompt = reply ? '' : confirmation ? '다음 조사 과제를 해결할까요?' : hint?.text ?? '어떤 도움이 필요하십니까?';
  return `<section class="r2-callshade" role="dialog" aria-label="수사관 전화"><div class="r2-call ${room.phone==='physical'?room.view:'hudcall'}" ${menu?'data-support-menu':''}>
    <h2>수사관</h2><p aria-live="polite" ${reply?'tabindex="-1"':''}>${prompt}</p>
    ${menu ? `<ul class="r2-support-options" aria-label="조사 지원 선택">${options.map(([id,title,description])=>
      `<li><button type="button" data-r2="${id}" ${enabled(id)?'':'disabled'}><strong>${title}</strong><small>${description}</small></button></li>`).join('')}</ul>` : ''}
    ${confirmation&&!reply?`<p class="r2-support-task"><strong>${escapeDialogue(offered.label)}</strong></p>
      <div class="r2-call-actions"><button data-r2="support-confirm">해결 확인</button><button data-r2="support-cancel">취소</button></div>`:
      reply?'':`<div class="r2-call-actions">${hint?.next?`<button data-r2="hint">${hint.next}</button>`:''}
      <button data-r2="hangup">통화 종료</button></div>`}</div></section>`;
}
function roomGuide(room){
  if(room.view!=='room'||room.panel||room.phone)return '';
  const c=room.puzzle;
  let text;
  if(c.final.report?.epilogue?.phase==='done')text='오른쪽 벽의 보드와 책상 위의 승인 보고서를 다시 열 수 있습니다.';
  else if(!room.reportRead)text='책상 위의 연구보고서를 눌러 첫 조사를 시작하십시오.';
  else if(c.final.started)text='오른쪽 벽의 수사 보드에서 교차 조사를 이어가십시오.';
  else if(c.content.started)text=c.content.key==='pocket'?'책상 위 보고서의 포켓을 살펴보십시오.':!c.content.unsealed?'왼쪽 책장의 아래 보관함을 살펴보십시오.':c.content.register==='returned'?'오른쪽 벽의 수사 보드를 누르십시오.':'가운데 책상에서 내용 검토 자료를 펼치십시오.';
  else if(c.reader.started)text=c.reader.batch==='filed'?'오른쪽 벽의 수사 보드를 누르십시오.':'책상 위 기록 판독기를 누르십시오.';
  else if(!c.request)text='가운데 책상을 눌러 열람 신청서를 펼치십시오.';
  else if(c.board.reported)text='오른쪽 수사 보드에서 1차 조사보고서를 펼치십시오.';
  else if(Object.values(c.board.edges).filter(value=>value==='fixed').length===6&&c.board.attached.length<4)text='가운데 책상의 조사 책상에서 기록철과 봉투를 펼치십시오.';
  else if(c.unlocked)text=c.study.identified.length>=6?'오른쪽 벽의 수사 보드에서 조사 기록을 확인하십시오.':'왼쪽 책장의 열린 보관함에서 작품을 고르십시오.';
  else text=c.aligned?'왼쪽 책장의 숫자 자물쇠를 살펴보십시오.':c.rows.length?'가운데 책상의 중앙 서랍을 살펴보십시오.':'왼쪽 책장에서 게재 색인을 펼치십시오.';
  return '<p class="a3-guide">'+text+'</p>';
}
export function markup(room,resources,hint,travel,ui,preview,support) {
  const pane=room.panel,ph=room.phone;
  const b=room.puzzle.board;
  const next=caseDecision(room);
  const choice=next?`<div class="r2-report-decision" role="group" aria-label="다음 사건 진행 방식">
    <p>다음 사건 · ${escapeDialogue(next.number+' '+next.title)}</p>
    <button type="button" data-r2="transfer-continue">계속 인수하기</button>
    <button type="button" data-r2="transfer-direct">직접 조사하기</button>
  </div>`:'';
  const wall=room.view==='room'&&Object.keys(b.positions).length?'<div class="a5-wall">'+boardView(room.puzzle.study,b,resources.study,true)+'</div>':'';
  const result=()=>'<article aria-label="'+resources.study.report.title+'" class="a5-report">'+
    picture(boardArt+'report/leaf.png',[0,0,1092,726],'a3-paper')+
    picture(boardArt+'report/lettering.png',[0,0,1092,726],'a5-result-ink')+
    (choice || picture(boardArt+'report/page-corner.png',[0,0,1092,726],'b1-corner')+
      '<button class="b1-next" data-r2="report-next" aria-label="다음 장 · CASE 02 시간의 흔적"></button>')+
    '<span class="a5-sr">'+[resources.study.report.status,...resources.study.report.paragraphs].join(' ')+'</span></article>';
  return `<section class="r2" aria-label="${names[room.view]}" data-view="${room.view}">
    <div class="r2-artplane"><img class="r2-world" draggable="false" src="${backdrop(room.view,room.puzzle)}" alt="${names[room.view]}">
    ${wall}${cabinetFace(room.view,room.puzzle.content)}${objects(room,resources,travel)}${caseLayers(room,resources.case,travel)}${room.puzzle.reader.started?power(room.view):''}${ph?phoneLayers(room.view,resources):''}</div>
    <div class="r2-space" ${pane||ph?'inert':''}>${roomGuide(room)}${targets(room,resources)}${caseControls(room,resources.case)}${studyControls(room,resources.study,ui,travel)}${readerFace(room,resources)}${contentSurface(room,resources.study,ui)}
    ${room.view==='room'&&!room.reportRead?'<i class="r2-glimmer"></i>':''}</div>
    <div class="r2-inventory" ${pane||ph?'inert':''}>${slots(room,resources,ui)}</div>
    ${pane?`<section class="r2-modal ${reportNames[pane]?'research-modal':''}" aria-label="${reportNames[pane]|| (pane==='historical-leaf'?'역자 서문 2':pane==='final-intro'?'FINAL CASE 보이지 않는 연결':pane==='final-detail'?'교차 조사 상세 기록':pane==='final-feedback'?'교차 조사 판정 기록':pane==='theme-result'?'3차 조사보고서':pane==='content-report'?'CASE 03 지면 너머의 세계':pane==='timeline-result'?'2차 조사보고서':pane==='hypothesis'?'CASE 02 시간의 흔적':pane==='reader-index'?'게재 색인':pane==='result'?'1차 조사보고서':['work-detail','work-original'].includes(pane)?'작품 상세 기록':pane==='report'?'미완성 연구보고서':pane==='request-copy'?'열람 신청서':'조사 노트')}" role="dialog" ${ph?'inert':''}>
    ${reportNames[pane]?researchPane(room):pane==='historical-leaf'?historicalLeaf():pane==='final-intro'?finalIntro():pane==='final-detail'?finalDetail(room,resources.study):pane==='final-feedback'?finalFeedback(room):pane==='theme-result'?themeReport(choice):pane==='content-report'?contentReport(room.puzzle.content):pane==='timeline-result'?timelineReport(choice):pane==='hypothesis'?hypothesis():pane==='reader-index'?readerIndex(room.puzzle.reader,resources.case):pane==='result'?result():pane==='work-original'?workDetail(room,resources.study)+'<button class="b1-original-back" data-r2="published-detail">게재 기록으로</button>':pane==='work-detail'?(restoredDetail(room,resources.study)||workDetail(room,resources.study)):pane==='report'?report():pane==='request-copy'?requestPage(resources.case):notebook(room,resources)}<button class="r2-x ${pane}" data-r2="close" aria-label="닫기">×</button></section>`:''}
    <nav class="r2-nav"><button data-r2="back" aria-label="복귀" title="복귀">${backIcon}</button>
    <button class="r2-support-button" data-r2="hud" aria-label="조사 지원" aria-describedby="r2-support-tip" aria-haspopup="dialog" aria-expanded="${Boolean(ph)}">
      ${phoneIcon}<span class="r2-support-label">조사 지원</span>
      <span class="r2-support-tip" id="r2-support-tip">힌트 및 조사 해결 지원</span>
      <span class="r2-support-nudge" aria-hidden="true">도움이 필요하십니까?</span></button></nav>${ph?phoneCall(room,hint,preview,support):''}
    </section>`;
}

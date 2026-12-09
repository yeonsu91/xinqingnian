import {roomRevealed,nextRoomLit} from './epilogue-state.js';
import { artFiles, doors, place, props } from './art.js';
import { archiveLightingMarkup } from './archive-lighting.js';

function mark() {
  return '<span lang="zh-Hant">新青年 記錄館</span>';
}

function facadeSign() {
  return `<h1 class="facade-sign">${mark()}</h1>`;
}

export function exteriorMarkup() {
  return `
    <img class="plate" alt="" src="${artFiles.archive}" draggable="false">
    <div class="exterior-shade" aria-hidden="true"></div>
    ${facadeSign()}
    <div class="arrival">
      <div>
        <p class="invitation">100년 전, 누군가는 새로운 세계를 번역했다.<br>그들이 남긴 기록 속으로 당신을 초대합니다.</p>
        <p class="fullscreen-hint">영문 <kbd>F</kbd> 키를 누르면 전체 화면으로 전환됩니다.</p>
      </div>
      <button type="button" class="entrance" data-enter>기록관에 입장하다</button>
    </div>`;
}

export function archiveMarkup(completed, reveal, epilogue, lastReturn, transition, hasPacket, publicationId) {
  const editorialDone = !!lastReturn;
  const printingDone = hasPacket && !!publicationId && ['04','05'].includes(lastReturn);
  const exhibitionDone = printingDone && lastReturn === '05';
  const modes = {
    '01': completed && !reveal ? 'opened' : 'lit',
    '02': roomRevealed(epilogue) ? 'opened' : completed && !reveal ? 'lit' : 'locked',
    '03': editorialDone ? 'opened' : nextRoomLit(epilogue) ? 'lit' : 'preview',
    '04': printingDone ? 'opened' : editorialDone && hasPacket ? 'lit' : 'locked',
    '05': exhibitionDone ? 'opened' : printingDone ? 'lit' : 'preview',
  };
  const rooms = doors.map(({ id, name, box, light }) => {
    const mode = modes[id] ?? 'locked';
    const printEntrance = id==='04' && mode==='lit';
    const preview = mode === 'preview' || (id === '03' && !nextRoomLit(epilogue));
    const label = preview ? '안내 확인 후 입장 가능' : { opened: '완료, 재방문 가능', lit: '입장 가능', locked: '미개방' }[mode];
    return `
      <button type="button" class="door" data-door="${id}" data-mode="${mode}"
          style="${place(box)}"
          aria-label="${id} ${name}, ${label}" ${mode === 'locked' ? 'disabled' : ''} ${preview ? 'data-quick-entry aria-haspopup="dialog"' : ''}>
        ${id === '01' ? `<img class="cutaway" src="${artFiles.cutaway}" alt="" draggable="false">` : ''}
        ${id==='02'&&epilogue?`<img class="cutaway" src="${artFiles.roomTwoCutaway}" alt="" draggable="false">`:''}
        ${id==='03'&&editorialDone?'<span class="cutaway editorial-opening"><img class="editorial-cutaway" src="/xinqingnian/assets/art/room03/bg_r03_editorial_v02.png" alt="" draggable="false"></span>':''}
        ${id==='04'&&printingDone?'<span class="cutaway printing-opening"><img src="/xinqingnian/assets/art/room04/approved/bg-r04-overview-v02.webp" alt="" draggable="false"></span>':''}
        ${id==='05'&&exhibitionDone?`<span class="cutaway exhibition-opening" aria-hidden="true"><span class="exhibition-opening__room"><img src="${artFiles.exhibition}" alt="" draggable="false"><span class="exhibition-opening__sign" lang="zh-Hant">新青年 2026</span><span class="exhibition-opening__frame"><span class="exhibition-opening__page"></span></span></span></span>`:''}
        ${id==='05'&&!exhibitionDone?'<i class="door-light editorial-light" aria-hidden="true"></i>':''}
        ${printEntrance?'<i class="door-light editorial-light" aria-hidden="true"></i>':''}
        ${id==='03'&&!editorialDone?'<i class="door-light editorial-light" aria-hidden="true"></i>':''}
        ${light ? `<img class="door-light" src="${light}" alt="" draggable="false">` : ''}
        <span class="door-mark" aria-hidden="true"><span>${id}</span><strong>${name}</strong></span>
      </button>`;
  }).join('');

  return `
    ${archiveLightingMarkup(epilogue, lastReturn, transition)}
    ${facadeSign()}
    <div class="doors" ${transition?.to==='afternoon'&&printingDone?'data-print-reveal="waiting"':''}
      ${transition?.to==='sunset'&&exhibitionDone?'data-exhibition-reveal="waiting"':''} role="group" aria-label="기록관 공간">${rooms}</div>`;
}

export function roomMarkup() {
  const objects = Object.entries(props).map(([name, prop]) => `
    <div class="desk-prop" style="${place(prop.box)};--shape:${prop.shape ?? 'inset(0)'}" data-prop-holder="${name}" hidden>
      <button type="button" data-prop="${name}" aria-label="${prop.label}"></button>
      <img src="${prop.image}" alt="" draggable="false">
    </div>`).join('');

  return `
    <img class="plate" alt="" src="${artFiles.room}" draggable="false">
    <div class="room-vignette" aria-hidden="true"></div>
    <div class="unlit" aria-hidden="true"></div>
    ${objects}
    <div class="evidence-layer" hidden></div>
    <div class="permit-layer" hidden>${permitMarkup()}</div>
    ${dialogueMarkup({ label: '수사관과의 대화', speaker: '수사관', choices: true })}
    <p class="permit-notice" role="status" hidden>기록 열람 허가증을 획득했습니다.</p>`;
}

export function dialogueMarkup({ label, speaker, choices = false }) {
  return `<section class="dialogue" aria-label="${label}" hidden>
      ${choices ? '<div class="choices" role="group" aria-label="답변 선택" tabindex="-1" hidden></div>' : ''}
      <button class="conversation" type="button" aria-label="대사 진행">
        ${speaker ? `<span class="speaker">${speaker}</span>` : ''}
        <span class="speech" aria-hidden="true"></span>
        <span class="dialogue-arrow" aria-hidden="true" hidden></span>
      </button>
    </section>`;
}

export function evidenceMarkup(name) {
  const content = name === 'magazine'
    ? `<img class="cover" src="${artFiles.cover}" alt="『新青年(신청년)』 제2권 제1호 실제 표지" draggable="false">`
    : `<article class="report-paper" aria-label="미완성 연구보고서 표지">
         <div class="document-masthead">${mark()}<span>(신청년 기록관)</span></div>
         <p class="document-code">FILE NO. NY-1915</p>
         <h2>미완성 연구보고서</h2>
         <p class="report-subtitle">『<span lang="zh-Hant">新青年</span>(신청년)』의 번역 활동에 관한 연구</p>
         <div class="rejected-stamp"><strong>반려</strong><span>NOT APPROVED</span></div>
         <div class="report-details">
           <p>반려 사유: 일부 연구 가설과 실제 번역 기록 사이에 불일치가 발견됨.</p>
           <p>재검토 대상: 총 네 가지 가설</p>
           <p>최종 결론 작성 보류.</p>
         </div>
       </article>`;
  return `<div class="evidence-shade"></div>
    <section class="evidence-sheet" data-evidence="${name}" aria-label="${name === 'magazine' ? '잡지 표지' : '보고서 표지'}">
      ${content}
      <button type="button" class="close-button evidence-close" data-close-evidence aria-label="${name === 'magazine' ? '잡지' : '보고서'} 닫기" hidden>×</button>
    </section>`;
}

function permitMarkup() {
  return `
    <div class="evidence-shade"></div>
    <article class="permit-paper" aria-label="기록 열람 허가증">
      <h2>기록 열람 허가증</h2>
      <p class="permit-english" lang="en">ARCHIVE ACCESS PERMIT</p>
      <dl>
        <div><dt>사건 번호:</dt><dd class="document-code">NY-1915</dd></div>
        <div><dt>신분:</dt><dd>임시 조사원</dd></div>
        <div><dt>소속:</dt><dd>신청년 기록관</dd></div>
        <div><dt>허가 구역:</dt><dd>제2실 기록 수사실</dd></div>
        <div><dt>조사 대상:</dt><dd>미완성 연구보고서</dd></div>
      </dl>
      <p class="permit-tail">모든 판단은 기록과 증거에 근거할 것.</p>
      <div class="permit-stamp" hidden><strong lang="zh-Hant">許可</strong><span lang="en">ACCESS GRANTED</span></div>
      <button type="button" class="permit-target" data-take-permit aria-label="기록 열람 허가증 획득" hidden></button>
    </article>`;
}

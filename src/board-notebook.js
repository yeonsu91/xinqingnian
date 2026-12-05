import {common,picture} from './investigation-art.js';
import {marks,signatureAct} from './study-state.js';
import {studyArt} from './study-view.js';

function signaturePage(work,study,people,revealed) {
  const found=marks[work.document].filter(id=>study.captured.includes(id));
  const canReveal=found.some(id=>study.identified.includes(id));
  const entries=found.map(id=>{
    const act=signatureAct(work.document,id);
    const name=revealed&&study.identified.includes(id)?people[id]:null;
    return `<li>${act?`<span class="a4-note-act">${act}</span>`:''}
      <div class="a4-note-imprint"><img src="${studyArt}shared/signs/SIG-${id}.svg" alt="${act?act+' 사인':'문서 사인'}">
      ${name?`<span class="a4-note-name"><b lang="zh-Hant">${name.han}</b> ${name.ko}</span>`:''}</div></li>`;
  }).join('');
  return `<h3 lang="zh-Hant">${work.originalTitle}</h3><p class="a4-note-title-ko">${work.koreanTitle}</p>
    ${entries?`<ul class="a4-note-signs">${entries}</ul>`:'<p class="a4-note-empty">아직 찾은 사인이 없습니다.</p>'}
    ${canReveal?`<button type="button" data-note-reveal aria-expanded="${revealed}">${revealed?'대조 기록 접기':'대조 기록 펼치기'}</button>`:''}`;
}

export function openBoardNotebook({scene,study,data,layout,initialWork,sound,onClose}) {
  const works=data.records.filter(row=>study.seen.includes(row.document));
  const note=document.createElement('dialog');
  note.className='a4-notes';
  note.setAttribute('aria-labelledby','a4-notes-title');
  note.innerHTML=`<div class="a4-notes-stage">
    ${picture(common+'notebook/open-blank.png',layout.spread,'r2-spread')}
    <section class="a4-notes-index"><h2 id="a4-notes-title">조사 노트</h2>
      <p>조사한 작품</p><div class="a4-notes-works">${works.map(row=>
        `<button type="button" data-note-work="${row.work}" aria-pressed="false">${row.koreanTitle}</button>`).join('')||
        '<p class="a4-note-empty">아직 조사한 작품이 없습니다.</p>'}</div></section>
    <section class="a4-notes-page" aria-label="작품 조사 기록" aria-live="polite"></section>
    <button type="button" class="a4-notes-close">노트 덮기</button></div>`;

  const page=note.querySelector('.a4-notes-page');
  let selected=works.find(row=>row.work===initialWork),revealed=false;
  function showPage(){
    for(const button of note.querySelectorAll('[data-note-work]')){
      button.setAttribute('aria-pressed',String(button.dataset.noteWork===selected?.work));
    }
    page.innerHTML=selected?signaturePage(selected,study,data.people,revealed):
      works.length?'<p class="a4-note-empty">왼쪽에서 작품을 고르십시오.</p>':'';
  }
  function dismiss(){
    if(!note.isConnected)return;
    note.close();note.remove();
    sound.effect('putdown');onClose();
  }
  showPage();
  note.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
  note.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(button.classList.contains('a4-notes-close')){dismiss();return;}
    if(button.hasAttribute('data-note-reveal')){
      revealed=!revealed;showPage();page.querySelector('[data-note-reveal]').focus({preventScroll:true});
    }else if(button.dataset.noteWork){
      selected=works.find(row=>row.work===button.dataset.noteWork);revealed=false;showPage();
    }
    sound.effect('paper');
  });
  note.addEventListener('close',dismiss,{once:true});
  scene.querySelector('.r2').append(note);
  note.showModal();
  (note.querySelector('[data-note-work][aria-pressed="true"]')||
    note.querySelector('[data-note-work],.a4-notes-close')).focus({preventScroll:true});
  sound.effect('folder');
  return note;
}

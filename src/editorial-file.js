import { editorialArt } from './editorial-view.js';
import { filePageSize, works } from './editorial-circulation.js';

export function manuscriptFile(desk, {state, turn, openWork, onClose}) {
  const tab = document.createElement('button');
  tab.type='button';
  tab.className='manuscript-file-tab';
  tab.setAttribute('aria-haspopup','dialog');
  tab.ariaLabel='열람 원고 파일 열기';
  tab.innerHTML='<span class="file-tab-label"><b lang="zh-Hant">閱覽原稿</b><small>열람 원고 파일</small></span>';
  tab.onclick=()=>turn(0);
  const panel=document.createElement('section');
  panel.className='manuscript-file-panel';
  panel.setAttribute('role','dialog');
  panel.ariaLabel='열람 원고 파일';
  panel.hidden=true;
  panel.innerHTML='<header><h2>열람 원고 파일</h2><button type="button" class="file-close" aria-label="파일 닫기">×</button></header>'
    +'<div class="file-entries"></div><footer><button type="button" data-file-step="-1" aria-label="이전 쪽">‹</button>'
    +'<span class="file-pagination"></span><button type="button" data-file-step="1" aria-label="다음 쪽">›</button></footer>';
  panel.querySelector('.file-close').onclick=onClose;
  panel.onclick=event=>{
    const entry=event.target.closest('[data-file-work]');
    if(entry) openWork(entry.dataset.fileWork,entry);
    const step=event.target.closest('[data-file-step]');
    if(step) turn(state().filePage+Number(step.dataset.fileStep));
  };
  function render() {
    const {filePage,deliveredManuscripts,readManuscripts,adoptedManuscripts}=state();
    panel.hidden=filePage===null;
    if(panel.hidden) return;
    const pages=Math.ceil(deliveredManuscripts.length/filePageSize);
    const entries=deliveredManuscripts.slice(filePage*filePageSize,(filePage+1)*filePageSize).map(id=>{
      const work=works.get(id);
      const read=readManuscripts.includes(id), adopted=adoptedManuscripts.includes(id);
      const entry=document.createElement('button');
      entry.type='button';
      entry.dataset.fileWork=id;
      entry.className='file-entry';
      entry.setAttribute('aria-haspopup','dialog');
      const art=new Image();
      art.src=editorialArt+'manuscripts/'+work.art;
      art.alt='';
      const title=document.createElement('span');
      title.className='file-entry-title';
      title.textContent=read ? work.title.ko : work.coverLine;
      const status=document.createElement('small');
      status.className='file-entry-status';
      status.textContent=adopted?'채택됨':read?'열람 완료':'미열람';
      entry.dataset.adopted=String(adopted);
      entry.append(art,title,status);
      return entry;
    });
    panel.querySelector('.file-entries').replaceChildren(...entries);
    panel.querySelector('.file-pagination').textContent=(filePage+1)+' / '+pages;
    panel.querySelector('[data-file-step="-1"]').disabled=filePage===0;
    panel.querySelector('[data-file-step="1"]').disabled=filePage+1===pages;
  }
  desk.append(tab,panel);
  return {tab,panel,render};
}

export function chooseReplacement(reader, ids, incoming, confirm, cancel) {
  const page=document.createElement('section');
  page.className='manuscript-exchange';
  page.setAttribute('role','dialog');
  page.ariaLabel='채택 원고 교체';
  page.innerHTML='<button type="button" class="file-close" aria-label="교체 취소">×</button>'
    +'<h2>어느 원고와 교체할까요?</h2><p></p><div class="exchange-works"></div>'
    +'<button type="button" class="exchange-confirm" disabled>선택한 원고와 교체하기</button>';
  page.querySelector('p').textContent='새로 담을 원고 『'+incoming.title.ko+'』';
  const list=page.querySelector('.exchange-works');
  const submit=page.querySelector('.exchange-confirm');
  let selected;
  for (const id of ids) {
    const work=works.get(id), button=document.createElement('button');
    button.type='button';button.dataset.replace=id;button.setAttribute('aria-pressed','false');
    const art=new Image();art.src=editorialArt+'manuscripts/'+work.art;art.alt='';
    const name=document.createElement('span');name.textContent=work.title.ko;
    button.append(art,name);list.append(button);
    button.onclick=()=>{
      selected=id;
      for(const b of list.children) b.setAttribute('aria-pressed',String(b===button));
      submit.disabled=false;
    };
  }
  const book=reader.querySelector('.manuscript-book'), stamp=reader.querySelector('.adoption-stamp');
  book.inert=stamp.inert=true;
  function close() { page.remove();book.inert=stamp.inert=false; }
  page.querySelector('.file-close').onclick=()=>{close();cancel();};
  submit.onclick=()=>{close();confirm(selected);};
  reader.append(page);
  page.querySelector('.file-close').focus({preventScroll:true});
}

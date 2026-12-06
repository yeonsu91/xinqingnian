import { works } from './editorial-circulation.js';
import { variants } from './manuscript-variants.js';
import { editorialArt } from './editorial-view.js';

function manuscriptCard(id, {finalManuscripts, representativeId, confirmedEdits}) {
  const work = works.get(id);
  const card = document.createElement('article');
  card.className = 'tray-manuscript';
  const read = document.createElement('button');
  read.className = 'tray-cover';
  read.type = 'button';
  read.dataset.trayWork = id;
  read.ariaLabel = work.title.ko + ' 열람';
  read.setAttribute('aria-haspopup','dialog');
  read.innerHTML = '<img alt="" draggable="false"><span class="tray-caption"><span lang="zh-Hant"></span>'
    + '<strong></strong><span class="adoption-imprint" lang="zh-Hant">採用</span></span>';
  read.querySelector('img').src = editorialArt + 'manuscripts/' + work.art;
  read.querySelector('.tray-caption > span').textContent = work.title.zh;
  read.querySelector('strong').textContent = work.title.ko;
  card.append(read);
  if (confirmedEdits[representativeId]) {
    const option = confirmedEdits[id];
    const lead = id === representativeId;
    read.dataset.editWork = id;
    read.removeAttribute('aria-haspopup');
    read.ariaLabel = (lead ? '대표 원고 ' : '') + work.title.ko + (option ? ' '+option+'안 다시 편집' : ' 편집');
    const status = document.createElement('span');
    status.className = 'issue-status';
    status.textContent = option ? '편집안 '+option+' 확정' : '기본 문안';
    const imprint = read.querySelector('.adoption-imprint');
    imprint.replaceWith(status);
    if (option) {
      const headline = document.createElement('span');
      headline.className = 'issue-headline';
      headline.textContent = variants[id].options[option].title;
      status.after(headline);
    }
    if (lead) {
      const ribbon = document.createElement('span');
      ribbon.className = 'rep-ribbon';
      ribbon.ariaLabel = '대표 원고';
      card.append(ribbon);
    }
  } else if (finalManuscripts) {
    const select = document.createElement('button');
    select.type = 'button';
    select.className = 'rep-select';
    select.dataset.representative = id;
    select.ariaLabel = work.title.ko + ' 대표 원고로 선택';
    select.textContent = '대표 원고로 선택';
    card.append(select);
  } else {
    const undo = document.createElement('button');
    undo.type = 'button';
    undo.className = 'tray-undo';
    undo.dataset.undo = id;
    undo.ariaLabel = work.title.ko + ' 채택 취소';
    undo.textContent = '채택 취소';
    card.append(undo);
  }
  return card;
}

export function editorialTray(desk,{state,open,close,read,withdraw,finish,select,edit,complete,clock,reduced,focus,cue}) {
  const prop = desk.querySelector('[data-editorial-prop="PROP-R03-ADOPTED-TRAY"]');
  const hit = document.createElement('button');
  hit.type = 'button';
  hit.className = 'tray-hit';
  hit.style.cssText = prop.style.cssText;
  hit.style.zIndex = 30;
  hit.ariaLabel = hit.title = '채택 원고함 열기';
  hit.setAttribute('aria-haspopup','dialog');
  hit.innerHTML = '<span class="tray-index-tab" hidden>원고 확인</span>';
  hit.onclick = open;

  const panel = document.createElement('section');
  panel.className = 'tray-selection';
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-labelledby','tray-heading');
  panel.hidden = true;
  panel.innerHTML = '<header><h2 id="tray-heading"></h2><button type="button" class="tray-close" aria-label="채택 원고함 닫기">×</button></header>'
    + '<div class="tray-cards"></div><button type="button" class="tray-finalize">수록 원고 확정</button>';
  const completeButton = document.createElement('button');
  completeButton.type = 'button';
  completeButton.className = 'tray-finalize issue-finish';
  completeButton.textContent = '최종 편집 완료';
  completeButton.onclick = complete;
  completeButton.hidden = true;
  panel.append(completeButton);
  const cards = panel.querySelector('.tray-cards');
  const submit = panel.querySelector('.tray-finalize');
  const prompt = document.createElement('div');
  prompt.className = 'tray-prompt';
  prompt.setAttribute('role','dialog');
  prompt.setAttribute('aria-labelledby','selection-question');
  prompt.innerHTML = '<section><header><span lang="zh-Hant">新青年</span> 2026</header><h2>수록 원고 확인</h2>'
    + '<p id="selection-question">선택한 네 편의 이야기를 특별호에 담으시겠습니까?</p>'
    + '<footer><button type="button" class="tray-explore">조금 더 둘러보기</button>'
    + '<button type="button" class="tray-commit">이 원고로 편집하기</button></footer></section>';
  prompt.hidden = true;
  let proposed = null;
  function resetPrompt() {
    proposed = null;
    panel.inert = false;
    prompt.hidden = true;
  }
  panel.querySelector('.tray-close').onclick = close;
  panel.onclick = event => {
    const undo = event.target.closest('[data-undo]');
    const cover = event.target.closest('[data-tray-work]');
    const tab = event.target.closest('[data-representative]');
    if (tab) select(tab.dataset.representative);
    if (undo) withdraw(undo.dataset.undo);
    if (cover?.dataset.editWork) edit(cover.dataset.editWork);
    else if (cover) read(cover.dataset.trayWork,cover);
  };
  submit.onclick = () => {
    const { adoptedManuscripts, finalManuscripts } = state();
    if (!state().trayOpen || adoptedManuscripts.length !== 4 || finalManuscripts || proposed) return;
    proposed = [...adoptedManuscripts];
    prompt.hidden = false;
    panel.inert = true;
    cue('editorialPage');
    focus('.tray-explore');
  };
  prompt.querySelector('.tray-explore').onclick = () => {resetPrompt(); close();};
  prompt.querySelector('.tray-commit').onclick = () => {
    if (proposed) finish([...proposed]);
  };
  desk.append(hit,panel,prompt);

  function render() {
    const {adoptedManuscripts,finalManuscripts}=state();
    panel.dataset.finalized = String(!!finalManuscripts);
    cards.dataset.count = String(adoptedManuscripts.length);
    panel.querySelector('h2').textContent = state().confirmedEdits[state().representativeId] ? '수록 원고 편집' : finalManuscripts ? '확정된 수록 원고' : '채택 원고';
    panel.querySelector('.tray-close').hidden = !!finalManuscripts;
    completeButton.hidden = !state().confirmedEdits[state().representativeId] || !!state().editingId || !!state().issueResult;
    submit.hidden = adoptedManuscripts.length !== 4 || !!finalManuscripts;
    cards.replaceChildren(...adoptedManuscripts.map(id => manuscriptCard(id,state())));
  }
  function spread(editedId, proofRect) {
    const drawer = prop.getBoundingClientRect();
    for (const [index,card] of Array.from(cards.children).entries()) {
      const origin = editedId && card.querySelector('[data-edit-work]')?.dataset.editWork === editedId ? proofRect : drawer;
      const to = card.getBoundingClientRect();
      const dx = origin.x+(origin.width-to.width)/2-to.x;
      const dy = origin.y+(origin.height-to.height)/2-to.y;
      const start = reduced() ? {opacity:.3} : {transform:'translate('+dx+'px,'+dy+'px) scale('+(origin === drawer ? .48 : Math.min(1.65,origin.width/to.width))+') rotate(3deg)',opacity:.5};
      clock.play(card.animate([start,{transform:'none',opacity:1}],
        {duration:reduced()?100:360,delay:reduced()?0:index*45,fill:'backwards',easing:'ease-out'}));
    }
  }
  return {hit,panel,render,spread,resetPrompt};
}

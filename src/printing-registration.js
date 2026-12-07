import {characters,curationNotice,titleLimit} from './printing-titles.js';

export function showRegistration(plane, issue, draft, commit, cue, design){
  const desk=document.createElement('section');
  desk.className='publication-desk';
  desk.setAttribute('aria-label','특별호 제목과 발행 등록');
  desk.innerHTML=`<article class="publication-sheet">
    <header><b lang="zh-Hant">新青年</b><i>LA JEUNESSE</i><small>2026 SPECIAL ISSUE / 特別號</small></header>
    <h2 aria-label="작업 지면 제목"></h2><div class="publication-empty" aria-hidden="true"></div>
    <footer><strong>新青年 記錄館</strong><span></span><small></small></footer></article>
    <div class="publication-papers"></div>`;
  plane.append(desk);
  const sheet=desk.querySelector('article'), panel=desk.querySelector('.publication-papers');
  sheet.querySelector('footer small').textContent=curationNotice;
  function preview(){
    sheet.querySelector('h2').textContent=draft.title||'특별호 제목';
    sheet.querySelector('footer span').textContent=(draft.nickname.trim()||'익명의 편집자')+' · '+issue.profile;
  }
  function save(patch){
    const previous=draft.revision;
    Object.assign(draft,patch,{revision:previous+1});
    commit(previous,patch);
    preview();
  }
  function samples(){
    panel.innerHTML=`<header><small>題名 見本</small><h3>특별호 제목 견본</h3></header>
      <p class="publication-works"></p><div class="publication-slips"></div>
      <label class="publication-field">특별호 제목<input type="text" autocomplete="off" placeholder="견본을 고르거나 직접 작성하세요"></label>
      <div class="publication-actions"><output></output><button type="button">제목 확정</button></div>`;
    panel.querySelector('.publication-works').textContent=issue.items.map(x=>x.workTitle).join('　·　');
    const input=panel.querySelector('input'),ok=panel.querySelector('.publication-actions button'),count=panel.querySelector('output');
    input.value=draft.title;
    const labels=['대표 원고','수록 작품','독자 편지','빈 견본지'];
    const choices=[...draft.picks,{id:'custom',text:''}];
    const buttons=choices.map((p,i)=>{
      const b=document.createElement('button');
      b.type='button';b.className='publication-slip';
      const tag=document.createElement('small'),title=document.createElement('span');
      tag.textContent=labels[i];title.textContent=p.text||'직접 작성';b.append(tag,title);
      panel.querySelector('.publication-slips').append(b);
      b.onclick=()=>{cue('editorialPage');save({source:p.id,title:p.text});input.value=p.text;sync();input.focus();};
      return b;
    });
    function sync(){
      count.textContent=characters(input.value).length+' / '+titleLimit+'자';
      ok.disabled=!input.value.trim()||characters(input.value).length>titleLimit;
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(draft.source===choices[i].id)));
    }
    function edit(){
      const value=characters(input.value).slice(0,titleLimit).join('');
      if(input.value!==value)input.value=value;
      if(value!==draft.title) save({title:value,source:draft.source??'custom'});
      sync();
    }
    input.oninput=e=>{if(!e.isComposing)edit();};
    input.oncompositionend=edit;
    ok.onclick=()=>{edit();if(!ok.disabled){cue('paperAlign');save({phase:'record'});record();panel.querySelector('input').focus();}};
    sync();
  }
  function record(){
    panel.innerHTML=`<header><small>刊行登錄 / PUBLICATION RECORD</small><h3>발행 등록지</h3></header>
      <dl><dt>발행물</dt><dd>新青年 2026 特別號</dd><dt>제목</dt><dd class="record-title"></dd>
      <dt>발행 주체</dt><dd>新青年 記錄館</dd><dt>수록 원고</dt><dd>4편</dd><dt>편집자 명칭</dt><dd class="record-profile"></dd></dl>
      <label class="publication-field">닉네임 (선택)<input type="text" autocomplete="off" placeholder="익명의 편집자"></label>
      <p class="record-byline"></p><div class="publication-actions"><button class="edit-title" type="button">제목 수정</button><button class="register" type="button">발행 정보 등록</button><button class="to-design" type="button">디자인 견본 펼치기</button></div>`;
    panel.querySelector('.record-title').textContent=draft.title;
    panel.querySelector('.record-profile').textContent=issue.profile;
    const input=panel.querySelector('input'),register=panel.querySelector('.register');
    const status=()=>{panel.querySelector('.record-byline').textContent='편집　'+(draft.nickname.trim()||'익명의 편집자')+' · '+issue.profile;
      panel.querySelector('.to-design').hidden=draft.phase!=='registered';
      register.disabled=draft.phase==='registered';register.textContent=register.disabled?'등록 완료':'발행 정보 등록';};
    input.value=draft.nickname;
    input.oninput=()=>{save({nickname:input.value,phase:'record'});status();};
    panel.querySelector('.edit-title').onclick=()=>{save({phase:'title'});samples();panel.querySelector('input').focus();};
    panel.querySelector('.to-design').onclick=()=>{cue('assignmentUnfold');design();};
    register.onclick=()=>{cue('paperAlign');save({phase:'registered'});status();};
    status();
  }
  preview();
  if(draft.phase==='title')samples();else record();
}

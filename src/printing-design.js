import {options,selectedDesign,chooseSample} from './printing-design-options.js';
import {curationNotice} from './printing-titles.js';
import {showTypesetter} from './printing-typesetter.js';

const labels={template:'지면 견본지',ink:'잉크 견본',paper:'종이 견본',typeface:'활자 견본지',ornament:'장식 견본지'};
const headings={template:'版式',ink:'油墨',paper:'紙樣',typeface:'活字',ornament:'紋樣'};
const slots='<i></i>'.repeat(4);
const blank={template:'unselected',ink:'ink-black',paper:'off-white',typeface:'traditional-serif',ornament:'none'};
const option=(key,id)=>options[key].find(item=>item.id===id);

function miniature(key,item){
  if(key==='template')return '<span class="d-mini" data-layout="'+item.id+'"><b>新青年</b><span class="d-grid">'+slots+'</span></span>';
  if(key==='ink')return '<i class="d-ink" style="--swatch:'+item.hex+'"></i>';
  if(key==='paper')return '<i class="d-paper" data-paper="'+item.id+'" style="--paper:'+item.hex+'"></i>';
  if(key==='ornament')return '<i class="d-border" data-ornament="'+item.id+'"></i>';
  return '<span class="d-type" data-face="'+item.id+'"><b lang="zh-Hant">新青年</b><strong></strong><span>『新青年』에 실린 번역을 읽다.</span></span>';
}

export function showDesignDesk(plane,issue,draft,apply,navigate,cue,reduced,approve){
  const prep=draft.phase==='typeset-prep';
  let open=null;
  const root=document.createElement('section');
  root.className='design-desk'+(prep?' typeset-prep':'');
  root.dataset.reduced=String(reduced());
  root.setAttribute('aria-label',prep?'조판 준비':'특별호 디자인 작업대');
  root.innerHTML='<article class="d-sheet"><header><b lang="zh-Hant">新青年</b><span><i>LA JEUNESSE</i><small>2026 SPECIAL ISSUE / 特別號</small></span></header><h2></h2><div class="d-grid" aria-label="빈 기사 영역">'+slots+'</div><footer><b>新青年 記錄館</b><span></span><small></small></footer></article><div class="d-tools"></div><nav class="d-nav"></nav>';
  plane.append(root);
  const sheet=root.querySelector('.d-sheet'),tools=root.querySelector('.d-tools'),nav=root.querySelector('nav');
  sheet.querySelector('h2').textContent=draft.title;
  sheet.querySelector('footer span').textContent=(draft.nickname.trim()||'익명의 편집자')+' · '+issue.profile;
  sheet.querySelector('footer small').textContent=curationNotice;
  function paintSheet(){
    const s=selectedDesign(draft.design)||blank;
    Object.assign(sheet.dataset,{layout:s.template,face:s.typeface,paper:s.paper,ornament:s.ornament});
    sheet.style.setProperty('--ink',option('ink',s.ink).hex);
    sheet.style.setProperty('--paper',option('paper',s.paper).hex);
  }
  function motion(group,oldSlots){
    if(reduced())return;
    if(group==='template'){
      sheet.querySelectorAll('.d-grid i').forEach((slot,i)=>{
        const box=slot.getBoundingClientRect(),old=oldSlots[i],scale=box.width/slot.offsetWidth;
        if(old.width&&scale)slot.animate([{transformOrigin:'0 0',transform:'translate('+((old.x-box.x)/scale)+'px,'+((old.y-box.y)/scale)+'px) scale('+old.width/box.width+','+old.height/box.height+')'},{transformOrigin:'0 0',transform:'none'}],{duration:270,easing:'ease-out'});
      });
    }else if(group==='paper')sheet.animate([{translate:'0 -13px',opacity:.75},{translate:'0 0',opacity:1}],{duration:240});
    else if(group==='ink')sheet.querySelector('header').animate([{opacity:.45},{opacity:1}],{duration:260});
  }
  function pick(group,item){
    const before=[...sheet.querySelectorAll('.d-grid i')].map(el=>el.getBoundingClientRect());
    apply({design:chooseSample(draft.design,group,item.id)});
    cue(group==='ink'?'detent':'paperAlign');
    paintSheet();drawTools();motion(group,before);
    tools.querySelector('[data-choice="'+item.id+'"]')?.focus({preventScroll:true});
  }
  function drawTools(){
    tools.replaceChildren();
    const current=selectedDesign(draft.design);
    for(const group of Object.keys(labels)){
      const b=document.createElement('button');
      b.type='button';b.className='d-tool '+group;b.dataset.tool=group;
      if(group==='template')b.dataset.entryFocus='';
      b.disabled=!current&&group!=='template';
      b.setAttribute('aria-expanded',String(open===group));
      const subtitle=!current&&group==='template'?'먼저 펼치기':headings[group];
      const sample=option(group,current?.[group])||options[group][0];
      b.innerHTML='<span class="d-token" aria-hidden="true">'+miniature(group,sample)+'</span><span class="d-toolname"><small>'+subtitle+'</small><b>'+labels[group]+'</b></span>';
      b.setAttribute('aria-label',labels[group]+' 펼치기');
      b.onclick=()=>{open=group;cue('assignmentUnfold');drawTools();(tools.querySelector('.d-choices button[aria-pressed=true]')||tools.querySelector('.d-choices button'))?.focus({preventScroll:true});};
      tools.append(b);
    }
    const next=nav.querySelector('.d-next');
    if(next)next.disabled=!current;
    if(!open)return;
    const folded=tools.querySelectorAll('.d-tool');
    for(const b of folded)if(['template','ink','paper'].includes(b.dataset.tool))b.hidden=true;
    const folio=document.createElement('section');folio.className='d-folio';folio.dataset.group=open;
    folio.setAttribute('aria-label',labels[open]);
    folio.innerHTML='<header><span>'+headings[open]+'</span><h3>'+labels[open]+'</h3><button type="button" class="d-close" aria-label="견본 덮기">×</button></header><div class="d-choices"></div>';
    function close(){const previous=open;open=null;cue('editorialPage');drawTools();tools.querySelector('[data-tool="'+previous+'"]').focus({preventScroll:true});}
    folio.querySelector('.d-close').onclick=close;
    folio.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
    for(const item of options[open]){
      const b=document.createElement('button');b.type='button';b.dataset.choice=item.id;
      b.setAttribute('aria-label',item.label);b.setAttribute('aria-pressed',String(current?.[open]===item.id));
      b.innerHTML=miniature(open,item)+'<span class="d-caption">'+item.label+'</span>';
      const typeTitle=b.querySelector('.d-type strong');if(typeTitle)typeTitle.textContent=draft.title;
      b.onclick=()=>pick(open,item);folio.querySelector('.d-choices').append(b);
    }
    tools.append(folio);
  }
  function turn(phase){cue('editorialPage');navigate(phase);}
  paintSheet();
  if(prep){
    showTypesetter(root,issue,draft,apply,navigate,approve,cue,reduced);
    return;
  }
  nav.innerHTML='<button type="button" class="d-back">발행 정보</button><button type="button" class="d-next">조판으로</button>';
  nav.querySelector('.d-back').onclick=()=>turn('registered');
  nav.querySelector('.d-next').onclick=()=>turn('typeset-prep');
  drawTools();
}

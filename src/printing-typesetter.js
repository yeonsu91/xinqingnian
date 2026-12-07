import {catalog} from './manuscript-catalog.js';
import {emptySlots,validSlots,placement} from './printing-placement.js';

const labels=['대표 원고','일반 원고 1','일반 원고 2','일반 원고 3'];

export function showTypesetter(root,issue,draft,apply,navigate,approve,cue,reduced){
  const grid=root.querySelector('.d-sheet>.d-grid'),nav=root.querySelector('nav');
  grid.setAttribute('aria-label','기사 배치 칸');
  grid.replaceChildren();
  const tray=document.createElement('section');
  tray.className='d-tray';tray.dataset.tray='';tray.setAttribute('aria-label','원고 보관판');
  tray.innerHTML='<h3>원고 보관판</h3><ol></ol><button type="button" class="ts-return" data-return>보관판에 놓기</button>';
  root.querySelector('.d-tools').append(tray);
  nav.innerHTML='<button type="button" data-entry-focus>디자인으로 돌아가기</button><button type="button" class="ts-approve">인쇄 승인</button>';
  nav.firstChild.onclick=()=>{cue('editorialPage');navigate('design');};
  const approval=nav.querySelector('.ts-approve');
  const hint=document.createElement('p');hint.className='ts-hint';hint.setAttribute('role','status');root.append(hint);
  const source=new Map(issue.items.map(row=>[row.id,row]));
  const positions=()=>validSlots(issue,draft.slots)?draft.slots:emptySlots();
  let held=null,pointer=null,ghost=null,skipClick=false;
  function paper(work){
    const card=document.createElement('button');
    card.type='button';card.className='ts-paper';card.dataset.work=work.id;
    card.setAttribute('aria-label',(work.id===issue.representativeId?'대표 원고 ':'원고 ')+work.workTitle);
    if(work.id===issue.representativeId)card.classList.add('d-lead');
    card.innerHTML='<img alt=""><span class="ts-copy"><small></small><strong></strong><span></span></span>';
    const original=catalog.find(row=>row.id===work.id);
    card.querySelector('img').src='/xinqingnian/assets/art/room03/manuscripts/'+original.art;
    card.querySelector('small').textContent=work.title===work.workTitle?original.title.zh:work.workTitle;
    card.querySelector('strong').textContent=work.title;
    card.querySelector('.ts-copy>span').textContent=Array.from(work.intro).slice(0,46).join('')+(Array.from(work.intro).length>46?'…':'');
    return card;
  }
  function mark(){
    const slots=positions();
    for(const el of grid.children){
      const index=Number(el.dataset.slot);
      el.classList.toggle('permitted',!!held&&(held===issue.representativeId)===(index===0)&&slots[index]!==held);
    }
    for(const card of root.querySelectorAll('button[data-work]')){
      card.classList.toggle('lifted',held===card.dataset.work);
      card.setAttribute('aria-pressed',String(held===card.dataset.work));
    }
    tray.classList.toggle('permitted',!!held&&slots.includes(held));
    tray.querySelector('[data-return]').disabled=!tray.classList.contains('permitted');
    hint.textContent=held?'빛이 든 칸에 놓으세요. Esc로 내려놓을 수 있어요.':slots.every(Boolean)?'배치를 마쳤습니다. 순서를 바꾸거나 인쇄를 승인하세요.':'원고를 끌어 놓거나, 원고와 놓을 칸을 차례로 누르세요.';
    approval.hidden=!slots.every(Boolean);
  }
  function draw(){
    const slots=positions(),list=tray.querySelector('ol');
    grid.replaceChildren();list.replaceChildren();
    slots.forEach((id,index)=>{
      const well=document.createElement('div');well.className='ts-well';well.dataset.slot=index;
      if(id)well.append(paper(source.get(id)));
      else{
        const target=document.createElement('button');target.type='button';target.className='ts-target';
        target.textContent=labels[index];target.setAttribute('aria-label',labels[index]+' 칸에 놓기');well.append(target);
      }
      grid.append(well);
    });
    for(const work of issue.items){
      const row=document.createElement('li');
      if(!slots.includes(work.id))row.append(paper(work));
      else row.className='ts-vacant';
      list.append(row);
    }
    mark();
  }
  function lift(id){
    held=id;cue('editorialPage');mark();
  }
  function reset(){
    ghost?.remove();ghost=null;pointer=null;held=null;mark();
  }
  function drop(destination){
    const id=held,slots=positions();
    const oldPaper=ghost||root.querySelector('[data-work="'+id+'"]');
    const old=oldPaper?.getBoundingClientRect();
    const next=placement(issue,slots,id,destination);
    reset();
    if(next!==slots){
      apply({slots:next});cue('paperAlign');draw();
    }
    const card=root.querySelector('[data-work="'+id+'"]');
    card?.focus({preventScroll:true});
    if(old&&card&&!reduced()){
      const box=card.getBoundingClientRect(),scale=root.getBoundingClientRect().width/root.offsetWidth;
      card.animate([{transform:'translate('+((old.x-box.x)/scale)+'px,'+((old.y-box.y)/scale)+'px) rotate(-2deg)'},{transform:'none'}],{duration:200,easing:'ease-out'});
    }
  }
  function destination(el){
    const well=el?.closest('[data-slot]');
    if(well&&grid.contains(well))return Number(well.dataset.slot);
    return tray.contains(el)?-1:null;
  }
  root.addEventListener('click',e=>{
    if(skipClick&&e.detail){skipClick=false;return;}
    const target=e.target,card=target.closest('button[data-work]'),to=destination(target);
    if(target.closest('nav'))return;
    if(held&&to!==null&&(to>=0||positions().includes(held)||!card)){drop(to);return;}
    if(card&&held!==card.dataset.work){lift(card.dataset.work);return;}
    reset();
  });
  root.onpointerdown=e=>{
    skipClick=false;
    const card=e.target.closest('button[data-work]');
    if(!card||!e.isPrimary||e.button!==0)return;
    pointer={id:e.pointerId,card,x:e.clientX,y:e.clientY};
    card.setPointerCapture(e.pointerId);
  };
  root.onpointermove=e=>{
    if(!pointer||e.pointerId!==pointer.id)return;
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
    if(!ghost&&Math.hypot(dx,dy)<5)return;
    const base=root.getBoundingClientRect(),sx=base.width/root.offsetWidth,sy=base.height/root.offsetHeight;
    if(!ghost){
      const card=pointer.card,box=card.getBoundingClientRect();
      lift(card.dataset.work);
      ghost=card.cloneNode(true);ghost.removeAttribute('data-work');ghost.tabIndex=-1;ghost.setAttribute('aria-hidden','true');
      ghost.className='ts-paper ts-ghost'+(held===issue.representativeId?' d-lead':'');
      Object.assign(ghost.style,{left:(box.x-base.x)/sx+'px',top:(box.y-base.y)/sy+'px',width:box.width/sx+'px',height:box.height/sy+'px'});
      root.append(ghost);
    }
    ghost.style.translate=dx/sx+'px '+dy/sy+'px';
  };
  root.onpointerup=e=>{
    if(pointer?.id!==e.pointerId)return;
    pointer=null;
    if(!ghost)return;
    skipClick=true;
    const to=destination(document.elementFromPoint(e.clientX,e.clientY));
    drop(to);
  };
  root.onpointercancel=root.onlostpointercapture=e=>{if(pointer?.id===e.pointerId){skipClick=true;reset();}};
  root.onkeydown=e=>{
    if(e.key==='Escape'&&(held||pointer)){e.preventDefault();e.stopPropagation();skipClick=true;reset();}
  };
  approval.onclick=async()=>{
    if(approval.disabled||!positions().every(Boolean))return;
    reset();root.inert=true;approval.disabled=true;
    try{await approve();}finally{root.inert=false;approval.disabled=false;}
  };
  draw();
}

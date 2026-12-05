import {attachEvidence,attachTheme,contentNames} from './content-state.js';
import {works,themes} from './content-records.js';
import {arrive,canEdit,clearRuling,judge} from './content-ruling.js';
import {registerAvailable,acceptCopy,copyOrder} from './theme-register.js';
import {copyFace,registerCover} from './theme-register-view.js';
import {publications} from './ledger-records.js';
import {keyImage} from './content-view.js';

export function contentControls({room,scene,ui,selected,select,move,panel,render,write,run,clock,reduced,sound,focus,say,ready,inventory,preview}){
  const c=room.puzzle.content,find=id=>scene.querySelector('[data-r2="'+id+'"]');
  let gesture=null,cutStart=false;
  function note(text){
    const el=scene.querySelector('.c3-instruction');if(el)el.textContent=text;
    say(text);
  }
  function reset(){
    cancel();cutStart=false;ui.pencil=false;ui.theme=null;
  }
  function changed(id,sfx='paper'){
    sound.effect(sfx);write();render();focus(id);
  }
  function take(){
    if(c.key!=='pocket'||!c.discovered)return;
    return run(async()=>{
      const root=scene.querySelector('.r2'),key=scene.querySelector('.c3-pocket-key');
      const box=key.getBoundingClientRect(),area=root.getBoundingClientRect(),s=area.width/1920;
      const x=(box.x-area.x)/s,y=(box.y-area.y)/s,w=box.width/s,h=box.height/s;
      root.insertAdjacentHTML('beforeend',inventory());root.lastElementChild.inert=true;
      const moving=new Image();moving.src=keyImage;moving.className='r2-travel';key.style.visibility='hidden';
      moving.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px';root.append(moving);
      const shift=(cx,cy,k)=>'translate('+(cx-x-w/2)+'px,'+(cy-y-h/2)+'px) scale('+k+')';
      sound.effect('putdown');
      await clock.play(moving.animate([{transform:'none'},{transform:shift(960,540,1.4),offset:.45},{transform:shift(960,540,1.4),offset:.64},{transform:shift(344,1024,54/w)}],{duration:reduced()?100:1100,easing:'ease-in-out',fill:'forwards'}));
      c.key='slot';write();render();const newRoot=scene.querySelector('.r2');newRoot.insertAdjacentHTML('beforeend',inventory());
      const row=newRoot.lastElementChild;row.inert=true;row.classList.add('c3-slot-arrival');say('내용 검토 자료 보관함 열쇠 획득');
      await clock.wait(reduced()?250:800);row.remove();focus('close');
    });
  }
  function insert(){
    if(c.key!=='slot'||room.view!=='keycab')return;
    select(null);c.key='lock';changed('c3-lock','detent');
  }
  function openDoor(){
    if(c.key!=='lock'||c.open)return;
    return run(async()=>{
      const key=scene.querySelector('.c3-inserted');sound.effect('detent');
      await clock.play(key.animate([{rotate:'0deg'},{rotate:'90deg'}],{duration:reduced()?65:260,fill:'forwards'}));
      c.open=true;write();render();sound.effect('creak');
      const door=scene.querySelector('.c3-door.opened');
      await clock.play(door.animate([{transform:'perspective(2200px) rotateY(0deg)'},{transform:getComputedStyle(door).transform}],{duration:reduced()?85:460,easing:'ease-out'}));
      focus('c3-packet');
    });
  }
  function cut(){
    if(c.unsealed||!room.held.includes('paper-knife')||selected()!=='paper-knife')return;
    cutStart=false;select(null);c.unsealed=true;changed('c3-read','paper');
  }
  function pickWork(id){
    if(!Object.hasOwn(works,id)||room.view!=='reading')return;
    reset();c.work=id;c.drafts[id]??=Array(works[id].slots).fill(null);
    changed(c.arrivals[id]?'c3-board':'c3-pencil','folder');
  }
  function sendPaper(from,to){
    if(!from||!to||reduced())return;
    const dest=to.getBoundingClientRect(),scale=scene.getBoundingClientRect().width/1920;
    const dx=(from.x+from.width/2-dest.x-dest.width/2)/scale,dy=(from.y+from.height/2-dest.y-dest.height/2)/scale;
    clock.play(to.animate([{transform:'translate('+dx+'px,'+dy+'px) rotate(-3deg) scale(.86)',opacity:.5},{transform:'none',opacity:1}],{duration:350,easing:'ease-out'}));
  }
  function mark(id){
    if(!ui.pencil){note('내용지 아래의 붉은 연필을 먼저 집으십시오.');return;}
    const from=find('c3-line-'+id)?.getBoundingClientRect();
    if(!attachEvidence(c,id)){note('다른 문장을 고르려면 붙인 근거 사본을 먼저 회수하십시오.');return;}
    ui.pencil=false;changed('c3-line-'+id,'paper');
    sendPaper(from,find('c3-remove-'+c.drafts[c.work].findIndex(s=>s?.evidence===id)));say('밑줄 친 근거를 판정 기록지에 첨부했습니다.');
  }
  function place(i,id){
    const from=find('c3-card-'+id)?.getBoundingClientRect();
    if(!attachTheme(c,i,id))return;
    ui.theme=null;changed('c3-place-'+i,'paperAlign');sendPaper(from,find('c3-place-'+i));
  }
  function delta(a,b,ax=.5,ay=.5,bx=.5,by=.5){
    const u=a.getBoundingClientRect(),v=b.getBoundingClientRect(),scale=scene.getBoundingClientRect().width/1920;
    return 'translate('+((v.x+v.width*bx-u.x-u.width*ax)/scale)+'px,'+((v.y+v.height*by-u.y-u.height*ay)/scale)+'px)';
  }
  async function inkStamp(sheet,ledger=false){
    const tool=find('c3-stamp').querySelector('img');
    const ink=delta(tool,scene.querySelector('.c3-pad'),.5,.94,.52,.59),print=delta(tool,sheet,.5,.94,ledger ? .39 : .75,ledger ? .92 : .93);
    await clock.play(tool.animate([{transform:'none'},{transform:ink+' rotate(-5deg)',offset:.32},{transform:ink,offset:.45},
      {transform:print+' translateY(-22px)',offset:.88},{transform:print}],{duration:reduced()?120:ledger?550:790,fill:'forwards',easing:'ease-in-out'}));
    sound.effect('stamp');return tool;
  }
  async function sendRegister(resuming=false){
    const sheet=scene.querySelector('.c3-register-spread'),board=find('c3-board'),stack=scene.querySelector('.c3-copy-stack');
    if(!resuming){
      const tool=await inkStamp(sheet,true);
      sheet.insertAdjacentHTML('beforeend','<b class="c3-imprint">통합 완료</b>');
      await clock.wait(reduced()?40:220);tool.getAnimations().forEach(a=>a.cancel());
    }else sheet.insertAdjacentHTML('beforeend','<b class="c3-imprint">통합 완료</b>');
    // Keep the original mounted. Every flight has its own copy, endpoint and save boundary.
    const flights=copyOrder.slice(c.copies.length).map((id,i)=>{
      const slip=stack.firstElementChild.cloneNode(false);slip.innerHTML=copyFace(id);slip.classList.add('c3-ledger-flight');slip.dataset.flight=id;
      stack.append(slip);const target=delta(slip,board);
      const duration=reduced()?90:270,delay=i*(reduced()?80:140);
      const a=slip.animate([{transform:'none',opacity:1},{transform:'translate(-24px,-18px) rotate(-2deg)',offset:.18},{transform:target+' scale(.12) rotate(3deg)',opacity:1}],
        {duration,delay,fill:'forwards',easing:'ease-in-out'});
      a.addEventListener('finish',()=>slip.remove(),{once:true});
      return {id,landed:clock.play(a)};
    });
    for(const {id,landed} of flights){
      await landed;
      if(!acceptCopy(c,id))continue;
      write();
      board.innerHTML=preview();const next=copyOrder[c.copies.length];
      stack.firstElementChild.innerHTML=next?copyFace(next):'';stack.classList.toggle('empty',!next);
      note(publications[id].ko+' 사본 도착 · '+c.copies.length+' / 13');
      if(c.copies.length===1||!next)sound.effect('paperAlign');
    }
    const cover=document.createElement('img');cover.src=registerCover;cover.className='c3-returning-cover';sheet.after(cover);
    await clock.play(sheet.animate([{transform:'none'},{transform:'perspective(1400px) rotateY(-77deg)',opacity:0}],{duration:reduced()?60:210,fill:'forwards',easing:'ease-in'}));
    await clock.play(cover.animate([{opacity:1,transform:'none'},{opacity:1,transform:'translate(-619px,291px) scale(.47) rotate(-5deg)'}],{duration:reduced()?70:290,easing:'ease-out',fill:'forwards'}));
    c.register='returned';c.registerOpen=false;write();render();focus('c3-board');say('장부 통합 완료. 수사 보드의 THEME 분석을 사용할 수 있습니다.');
  }
  async function deliver(resuming){
    const job=c.pending;
    if(!job)return;
    const sheet=scene.querySelector('.c3-ruling'),board=find('c3-board');
    const tool=resuming?null:await inkStamp(sheet);
    sheet.insertAdjacentHTML('beforeend','<b class="c3-imprint">복원 완료</b>');
    await clock.wait(reduced()?40:180);
    if(tool)tool.getAnimations().forEach(a=>a.cancel());
    const copy=sheet.cloneNode(true);
    copy.classList.add('c3-flight');copy.inert=true;copy.setAttribute('aria-hidden','true');
    for(const el of copy.querySelectorAll('[data-r2]'))el.removeAttribute('data-r2');
    sheet.after(copy);
    const landing=delta(copy,board);
    await clock.play(copy.animate([{transform:'rotate(.35deg)'},{transform:'translateY(-20px) rotate(-2deg)',offset:.2},
      {transform:landing+' scale(.09) rotate(2deg)',opacity:.92}],{duration:reduced()?120:resuming?540:1080,easing:'ease-in-out',fill:'forwards'}));
    arrive(c);write();render();sound.effect('paperAlign');say('사본이 수사 보드에 도착했습니다.');
    focus('c3-board');
  }
  function verify(){
    if(c.pending||c.arrivals[c.work])return;
    if(!judge(c)){note('모든 근거와 주제 카드를 붙인 뒤 도장을 누르십시오.');return;}
    reset();write();render();
    if(c.pending)return run(()=>deliver(false));
    sound.effect('paper');
    const checks=c.checks[c.work],i=checks.findIndex(v=>v!=='pass');
    focus((checks[i]==='theme'?'c3-place-':'c3-remove-')+i);
  }
  function back(){
    if(room.view==='board'&&room.puzzle.study.boardFrom==='reading'){
      room.puzzle.study.boardFrom='room';move('reading',{},null,'c3-board');return true;
    }
    if(room.view==='reading'&&c.registerOpen){c.registerOpen=false;changed('c3-register','putdown');return true;}
    if(!Object.hasOwn(contentNames,room.view))return false;
    const dest={keycab:'bookcase',packet:'keycab',reading:c.caller}[room.view];
    reset();move(dest,{},null,{bookcase:'c3-cab',keycab:'c3-packet',packet:'c3-read',room:'desk'}[dest]);return true;
  }
  function handle(id){
    if(!c.started)return false;
    if(room.panel==='content-report'&&id==='c3-pocket'&&c.key==='pocket'){c.discovered=true;changed('c3-take');return true;}
    if(room.panel==='content-report'&&id==='c3-take'){take();return true;}
    if(room.panel)return false;
    if(id==='report'){panel('content-report');return true;}
    if(id==='desk'&&room.view==='room'&&c.unsealed){c.caller='room';reset();move('reading');return true;}
    if((id==='locked-key'||id==='c3-cab')&&room.view==='bookcase'){move('keycab',{},null,c.open?'c3-packet':'c3-lock');return true;}
    if(id==='slot-key'&&c.key==='slot'){select(selected()==='key'?null:'key');return true;}
    if(id==='c3-lock'&&room.view==='keycab'){
      if(c.key==='lock')openDoor();else if(selected()==='key')insert();else note(c.key==='pocket'?'보고서의 열쇠 포켓을 살펴보십시오.':'다섯 번째 칸의 열쇠를 고르십시오.');
      return true;
    }
    if(id==='c3-packet'&&room.view==='keycab'&&c.open){move('packet');return true;}
    if(id==='c3-read'&&room.view==='packet'&&c.unsealed){c.caller='packet';reset();move('reading');return true;}
    if(id==='c3-seam'&&room.view==='packet'){
      if(selected()!=='paper-knife')note('책상의 페이퍼 나이프를 네 번째 칸에서 고르십시오.');
      else if(!cutStart){cutStart=true;find(id).classList.add('started');note('접힘선의 오른쪽 끝을 누르십시오.');}
      else cut();
      return true;
    }
    if(room.view!=='reading')return false;
    if(c.pending||c.register==='sending')return true;
    if(id==='c3-register'&&registerAvailable(c)){reset();c.registerOpen=true;changed(c.register==='returned'?'case-close':'c3-stamp','folder');return true;}
    if(id==='c3-stamp'&&c.registerOpen){if(c.register==='idle'&&registerAvailable(c)){c.register='sending';write();run(()=>sendRegister());}return true;}
    if(id==='c3-board'){room.puzzle.study.boardFrom='reading';move('board',{},null,'board-fit');return true;}
    if(id==='c3-stamp'){verify();return true;}
    if(id.startsWith('c3-work-'))pickWork(id.slice(8));
    else if(id==='c3-pencil'&&!c.arrivals[c.work]){ui.pencil=!ui.pencil;ui.theme=null;render();focus(id);}
    else if(id.startsWith('c3-line-'))mark(id.slice(8));
    else if(id.startsWith('c3-card-')){const t=id.slice(8);if(Object.hasOwn(themes,t)){ui.theme=ui.theme===t?null:t;ui.pencil=false;render();focus(id);}}
    else if(id.startsWith('c3-remove-')){const i=Number(id.slice(10));if(c.drafts[c.work]?.[i]&&canEdit(c,i,'evidence')){clearRuling(c,i,'evidence');c.drafts[c.work][i]=null;ui.theme=null;changed('c3-pencil');}}
    else if(id.startsWith('c3-place-')){
      const i=Number(id.slice(9)),entry=c.drafts[c.work]?.[i];
      if(ui.theme)place(i,ui.theme);
      else if(entry?.theme&&canEdit(c,i,'theme')){clearRuling(c,i,'theme');entry.theme=null;changed(id);}
      else note('오른쪽의 주제 카드를 먼저 고르십시오.');
    }else return false;
    return true;
  }
  function cancel(){
    if(!gesture)return;
    const g=gesture;gesture=null;
    g.el.style.removeProperty('--ink');g.el.classList.remove('drawing');
    g.ghost?.remove();g.strokes?.forEach(el=>el.remove());scene.querySelector('.c3-inserted')?.style.removeProperty('rotate');
    if(g.el.hasPointerCapture(g.pointer))g.el.releasePointerCapture(g.pointer);
  }
  function clearTool(){
    if(!ui.pencil&&!ui.theme&&!cutStart&&!gesture)return false;
    reset();render();return true;
  }
  scene.addEventListener('pointerdown',e=>{
    if(!ready()||e.button!==0||gesture||!c.started)return;
    const el=e.target.closest('[data-r2]'),id=el?.dataset.r2||'';
    const mode=id.startsWith('c3-line-')&&ui.pencil?'line':id.startsWith('c3-card-')?'card':
      id==='c3-lock'&&c.key==='lock'?'turn':id==='c3-seam'&&selected()==='paper-knife'?'cut':null;
    if(!mode||el.disabled||c.pending)return;
    const box=el.getBoundingClientRect();
    gesture={mode,el,id,box,pointer:e.pointerId,x:e.clientX,y:e.clientY,progress:0,moved:false};
    if(mode==='line'){
      const text=el.querySelector('span'),origin=el.getBoundingClientRect(),s=scene.getBoundingClientRect().width/1920;
      gesture.fragments=Array.from(text.getClientRects());
      gesture.strokes=gesture.fragments.map(box=>{
        const ink=document.createElement('i');ink.className='c3-stroke';
        ink.style.left=(box.left-origin.left)/s+'px';ink.style.top=(box.bottom-origin.top)/s-2+'px';ink.style.width=box.width/s+'px';el.append(ink);return ink;
      });
    }
    el.setPointerCapture(e.pointerId);
  });
  scene.addEventListener('pointermove',e=>{
    const g=gesture;if(!g||g.pointer!==e.pointerId)return;
    const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(Math.hypot(dx,dy)<12*scene.getBoundingClientRect().width/1920&&!g.moved)return;
    g.moved=true;
    if(g.mode==='line'){
      const current=g.fragments.findIndex(r=>e.clientY<=r.bottom+3);
      g.strokes.forEach((ink,i)=>{
        const r=g.fragments[i],progress=current<0||i<current?1:i>current?0:Math.max(0,Math.min(1,(e.clientX-r.x)/r.width));
        ink.style.transform='scaleX('+progress+')';
      });
    }else if(g.mode==='cut'){
      g.progress=Math.min(1,Math.max(0,(e.clientX-g.box.x)/g.box.width));
      g.el.classList.add('drawing');g.el.style.setProperty('--ink',g.progress*100+'%');
    }else if(g.mode==='turn'){
      const cx=g.box.x+g.box.width/2,cy=g.box.y+g.box.height/2;
      const a=Math.atan2(g.y-cy,g.x-cx),b=Math.atan2(e.clientY-cy,e.clientX-cx);
      const deg=Math.atan2(Math.sin(b-a),Math.cos(b-a))*180/Math.PI;
      g.progress=Math.max(0,Math.min(90,deg));scene.querySelector('.c3-inserted').style.rotate=g.progress+'deg';
    }else{
      if(!g.ghost){g.ghost=g.el.cloneNode(true);g.ghost.removeAttribute('data-r2');g.ghost.classList.add('c3-floating');scene.querySelector('.r2').append(g.ghost);}
      const box=scene.getBoundingClientRect(),scale=box.width/1920;
      g.ghost.style.left=(e.clientX-box.x)/scale-130+'px';g.ghost.style.top=(e.clientY-box.y)/scale-40+'px';
    }
  });
  scene.addEventListener('pointerup',e=>{
    const g=gesture;if(!g||e.pointerId!==g.pointer)return;
    const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-r2]')?.dataset.r2;
    cancel();if(!ready())return;
    if(!g.moved&&g.mode!=='cut')return;
    // Capture suppresses the synthetic click following a drag or a seam endpoint tap.
    const swallow=ev=>ev.stopImmediatePropagation();scene.addEventListener('click',swallow,{capture:true,once:true});
    setTimeout(()=>scene.removeEventListener('click',swallow,true),0);
    if(g.mode==='line'&&hit===g.id)mark(g.id.slice(8));
    if(g.mode==='card'&&hit?.startsWith('c3-place-'))place(Number(hit.slice(9)),g.id.slice(8));
    if(g.mode==='turn'&&g.progress>=82)openDoor();
    if(g.mode==='cut'){
      const start=(g.x-g.box.x)/g.box.width,end=(e.clientX-g.box.x)/g.box.width;
      if(hit===g.id&&end>=.88&&(cutStart||start<=.12&&end-start>=.75))cut();
      else if(!g.moved&&start<=.12&&!cutStart)handle('c3-seam');
      else if(g.moved){cutStart=false;g.el.classList.remove('started');}
    }
  });
  for(const evt of ['pointercancel','lostpointercapture'])scene.addEventListener(evt,e=>{if(gesture?.pointer===e.pointerId)cancel();});
  return {handle,back,insert,reset,cancel,clearTool,deliver,sendRegister};
}

import {contents,foldersOpen,placeCards} from './board-state.js';
import {folderArt} from './folder-view.js';
import {boardView} from './board-view.js';

export function folderControls({room,scene,stage,data,ui,render,write,run,ready,clock,reduced,sound,focus,decode}){
  let drag=null,armed=false;
  const board=()=>room.puzzle.board;
  const active=()=>room.view==='folder'&&ready()&&foldersOpen(board());
  function face(value,target){
    const b=board();b.face=value;
    if(value==='compare')b.folderReads[b.folder]='compared';
    ui.overlay=false;ui.candidate=null;armed=false;
    write();sound.effect('paper');render();focus(target);
  }
  function pick(id){
    board().tags[board().folder]=id;
    face('cover','folder-tag');
  }
  function attach(){
    const b=board(),id=b.folder,[person,...works]=contents[id];
    if(b.face!=='cover'||b.attached.includes(id)||!b.tags[id])return;
    armed=false;
    if(b.tags[id]!==person){
      const tag=scene.querySelector('.a5-tag');
      tag?.setAttribute('aria-pressed','false');
      sound.effect('putdown');focus('folder-tag');
      const status=document.createElement('p');status.className='a3-message';status.setAttribute('role','status');
      status.textContent='사인이 일치하지 않습니다. 사전에서 다시 대조하십시오.';
      scene.querySelector('.a3-message')?.remove();scene.querySelector('.r2').append(status);clock.after(3200,()=>status.remove());return;
    }
    run(async()=>{
      await Promise.all(works.map(w=>decode(folderArt+'print/cards/'+w+'.png')));
      const fast=reduced(),scale=fast ? .22 : 1;
      b.attached.push(id);delete b.tags[id];write();sound.effect('paperAlign');render();
      await clock.wait(250*scale);
      room.view='worktable';write();render();
      const surface=scene.querySelector('.r2-space'),mini=scene.querySelector('.a3-preview');
      const row=Number(id.slice(2))-1;
      // Reserve the same collision-free seats the live board will use at arrival.
      const placement={...b,arrived:[...b.arrived],positions:{...b.positions}};
      for(const work of works){placement.arrived.push(work);placeCards(placement,room.puzzle.study);}
      const copies=works.map((w,i)=>{
        const copy=document.createElement('img');copy.className='a5-copy';copy.src=folderArt+'print/cards/'+w+'.png';
        copy.style.left=(1480-i*11)+'px';copy.style.top=(335+row*120-i*3)+'px';surface.append(copy);
        return copy;
      });
      sound.effect('paper');
      await Promise.all(works.map(async(w,i)=>{
        const arrival=data().arrivals[id].approvedReferenceFrames.find(f=>f.arrived.includes(w)).seconds*1000;
        const duration=(arrival-250)*scale;
        const center=placement.positions[w],copy=copies[i];
        const k=mini.offsetWidth?mini.getBoundingClientRect().width/stage.getBoundingClientRect().width:0;
        const dx=mini.offsetLeft+center[0]*k-(copy.offsetLeft+copy.offsetWidth/2);
        const dy=mini.offsetTop+center[1]*k-(copy.offsetTop+copy.offsetHeight/2);
        await clock.play(copies[i].animate(fast?[{opacity:1},{opacity:0}]:[
          {transform:'translate(0,0) rotate(-5deg) scale(.93)'},
          {transform:'translate(-125px,-32px) rotate(-9deg) scale(1.05)',offset:Math.min(.55,240*scale/duration)},
          {transform:'translate('+dx+'px,'+dy+'px) rotate(0) scale(.18)'}
        ],{duration,easing:'ease-in-out',fill:'forwards'}));
        copies[i].remove();b.arrived.push(w);placeCards(b,room.puzzle.study);write();
        mini.querySelector('.a4-board').outerHTML=boardView(room.puzzle.study,b,data(),true);
      }));
      await clock.wait(300*scale);sound.effect('putdown');focus('study-board');
    });
  }
  function handle(id){
    if(!active())return false;
    const b=board(),fixed=b.attached.includes(b.folder);
    if(id==='folder-inside'){face('inside','study-close');return true;}
    if(id==='folder-cover'){face('cover','study-close');return true;}
    if(id==='folder-compare'&&!fixed){face('compare','study-close');return true;}
    if(b.face==='compare'&&!fixed){
      if(id==='folder-overlay'){ui.overlay=!ui.overlay;ui.candidate=null;render();focus(id);return true;}
      if(id.startsWith('person-')&&room.puzzle.study.order.includes(id.slice(7))){
        if(ui.overlay){ui.candidate=id.slice(7);render();focus(id);}else pick(id.slice(7));return true;
      }
      if(id==='folder-choose'&&ui.overlay&&ui.candidate){pick(ui.candidate);return true;}
    }
    if(id==='folder-tag'){armed=!armed;scene.querySelector('.a5-tag')?.setAttribute('aria-pressed',String(armed));if(armed)focus('folder-mount');return true;}
    if(id==='folder-mount'){if(armed)attach();return true;}
    return false;
  }
  scene.addEventListener('pointerdown',e=>{
    const tag=e.target.closest('.a5-tag');
    if(!tag||!active()||e.button!==0||drag)return;
    drag={tag,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
    tag.setPointerCapture(e.pointerId);
  });
  scene.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    drag.moved=true;const k=1920/stage.getBoundingClientRect().width;
    drag.tag.style.transform='translate('+dx*k+'px,'+dy*k+'px) rotate(-3deg)';
  });
  function release(e){
    if(!drag||e.pointerId!==drag.id)return;
    const {tag,moved}=drag;drag=null;if(!moved)return;
    tag.style.pointerEvents='none';
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-r2="folder-mount"]');
    tag.style.pointerEvents='';const previous=tag.style.transform;tag.style.transform='';
    if(e.type==='pointerup'){
      const consume=event=>event.stopImmediatePropagation();scene.addEventListener('click',consume,{capture:true,once:true});
      setTimeout(()=>scene.removeEventListener('click',consume,true),0);
    }
    if(e.type==='pointerup'&&target&&active()&&board().tags[board().folder]===contents[board().folder][0])attach();
    else{
      if(e.type==='pointerup'&&target&&active())attach();
      clock.play(tag.animate([{transform:previous},{transform:'rotate(-3deg)'}],{duration:reduced()?60:210,easing:'ease-out'}));
    }
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(event,release);
  return {handle,reset(){armed=false;drag=null;}};
}

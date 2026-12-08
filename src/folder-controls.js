import {contents,foldersOpen,placeCards} from './board-state.js';
import {folderArt} from './folder-view.js';

export function folderControls({room,scene,stage,data,ui,render,write,run,ready,clock,reduced,sound,focus,decode,verdict}){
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
      verdict('folder:'+id,b.tags[id],false);
      const tag=scene.querySelector('.a5-tag');
      tag?.setAttribute('aria-pressed','false');
      sound.effect('putdown');focus('folder-tag');
      const status=document.createElement('p');status.className='a3-message';status.setAttribute('role','status');
      status.textContent='사인이 일치하지 않습니다. 사전에서 다시 대조하십시오.';
      scene.querySelector('.a3-message')?.remove();scene.querySelector('.r2').append(status);clock.after(3200,()=>status.remove());return;
    }
    run(async()=>{
      const image=folderArt+'print/cover/'+id+'-fixed.png';
      await decode(image);
      verdict('folder:'+id,person,true);
      b.attached.push(id);delete b.tags[id];write();sound.effect('paperAlign');
      room.view='worktable';write();render();
      const surface=scene.querySelector('.r2-space'),mini=scene.querySelector('.a3-preview');
      const copy=document.createElement('img');copy.className='a5-copy';copy.src=image;
      copy.style.left='1480px';copy.style.top=(335+(Number(id.slice(2))-1)*120)+'px';surface.append(copy);
      const dest=mini.getBoundingClientRect(),src=copy.getBoundingClientRect(),k=1920/stage.getBoundingClientRect().width;
      const dx=(dest.x+dest.width/2-src.x-src.width/2)*k;
      const dy=(dest.y+dest.height/2-src.y-src.height/2)*k;
      sound.effect('paper');const scale=reduced() ? .22 : 1;
      await clock.play(copy.animate([{transform:'rotate(-3deg)'},{transform:'translate('+dx+'px,'+dy+'px) scale(.18)'}],{duration:850*scale,easing:'ease-in-out',fill:'forwards'}));
      copy.remove();b.arrived.push(...works.filter(w=>!b.arrived.includes(w)));placeCards(b,room.puzzle.study);write();render();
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
      if(id.startsWith('person-')&&room.puzzle.study.order.includes(id.slice(7))){
        pick(id.slice(7));return true;
      }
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
    const box=scene.querySelector('[data-r2="folder-mount"]')?.getBoundingClientRect(), tagBox=tag.getBoundingClientRect();
    const target=box&&tagBox.right>=box.left&&tagBox.left<=box.right&&tagBox.bottom>=box.top&&tagBox.top<=box.bottom;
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

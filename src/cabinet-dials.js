import { wheelPhase } from './cabinet-view.js';
import { unlockCode } from './cabinet-state.js';

// A captured gesture owns one shaft. Cancelled gestures restore the last seated digit.
export function cabinetDials({scene,room,stage,clock,sound,reduced,run,ready,render,write,log,fade,focus}) {
  let gesture;
  const modulo = n => (n%10+10)%10;
  const face = i => scene.querySelector('[data-face="'+(i+1)+'"]');
  const dial = e => e.target.closest('.c1-dial');
  const allowed = () => ready() && room.view==='lock' && !room.panel && !room.phone && !room.puzzle.unlocked;
  const index = el => Number(el.dataset.r2.slice(6));
  const seated = (el,i,n) => {
    el.style.backgroundImage = "url('/xinqingnian/assets/art/room02/number-cabinet/wheels/wheel-"+(i+1)+"-detents.png')";
    el.style.backgroundSize='100% 1000%';el.style.backgroundPosition='0 '+(n/9*100)+'%';
  };
  async function advance(i,offset) {
    if(!offset || !allowed())return;
    await run(async()=>{
      const c=room.puzzle, el=face(i), step=Math.sign(offset), next=modulo(c.wheels[i]+offset);
      for(const q of [1,2,3]){
        wheelPhase(el,i+1,modulo(next-step),step,q);
        await clock.wait(reduced()?8:26);
      }
      seated(el,i,next);c.wheels[i]=next;sound.effect('detent');
      if(c.wheels.join('')!==unlockCode){write();render();return;}
      c.unlocked=true;room.view='cabinet';log('cabinet');write();
      await clock.wait(200);sound.effect('unlock');
      const bolt=scene.querySelector('.c1-bolt');
      await clock.play(bolt.animate([{transform:'none'},{transform:'translateX(28px)'}],{duration:200,fill:'forwards'}));
      sound.effect('creak');await fade(0,1,300);render();await fade(1,0,400);
    });
    focus(room.view==='lock'?'wheel-'+i:'case-close');
  }
  scene.addEventListener('pointerdown',e=>{
    const el=dial(e);if(!el||!allowed()||gesture||e.button!==0)return;
    gesture={el,i:index(el),y:e.clientY,pointer:e.pointerId,offset:0,moved:false};
    el.setPointerCapture(e.pointerId);
  });
  scene.addEventListener('pointermove',e=>{
    if(gesture?.pointer!==e.pointerId)return;
    const g=gesture,dy=(g.y-e.clientY)*1920/stage.getBoundingClientRect().width;
    if(Math.abs(dy)>8)g.moved=true;
    const offset=Math.trunc(dy/36);
    if(offset!==g.offset){g.offset=offset;seated(face(g.i),g.i,modulo(room.puzzle.wheels[g.i]+offset));}
  });
  function cancel(){
    if(gesture&&face(gesture.i))seated(face(gesture.i),gesture.i,room.puzzle.wheels[gesture.i]);
    gesture=null;
  }
  scene.addEventListener('pointerup',e=>{
    if(gesture?.pointer!==e.pointerId)return;
    const g=gesture,b=g.el.getBoundingClientRect();gesture=null;
    const offset=g.moved?g.offset:(e.clientY<b.top+b.height/2?1:-1);
    advance(g.i,offset);
  });
  for(const type of ['pointercancel','lostpointercapture'])scene.addEventListener(type,e=>{if(gesture?.pointer===e.pointerId)cancel();});
  window.addEventListener('blur',cancel);
  scene.addEventListener('wheel',e=>{
    const el=dial(e);if(!el||!e.deltaY)return;e.preventDefault();if(!gesture)advance(index(el),-Math.sign(e.deltaY));
  },{passive:false});
  scene.addEventListener('keydown',e=>{
    const el=dial(e);if(!el||!['ArrowUp','ArrowDown','Enter',' '].includes(e.key))return;
    e.preventDefault();if(!e.repeat&&!gesture)advance(index(el),e.key==='ArrowDown'?-1:1);
  });
  return {cancel,advance};
}


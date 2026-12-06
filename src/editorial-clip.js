import { place } from './art.js';
import { editorialArt } from './editorial-view.js';

const stock = editorialArt + 'letters/';
export const clipImages = [stock+'reader-clip.png',stock+'reader-clip-attached.png'];
const home = [1370,850,50,88];
const makeButton = (css, label) => {
  const node = document.createElement('button');
  node.type = 'button'; node.className = css; node.ariaLabel = label;
  return node;
};

export function readerClip({desk, row, envelopes, letters, clock, reduced, cue, lock, phase, focus, progress, save}) {
  let tools, clip, dock, tab, drag, armed, reviewing;
  const nodes = () => [...row().querySelectorAll('[data-letter]')];
  const props = id => envelopes[letters.findIndex(letter => letter.id === id)];
  const at = (id, u, v) => {
    const {box:[x,y,w,h],turn} = props(id);
    const a = turn * Math.PI / 180, dx = w*(u-.5), dy = h*(v-.5);
    return [x+w/2+dx*Math.cos(a)-dy*Math.sin(a), y+h/2+dx*Math.sin(a)+dy*Math.cos(a)];
  };
  function paint() {
    const {tentative,read} = progress();
    const box = tentative ? [...at(tentative,.22,-.16),38,70] : home;
    clip.style.cssText = place(box);
    clip.dataset.attached = String(!!tentative);
    clip.setAttribute('aria-pressed', String(!!armed));
    dock.hidden = !tentative || !(armed || drag);
    tab.hidden = !tentative || read.length!==letters.length || !!armed || !!drag;
    if (!tab.hidden) {
      const [x,y] = at(tentative,.52,.98);
      tab.style.cssText = place([x-82,y,164,40])+';--tilt:'+props(tentative).turn+'deg';
    }
  }
  function select(id) {
    const before = progress().tentative;
    armed = false;
    if (id === null || progress().read.includes(id)) {
      save({...progress(),tentative:id});
      if (id && before!==id) cue('paperAlign');
    }
    paint();
  }
  function locate(event) {
    const bounds = desk().getBoundingClientRect();
    return [(event.clientX-bounds.left)*1920/bounds.width,(event.clientY-bounds.top)*1080/bounds.height];
  }
  function settle(event, cancelled=false) {
    if (!drag || event.pointerId!==drag.id) return;
    const held = drag;
    drag = null;
    clip.removeAttribute('data-dragging');
    if (clip.hasPointerCapture(held.id)) clip.releasePointerCapture(held.id);
    if (cancelled) {armed=false;paint();return;}
    if (!held.moved) {armed=!armed;paint();return;}
    const target = document.elementsFromPoint(event.clientX,event.clientY);
    const letter = target.find(n=>n.closest('[data-letter]'))?.closest('[data-letter]');
    select(target.includes(dock) ? null : letter?.dataset.letter);
  }
  function input() {
    clip.onpointerdown = e => {
      if (e.button!==0 || drag) return;
      const [x,y] = locate(e);
      const rect = clip.getBoundingClientRect(), bounds=desk().getBoundingClientRect();
      drag = {id:e.pointerId,x,y,moved:false,offsetX:(e.clientX-rect.left)*1920/bounds.width,offsetY:(e.clientY-rect.top)*1080/bounds.height};
      clip.setPointerCapture(e.pointerId);
    };
    clip.onpointermove = e => {
      if (!drag || drag.id!==e.pointerId) return;
      const [x,y]=locate(e);
      if (x<0 || y<0 || x>1920 || y>1080) {settle(e,true);return;}
      if (!drag.moved && Math.hypot(x-drag.x,y-drag.y)<5) return;
      drag.moved=true;
      clip.dataset.dragging='true';
      dock.hidden=!progress().tentative;tab.hidden=true;
      clip.style.cssText=place([x-drag.offsetX,y-drag.offsetY,50,88]);
    };
    clip.onpointerup = e=>settle(e);
    clip.onpointercancel = clip.onlostpointercapture = e=>settle(e,true);
    clip.onclick = e=>{if (e.detail===0) {armed=!armed;paint();}};
    dock.onclick = ()=>select(null);
    // Dismiss the picked-up tool on bare felt, independently of the envelope click action.
    desk().addEventListener('click',e=>{
      if (armed && !e.target.closest('.reader-tools,[data-letter]')) {armed=false;paint();}
    });
    const reset = ()=>{if(drag) settle({pointerId:drag.id},true);else if(armed){armed=false;paint();}};
    const abort = new AbortController();
    const options={signal:abort.signal};
    window.addEventListener('blur',reset,options);
    window.addEventListener('keydown',e=>{if(e.key==='Escape')reset();},options);
    // Retire global listeners when this desk is replaced on returning to the archive.
    const mountedTools=tools;
    const observer=new MutationObserver(()=>{if(!mountedTools.isConnected){abort.abort();observer.disconnect();}});
    observer.observe(desk().parentNode,{childList:true,subtree:true});
  }
  function mount() {
    armed=false;drag=null;reviewing=false;
    tools=document.createElement('div');tools.className='reader-tools';
    dock=makeButton('clip-dock','클립을 원래 자리에 놓기');dock.style.cssText=place([home[0]-16,home[1]-10,82,108]);
    clip=makeButton('reader-clip','황동 클립');tab=makeButton('reader-confirm','이 독자 선택하기');
    tab.textContent='이 독자 선택하기';tab.onclick=confirm;
    tools.append(dock,clip,tab);desk().append(tools);
    input();paint();
  }
  function clicked(id) {
    if(!armed || progress().confirmed) return false;
    select(id);return true;
  }
  function block(value) {
    if(tools)tools.inert=value;
    desk().querySelectorAll('.bundle-close,.experiment-inbox').forEach(n=>{n.inert=value;});
  }
  function stable() {
    if(progress().confirmed) return reviewing?'reader-bundle-review':'tarantella-ready';
    paint();return 'letters-ready';
  }
  function review(value) {
    reviewing=value;
    row().dataset.stored=String(!value);
    const end=desk().querySelector('.bundle-close');
    end.hidden=!value;
    desk().querySelector('.experiment-inbox').hidden=value;
    nodes().forEach(n=>{n.style.transform=value?'':n.dataset.stack;n.tabIndex=value?0:-1;});
    desk().querySelector('.bundle-hit').hidden=value;
    phase(stable());
    focus(value?'[data-letter="'+progress().confirmed+'"]':'.bundle-hit');
  }
  const stackPose = (n,index,id) => {
    const {box:[x,y,w,h]}=props(n.dataset.letter);
    const chosen = n.dataset.letter===id;
    const angle = chosen?-3:[-7,4,-2,6,0][index];
    const k=Math.min(185/w,103/h);
    const cx=chosen?215:209+index*3,cy=chosen?733:736+index*2;
    return 'translate('+(cx-x-w/2)/w*100+'%,'+(cy-y-h/2)/h*100+'%) rotate('+angle+'deg) scale('+k+')';
  };
  function prepareBundle(id) {
    tools?.remove();
    const list=nodes();
    row().dataset.stored='true';
    for(const [i,n] of list.entries()){
      const top=n.dataset.letter===id;
      n.style.zIndex=top?8:1+i;n.tabIndex=-1;
      n.dataset.stack=stackPose(n,i,id);
      if(top)n.insertAdjacentHTML('beforeend','<img class="bound-clip" src="'+clipImages[1]+'" alt="">');
    }
    return list;
  }
  function delivery() {
    const mail=document.createElement('img');
    mail.className='experiment-mail';mail.alt='타란텔라 업무 봉투';mail.draggable=false;
    mail.src=editorialArt+'art/prop_r03_assignment_envelope_v01.png';
    desk().append(mail);return mail;
  }
  function finish() {
    const bundle=makeButton('bundle-hit','보관한 독자 편지 다섯 통 다시 보기');
    bundle.style.cssText=place([107,674,220,126]);bundle.onclick=()=>review(true);
    const end=makeButton('bundle-close','보관한 편지 묶음 닫기');end.textContent='×';end.hidden=true;end.onclick=()=>review(false);
    const inbox=makeButton('commission-hit experiment-inbox','타란텔라 업무 수신함');
    inbox.style.cssText=desk().querySelector('[data-editorial-prop="PROP-R03-INCOMING-TRAY"]').style.cssText;
    inbox.onclick=()=>desk().dispatchEvent(new CustomEvent('editorial:experiment-request',{bubbles:true}));
    desk().append(bundle,end,inbox);desk().dataset.assignment='experiment-inbox';
    phase('tarantella-ready');focus('.bundle-hit');
  }
  async function confirm() {
    const state=progress(),id=state.tentative;
    if(state.confirmed || !id || state.read.length!==5 || tab.hidden) return;
    save({...state,confirmed:id,current:null});
    lock(true);phase('letters-gathering');row().inert=true;
    const list=prepareBundle(id);
    const top=list.find(n=>n.dataset.letter===id);
    const {box:[tx,ty,tw,th]}=props(id);
    const duration=ms=>reduced()?Math.round(ms*.17):ms;
    const lift='rotate('+props(id).turn+'deg) translateY(-6%) scale(1.035)';
    const animate=(n,frames,ms)=>clock.play(n.animate(frames,{duration:duration(ms),easing:'ease-in-out',fill:'forwards'}));
    try {
      cue('editorialPage');
      await animate(top,[{transform:'rotate('+props(id).turn+'deg)'},{transform:lift}],400);
      cue('paperAlign');
      const gather=list.map((n,i)=>{
        const {box:[x,y,w,h]}=props(n.dataset.letter);
        const t=n===top?lift:'translate('+(tx+tw/2-x-w/2+i*2)/w*100+'%,'+(ty+th/2-y-h/2+i*2)/h*100+'%) rotate('+(i-2)*2+'deg)';
        return t;
      });
      await Promise.all(list.map((n,i)=>animate(n,[{transform:getComputedStyle(n).transform},{transform:gather[i]}],450)));
      await Promise.all(list.map((n,i)=>animate(n,[{transform:gather[i]},{transform:n.dataset.stack}],350)));
      for(const n of list){n.style.transform=n.dataset.stack;n.getAnimations().forEach(a=>a.cancel());}
      save({...progress(),bundled:true});
      await clock.wait(duration(400));
      const mail=delivery();cue('assignmentSlide');
      await animate(mail,[{transform:'translateX(-155%) rotate(82deg)'},{transform:'rotate(88deg)'}],600);
      save({...progress(),arrived:true});finish();
    } finally {row().inert=false;lock(false);}
  }
  function restore() {
    tools=null;drag=null;armed=false;reviewing=false;
    for(const n of prepareBundle(progress().confirmed))n.style.transform=n.dataset.stack;
    delivery();finish();
    if(!progress().arrived || !progress().bundled) save({...progress(),bundled:true,arrived:true});
    if(progress().current)review(true);
  }
  return {mount,clicked,stable,block,restore};
}

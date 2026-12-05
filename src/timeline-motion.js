import {clamp,cardPin} from './board-state.js';
import {linkPath} from './degree-view.js';
import {timelineCenters,shelfCenters,publicationPath} from './reader-publications.js';

// All threads and their endpoints use the same paused/resumed scene clock.
export function playTimeline(root,board,model,reader,clock,reduced,reverse=false){
  const paper=board.degree==='paper',before=paper?board.positions:model.centerOnCloth;
  const fromCamera=paper?board.camera:board.analysisCamera;
  const map=root.querySelector('.a5-map'),cards=map.querySelector('.a5-old-cards');
  const nodes=[...map.querySelectorAll('[data-node]')].map(el=>{
    const id=el.dataset.node;
    return {id,el,start:before[id]||shelfCenters[Number(id.slice(4))],end:timelineCenters[id]};
  });
  const paths=[...map.querySelectorAll('[data-translation],[data-publication]')].map(el=>{
    const translated=el.hasAttribute('data-translation');
    const [from,to]=(el.dataset.translation||el.dataset.publication).split('/');
    return {from,to,translated,lines:translated?[...el.querySelectorAll('path')]:[el]};
  });
  const lamps=map.querySelectorAll('.b2-halo'),duration=reverse?(reduced?100:450):reduced?300:5000;
  const timer=root.animate([{opacity:1},{opacity:1}],{duration});
  const lerp=(a,b,t)=>a+(b-a)*t;
  function frame(ms){
    const ink=clamp(ms/800,0,1),u=clamp((ms-800)/1200,0,1),t=reduced?(reverse?0:1):u*u*(3-2*u);
    const pos={},anchors={};
    for(const {id,el,start,end} of nodes){
      pos[id]=[lerp(start[0],end[0],t),lerp(start[1],end[1],t)];
      el.setAttribute('transform','translate('+pos[id].join(' ')+')');
      if(paper&&!id.startsWith('VOL')){
        el.setAttribute('opacity',ink);
        anchors[id]=cardPin(id,start).map((v,i)=>lerp(v,pos[id][i],ink));
      }else anchors[id]=pos[id];
    }
    if(cards)cards.setAttribute('opacity',1-ink);
    const [x,y,k]=fromCamera.map((v,i)=>lerp(v,reader.timelineCamera[i],t));
    map.setAttribute('transform','translate('+x+' '+y+') scale('+k+')');
    for(const {from,to,translated,lines} of paths){
      const path=translated?linkPath(anchors[from],anchors[to]):publicationPath(pos[from],pos[to],true);
      for(const line of lines)line.setAttribute('d',path);
    }
    const glow=.85*clamp((ms-2400)/430,0,1)*clamp((4000-ms)/500,0,1);
    for(const ring of lamps)ring.setAttribute('opacity',glow);
  }
  let raf;
  function tick(){const t=clamp((timer.currentTime||0)/duration,0,1);frame(reverse?2000*(1-t):5000*t);if(t<1)raf=requestAnimationFrame(tick);}
  tick();return clock.play(timer).finally(()=>{cancelAnimationFrame(raf);frame(reverse?0:5000);});
}

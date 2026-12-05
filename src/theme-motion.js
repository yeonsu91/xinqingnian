import {themeCenters,themeCurve} from './content-board.js';
import {clamp} from './board-state.js';

export function graphOrigins(root){
  const centers={};
  for(const el of root.querySelectorAll('[data-node],[data-card]')){
    const id=el.dataset.node||el.dataset.card,m=el.transform.baseVal.consolidate()?.matrix;
    if(m)centers[id]=[m.e,m.f];
  }
  return centers;
}
export async function traceThemes(root,start,fromCamera,toCamera,clock,reduced){
  const map=root.querySelector('.a5-map');
  const nodes=[...map.querySelectorAll('[data-node]:not([data-issue-volume])')];
  const volumes=map.querySelectorAll('[data-issue-volume]');
  const edges=[...map.querySelectorAll('[data-translation],[data-theme-edge]')].map(el=>{
    const subject=!!el.dataset.themeEdge;
    const [from,to]=(el.dataset.themeEdge||el.dataset.translation).split('/');
    return {el,from,to,subject,key:(subject?'THEME:':'TRANSLATES:')+from+':'+to,paths:subject?[el]:[...el.children]};
  });
  const duration=reduced?260:4600,timer=root.animate([{opacity:1},{opacity:1}],{duration}),mix=(a,b,k)=>a+(b-a)*k;
  let raf;
  function frame(t){
    const ms=t*4600,u=reduced?1:clamp((ms-600)/2000,0,1),k=u*u*(3-2*u),pos={};
    const camera=fromCamera.map((v,i)=>mix(v,toCamera[i],k));
    map.setAttribute('transform','translate('+camera[0]+' '+camera[1]+') scale('+camera[2]+')');
    for(const el of nodes){
      const id=el.dataset.node,end=themeCenters[id],a=start[id]||end;
      pos[id]=a.map((v,i)=>mix(v,end[i],k));el.setAttribute('transform','translate('+pos[id]+')');
    }
    for(const vol of volumes)vol.setAttribute('opacity',reduced?1:.45+.55*k);
    for(const edge of edges){
      const {from,to,key,paths,subject,el}=edge;
      const d=themeCurve(key,pos[from],pos[to],true);
      for(const p of paths)p.setAttribute('d',d);
      if(subject){
        const phase=(ms-450-(Number(to.slice(-2))-1)*280)/1100;
        el.setAttribute('stroke-width',3.2+(reduced?0:2.5*Math.sin(Math.PI*clamp(phase,0,1))));
        el.setAttribute('opacity',reduced?1:.53+.47*clamp(phase,0,1));
      }
    }
  }
  function tick(){const t=clamp((timer.currentTime||0)/duration,0,1);frame(t);if(t<1)raf=requestAnimationFrame(tick);}
  tick();try{await clock.play(timer);}finally{cancelAnimationFrame(raf);frame(1);}
}

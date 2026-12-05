import {hasArrivals,themeCenters,themeCurve,themeInk,volumeAreas} from './content-board.js';
import {publicationInk,formatColor,timelineCenters} from './reader-publications.js';
import {layout} from './timeline-layout.js';
import {boardLinks,cardPin,clamp,mounts} from './board-state.js';
import {boardArt} from './folder-view.js';

const svgImage=(path,x,y,w,h,cls='')=>'<image class="'+cls+'" href="'+boardArt+path+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/>';
export const linkPath=([x,y],[u,v])=>'M '+x+' '+y+' Q '+((x+u)/2+(v-y)*.045)+' '+((y+v)/2-(u-x)*.045)+' '+u+' '+v;
const radius=d=>Math.sqrt(21**2+(clamp(d,1,6)-1)*(44**2-21**2)/5);
export function countsFor(b){
  const counts={};
  for(const key of Object.keys(boardLinks(b))){
    const [person]=key.split('/');counts[person]=(counts[person]||0)+1;
  }
  return counts;
}
export function degreeGraph(b,data,ui={},mini=false){
  const model=data.degree,counts=countsFor(b),links=boardLinks(b);
  const timeline=data.cross||['on','running'].includes(data.content?.analysis)||(data.reader?.timeline && data.reader.timeline!=='off'),layered=timeline&&hasArrivals(data.content),centers=layered?themeCenters:timeline?timelineCenters:model.centerOnCloth;
  const animated=b.degree==='running'||(data.reader?.timeline==='running'&&b.degree==='paper'),selected=b.focusPerson;
  const relevant=new Set(selected?[selected,...Object.keys(links).filter(k=>k.startsWith(selected+'/')).map(k=>k.split('/')[1])]:[]);
  const edges=Object.keys(links).map(key=>{
    const [p,w]=key.split('/'),d=layered?themeCurve('TRANSLATES:'+p+':'+w,centers[p],centers[w]):linkPath(centers[p],centers[w]),wide=key==='TR-04/W-03';
    return '<g data-translation="'+key+'" opacity="'+(selected&&selected!==p ? .19 : 1)+'" fill="none" stroke-linecap="round">'+
      '<path d="'+d+'" stroke="#291914" stroke-width="6.4" transform="translate(.6 1.5)"/>'+
      '<path d="'+d+'" stroke="#A4382D" stroke-width="4.6"/>'+
      '<path d="'+d+'" stroke="#F5A288" stroke-width="'+(wide?1.98:1.48)+'" opacity=".88" transform="translate(-.25 -.9)"/></g>';
  }).join('');
  const nodes=Object.keys(model.centerOnCloth).map(id=>{
    const person=id.startsWith('TR'),count=counts[id],shownCount=timeline&&b.degree==='paper'?1:count,r=(person?radius(shownCount):17)*model.projection.scale;
    const [x,y]=centers[id],text=data.cards[id].text;
    const sprite=person?'degree-translator-'+shownCount:'degree-work';
    // Approved sprites include a narrow margin outside the disc for the contact shadow.
    const extent=r*(person?(radius(shownCount)+5)/radius(shownCount):22/17);
    const labelBox=model.labelBoxes[id];
    const lx=layered?0:timeline?(id==='TR-01'?-86:id==='TR-02'?-36:0):person?labelBox[0]+labelBox[2]/2-x:0;
    const ly=layered?-r-44:timeline?(layout[id][2]===1?r+26:-r-29):person?labelBox[1]+28-y:0;
    const label=person?'<text class="a5-node-label" text-anchor="middle" x="'+lx+'" y="'+ly+'"><tspan lang="zh-Hant">'+text[0]+'</tspan><tspan dy="'+(data.cross?32:24)+'" x="'+lx+'">'+text[1]+'</tspan></text>':'';
    const color=formatColor(data.reader,id);
    const tint=color?'<circle r="'+(r-1)+'" fill="'+color+'" opacity=".94"/>':'';
    const attrs=mini?'':' tabindex="0" role="button" aria-label="'+(person?text[1]+' · '+count+'편':text[1]+' 상세 기록')+'"';
    return '<g data-node="'+id+'" class="a5-node" transform="translate('+x+' '+y+')" opacity="'+(selected&&!relevant.has(id) ? .23 : 1)+'"'+attrs+'>'+
      (person&&count>=3?'<circle class="a5-glow" r="'+(r+8)+'" fill="none" stroke="#e9bd6a" stroke-width="6" opacity="0"/>':'')+
      '<g class="a5-disc">'+svgImage('layers/'+sprite+'.png',-extent,-extent,2*extent,2*extent)+tint+'</g>'+
      '<circle r="'+Math.max(19,r)+'" fill="transparent"/>'+label+'</g>';
  }).join('');
  const papers=animated?'<g class="a5-old-cards">'+Object.keys(model.centerOnCloth).map(id=>{
    const [x,y]=b.positions[id],[,,w,h,a]=mounts[id];
    return '<g transform="translate('+x+' '+y+') rotate('+a+')">'+svgImage('cards/mounted/'+id+'.png',-w/2,-h/2,w,h)+'</g>';
  }).join('')+'</g>':'';
  const [wx,wy]=centers['W-05'];
  const historyTab=!mini&&data.cross?.second?.sorted?
    '<foreignObject x="'+(wx-58)+'" y="'+(wy+19)+'" width="48" height="50"><button xmlns="http://www.w3.org/1999/xhtml" class="graph-preface" data-r2="preface-node" aria-label="한 청년의 꿈 역자 서문 2 열람"><i aria-hidden="true"></i></button></foreignObject>':'';
  const [x,y,k]=mini?[0,0,1]:ui.camera||data.cross?.camera||(timeline?data.reader.timelineCamera:b.analysisCamera);
  return '<g class="a5-map" transform="translate('+x+' '+y+') scale('+k+')">'+ (layered?volumeAreas(mini):'')+edges+(layered?'':publicationInk(data.reader,centers,mini))+themeInk(data.content,centers,layered,mini,!!data.cross)+nodes+papers+historyTab+'</g>';
}

// Move the existing SVG nodes and their actual thread endpoints on a single animation clock.
export function animateDegree(root,b,model,clock,reduced){
  const coords=model.centerOnCloth,counts=countsFor(b);
  const nodes=[...root.querySelectorAll('[data-node]')].map(el=>{
    const id=el.dataset.node;return {id,el,disc:el.querySelector('.a5-disc'),label:el.querySelector('text'),glow:el.querySelector('.a5-glow')};
  });
  const threads=[...root.querySelectorAll('[data-translation]')].map(el=>({ids:el.dataset.translation.split('/'),paths:el.querySelectorAll('path')}));
  const papers=root.querySelector('.a5-old-cards'),map=root.querySelector('.a5-map');
  const duration=reduced?260:5000;
  const timer=root.animate([{opacity:1},{opacity:1}],{duration});
  const part=(t,a,z)=>clamp((t-a)/(z-a),0,1);
  const lerp=(a,z,k)=>a+(z-a)*k;
  function frame(t){
    const ink=part(t,0,800),size=part(t,800,1600),u=part(t,1600,2000),move=u*u*(3-2*u);
    const ends={};
    papers.setAttribute('opacity',1-ink);
    const cam=b.camera.map((v,i)=>lerp(v,b.analysisCamera[i],move));
    map.setAttribute('transform','translate('+cam[0]+' '+cam[1]+') scale('+cam[2]+')');
    for(const {id,el,disc,label,glow} of nodes){
      const src=b.positions[id],position=src.map((v,i)=>lerp(v,coords[id][i],move));
      el.setAttribute('transform','translate('+position.join(' ')+')');disc.setAttribute('opacity',ink);
      if(label){disc.setAttribute('transform','scale('+lerp(21/radius(counts[id]),1,size)+')');label.setAttribute('opacity',move);}
      if(glow)glow.setAttribute('opacity',reduced?0:.74*part(t,2000,2400)*(1-part(t,3500,4000)));
      const pin=cardPin(id,src);ends[id]=position.map((v,i)=>lerp(pin[i],v,ink));
    }
    for(const {ids:[p,w],paths} of threads){const d=linkPath(ends[p],ends[w]);for(const path of paths)path.setAttribute('d',d);}
  }
  frame(0);
  let raf;
  function tick(){
    const t=Math.min(5000,(timer.currentTime||0)*5000/duration);frame(t);
    if(t<5000)raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
  return clock.play(timer).finally(()=>{cancelAnimationFrame(raf);frame(5000);});
}

import {curveControls,themeLayout,volumeRects} from './theme-layout.js';
import {themes} from './content-records.js';
import {themeEdges} from './content-ruling.js';
import {publications} from './ledger-records.js';

const k=.875, project=([x,y])=>[116+k*x,30+k*y];
export const themeCenters=Object.fromEntries(Object.entries(themeLayout).map(([id,p])=>[id,project(p)]));
export const hasArrivals=c=>Object.keys(c?.arrivals||{}).length>0;
export function themeCurve(key,a,b,follow=false){
  const [x,y,u,v]=curveControls[key];
  const p=project([x,y]),q=project([u,v]);
  if(follow){
    const [,from,to]=key.split(':');
    for(let i=0;i<2;i++){p[i]+=a[i]-themeCenters[from][i];q[i]+=b[i]-themeCenters[to][i];}
  }
  return 'M '+a+' C '+p+' '+q+' '+b;
}
export function volumeAreas(mini){
  return Object.entries(volumeRects).map(([id,[x,y,w,h]])=>{
    const [px,py]=project([x,y]),n=Number(id.slice(-2));
    const members=Object.entries(publications).filter(([,work])=>work.volume===n).map(([work])=>'<g data-publication="'+work+'/'+id+'"></g>').join('');
    return '<g data-node="'+id+'" data-issue-volume="'+n+'" class="a5-node" '+(mini?'':'tabindex="0" role="button" aria-label="제'+n+'권"')+'><rect x="'+px+'" y="'+py+'" width="'+w*k+'" height="'+h*k+'" rx="6" fill="#829E87" fill-opacity=".18" stroke="#a5bb99" stroke-opacity=".72"/>'+
      '<text class="a5-node-label" x="'+(px+10)+'" y="'+(py+26)+'">제'+n+'권</text>'+members+'</g>';
  }).join('');
}
export function themeInk(c,centers,layered,mini,cross=false){
  const edges=themeEdges(c);
  const points=id=>layered?themeCenters[id]:[300+(Number(id.slice(-2))-1)*330,150];
  const lines=edges.map(([w,t])=>{
    const a=centers[w],b=points(t),path=layered?themeCurve('THEME:'+w+':'+t,a,b):'M '+a+' Q '+a[0]+' '+(b[1]+120)+' '+b;
    return '<path data-theme-edge="'+w+'/'+t+'" d="'+path+'" fill="none" stroke="#ddc27f" stroke-width="3.2" stroke-dasharray="8 6"/>';
  });
  for(const t of new Set(edges.map(([,t])=>t))){
    const [x,y]=points(t);
    lines.push('<g data-node="'+t+'" class="a5-node" transform="translate('+x+' '+y+')" '+(mini?'':'tabindex="0" role="button" aria-label="'+themes[t].name+'"')+'><circle r="18" fill="#b9a774" stroke="#55472f" stroke-width="2.2"/><text class="a5-node-label" text-anchor="middle" x="'+(cross?({'TH-01':-17,'TH-04':26}[t]||0):0)+'" y="'+(layered?46:-23)+'">'+themes[t].name+'</text></g>');
  }
  return lines.join('');
}


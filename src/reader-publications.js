import {publications} from './ledger-records.js';
import {registeredWorks} from './reader-state.js';
import {layout} from './timeline-layout.js';

export const volumeId = n => 'VOL-0'+n;
export const shelfCenters = {3:[236,867],4:[390,867],5:[557,867],6:[873,867],7:[1220,867],8:[1517,867]};
// Project the approved analysis sheet onto the fabric of the physical board.
export const timelineCenters = Object.fromEntries(Object.entries(layout).map(([id,[x,y]])=>[id,[106+.89*x,18+.89*y]]));
export function publicationPath([x,y],[cx,cy],timeline){
  if(timeline)return 'M '+x+' '+y+' Q '+((x+cx)/2-(cy-y)*.12)+' '+((y+cy)/2+(cx-x)*.12)+' '+cx+' '+cy;
  return 'M '+x+' '+y+' Q '+x+' '+(y+(cy-y)*.7)+' '+cx+' '+cy;
}
export function publicationInk(reader,positions,mini=false) {
  const timeline=reader?.timeline && reader.timeline!=='off';
  const volumes=new Map();
  let lines='';
  for(const id of registeredWorks(reader)){
    const volume=publications[id].volume,vid=volumeId(volume),center=timeline?timelineCenters[vid]:shelfCenters[volume];
    volumes.set(volume,center);
    lines+='<path data-publication="'+id+'/'+vid+'" d="'+publicationPath(positions[id],center,timeline)+'" fill="none" stroke="#9bb39a" stroke-width="3.5" opacity=".92"/>';
  }
  return lines+Array.from(volumes,([vol,[x,y]])=>{
    const id=volumeId(vol),label=timeline?(layout[id][2]===1?44:-29):-25;
    return '<g data-issue-volume="'+vol+'" '+(timeline?'data-node="'+id+'" class="a5-node" ':'')+
      (timeline&&!mini?'tabindex="0" role="button" aria-label="제'+vol+'권 관련 작품" ':'')+'transform="translate('+x+' '+y+')">'+
      (timeline&&[5,8].includes(vol)?'<circle class="b2-halo" r="31" fill="none" stroke="#edc985" stroke-width="5" opacity="0"/>':'')+
      '<circle r="'+(timeline?22:17)+'" fill="#829E87" stroke="#3a513c" stroke-width="2"/><circle r="'+(timeline?19:14)+'" fill="none" stroke="#c3cbb0" opacity=".57"/><text x="0" y="'+label+'" text-anchor="middle" class="a5-node-label">제'+vol+'권</text></g>';
  }).join('');
}
export function formatColor(reader,id){
  return registeredWorks(reader).includes(id)?publications[id].form==='문학'?'#83A6BD':'#C88B62':null;
}

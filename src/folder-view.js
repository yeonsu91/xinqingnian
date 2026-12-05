import {picture,rect} from './investigation-art.js';
import {contents} from './board-state.js';

export const folderArt='/xinqingnian/assets/art/room02/case01-folders-and-supplement/';
export const boardArt='/xinqingnian/assets/art/room02/case01-investigation-board/';
export const folderNames={'F-01':'두꺼운 기록철','F-02':'기록철','F-03':'얇은 기록철','F-04':'보충 자료 봉투'};

export function folderView(room,data,ui,directory,btn){
  const b=room.puzzle.board,id=b.folder,env=id==='F-04',fixed=b.attached.includes(id),candidate=b.tags[id];
  const inside='print/inside/'+id+'.png';
  const art=(file,box)=>picture(folderArt+file,box,'a3-paper');
  const action=(id,text,box)=>btn(id,text,box,text,'a3-option');
  const close=btn('study-close',folderNames[id]+' 닫기',[1776,97,52,52],'×','a3-close');
  if(b.face==='compare'&&!fixed){
    const common=contents[id][0];
    let tools=action('folder-overlay',ui.overlay?'겹쳐보기 닫기':'사인 겹쳐보기',[956,821,252,65]);
    if(ui.overlay&&ui.candidate){
      const box=[1310,824,126,70];
      tools+=art('layers/comparison-slip.png',[1240,814,280,94])+
        picture(folderArt+'shared/signs/SIG-'+common+'.svg',box,'a3-ink-a')+
        picture(folderArt+'shared/signs/SIG-'+ui.candidate+'.svg',box,'a3-ink-b')+
        action('folder-choose','이름표 꺼내기',[1524,826,242,60]);
    }
    return art(inside,env?[132,145,646,681]:[32,210,845,549])+directory(room.puzzle.study,data,'comparison',ui)+tools+close;
  }
  if(b.face==='cover'){
    const geo=data.coverGeometry[id],w=env?710:727*geo.size[0]/geo.size[1];
    const cover=env?[165,328.22,w,303.56]:[520-w/2,116.5,w,727];
    const points=geo.polygon.map(([x,y])=>[(100*x/geo.size[0])+'%',(100*y/geo.size[1])+'%'].join(' '));
    const mount=candidate&&!fixed?'<button data-r2="folder-mount" aria-label="표지에 이름표 붙이기" class="a5-mount" style="'+rect(cover)+';clip-path:polygon('+points.join(',')+')"></button>':'';
    let body=art('print/cover/'+id+(fixed?'-fixed':'-blank')+'.png',cover)+
      art('print/insert/'+id+'.png',env?[955,108,730,626]:[1073,99,495,644])+mount;
    if(candidate&&!fixed)body+=btn('folder-tag',data.people[candidate].ko+' 이름표',[1075,767,310,96],
      '<img draggable="false" src="'+folderArt+'print/tags/'+candidate+'.png" alt="">','a5-tag');
    if(!fixed)body+=action('folder-compare','사전 다시 펼치기',[1448,852,300,64]);
    body+=action('folder-inside','내부 다시 보기',[375,860,282,61]);
    return body+close;
  }
  const box=env?[541.255,96.5,777.49,819]:[300.13,96.5,1259.74,819];
  const name=fixed||candidate?'표지 살펴보기':'사전에서 대조';
  return picture(folderArt+inside,box,'a3-paper a4-inside')+action(fixed||candidate?'folder-cover':'folder-compare',name,[1536,850,276,68])+close;
}

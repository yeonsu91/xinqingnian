import {picture} from './investigation-art.js';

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
    const tools='<p class="a3-joint-progress">왼쪽 자료와 사인을 비교해 오른쪽 사전에서 같은 표식을 고르십시오.</p>';
    return art(inside,env?[132,145,646,681]:[32,210,845,549])+directory(room.puzzle.study,data,'comparison',ui)+tools+close;
  }
  if(b.face==='cover'){
    const geo=data.coverGeometry[id],w=env?710:727*geo.size[0]/geo.size[1];
    const cover=env?[165,328.22,w,303.56]:[520-w/2,116.5,w,727];
    const mount=candidate&&!fixed?btn('folder-mount','표지에 이름표 붙이기',cover,'','a5-mount'):'';
    let body=art('print/cover/'+id+(fixed?'-fixed':'-blank')+'.png',cover)+
      art('print/insert/'+id+'.png',env?[955,108,730,626]:[1073,99,495,644])+mount;
    if(candidate&&!fixed)body+=btn('folder-tag',data.people[candidate].ko+' 이름표',[1075,767,310,96],
      '<img draggable="false" src="'+folderArt+'print/tags/'+candidate+'.png" alt="">','a5-tag');
    if(!fixed)body+=btn('folder-compare','자료를 눌러 사전 다시 펼치기',env?[955,108,730,626]:[1073,99,495,644])+ '<p class="a3-guide">이름표를 표지로 옮기거나 이름표와 표지를 차례로 누르십시오. 오른쪽 자료를 누르면 다시 대조합니다.</p>';
    body+=action('folder-inside','내부 다시 보기',[375,860,282,61]);
    return body+close;
  }
  const box=env?[541.255,96.5,777.49,819]:[300.13,96.5,1259.74,819];
  const inspect=fixed||candidate?'folder-cover':'folder-compare';
  return picture(folderArt+inside,box,'a3-paper a4-inside')+btn(inspect,fixed||candidate?'표지 살펴보기':'작품에서 사인 대조하기',box)+
    '<p class="a3-guide">'+(fixed||candidate?'자료를 눌러 표지를 살펴보십시오.':'작품의 어느 곳이든 눌러 사인을 조사하십시오.')+'</p>'+close;
}

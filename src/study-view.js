import {picture,rect} from './investigation-art.js';
import {documents,marks,pageId,complete,signatureAct} from './study-state.js';

export const studyArt='/xinqingnian/assets/art/room02/case01-dictionary-and-documents/';
import {recordSheet} from './final-view.js';
import {boardView} from './board-view.js';
import {foldersOpen,folderIds} from './board-state.js';
import {folderView,folderArt,folderNames,boardArt} from './folder-view.js';
const cabinetArt='/xinqingnian/assets/art/room02/case01-records-and-stencil/';
export const studyNames={worktable:'자료 조사 책상',document:'조사 문서',directory:'번역가 사전',comparison:'문서와 번역가 사전 대조',folder:'자료 묶음 열람'};
export async function studyResources(read){
  const [layout,book,records,cards,degree,arrivals,coverGeometry,report]=await Promise.all([
    read(studyArt+'production/layout.json'),read(studyArt+'production/directory.json'),
    read('/xinqingnian/assets/art/room02/case01-records-and-stencil/records/placements.json'),
    ...['card-layout','degree-layout','folder-arrivals'].map(key=>read(boardArt+'production/'+key+'.json')),
    read(folderArt+'production/cover-geometry.json'),read(boardArt+'production/report-copy.json')]);
  return {cards,degree,arrivals,coverGeometry,report,docs:layout.docs,lens:layout.lens,book,records:records.entries,
    people:Object.fromEntries(book.people.map(p=>[p.person,p]))};
}
const img=(rel,box,cls='')=>picture(studyArt+rel,box,cls);
const btn=(id,label,box,body='',cls='')=>`<button data-r2="${id}" aria-label="${label}" class="a3-btn ${cls}" style="${rect(box)}">${body}</button>`;
const label=(str,box,cls)=>`<span class="a3-label ${cls}" style="${rect(box)}">${str}</span>`;
const group=(body,[x,y,k],size,cls)=>`<div class="a3-group ${cls}" style="${rect([x,y,...size])};transform:scale(${k})">${body}</div>`;
const centerBox=([x,y],[w,h])=>[x-w/2,y-h/2,w,h];
const sign=(pid,box,cls)=>img('shared/signs/SIG-'+pid+'.svg',box,cls);
export function paperPosition(d,view){
  const [w,h]=d.size;
  if(view==='document'&&d.tag==='M-04'){
    const k=Math.min(1280/w,847/h);
    return [1134-422*k,678-524*k,k];
  }
  const [x,y,W,H]=view==='comparison'?[57,143,825,723]:view==='worktable'?[575,174,671,666]:[320,89.5,1280,847];
  const k=Math.min(W/w,H/h);
  return [x+(W-w*k)/2,y+(H-h*k)/2,k];
}
function paper(s,data,view){
  const key=pageId(s),d=data.docs[key],[w,h]=d.size,pos=paperPosition(d,view);
  let html=img('layers/'+d.paper+'-paper.png',[0,0,w,h],'a3-paper')+img('layers/type/'+key+'.png',[0,0,w,h]);
  if(view==='worktable')html+=btn('inspect',d.ko+' 자세히 살펴보기',[0,0,w,h]);
  if(view==='document')html+=btn('inspect-page',d.signs.length?'작품에서 사인 대조하기':'다음 쪽 조사하기',[0,0,w,h]);
  for(const m of d.signs){
    const soft=m.person==='TR-05',size=soft?[45/pos[2],25/pos[2]]:m.size;
    const box=centerBox(m.center,size),[x,y,sw,sh]=box;
    html+=soft?img('shared/signs/soft.png',box):sign(m.person,box);
    if(view==='document'||view==='comparison'){
      const act=signatureAct(d.tag,m.person);
      html+=btn('mark-'+m.person,soft?'흐린 흔적 조사':act?act+' 사인':'문서 사인 조사',[x-5,y-6,sw+10,sh+12]);
    }
  }
  if(d.turn && view==='document')html+=btn('turn-leaf',s.page===1?'접힌 귀를 넘겨 다음 쪽':'이전 쪽으로 넘기기',d.turn);
  return group(html,pos,d.size,'a3-document');
}
function directory(s,data,view,ui){
  const compare=view==='comparison',pos=compare?[924,145,.79]:[334,90,1.03];
  let html=img('layers/directory-paper.png',[0,0,1200,830],'a3-paper')+img('layers/directory-heading.png',[0,0,1200,830]);
  for(const [i,id] of s.order.entries()){
    const p=data.people[id],[x,y,w,h]=data.book.seats[i];
    const confirmed=compare&&s.doc==='M-03'&&marks[s.doc].includes(id)&&s.identified.includes(id);
    if(ui.candidate===id||confirmed)html+=img('layers/choice.png',[x-15,y-2,461,68]);
    html+=img(p.nameLayer,[x,y,195,62])+sign(id,[x+292,y-3,112,62.22])+btn('person-'+id,p.han+' '+p.ko+(confirmed?' · 확인한 사인':''),[x-10,y-3,w,h]);
  }
  return group(html,pos,[1200,830],'a3-directory');
}
function table(s,data,room,travel){
  let html='';
  for(const [i,id] of documents.entries()){
    if(s.doc===id||complete(s,id))continue;
    const d=data.docs[id==='M-05'?'M-05-p1':id],y=288+i*100;
    html+=img('shared/'+id+'.png',[i%2?75:87,y,162,99],'a3-sample')+
      btn('record-'+id,d.ko+' 펼치기',[79,y,433,97],`<span lang="zh-Hant">${d.han}</span><small>${d.ko}</small>`,'a3-record');
  }
  html+=img('shared/dictionary.png',[125,802,145,163],'a3-sample')+
    btn('open-directory','번역가 사전 열람',[122,803,292,148],'<span>번역가 사전</span>','a3-book-label');
  if(!room.held.includes('magnifier')&&travel!=='magnifier')html+=img('shared/magnifier.png',[440,795,75,169])+btn('magnifier','확대경 획득',[440,795,75,169]);
  html+=group(img('shared/board.png',[0,0,1920,1080])+boardView(s,room.puzzle.board,data,true),[1501,125,.14],[1920,1080],'a3-preview')+btn('study-board','수사 보드 미리보기',[1501,125,269,152]);
  for(let i=0;i<4;i++){
    const y=310+i*120;
    const box=[i===3?1510:1485-i*7,y,[338,322,310,228][i],105],id=folderIds[i];
    const open=foldersOpen(room.puzzle.board);
    html+=img(i===3?'layers/reserved-envelope.png':'shared/folder-exterior.png',box,open?'':'a3-reserve')+
      label(id,[1504,y+35,120,38],'a3-folder');
    if(room.puzzle.board.attached.includes(id)){
      const pid=data.arrivals[id].translator;
      html+=picture(folderArt+'print/tags/'+pid+'.png',[box[0]+box[2]*.32,y+46,box[2]*.38,29],'a5-fixed-tag');
    }
    if(open)html+=btn('folder-'+id,folderNames[id]+' 열기',box);
  }
  if(s.doc)html+=paper(s,data,'worktable')+btn('put-record','펼친 자료 접기',[1256,172,52,52],'×','a3-close');
  if(s.doc)html+='<p class="a3-guide">책상 가운데 펼친 작품을 눌러 조사하십시오.</p>';
  return html;
}
export function studyTargets(room,data,hit){
  if(room.view==='cabinet')return data.records.filter(e=>!complete(room.puzzle.study,e.document)).map(e=>hit('record-'+e.document,e.koreanTitle+' 책상에서 조사','M '+e.clickPolygon1920.map(p=>p.join(' ')).join(' L ')+' Z')).join('');
  return '';
}
export function studyControls(room,data,ui,travel=null){
  const {view}=room,s=room.puzzle.study;
  if(view==='board'&&room.puzzle.final?.active)return boardView(s,room.puzzle.board,{...data,cross:room.puzzle.final})+recordSheet(room,data);
  if(view==='board')return boardView(s,room.puzzle.board,data);
  if(view==='folder')return folderView(room,data,ui,directory,btn);
  if(view==='cabinet'&&documents.some(id=>complete(s,id))){
    const remaining=data.records.filter(e=>!complete(s,e.document));
    return ['shadows','records'].map(kind=>remaining.map(e=>picture(cabinetArt+kind+'/'+e.document+'.png',e.pixelRects[kind].map(n=>n*.75))).join('')).join('')+
      btn('to-worktable','자료 조사 책상으로',[1446,956,339,78],'조사 책상으로','a3-option');
  }
  if(view==='desk'&&s.seen.length)return btn('to-worktable','자료 조사 책상으로',[1460,915,330,65],'조사 책상으로','a3-option');
  if(view==='worktable')return table(s,data,room,travel);
  if(view==='directory')return directory(s,data,view,ui)+btn('study-close','사전 닫기',[1579,96,52,52],'×','a3-close');
  if(view!=='document'&&view!=='comparison')return '';
  const compare=view==='comparison',d=data.docs[pageId(s)],[x,y,k]=paperPosition(d,view);
  let out=paper(s,data,view);
  if(compare){
    out+=directory(s,data,view,ui);
    const joint=s.doc==='M-03';
    if(!joint)out+='<p class="a3-joint-progress">왼쪽 작품과 사인을 비교해 오른쪽 사전에서 같은 표식을 고르십시오.</p>';
    if(joint){
      const identified=marks[s.doc].find(id=>s.identified.includes(id));
      const text=identified?data.people[identified].ko+'의 사인을 확인했습니다. 한 사람 더 찾아보십시오.':
        '문서의 두 사인과 일치하는 사람을 사전에서 고르십시오.';
      out+='<p class="a3-joint-progress" role="status">'+text+'</p>';
    }
    out+=btn('overlay-mode',ui.overlay?'겹쳐보기 닫기':'사인 겹쳐보기',[975,823,265,66],ui.overlay?'겹쳐보기 닫기':'겹쳐보기','a3-option');
    if(ui.overlay && ui.candidate){
      out+=img('layers/comparison-slip.png',[1250,813,291,94]);
      const originals=joint?marks[s.doc]:[s.mark];
      for(const [i,id] of originals.entries()){
        const box=joint?[1266+i*130,818,110,61]:[1320,822,126,70];
        out+=sign(id,box,'a3-ink-a')+sign(ui.candidate,box,'a3-ink-b');
        if(joint)out+=label(signatureAct(s.doc,id),[box[0],876,110,25],'a3-mark-status');
      }
      out+=btn('confirm-person','선택한 인물 식별',[1553,824,240,65],'이 인물로 식별','a3-option');
    }
  }else if(ui.lens){
    out+='<canvas class="a3-optics" width="650" height="398" aria-hidden="true"></canvas>';
  }
  if(!compare){
    const hint=!d.signs.length?'작품을 눌러 다음 쪽을 펼치십시오.':ui.lens?'확대경을 든 채 작품을 누르면 사전을 펼칩니다.':
      s.doc==='M-04'&&!s.captured.includes('TR-05')&&s.trace?(room.held.includes('magnifier')?'아래 소지품에서 확대경을 고른 뒤 작품을 누르십시오.':'문서를 닫고 책상 왼쪽의 확대경을 집으십시오.'):'작품의 어느 곳이든 눌러 사인을 조사하십시오.';
    out+='<p class="a3-guide">'+hint+'</p>';
  }
  const cross=compare?[1834,92,52,52]:[x+d.size[0]*k+8,Math.max(90,y+10),52,52];
  out+=btn('study-close',compare?'사전 대조 닫기':'조사 문서 닫기',cross,'×','a3-close');
  return out;
}
export function studyNotebook(room,data,tab){
  const s=room.puzzle.study;
  const b=room.puzzle.board;
  const people=[...new Set([...s.identified,...b.attached.filter(id=>data.arrivals[id].works.some(w=>b.arrived.includes(w))).map(id=>data.arrivals[id].translator)])];
  if(tab==='people')return people.map(id=>`<span lang="zh-Hant">${data.people[id].han}</span> · ${data.people[id].ko}`);
  if(tab==='log')return s.identified.map(id=>data.people[id].ko+' 사인 식별').concat(b.attached.map(id=>folderNames[id]+' 복원'),b.reported?['1차 조사 완료']:[]);
  const records=[];
  for(const id of s.captured){
    const row=Object.values(data.docs).find(d=>d.signs.some(m=>m.person===id));
    records.push(`<img class="a3-notemark" alt="확보한 사인" src="${studyArt}shared/signs/SIG-${id}.svg"> ${row.ko}<small>${s.identified.includes(id)?data.people[id].ko+' · 식별 완료':'사인 확보'}</small>`);
  }
  for(const [folder,fact] of Object.entries(b.folderReads)){
    const name=folderNames[folder];
    records.push(name+'<small>'+ (b.attached.includes(folder)?'이름표 부착 완료':fact==='compared'?'공통 사인 대조':'내부 목록 열람')+'</small>');
  }
  return records;
}


export function workDetail(room,data){
  const b=room.puzzle.board,id=b.detail,doc=id.replace('W-','M-');
  if(documents.includes(doc)){
    const state={...room.puzzle.study,doc,page:b.detailPage||1};
    return paper(state,data,'detail')+(doc==='M-05'?btn('detail-turn','문서 장 넘기기',[1330,850,275,60],state.page===1?'다음 쪽':'이전 쪽','a3-option'):'');
  }
  const folder=folderIds.find(f=>data.arrivals[f].works.includes(id));
  return picture(folderArt+'print/insert/'+folder+'.png',[289,98,740,802],'a5-detail-insert')+
    picture(folderArt+'print/cards/'+id+'.png',[1065,365,530,181],'a3-paper')+
    label(folderNames[folder],[1065,580,530,56],'a5-detail-caption');
}

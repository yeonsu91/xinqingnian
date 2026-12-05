import {documents,marks,pageId,studyViews,complete} from './study-state.js';
import {foldersOpen,folderIds,placeCards} from './board-state.js';
import {readingLens,lensImages} from './study-lens.js';

export function studyController({room,scene,stage,resources,decode,move,render,write,focus,sound,run,ready}){
  const ui={candidate:null,overlay:false,lens:false};
  let lens=null;
  const state=()=>room.puzzle.study;
  function reset(){ui.candidate=null;ui.overlay=false;ui.lens=false;lens=null;}
  function notice(text){
    const old=scene.querySelector('.a3-message');if(old)old.remove();
    const p=document.createElement('p');p.className='a3-message';p.setAttribute('role','status');p.textContent=text;
    scene.querySelector('.r2').append(p);
    setTimeout(()=>p.remove(),3300);
  }
  function go(view,change={},id){
    reset();
    return move(view,{study:{...state(),...change}},null,id||'study-close');
  }
  function chooseDoc(id){
    const s=state();sound.effect('paper');
    return go('worktable',{doc:id,mark:null,seen:[...new Set([...s.seen,id])],
      tableFrom:room.view==='cabinet'?'cabinet':s.tableFrom},'inspect');
  }
  function capture(id){
    const s=state();
    if(!marks[s.doc]?.includes(id))return;
    sound.effect('paper');
    const captured=[...new Set([...s.captured,id])];
    if(room.view==='comparison'){
      Object.assign(s,{mark:id,captured});ui.candidate=null;write();render();focus('mark-'+id);
      return;
    }
    return go('comparison',{mark:id,bookFrom:'document',captured},'study-close');
  }
  function identify(id){
    const s=state();
    ui.candidate=null;ui.overlay=false;
    if(!marks[s.doc]?.includes(id)){render();notice('두 표식의 획이 다릅니다. 다시 대조해 보십시오.');focus('person-'+id);return;}
    if(s.identified.includes(id)){
      render();notice('이미 확인한 사인입니다.');focus('person-'+id);return;
    }
    // A match in the shared spread also records the corresponding mark on the document.
    const updated={...s,captured:[...new Set([...s.captured,id])],identified:[...s.identified,id]};
    const board={...room.puzzle.board,positions:{...room.puzzle.board.positions}};
    placeCards(board,updated);
    if(complete(updated,updated.doc)){
      const title=resources().study.docs[pageId(updated)].ko;
      const next=documents.find(doc=>!complete(updated,doc));
      Object.assign(updated,{doc:null,mark:null,bookFrom:'worktable'});
      reset();sound.effect('paperAlign');
      move('worktable',{study:updated,board},null,next?'record-'+next:'study-board')
        .then(()=>{if(room.view==='worktable')notice('「'+title+'」 조사를 마쳤습니다.');});
    }else{
      Object.assign(room.puzzle,{study:updated,board});write();sound.effect('paperAlign');
      render();focus('person-'+id);
    }
  }
  function equip(initial){
    if(room.view!=='document'||!room.held.includes('magnifier'))return false;
    if(ui.lens){reset();render();focus('slot-magnifier');return true;}
    run(async()=>{
      const key=pageId(state()),doc=resources().study.docs[key];
      const imgs=await lensImages(decode,key,doc);
      ui.lens=true;state().lensUsed=true;write();render();
      lens=readingLens(scene,stage,resources().study,doc,imgs);
      if(initial)lens.draw(...lens.coords(initial));
      focus('slot-magnifier');
    });
    return true;
  }
  function back(){
    const s=state(),view=room.view;
    if(view==='folder')return go('worktable',{},'folder-'+room.puzzle.board.folder);
    if(view==='comparison')return go('document',{},'mark-'+s.mark);
    if(view==='directory')return go(s.bookFrom,{},s.bookFrom==='document'?'study-close':'open-directory');
    if(view==='document')return go('worktable',{},'inspect');
    if(view==='worktable')return go(s.tableFrom,{},s.tableFrom==='cabinet'?'record-'+(s.doc||'M-01'):'back');
    if(view==='board'&&s.boardFrom==='worktable')return go('worktable',{boardFrom:'room'},'study-board');
  }
  function handle(id){
    const s=state(),view=room.view;
    if(id==='slot-magnifier'&&equip())return true;
    if(id==='open-directory'&&['worktable','desk','room'].includes(view)){
      go('directory',{bookFrom:view},'study-close');return true;
    }
    if(!room.puzzle.unlocked&&view!=='directory')return false;
    if(id.startsWith('record-')&&['cabinet','worktable'].includes(view)&&documents.includes(id.slice(7))){
      if(!complete(s,id.slice(7)))chooseDoc(id.slice(7));return true;
    }
    if(id==='study-board'&&view==='worktable'){go('board',{boardFrom:'worktable'},'back');return true;}
    if(id==='to-worktable'&&['desk','cabinet'].includes(view)&&s.seen.length){go('worktable',{tableFrom:view},'study-board');return true;}
    if(id==='board-table'&&view==='board'&&foldersOpen(room.puzzle.board)){go('worktable',{tableFrom:s.boardFrom==='worktable'?s.tableFrom:'desk',boardFrom:'room'},'folder-F-01');return true;}
    if(id.startsWith('folder-')&&view==='worktable'&&foldersOpen(room.puzzle.board)){
      const folder=id.slice(7);
      if(folderIds.includes(folder)){
        const b=room.puzzle.board;
        const face=b.attached.includes(folder)||b.tags[folder]?'cover':'inside';
        const folderReads={...b.folderReads,[folder]:b.folderReads[folder]||'inside'};
        reset();sound.effect('folder');move('folder',{board:{...b,folder,face,folderReads}},null,'study-close');
      }
      return true;
    }
    if(!studyViews.includes(view))return false;
    if(id==='study-close'){back();return true;}
    if(id==='put-record'&&view==='worktable'){go(view,{doc:null,mark:null},'record-'+s.doc);return true;}
    if(id==='inspect'&&view==='worktable'&&s.doc){go('document',{},'study-close');return true;}
    if(id==='inspect-page'&&view==='document'){
      const signs=resources().study.docs[pageId(s)].signs;
      if(!signs.length)return handle('turn-leaf');
      const mark=signs.find(m=>!s.identified.includes(m.person))||signs[0];
      return handle('mark-'+mark.person);
    }
    if(id==='turn-leaf'&&view==='document'&&s.doc==='M-05'){
      sound.effect('paper');go(view,{page:s.page===1?2:1,mark:null},id);return true;
    }
    if(id.startsWith('mark-')&&['document','comparison'].includes(view)){
      const pid=id.slice(5),d=resources().study.docs[pageId(s)];
      if(!d.signs.some(m=>m.person===pid))return true;
      if(pid==='TR-05'&&!ui.lens&&!s.captured.includes(pid)){
        s.trace=true;write();render();
        notice(room.held.includes('magnifier')?'흐린 흔적이 있습니다. 확대경으로 살펴보십시오.':'흐린 흔적이 있습니다. 책상에서 확대경을 찾아보십시오.');
      }else capture(pid);
      return true;
    }
    if(id==='overlay-mode'&&view==='comparison'){
      ui.overlay=!ui.overlay;ui.candidate=null;render();focus(id);return true;
    }
    if(id.startsWith('person-')&&['comparison','directory'].includes(view)){
      const pid=id.slice(7);if(!s.order.includes(pid))return true;
      if(view==='directory'||ui.overlay){ui.candidate=pid;render();focus(id);}
      else identify(pid);
      return true;
    }
    if(id==='confirm-person'&&view==='comparison'&&ui.overlay&&ui.candidate){identify(ui.candidate);return true;}
    return false;
  }
  function lensClick(e){
    if(!lens||!ready()||e.target.closest('.r2-nav,.r2-slots,[data-r2="study-close"],[data-r2="turn-leaf"]'))return false;
    const target=e.target.closest('[data-r2]');
    if(target?.closest('.a3-document'))handle(target.dataset.r2);
    return true;
  }
  scene.addEventListener('pointermove',e=>{
    if(lens&&ready()&&!e.target.closest('.r2-slots,.r2-nav'))lens.draw(...lens.coords(e));
  });
  scene.addEventListener('keydown',e=>{
    if(!lens||!ready())return;
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    const [x,y]=lens.at();
    if(delta){e.preventDefault();const n=e.shiftKey?1:12;lens.draw(Math.max(0,Math.min(1920,x+n*delta[0])),Math.max(0,Math.min(1080,y+n*delta[1])));}
    if(e.key==='Enter'&&e.target.dataset.r2==='slot-magnifier'){e.preventDefault();handle('inspect-page');}
  });
  return {ui,reset,back,handle,equip,lensClick};
}


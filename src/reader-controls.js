import {finalIntro} from './final-view.js';
import {contentReport} from './content-view.js';
import {ledgerIds} from './ledger-records.js';
import {ledgerSpread} from './ledger-view.js';
import {graph} from './board-view.js';
import {originals} from './reader-records.js';
import {folderAvailable,freshDraft,results,rowKey} from './reader-state.js';
import {documentRackBox,hypothesis} from './reader-view.js';
import {indexPrint} from './cabinet-view.js';

export function readerControls({room,scene,data,studyData,run,write,render,focus,waitPlane,clock,reduced,sound,panel,verdict}){
  const state=room.puzzle.reader;
  const $=s=>scene.querySelector(s);
  async function turn(onTurn){
    const final=room.panel==='theme-result',third=room.panel==='timeline-result';
    if(final?!room.puzzle.content.themeReported:third?!state.timelineReported:(!room.puzzle.board.reported||room.panel!=='result'))return;
    await run(async()=>{
      const modal=$('.r2-modal'),outgoing=modal.querySelector(third||final?'.b2-result':'.a5-report');
      const chapter=final?room.puzzle.final:third?room.puzzle.content:state,first=!chapter.started;
      if(final&&first){const p=room.puzzle;chapter.camera=[...(p.content.analysis==='on'||state.timeline==='on'?state.timelineCamera:p.board.degree==='degree'?p.board.analysisCamera:p.board.camera)];}
      chapter.started=true;
      if(!third&&!final&&first)state.cuePending=true;
      room.puzzle.board.resultOpen=false;
      room.panel=final?'final-intro':third?'content-report':'hypothesis';
      onTurn?.();
      write();

      // Keep the physical board and the close control mounted. The new leaf lies under the old one.
      outgoing.insertAdjacentHTML('beforebegin',final?finalIntro():third?contentReport(chapter):hypothesis());
      modal.setAttribute('aria-label',final?'FINAL CASE 보이지 않는 연결':third?'CASE 03 지면 너머의 세계':'CASE 02 시간의 흔적');
      modal.querySelector('.r2-x').classList.replace(final?'theme-result':third?'timeline-result':'result',room.panel);
      outgoing.inert=true;
      outgoing.setAttribute('aria-hidden','true');
      sound.effect('paper');
      const short=reduced();
      if(!short)outgoing.classList.add('b1-turning');
      const frames=short?[{opacity:1},{opacity:0}]:[
        {transform:'perspective(2400px) rotateY(0deg)'},
        {transform:'perspective(2400px) rotateY(-22deg) skewY(-.4deg)',offset:.27},
        {transform:'perspective(2400px) rotateY(-70deg) skewY(-1.3deg)',offset:.76},
        {transform:'perspective(2400px) rotateY(-90deg)'}
      ];
      try {
        await clock.play(outgoing.animate(frames,{duration:short?115:590,easing:'cubic-bezier(.3,.05,.23,1)',fill:'forwards'}));
      } finally {outgoing.remove();}
      if(first)sound.effect('switch');
      focus(third&&chapter.key==='pocket'?(chapter.discovered?'c3-take':'c3-pocket'):'close');
      // Decode the room while the player is reading; closing retries a failed preload.
      if(!final)void waitPlane('room',null,null).catch(()=>{});
    });
  }
  function guideToReader(){
    if(!state.cuePending || room.view!=='room' || room.panel || room.phone)return;
    const plane=$('.r2-artplane');
    // Trace of the actual housing and lever, measured in a 458 × 270 crop of the approved room.
    plane.insertAdjacentHTML('beforeend','<svg class="b1-reader-cue" viewBox="0 0 458 270" aria-hidden="true"><path pathLength="1" d="M38 181 L81 45 Q83 38 90 38 L359 37 Q363 38 365 42 L389 114 L405 63 C393 55 397 38 411 35 C428 31 438 53 422 64 Q417 68 412 66 L395 132 L414 182 L415 217 Q415 224 409 224 L44 224 Q36 224 36 219 Z"/></svg>');
    const cue=plane.lastElementChild;
    state.cuePending=false;write();
    const short=reduced();
    if(!short)clock.play(cue.firstElementChild.animate([{strokeDasharray:'1 1',strokeDashoffset:'1'},{strokeDasharray:'1 1',strokeDashoffset:'0'}],{duration:580,easing:'ease-out'}));
    const frames=short?[{opacity:.75},{opacity:.75,offset:.75},{opacity:0}]:
      [{opacity:0},{opacity:1,offset:.18},{opacity:.94,offset:.65},{opacity:0}];
    clock.play(cue.animate(frames,{duration:short?1450:2300,fill:'forwards'})).then(()=>cue.remove());
  }
  const sheet=()=>$('.b1-sheet');
  async function slide(id,onto){
    const [x,y,w,h]=documentRackBox(id),paper=sheet();
    const rack='translate('+(x+w/2-866)+'px,'+(y+h/2-434)+'px) scale(.55,.34)';
    const frames=[{transform:rack,opacity:.86},{transform:'rotate(-1deg)',opacity:1}];
    await clock.play(paper.animate(onto?frames:frames.reverse(),{duration:reduced()?55:265,easing:'ease-in-out'}));
  }
  function select(id){
    if(!Object.hasOwn(originals,id)||state.arrived.includes(id)||state.current===id)return;
    return run(async()=>{
      sound.effect('paper');
      if(state.current)await slide(state.current,false);
      state.current=id;state.drafts[id]??=freshDraft();
      write();render();await slide(id,true);focus('reader-index');
    });
  }
  async function verify(){
    const id=state.current,d=state.drafts[id];
    if(!d?.form || !data().rows.some(row=>rowKey(row)===d.row) || state.pending)return;
    await run(async()=>{
      const delay=t=>clock.wait(reduced()?Math.round(t*.18):t);
      sound.effect('detent');
      const knob=$('.b1-lever-motion');
      knob.closest('svg').style.visibility='visible';
      await clock.play(knob.animate([{transform:'rotate(0deg)'},{transform:'rotate(11deg)',offset:.65},{transform:'rotate(0deg)'}],{duration:reduced()?65:250}));
      d.testedRow=d.row;d.testedForm=d.form;
      const check=results(originals[id],d);
      if(check.row && check.form)state.pending=id;
      write();verdict('reader:'+id,JSON.stringify([d.row,d.form]),Boolean(state.pending));render();
      if(!state.pending){focus('reader-index');return;}
      await delay(200);sound.effect('stamp');$('.b1-stamp').classList.add('pressed');
      await delay(550);
      await clock.play(sheet().animate([{transform:'rotate(-1deg)'},{transform:'translate(835px,522px) scale(.14)',opacity:.4}],{duration:reduced()?85:550,easing:'ease-in',fill:'forwards'}));
      state.arrived.push(id);state.current=null;state.pending=null;
      write();render();sound.effect('paperAlign');await delay(150);
      const next=Object.keys(originals).find(k=>!state.arrived.includes(k));if(!next)sound.effect('folder');focus(next?'read-'+next:'reader-file');
    });
  }
  const rackPose='translate(-665px,440px) scale(.4) rotate(-5deg)';
  async function openLedger(){
    if(!folderAvailable(state)||state.ledgerOpen)return;
    await run(async()=>{
      sound.effect('folder');state.current=null;state.ledgerOpen=true;write();render();
      const ledger=$('.b2-ledger');
      await clock.play(ledger.animate(reduced()?[{opacity:.7},{opacity:1}]:[{transform:rackPose},{transform:'none'}],{duration:reduced()?60:320}));
      focus(state.batch?'ledger-shelve':'reader-lever');
    });
  }
  function integrate(){
    if(!state.ledgerOpen||state.batch||!folderAvailable(state))return;
    return run(async()=>{
      const fast=reduced(),ms=t=>fast?Math.round(t*.18):t;
      const ledger=$('.b2-ledger'),button=$('.b1-lever-motion');
      ledger.inert=true;
      state.batch='sending';write();sound.effect('detent');button.closest('svg').style.visibility='visible';
      await clock.play(button.animate([{transform:'rotate(0)'},{transform:'rotate(11deg)',offset:.7},{transform:'rotate(0)'}],{duration:ms(300)}));
      button.closest('svg').style.visibility='';
      ledger.insertAdjacentHTML('beforeend','<b class="b2-stamp">통합 완료</b>');
      for(const lamp of scene.querySelectorAll('.b1-window em')){lamp.classList.add('pass');lamp.innerHTML='<i></i>확인';}
      sound.effect('stamp');await clock.wait(ms(600));
      const board=$('.b1-preview');
      // Both surfaces share the scaled stage. Aim the bound volume at the centre of the board.
      const dx=board.offsetLeft+board.offsetWidth/2-ledger.offsetLeft-ledger.offsetWidth/2;
      const dy=board.offsetTop+board.offsetHeight/2-ledger.offsetTop-ledger.offsetHeight/2;
      const scale=Math.min(board.offsetWidth*.68/ledger.offsetWidth,board.offsetHeight*.72/ledger.offsetHeight);
      const landing='translate('+dx+'px,'+dy+'px) rotate(2deg) scale('+scale+')';
      ledger.classList.add('in-transit');sound.effect('paper');
      const flight=fast?[
        {transform:'none',opacity:1},{transform:'none',opacity:0,offset:.5},
        {transform:landing,opacity:0,offset:.5},{transform:landing,opacity:1}
      ]:[{transform:'none'},{transform:landing}];
      await clock.play(ledger.animate(flight,{duration:ms(1400),easing:'ease-in-out',fill:'forwards'}));

      state.copies=[...ledgerIds];state.batch='filed';state.ledgerOpen=false;write();
      board.querySelector('.a4-graph').innerHTML=graph(room.puzzle.study,room.puzzle.board,studyData(),{},true);
      sound.effect('putdown');await clock.wait(ms(300));
      await clock.play(ledger.animate([{opacity:1},{opacity:0}],{duration:ms(300),fill:'forwards'}));
      render();focus('reader-file');
    });
  }
  function handle(id){
    if(!state.started||room.view!=='reader')return false;
    const d=state.drafts[state.current];
    if(room.panel==='reader-index'){
      if(id.startsWith('volume-')){
        const n=Number(id.slice(7));if(n>=3&&n<=8){
          state.volume=n;write();
          $('.c1-index-print').innerHTML=indexPrint({volume:n,lastRow:data().rows.findIndex(row=>rowKey(row)===d.row)},data());
          focus(id);
        }
      }else if(id.startsWith('row-')){
        const row=data().rows[Number(id.slice(4))];
        if(row?.volume===state.volume){
          const key=rowKey(row);
          if(d.row!==key){d.row=key;d.testedRow=null;}
          room.panel=null;write();sound.effect('paper');render();focus('reader-index');
        }
      }else return false;
    }else if(room.panel)return false;
    else if(id.startsWith('read-'))select(id.slice(5));
    else if(id==='reader-index'&&d)panel('reader-index');
    else if(id.startsWith('reader-form-')&&d){
      const form=['문학','비문학'][Number(id.slice(12))];
      if(form&&form!==d.form){d.form=form;d.testedForm=null;sound.effect('switch');write();render();focus(id);}
    }else if(id==='reader-file')openLedger();
    else if(state.ledgerOpen&&['ledger-prev','ledger-next'].includes(id)){
      state.spread=Math.max(0,Math.min(5,state.spread+(id==='ledger-next'?1:-1)));
      write();sound.effect('paper');$('.b2-ledger').outerHTML=ledgerSpread(state);
      focus(state.spread===5?'ledger-prev':state.spread===0?'ledger-next':id);
    }else if(state.ledgerOpen&&id==='ledger-shelve'){
      state.ledgerOpen=false;write();sound.effect('folder');render();focus('reader-file');
    }else if(id==='reader-lever'){if(state.ledgerOpen)integrate();else verify();}
    else return false;
    return true;
  }
  return {turn,handle,guideToReader};
}

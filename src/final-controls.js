import {setEvidence,verifyFinal,newSecond,setSecondEvidence,verifySecond,publicationOrder} from './final-state.js';

import {researchControls} from './research-controls.js';

export function finalControls(context){
  const {room,scene,run,clock,reduced,sound,write,render,focus,panel,say,verdict}=context;
  const research=researchControls(context);
  const f=room.puzzle.final;
  const get=selector=>scene.querySelector(selector);
  const play=(el,frames,duration)=>clock.play(el.animate(frames,{duration:reduced()?75:duration,easing:'ease-out'}));
  const nodeFocus=()=>get('[data-node="'+f.detail+'"]')?.focus({preventScroll:true});
  const sheet=()=>f.second||f;
  function clearBoardFocus(){
    room.puzzle.board.focusPerson=null;room.puzzle.reader.focusVolume=null;room.puzzle.content.focusTheme=null;
  }
  async function turnPage(){
    if(!f.complete||f.second||room.panel)return;
    {
      const old=get('.final-sheet');
      f.second=newSecond();f.detail=null;clearBoardFocus();write();sound.effect('folder');
      await play(old,reduced()?[{opacity:1},{opacity:.75}]:[{transform:'none'},{transform:'perspective(1400px) rotateY(39deg)',opacity:.4}],170);
      render();
      await play(get('.second-sheet'),[{opacity:.6},{opacity:1}],180);
      focus('final-target-0');
    }
  }
  async function sortCopies(s){
    const ordered=publicationOrder(s);
    const slips=[...scene.querySelectorAll('.second-sheet .final-slot .final-copy')];
    const tops=slips.map(el=>el.getBoundingClientRect().top);
    const scale=scene.getBoundingClientRect().width/1920;
    sound.effect('paper');
    await Promise.all(slips.map((el,i)=>{
      const dy=(tops[ordered.indexOf(s.works[i])]-tops[i])/scale;
      const frames=reduced()?[{opacity:.8},{opacity:1}]:[
        {transform:'none'},{transform:'translate(8px,-5px) rotate(-1deg)',offset:.17},
        {transform:'translate(0,'+dy+'px)'}];
      return play(el,frames,720);
    }));
    s.sorted=true;write();sound.effect('putdown');render();focus('preface-slip');
  }
  function closeIntro(){
    if(f.active&&room.view!=='board')return panel(null);
    return run(async()=>{
      const first=!f.active;
      f.active=true;room.panel=null;room.view='board';write();sound.effect('folder');render();
      if(first)await play(get('.final-sheet'),[{opacity:.5,transform:'perspective(1800px) rotateY(-15deg)'},{opacity:1,transform:'none'}],330);
      focus(f.complete?'board-fit':'final-target-0');
    });
  }
  function adopt(slot){
    if(room.panel!=='final-detail')return;
    const from=get('.final-detail').getBoundingClientRect();
    if(!(f.second?setSecondEvidence(f.second,slot,f.detail):setEvidence(f,slot,f.detail)))return;
    return run(async()=>{
      room.panel=null;write();render();
      const slip=get('[data-slot="'+slot+'"] .final-copy'),box=slip.getBoundingClientRect(),scale=scene.getBoundingClientRect().width/1920;
      const dx=(from.left+from.width*.6-box.left-box.width/2)/scale,dy=(from.top+from.height*.65-box.top-box.height/2)/scale;
      sound.effect('paper');
      await play(slip,reduced()?[{opacity:.5},{opacity:1}]:[{opacity:.65,transform:'translate('+dx+'px,'+dy+'px) rotate(-5deg) scale(.78)'},{opacity:1,transform:'none'}],380);
      sound.effect('putdown');focus('final-remove-'+slot);
    });
  }
  function remove(slot){
    if(sheet().complete||!(f.second?f.second.works[slot]:slot===2?f.topic:f.works[slot]))return;
    return run(async()=>{
      const slip=get('[data-slot="'+slot+'"] .final-copy');
      if(f.second)setSecondEvidence(f.second,slot,null);else setEvidence(f,slot,null);
      write();sound.effect('paper');
      await play(slip,[{opacity:1},{opacity:0,transform:'translate(-20px,-12px) rotate(-3deg)'}],210);
      render();focus('final-target-'+slot);
    });
  }
  function verify(){
    const current=sheet();
    if(current.complete)return;
    if(!(f.second?verifySecond(current,room.puzzle.board):verifyFinal(f,room.puzzle.board))){
      const slots=f.second?current.works:[...f.works,f.topic];
      const empty=slots.map((v,i)=>v?null:(i===2&&!f.second?'공통 주제':'증거 0'+(i+1))).filter(Boolean);
      const message=empty.join(' · ')+' 자리를 채우십시오.';
      get('.final-message').textContent=message;say(message);return;
    }
    return run(async()=>{
      if(current.complete)clearBoardFocus();
      write();
      verdict(f.second?'final-II':'final-I',JSON.stringify([...current.works,current.topic]),current.complete);
      render();
      const el=get(current.complete?'.final-seal':'.final-checks');
      if(current.complete)sound.effect('stamp');else sound.effect('select');
      await play(el,current.complete?[{opacity:.1,scale:'1.2'},{opacity:1,scale:'1'}]:[{opacity:.25},{opacity:1}],320);
      if(f.second&&current.complete)await sortCopies(current);
      else if(current.complete){await clock.wait(reduced()?100:700);await turnPage();}else focus('final-feedback');
    });
  }
  function back(){
    if(research.back())return true;
    if(room.panel==='historical-leaf'&&f.second?.opened){
      const source=f.second.source;
      panel(source==='detail'?'final-detail':null).then(()=>{
        focus('preface-'+source);
      });
      return true;
    }
    if(room.panel==='final-intro'){closeIntro();return true;}
    if(room.panel==='final-detail'||room.panel==='final-feedback'){
      const detail=room.panel==='final-detail';
      panel(null).then(()=>{if(detail)nodeFocus();else focus('final-feedback');});return true;
    }
    return false;
  }
  function handle(id){
    if(!f.started)return false;
    if(research.handle(id))return true;
    if(id==='report'&&['room','desk'].includes(room.view)&&!room.panel){panel('final-intro');return true;}
    if(room.view!=='board'||!f.active)return false;
    if(id==='final-next'){turnPage();return true;}
    if(id.startsWith('preface-')&&f.second?.sorted){
      const source=id.slice(8);
      const valid=source==='detail'?room.panel==='final-detail'&&f.detail==='W-05':
        !room.panel&&['node','slip'].includes(source);
      if(valid){
        panel('historical-leaf',()=>{f.second.opened=true;f.second.source=source;});
      }
      return true;
    }
    const a=/^final-(adopt|target|remove)-([012])$/.exec(id);
    if(a){
      const slot=Number(a[2]);
      if(a[1]==='adopt')adopt(slot);
      else if(!room.panel&&!sheet().complete){
        if(a[1]==='remove')remove(slot);
        else{const current=sheet();current.target=current.target===slot?null:slot;write();render();sound.effect('paper');focus(id);}
      }
      return true;
    }
    if(room.panel)return false;
    if(id==='final-verify'){verify();return true;}
    if(id==='final-feedback'){panel('final-feedback');return true;}
    return false;
  }
  return {turnPage,handle,back};
}


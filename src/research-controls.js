import {reportCover} from './final-view.js';

export function researchControls({room,scene,run,clock,reduced,sound,write,render,focus,panel,waitPlane,ending}){
  const f=room.puzzle.final;
  const find=s=>scene.querySelector(s);
  const play=(el,frames,ms)=>clock.play(el.animate(frames,{duration:reduced()?60:ms,easing:'ease-in-out',fill:'both'}));
  function fold(open){
    return Promise.all([...scene.querySelectorAll('.research-page')].map((page,i)=>{
      const flat={transform:'none',opacity:1};
      const folded=reduced()?{opacity:.45}:{transform:'perspective(1500px) rotateY('+((i?1:-1)*80)+'deg)',opacity:.12};
      return play(page,open?[folded,flat]:[flat,folded],open?500:400);
    }));
  }
  function firstClose(){
    return run(async()=>{
      f.second.firstClosed=true;
      f.report={phase:'opening',caller:'board'};room.panel='final-report';
      if(write()===false)return;
      sound.effect('folder');sound.mix(.32,.48);
      const leaf=find('.preface-leaf'),modal=find('.r2-modal');
      await Promise.all([waitPlane('board','final-report'),play(leaf,[{opacity:1},{opacity:0}],300)]);
      await play(modal,[{backgroundColor:'#130f0ab5'},{backgroundColor:'#130f0ad8'}],400);
      modal.insertAdjacentHTML('beforeend',reportCover());
      await play(find('.final-cover'),[{opacity:0},{opacity:1}],300);
      render();
      find('.research-modal').insertAdjacentHTML('beforeend',reportCover());
      await Promise.all([fold(true),play(find('.final-cover'),[{opacity:1},{opacity:0}],320)]);
      f.report.phase='reading';write();render();focus('research-sources');
    });
  }
  function finish(){
    if(room.panel!=='final-report'||f.report.phase!=='reading')return;
    return run(async()=>{
      f.report.phase='requested';room.panel='report-approving';
      if(write()===false)return;
      sound.effect('folder');
      await fold(false);render();
      await play(find('.final-cover'),[{opacity:.6,scale:reduced()?'1':'.88'},{opacity:1,scale:'1'}],400);
      const line=find('.cancel-ink');line.hidden=false;
      await play(line,[{scale:'0 1'},{scale:'1 1'}],300);
      f.report.phase='struck';if(write()===false)return;
      const marks=find('.research-imprints'),tool=document.createElement('img');
      tool.className='research-stamp-tool';tool.src='/xinqingnian/assets/art/room02/case03-reading/stamp.png';tool.alt='';
      marks.append(tool);
      await play(tool,[{opacity:.15,translate:reduced()?'0':'24px -80px',scale:'1.12'},{opacity:1,translate:'0',scale:'1'}],200);
      f.report.phase='approved';room.panel='report-approved';
      if(write()===false)return;
      sound.effect('stamp');render();
      find('.research-imprints').append(tool);
      await play(tool,[{opacity:1,translate:'0'},{opacity:0,translate:reduced()?'0':'20px -58px'}],350);
      tool.remove();await ending.afterSeal();
    });
  }
  function reopen(){
    const caller=room.view;
    return run(async()=>{
      await waitPlane('board','final-report');
      f.report.caller=caller;room.view='board';room.panel='final-report';write();
      sound.effect('paper');sound.mix(.32,.48);render();focus('research-sources');
    });
  }
  function back(){
    if(room.panel==='historical-leaf'&&f.second?.opened&&!f.second.firstClosed){firstClose();return true;}
    if(!f.report)return false;
    if(room.panel==='report-sources'||room.panel==='report-approved'){
      const source=room.panel==='report-sources';
      panel('final-report').then(()=>focus(source?'research-sources':'research-seal'));return true;
    }
    if(room.panel==='final-report'){
      const caller=f.report.caller;
      run(async()=>{
        await waitPlane(caller,null);
        room.view=caller;room.panel=null;write();sound.effect('putdown');sound.mix(.48,.76);render();
        focus(caller==='board'?'research-open':'report');
      });return true;
    }
    return false;
  }
  function handle(id){
    if(!f.report)return false;
    if(id==='research-replay'&&room.panel==='final-report'&&f.report.epilogue?.phase==='done'){
      run(()=>ending.startReplay());return true;
    }
    if(!room.panel&&(id==='research-open'&&room.view==='board'||id==='report'&&['room','desk'].includes(room.view))){reopen();return true;}
    if(room.panel!=='final-report')return false;
    if(id==='research-sources'){panel('report-sources');return true;}
    if(id==='research-finish'){finish();return true;}
    if(id==='research-seal'&&f.report.phase==='approved'){panel('report-approved');return true;}
    return false;
  }
  return {handle,back};
}

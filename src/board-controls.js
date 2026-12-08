import {graphOrigins,traceThemes} from './theme-motion.js';
import {themeReady} from './theme-register.js';
import {playTimeline} from './timeline-motion.js';
import {hasArrivals} from './content-board.js';
import {fullyFiled} from './reader-state.js';
import {openBoardNotebook} from './board-notebook.js';
import {animateDegree} from './degree-view.js';
import {boardCards,canAnalyze,clamp,canonical,cardPin,clearance,constrainCamera,foldersOpen,mounts,pairs,withinFabric} from './board-state.js';
import {graph,connectionPath} from './board-view.js';

export function boardControls({room,scene,stage,data,bookLayout,sound,render,write,ready,clock,reduced,run,panel,verdict}){
  let ui={},gesture=null,pan=false,notebook=null;
  const content=()=>room.puzzle.content;
  const board=()=>room.puzzle.board;
  const reading=()=>notebook!==null;
  const enabled=()=>room.view==='board'&&!reading()&&ready();
  const svg=()=>scene.querySelector('.a4-board');
  const cameraKey=()=>board().degree==='degree'?'analysisCamera':'camera';
  const reader=()=>room.puzzle.reader;
  const inTime=()=>reader().timeline!=='off'||content().analysis!=='off';
  const cross=()=>room.view==='board'&&room.puzzle.final?.active?room.puzzle.final:null;
  const camera=()=>cross()?.camera||(inTime()?reader().timelineCamera:board()[cameraKey()]);
  function saveCamera(value){if(cross())cross().camera=value;else if(inTime())reader().timelineCamera=value;else board()[cameraKey()]=value;}
  const tooltip=()=>scene.querySelector('.a5-tooltip');
  function highlight(id){
    const b=board(),root=svg();
    if(!root||(!cross()&&!inTime()&&b.degree!=='degree'&&!hasArrivals(room.puzzle.content)))return;
    const selected=[b.focusPerson,reader().focusVolume,content().focusTheme].filter(Boolean);
    const filters=new Set(selected);
    const links=[...root.querySelectorAll('[data-translation],[data-publication],[data-theme-edge]')].map(el=>{
      const d=el.dataset,[a,b]=(d.translation||d.publication||d.themeEdge).split('/');
      return {el,work:d.translation?b:a,end:d.translation?a:b};
    });
    const groups=new Map();
    for(const {work,end} of links){if(!groups.has(work))groups.set(work,new Set());groups.get(work).add(end);}
    const active=new Set([...groups].filter(([,ends])=>selected.every(v=>ends.has(v))).map(([work])=>work));
    const final=cross(),adopted=(final?.second||final)?.works.filter(Boolean)||[];
    const subject=final?.second?(adopted.length?'TH-03':null):final?.topic;
    const hasEvidence=adopted.length||subject;
    const ids=new Set([...selected,...(id?[id]:[])]);
    for(const {el,work,end} of links){
      const selectedKind=selected.some(v=>v.split('-')[0]===end.split('-')[0]);
      const persistent=selected.length&&active.has(work)&&(!selectedKind||filters.has(end));
      const hover=id&&(id===work||groups.get(work).has(id)&&(!end.startsWith(id.split('-')[0]+'-')||id===end));
      const evidence=hasEvidence&&(adopted.length?adopted.includes(work)&&(!end.startsWith('TH-')||!subject||end===subject):end===subject);
      const match=!!(persistent||hover||evidence||(!id&&!selected.length&&!hasEvidence));
      el.setAttribute('opacity',match?1:.16);if(match){ids.add(work);ids.add(end);}
      if(el.dataset.translation){
        const wide=el.dataset.translation==='TR-04/W-03';el.lastElementChild.setAttribute('stroke-width',(selected.length||id)&&match?(wide?2.35:1.85):(wide?1.98:1.48));
      }
    }
    for(const node of root.querySelectorAll('[data-node]')){
      const key=node.dataset.node,picked=adopted.includes(key)||key===subject;
      node.toggleAttribute('data-adopted',picked);
      node.setAttribute('opacity',(!id&&!selected.length&&!hasEvidence)||picked||ids.has(key)?1:.23);
    }
    tooltip()?.remove();
    if(!id?.startsWith('W-'))return;
    const matrix=root.querySelector('[data-node="'+id+'"]').transform.baseVal.consolidate().matrix;
    const px=matrix.e,py=matrix.f,[dx,dy,k]=camera();
    showTitle(id,dx+k*px,dy+k*py);
  }
  function showTitle(id,x,y){
    const text=data().cards[id].text;
    const tip=document.createElement('div');tip.className='a5-tooltip';tip.setAttribute('role','tooltip');
    const han=document.createElement('b');han.lang='zh-Hant';han.textContent=text[0];
    const ko=document.createElement('span');ko.textContent=text[1];tip.append(han,ko);
    scene.querySelector('.r2-space').append(tip);
    let maxX=1872,minX=48;
    if(cross()){
      const point=new DOMPoint(x,y).matrixTransform(svg().getScreenCTM());
      const rect=stage.getBoundingClientRect(),scale=1920/rect.width;
      x=(point.x-rect.left)*scale;y=(point.y-rect.top)*scale;
      maxX=1334;minX=102;
    }
    const right=x+24+tip.offsetWidth<=maxX;
    tip.style.left=clamp(right?x+24:x-tip.offsetWidth-24,minX,maxX-tip.offsetWidth)+'px';
    tip.style.top=clamp(y>=tip.offsetHeight+116?y-tip.offsetHeight-16:y+22,96,970-tip.offsetHeight)+'px';
  }
  function previewHover(e){
    if(!['worktable','room'].includes(room.view)||(!inTime()&&board().degree!=='degree')||!ready())return;
    const activeTarget=e.target.closest('[data-r2="study-board"],[data-r2="board"]');
    let match;
    if(activeTarget){
      for(const disc of scene.querySelectorAll('.a4-board [data-node^="W-"] circle[fill=transparent]')){
        const box=disc.getBoundingClientRect();
        const dx=2*(e.clientX-box.x)/box.width-1,dy=2*(e.clientY-box.y)/box.height-1;
        if(dx*dx+dy*dy<=1){match=disc.closest('[data-node]').dataset.node;break;}
      }
    }
    if(match&&tooltip()?.dataset.preview===match)return;
    tooltip()?.remove();
    if(match){showTitle(match,...stagePoint(e));tooltip().dataset.preview=match;}
  }
  scene.addEventListener('pointermove',previewHover);
  scene.addEventListener('pointerleave',()=>tooltip()?.remove());
  function chooseNode(id){
    const final=cross();
    if(final&&(id.startsWith('W-')||id.startsWith('TH-'))){
      final.detail=id;
      if(id.startsWith('TH-')){content().focusTheme=id;reader().focusVolume=null;}
      panel('final-detail');return;
    }
    if(id.startsWith('TH-')){content().focusTheme=content().focusTheme===id?null:id;reader().focusVolume=null;write();highlight(null);return;}
    if(id.startsWith('VOL')){content().focusTheme=null;reader().focusVolume=reader().focusVolume===id?null:id;board().focusPerson=null;write();highlight(null);}
    else if(id.startsWith('TR-')){reader().focusVolume=null;board().focusPerson=board().focusPerson===id?null:id;write();highlight(null);}
    else{board().detail=id;board().detailPage=1;panel('work-detail');}
  }
  function switchGraph(change){
    return run(async()=>{
      const prior=svg().querySelector('.a4-graph').cloneNode(true);
      prior.setAttribute('aria-hidden','true');prior.style.pointerEvents='none';
      content().focusTheme=null;reader().focusVolume=null;board().focusPerson=null;
      change();write();render();sound.effect('detent');
      const next=svg().querySelector('.a4-graph');next.after(prior);
      try{await Promise.all([clock.play(prior.animate([{opacity:1},{opacity:0}],{duration:reduced()?70:420,fill:'forwards'})),
        clock.play(next.animate([{opacity:0},{opacity:1}],{duration:reduced()?70:420}))]);}finally{prior.remove();}
    });
  }
  async function analyze(){
    const b=board();
    if(!canAnalyze(b,room.puzzle.study))return;
    if(!cross()&&!inTime()&&hasArrivals(room.puzzle.content))return switchGraph(()=>{b.degree=b.degree==='degree'?'paper':'degree';});
    if(cross()||inTime()){
      return run(async()=>{
        const selector='[data-node^="TR-"] .a5-disc',sizes=[...svg().querySelectorAll(selector)].map(el=>el.getBBox().width);
        b.degree=b.degree==='degree'?'paper':'degree';sound.effect('detent');write();render();
        await Promise.all([...svg().querySelectorAll(selector)].map((disc,i)=>clock.play(disc.animate([
          {transform:'scale('+sizes[i]/disc.getBBox().width+')'},{transform:'scale(1)'}
        ],{duration:reduced()?80:350,easing:'ease-in-out'}))));
      });
    }
    if(b.degree==='degree'){
      b.degree='paper';b.focusPerson=null;write();sound.effect('detent');render();return;
    }
    await run(async()=>{
      b.degree='running';b.analysisCamera=[0,0,1];b.focusPerson=null;write();sound.effect('unlock');render();
      await animateDegree(svg(),b,data().degree,clock,reduced());
      b.degree='degree';
      if(!b.reported){b.reported=true;b.resultOpen=true;room.panel='result';sound.effect('folder');}
      write();render();
      if(room.panel==='result'){
        const modal=scene.querySelector('.r2-modal');
        await clock.play(modal.animate([{opacity:0},{opacity:1}],{duration:reduced()?80:400}));
        modal.querySelector('[data-r2=close]').focus();
      }
    });
  }
  function theme(){
    const c=content(),b=board(),r=reader();
    if(!themeReady(c,b,room.puzzle.study,r))return;
    if(c.analysis==='on')return switchGraph(()=>{c.analysis='off';});
    return run(async()=>{
      const root=svg(),start=graphOrigins(root),priorCamera=[...camera()];
      const paper=!inTime()&&b.degree==='paper'?root.querySelector('.a4-graph').cloneNode(true):null;
      c.focusTheme=null;b.focusPerson=null;r.focusVolume=null;c.analysis='running';
      write();render();sound.effect('detent');
      if(paper){
        const next=svg().querySelector('.a4-graph');next.after(paper);paper.style.pointerEvents='none';
        clock.play(paper.animate([{opacity:1},{opacity:0}],{duration:reduced()?60:600,fill:'forwards'})).then(()=>paper.remove());
      }
      await traceThemes(svg(),start,priorCamera,r.timelineCamera,clock,reduced());
      c.analysis='on';
      if(!c.themeReported){c.themeReported=true;room.panel='theme-result';sound.effect('folder');}
      write();render();
      const report=scene.querySelector('.c3-result');
      if(report){await clock.play(report.animate([{opacity:0,transform:'rotate(-1deg) translateY(10px)'},{opacity:1,transform:'none'}],{duration:reduced()?80:400}));
        scene.querySelector('[data-r2=close]').focus();}
    });
  }
  function timeline(){
    const b=board(),r=reader();
    if(!fullyFiled(r)||!canAnalyze(b,room.puzzle.study))return;
    if(hasArrivals(room.puzzle.content))return switchGraph(()=>{r.timeline=r.timeline==='on'?'off':'on';});
    b.focusPerson=null;r.focusVolume=null;
    if(r.timeline==='on')return run(async()=>{
      // Keep the outgoing graph mounted; restore the player's camera and card coordinates.
      if(b.degree==='paper'){
        r.timeline='running';render();
      }
      r.timeline='off';write();sound.effect('detent');
      await playTimeline(svg(),b,data().degree,r,clock,reduced(),true);render();
    });
    return run(async()=>{
      r.timeline='running';write();sound.effect('unlock');render();
      await playTimeline(svg(),b,data().degree,r,clock,reduced());
      r.timeline='on';
      if(!r.timelineReported){r.timelineReported=true;room.panel='timeline-result';sound.effect('folder');}
      write();render();
      const result=scene.querySelector('.b2-result');
      if(result){
        await clock.play(result.animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:reduced()?80:400}));
        scene.querySelector('[data-r2=close]').focus();
      }
    });
  }
  function draw(){
    const root=svg();if(room.view!=='board'||!root)return;
    root.querySelector('.a4-graph').innerHTML=graph(room.puzzle.study,board(),cross()?{...data(),cross:cross()}:data(),ui);
    root.classList.toggle('panning',pan);
    scene.querySelector('[data-r2="board-pan"]').setAttribute('aria-pressed',String(pan));
    const remove=scene.querySelector('[data-r2="board-remove"]');if(remove)remove.hidden=!ui.edge;
    const verify=scene.querySelector('[data-r2="board-verify"]');if(verify)verify.disabled=!Object.values(board().edges).includes('pending');
    tooltip()?.remove();if(cross()||content().focusTheme||board().focusPerson||reader().focusVolume)highlight(null);
  }
  function message(text){const output=scene.querySelector('.a4-status');if(output)output.textContent=text;}
  function reset(){tooltip()?.remove();notebook?.close();notebook=null;gesture=null;ui={};pan=false;}
  function cancel(){
    if(reading()||(!gesture&&!ui.anchor&&!ui.edge&&!pan))return false;
    reset();draw();message('');return true;
  }
  function stagePoint(e){
    if(cross()){
      const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg().getScreenCTM().inverse());
      return [point.x,point.y];
    }
    const box=stage.getBoundingClientRect(),k=1920/box.width;
    return [(e.clientX-box.x)*k,(e.clientY-box.y)*k];
  }
  function world(p){
    const [x,y,k]=ui.camera||camera();return [(p[0]-x)/k,(p[1]-y)/k];
  }
  function pin(id){
    if(foldersOpen(board()))return;
    if(!ui.anchor){ui={anchor:id};draw();message('상대 핀을 선택하십시오.');return;}
    const key=canonical(ui.anchor,id);ui={};
    if(key&&!Object.hasOwn(board().edges,key)){
      board().edges[key]='pending';sound.effect('select');write();message('실을 이었습니다.');
    }else message('');
    draw();
  }
  function selectEdge(key){ui={edge:key};draw();message('선택한 실을 풀 수 있습니다.');}
  function remove(){
    const b=board();if(!ui.edge||!['pending','wrong'].includes(b.edges[ui.edge]))return;
    delete b.edges[ui.edge];ui={};write();sound.effect('select');
    if(foldersOpen(b)){render();sound.effect('unlock');message('기록철과 보충 자료 봉투를 열 수 있습니다.');}
    else{draw();message('실을 풀었습니다.');}
  }
  function zoom(factor,p){
    const b=board(),[x,y,k]=camera(),z=constrainCamera(0,0,k*factor)[2];
    saveCamera(constrainCamera(p[0]-(p[0]-x)*z/k,p[1]-(p[1]-y)*z/k,z));
    gesture=null;ui={};write();draw();
  }
  function handle(id){
    if(!enabled()||!id.startsWith('board-')||id==='board-table')return false;
    const b=board();
    if(id==='board-theme'){theme();return true;}
    if(id==='board-result3'&&content().themeReported){panel('theme-result');return true;}
    if(id==='board-timeline'){timeline();return true;}
    if(id==='board-result2'&&reader().timelineReported){panel('timeline-result');return true;}
    if(id==='board-degree'){analyze();return true;}
    if(id==='board-report'&&b.reported){b.resultOpen=true;panel('result');return true;}
    if(id==='board-notebook'){
      if(gesture)return true;
      const origin=ui.anchor?'[data-pin="'+ui.anchor+'"]':
        ui.edge?'[data-edge="'+ui.edge+'"]':'[data-r2="board-notebook"]';
      notebook=openBoardNotebook({scene,study:room.puzzle.study,data:data(),layout:bookLayout(),
        initialWork:ui.anchor||ui.edge?.split('/')[1],sound,onClose:()=>{
          notebook=null;if(enabled())scene.querySelector(origin)?.focus({preventScroll:true});
        }});
    }else if(id==='board-verify'){
      const entries=Object.keys(b.edges).filter(key=>b.edges[key]==='pending');
      if(!entries.length)return true;
      for(const key of entries)b.edges[key]=pairs.includes(key)?'fixed':'wrong';
      write();
      const wrong=entries.filter(key=>b.edges[key]==='wrong');
      verdict('board',wrong.sort().join(','),!wrong.length);
      render();const open=foldersOpen(b);
      sound.effect(open?'unlock':'paperAlign');
      message(open?'여섯 관계를 확인했습니다. 기록철과 보충 자료 봉투가 열렸습니다.':
        Object.values(b.edges).includes('wrong')?'점선으로 남은 실을 풀어 다시 이으십시오.':'맞는 실을 고정했습니다.');
    }else if(id==='board-remove')remove();
    else if(id==='board-in'||id==='board-out')zoom(id==='board-in'?1.25:.8,[960,510]);
    else if(id==='board-pan'){ui={};pan=!pan;draw();}
    else if(id==='board-fit'){saveCamera([0,0,1]);reset();write();draw();}
    return true;
  }
  scene.addEventListener('pointerdown',e=>{
    const root=e.target.closest('.a4-board');if(!root||!enabled()||e.button!==0||gesture||e.target.closest('[data-r2="preface-node"]'))return;
    const point=stagePoint(e),pinId=e.target.closest('[data-pin]')?.dataset.pin;
    const edge=e.target.closest('[data-edge]')?.dataset.edge,card=e.target.closest('[data-card]')?.dataset.card;
    const node=e.target.closest('[data-node]')?.dataset.node;
    const mode=pan?'pan':node?'node':pinId?'pin':card?'card':edge?'edge':ui.anchor?'blank':'pan';
    gesture={pointer:e.pointerId,start:point,mode,id:node||pinId||card||edge,prior:ui.anchor,drag:false,camera:[...camera()]};
    if(mode==='card')gesture.center=board().positions[card]||mounts[card];
    root.setPointerCapture(e.pointerId);e.preventDefault();
  });
  scene.addEventListener('pointermove',e=>{
    if(!enabled())return;
    const p=stagePoint(e);
    if(!gesture){
      if(ui.anchor&&e.target.closest('.a4-board')){
        ui.tip=world(p);
        const start=cardPin(ui.anchor,board().positions[ui.anchor]||mounts[ui.anchor]);
        const loose=svg().querySelector('.a4-loose');
        const d=connectionPath(start,ui.tip,'',false);
        loose.querySelectorAll('path').forEach(line=>line.setAttribute('d',d));
        loose.setAttribute('visibility','visible');
      }
      return;
    }
    const g=gesture;if(e.pointerId!==g.pointer)return;
    const dx=p[0]-g.start[0],dy=p[1]-g.start[1];
    if(!g.drag&&Math.hypot(dx,dy)<5)return;g.drag=true;
    if(g.mode==='pin'&&!foldersOpen(board()))ui={anchor:g.id,tip:world(p)};
    if(g.mode==='card'){
      const point=withinFabric(g.id,g.center[0]+dx/g.camera[2],g.center[1]+dy/g.camera[2]);
      if(boardCards(board(),room.puzzle.study).every(id=>id===g.id||clearance(g.id,point,id,board().positions[id]||mounts[id])))ui={moving:{id:g.id,point}};
    }
    if(g.mode==='pan'||g.mode==='node')ui={camera:constrainCamera(g.camera[0]+dx,g.camera[1]+dy,g.camera[2])};
    draw();
  });
  scene.addEventListener('pointerup',e=>{
    const g=gesture;if(!g||e.pointerId!==g.pointer)return;
    gesture=null;
    if(!enabled()){reset();return;}
    if(g.mode==='node'&&!g.drag){chooseNode(g.id);return;}
    if(g.mode==='pin'){
      if(g.drag){
        const end=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pin]')?.dataset.pin;
        if(end){ui={anchor:g.id};pin(end);}else{ui={};draw();message('');}
      }else{ui=g.prior?{anchor:g.prior}:{};pin(g.id);}
    }else if(g.mode==='edge'&&!g.drag)selectEdge(g.id);
    else{
      if(g.mode==='pan'&&!g.drag&&!pan&&(content().focusTheme||board().focusPerson||reader().focusVolume)){
        content().focusTheme=null;board().focusPerson=null;reader().focusVolume=null;write();
      }
      if(g.mode==='card'&&ui.moving)board().positions[g.id]=ui.moving.point;
      if(ui.camera)saveCamera(ui.camera);
      if(ui.moving||ui.camera)write();ui={};draw();message('');
    }
  });
  for(const type of ['pointerover','focusin'])scene.addEventListener(type,e=>{
    const n=e.target.closest('[data-node]');if(enabled()&&n&&!gesture)highlight(n.dataset.node);
  });
  for(const type of ['pointerout','focusout'])scene.addEventListener(type,e=>{
    const n=e.target.closest('[data-node]');if(enabled()&&n&&!n.contains(e.relatedTarget))highlight(null);
  });
  scene.addEventListener('pointerdown',e=>{
    const lever=e.target.closest('[data-r2="board-degree"]');
    if(enabled()&&lever&&!lever.disabled&&e.button===0)lever.setPointerCapture(e.pointerId);
  });
  for(const type of ['pointercancel','lostpointercapture'])scene.addEventListener(type,e=>{
    if(gesture?.pointer===e.pointerId){gesture=null;ui={};draw();message('');}
  });
  scene.addEventListener('wheel',e=>{
    if(!enabled()||!e.target.closest('.a4-board'))return;
    e.preventDefault();zoom(e.deltaY<0?1.12:1/1.12,stagePoint(e));
  },{passive:false});
  scene.addEventListener('keydown',e=>{
    if(!enabled()||e.repeat)return;
    const node=e.target.closest('[data-node]');
    if(node&&['Enter',' '].includes(e.key)){e.preventDefault();chooseNode(node.dataset.node);return;}
    const target=e.target.closest('[data-pin],[data-edge]');
    if(['Backspace','Delete'].includes(e.key)&&ui.edge){e.preventDefault();remove();return;}
    if(!target||!['Enter',' '].includes(e.key))return;
    e.preventDefault();
    if(target.dataset.pin){const id=target.dataset.pin;pin(id);svg().querySelector('[data-pin="'+id+'"]')?.focus();}
    else{selectEdge(target.dataset.edge);scene.querySelector('[data-r2="board-remove"]').focus();}
  });
  return {reset,cancel,handle,pin,selectEdge,reading,restoreFocus:()=>{if(room.view==='board'&&(cross()||content().focusTheme||board().focusPerson||reader().focusVolume))highlight(null);}};
}

import {showTour} from './investigation-tour.js';
import {finalControls} from './final-controls.js';
import {finalHint} from './final-hints.js';
import {contentControls} from './content-controls.js';
import {contentAssets} from './content-view.js';
import {slots} from './investigation-view.js';
import {contentHint} from './content-hints.js';
import {readerControls} from './reader-controls.js';
import {readerHint} from './reader-hints.js';
import { cabinetResources, caseAssets, drawer, indexPrint, stencilIcon } from './cabinet-view.js';
import { caseViews, caseCaller } from './cabinet-state.js';
import { cabinetDials } from './cabinet-dials.js';
import { lines } from './story.js';
import { toolNames, logOnce, tabs } from './investigation-state.js';
import { markup, phoneCall, phoneLayers, common, bundle, leaf, backdrop, rect } from './investigation-view.js';
import { typeDialogue } from './timing.js';
import { currentInvestigation, sameTask } from './investigation-solve.js';
import { solveInvestigation } from './investigation-solve-run.js';
import { availableAll, availableCase, caseById, caseComplete, caseDecision, currentCase, transferCase } from './investigation-case-transfer.js';
import { investigationMilestones, investigationSupport } from './investigation-support.js';

import {studyViews,marks,documents,complete} from './study-state.js';
import {studyResources,studyControls} from './study-view.js';
import {folderControls} from './folder-controls.js';
import {boardControls} from './board-controls.js';
import {canAnalyze,contents,foldersOpen,pairs} from './board-state.js';
import {boardView,cardName} from './board-view.js';
import {studyController} from './study-controls.js';
const images = new Map();
function decode(url) {
  if (!images.has(url)) {
    const image = new Image();
    image.src = url;
    images.set(url,image.decode().then(()=>image).catch(error=>{images.delete(url);throw error;}));
  }
  return images.get(url);
}
async function read(url) {
  const res=await fetch(url);
  if(!res.ok)throw Error(url);
  return res.json();
}
let shared;
function resources() {
  shared ??= Promise.all([read(bundle+'placements.json'),read(common+'phone/placements.json'),
    read(common+'notebook/layout.json'),read(common+'phone/approved-hints.json'),cabinetResources(read),studyResources(read)])
    .then(([objects,phones,book,hints,caseData,study])=>({study,objects,phones,book,case:caseData,hints:hints.byUnresolvedTask}))
    .catch(error=>{shared=null;throw error;});
  return shared;
}
const phoneParts=['cradle-patch','lift-shadow','cord-lifted','handset'];
async function prepare(view, panel, phone, r, held, c) {
  const urls=[backdrop(view,c),...caseAssets(view,c,r.case,panel),...contentAssets(view,panel,c.content)];
  if(studyViews.includes(view)||['board','cabinet'].includes(view)){
    const template=document.createElement('template');
    template.innerHTML=studyControls({view,puzzle:c,held},r.study,{});
    urls.push(...Array.from(template.content.querySelectorAll('img,image'),i=>i.getAttribute('src')||i.getAttribute('href')));
  }
  if(['room','desk'].includes(view)) {
    const layers=r.objects.views[view].layers;
    urls.push(...Object.values(layers).map(l=>bundle+l.file));
    if(phone) urls.push(...phoneParts.map(id=>common+'phone/'+view+'/'+id+'.png'));
  }
  if(view==='board'&&canAnalyze(c.board,c.study)){
    const root='/xinqingnian/assets/art/room02/case01-investigation-board/';
    urls.push(...['report/leaf.png','report/lettering.png','report/page-corner.png','hardware/lever-ready.png','hardware/lever-pull.png','hardware/lever-complete.png',
      'layers/degree-work.png',...[1,3,5,6].map(n=>'layers/degree-translator-'+n+'.png')].map(path=>root+path));
  }
  if(view==='board')urls.push(common+'notebook/clues-selected.png',common+'notebook/open-blank.png');
  if(panel==='reader-index'||(view==='reader'&&c.reader.started))urls.push('/xinqingnian/assets/art/room02/publication-index/layers/open-volume.png',leaf);
  if(panel==='hypothesis'||panel==='report'||phone)urls.push(leaf);
  if(panel==='notebook') {
    urls.push(common+'notebook/open-blank.png');
    for(const t of r.book.tabs)for(const variant of ['idle','selected']) urls.push(common+'notebook/'+t.key+'-'+variant+'.png');
  }
  for(const id of held)urls.push(bundle+r.objects.inventory[id].retina);
  if(panel==='historical-leaf'||['final-report','report-sources','report-approving','report-approved'].includes(panel))
    urls.push('/xinqingnian/assets/art/report-paper.png','/xinqingnian/assets/art/rejected-ink.png','/xinqingnian/assets/art/room02/case03-reading/stamp.png',leaf);
  const ready=urls.map(decode);
  if(panel==='historical-leaf'||panel==='final-report'||panel==='report-sources')ready.push(document.fonts.load('32px PrefaceHan','譯者序二翻'));
  await Promise.all(ready);
}

export function investigation({state,scene,stage,clock,sound,settings,reduced,lock,fade,setScreen,
  paintArchive,write:save,writeAssistance,say,isBusy,ending}) {
  const room=state.room02;
  let r, selected=null, traveling=null, drag=null;
  let firstGlimmer=false;
  let briefingOnEntry=false, showingHint=false;
  let offered=null, confirmation=false, assisting=false, reply=false, operation;
  const confirmedLine='현재 조사에 필요한 기록을 확인했습니다. 나머지 조사는 직접 이어가십시오.';
  const $=s=>scene.querySelector(s);
  let pendingFocus=null;
  const focus=id=>{if(isBusy()){pendingFocus=id;return;}if(!settings.open)$(`[data-r2="${id}"]`)?.focus({preventScroll:true});};
  const active=()=>stage.dataset.screen==='investigation';
  const preview=location.hostname==='127.0.0.1'&&location.port==='4343'&&location.pathname==='/room02-support-stage01/';
  const support=investigationSupport(stage,()=>active()&&!document.hidden&&!settings.open&&!isBusy()&&
    !assisting&&!room.panel&&!room.phone&&room.puzzle.final.report?.epilogue?.phase!=='done'&&
    !['application','index','sheet','document','directory'].includes(room.view)&&
    !(room.view==='folder'&&(room.puzzle.board.face==='inside'||room.puzzle.board.attached.includes(room.puzzle.board.folder)))&&
    !(room.view==='reading'&&(room.puzzle.content.work||room.puzzle.content.registerOpen))&&
    !(room.view==='reader'&&room.puzzle.reader.ledgerOpen)&&
    !$('.room-tour,.a4-notes[open],.a4-board-light,.b1-reader-cue'));
  const milestones=investigationMilestones(room);
  function write() {
    let progressed=false;
    for(const mark of investigationMilestones(room)){
      if(!milestones.has(mark)){milestones.add(mark);progressed=true;}
    }
    if(progressed)support.progress();
    if(!assisting)return save();
    if(!writeAssistance())throw Error('조사 지원 저장 중단');
    return true;
  }
  const sceneObserver=new MutationObserver(support.sync);
  const supportObserver=new MutationObserver(()=>{
    if(active())sceneObserver.observe(scene,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
    else sceneObserver.disconnect();
    support.sync();
  });
  supportObserver.observe(settings,{attributes:true,attributeFilter:['open']});
  supportObserver.observe(stage,{attributes:true,attributeFilter:['data-screen','data-busy']});
  document.addEventListener('visibilitychange',support.sync);
  const fit=()=>stage.style.setProperty('--room-scale',stage.getBoundingClientRect().width/1920);
  new ResizeObserver(fit).observe(stage);
  function hint() {
    // Only publish instructions which can be acted on in this build.
    if(room.puzzle.final.started)return finalHint(room);
    if(room.puzzle.content.started)return contentHint(room);
    if(room.puzzle.reader.started)return readerHint(room);
    let key,steps,support;
    if(!room.reportRead) {
      key='report';steps=[lines.brief[2],lines.report[2],lines.common[1]];support=lines.mission[1];
    } else {
      const c=room.puzzle;
      if(room.view==='lock' || c.aligned) key='숫자 자물쇠';
      else if(c.stencil==='mounted' || room.view==='sheet' && c.stencil==='slot')key='판독지 방향';
      else if(room.view==='drawer' || c.sheetSeen || c.request && r.case.application.records.every(a=>c.rows.some(i=>r.case.rows[i].originalTitle===a.originalTitle)))key='판독지 발견';
      else if(room.view==='desk'&&!room.held.includes('magnifier')&&!c.request)key='magnifier';
      else key='열람 신청서';
      if(c.unlocked){
        const s=c.study;
        const work=([s.doc,...Object.keys(marks)]).find(id=>marks[id]?.some(pid=>!s.identified.includes(pid)));
        if(!work){
          if(foldersOpen(c.board)){
            const b=c.board,remaining=Object.keys(contents).filter(id=>!b.attached.includes(id));
            if(b.reported)return {text:'복원한 관계와 1차 조사보고서를 수사 보드에서 다시 볼 수 있습니다.'};
            const key=canAnalyze(b,s)?'DEGREE':'기록철',n=room.hints[key]||1;
            const row=remaining.includes(b.folder)?b.folder:remaining[0];
            const support=r.hints[key].supportSource.replace(/^“|”$/g,'').replace(/\{[^}]+\}/g,row?r.study.people[contents[row][0]].ko:'');
            return {key,text:r.hints[key].steps[n-1]||support,next:n<3?'다음 힌트':n===3?'최종 해결 지원':null};
          }
          const pending=pairs.find(pair=>c.board.edges[pair]!=='fixed')?.split('/');
          const wrong=Object.values(c.board.edges).includes('wrong');
          const steps=r.hints['붉은 실'].steps;
          const n=room.hints['붉은 실']||1;
          const support=wrong?'점선으로 남은 실을 풀어 두십시오.':pending?
            cardName(pending[0],r.study)+'의 핀을 '+cardName(pending[1],r.study)+'의 핀에 잇고 검증하십시오.':'연결을 모아 검증하십시오.';
          return {key:'붉은 실',text:steps[n-1]||support,next:n<3?'다음 힌트':n===3?'최종 해결 지원':null};
        }
        key=({'M-03':'공동 번역','M-04':'확대경','M-05':'페이지 조사'})[work]||'기본 사인';
        const pid=marks[work].find(id=>!s.identified.includes(id));
        const name=r.study.people[pid].ko;
        steps=r.hints[key].steps;support=r.hints[key].supportSource.replace(/^“|”$/g,'').replace(/\{[^}]+\}/g,name);
      }
      else if(key==='magnifier')steps=r.hints['확대경'].steps.slice(0,2);
      else {steps=r.hints[key].steps;support=r.hints[key].supportSource.replace(/^“|”$/g,'');}
    }
    const n=room.hints[key]||1;
    return {key,text:n>steps.length?support:steps[n-1],
      next:n<steps.length?'다음 힌트':n===steps.length&&support?'최종 해결 지원':null};
  }
  function render() {
    r.study.reader=room.puzzle.reader;r.study.content=room.puzzle.content;
    folders.reset();board.reset();fit();
    scene.innerHTML=markup(room,r,room.phone&&showingHint?hint():null,traveling,study.ui,preview,callState());
    sound.chapter(room.puzzle.final.started?4:room.puzzle.content.started?3:room.puzzle.reader.started?2:1);
    board.restoreFocus();
    if(!firstGlimmer) $('.r2-glimmer')?.remove();
    firstGlimmer=false;
    if(study.ui.lens)$('[data-r2="slot-magnifier"]')?.setAttribute('aria-pressed','true');
    if(selected)$(`[data-r2="slot-${selected}"]`)?.setAttribute('aria-pressed','true');
  }
  function select(id) {
    selected=id;
    scene.querySelectorAll('.r2-slot[data-r2^="slot-"]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.r2==='slot-'+id));
  }
  const waitPlane=(view=room.view,panel=room.panel,phone=room.phone,c=room.puzzle)=>prepare(view,panel,phone,r,room.held,c);
  function errorNotice(text='화면을 불러오지 못했습니다. 다시 선택해 주십시오.') {
    say(text);
    const message=document.createElement('p');message.className='r2-error';message.textContent=text;
    scene.append(message);clock.after(3600,()=>message.remove());
  }
  function showBoardCue() {
    const {study,board}=room.puzzle;
    if(room.view!=='worktable'||room.panel||room.phone||study.boardCueShown||foldersOpen(board))return;
    if(!documents.every(id=>complete(study,id)))return;
    const preview=$('.a3-preview');
    if(!preview)return;
    const light=document.createElement('i');
    light.className='a4-board-light';
    light.setAttribute('aria-hidden','true');
    preview.append(light);
    const frames=reduced()?[{opacity:.76},{opacity:.76}]:
      [{opacity:0},{opacity:1,offset:.38},{opacity:.92,offset:.57},{opacity:0}];
    clock.play(light.animate(frames,{duration:1600,easing:'ease-in-out'})).then(()=>light.remove());
    study.boardCueShown=true;write();
    say('다섯 작품이 모였습니다. 수사 보드를 클릭하십시오.');
  }
  function run(fn) {
    if(isBusy())return;
    operation=perform();
    return operation;
    async function perform(){
      lock(true);
      try {await fn();} catch(error){
        if(assisting)throw error;
        console.error('기록 수사실',error);await fade(1,0,0);errorNotice();
      }
      finally {
        lock(false);
        if(pendingFocus){const id=pendingFocus;pendingFocus=null;focus(id);}
        if(active()&&!settings.open&&!assisting){
          showBoardCue();reader.guideToReader();
          if(!$('.room-tour'))showTour(room,scene,write,briefingOnEntry?{
            clock,delay:()=>state.settings.speed,key:()=>sound.effect('type'),say,
            start:support.intro,end:support.endIntro,
          }:null);
        }
        briefingOnEntry=false;
      }
    }
  }
  async function enter(restore=false) {
    if(!state.main.farewell||!state.main.permit)return;
    const first=!room.entered;
    await run(async()=>{
      const report=room.puzzle.final.report;
      const afterSeal=report?.phase==='approved'&&!report.epilogue;
      const view=afterSeal?'board':restore?room.view:'room', panel=afterSeal?'report-approved':restore?room.panel:null, phone=restore&&!afterSeal?room.phone:null;
      const loading=resources().then(data=>{r=data;return waitPlane(view,panel,phone);});
      if(!restore) {
        sound.effect('knob');sound.mix(.1,0);
        await Promise.all([loading,fade(0,1,reduced()?105:300)]);
        sound.effect('creak');await clock.wait(first?(reduced()?450:970):170);
      } else await loading;
      await clock.wait(0);
      Object.assign(room,{entered:true,view,panel,phone});logOnce(room,'enter');
      state.screen='investigation';write();setScreen(state.screen);firstGlimmer=first && !restore;
      briefingOnEntry=firstGlimmer;showingHint=false;
      offered=phone?currentInvestigation(room,r):null;confirmation=false;render();
      if(room.puzzle.final.report&&['final-report','report-sources','report-approved'].includes(panel))sound.mix(.32,.48);
      else sound.mix(.48,.76);
      if(restore&&room.puzzle.content.register==='sending')await content.sendRegister(true);
      if(restore&&room.puzzle.content.pending)await content.deliver(true);
      if(!restore) {
        if(first){sound.effect('switch');if(!reduced())sound.effect('buzz');}
        await fade(1,0,reduced()?185:first?610:230);
      }
      if(afterSeal)await ending.afterSeal();
    });
    if(active()&&room.caseTransfer?.phase==='accepted'){
      await runCaseTransfer(false);
    }else if(active()&&!scene.querySelector('.room-tour')){
      focus(room.caseTransfer?.phase==='receipt'?'support-case-cancel':room.phone?'support-hint':caseDecision(room)?'transfer-direct':room.panel?'close':!room.reportRead?'report':'back');
    }
  }
  async function leave() {
    if(assisting)return;
    await run(async()=>{
      await fade(0,1,reduced()?80:150);sound.effect('shut');
      study.reset();room.puzzle.study.boardFrom='room';Object.assign(room,{view:'room',panel:null,phone:null});selected=null;
      if(room.caseTransfer?.phase==='receipt')delete room.caseTransfer;
      state.screen='archive';write();paintArchive();sound.mix(.55,0);
      await fade(1,0,reduced()?90:180);
    });
    if(!settings.open)$('[data-door="02"]')?.focus();
  }
  async function move(view, changes={}, event=null, returnFocus=null) {
    const previous=room.view;
    content.reset();
    await run(async()=>{
      await waitPlane(view,null,null,{...room.puzzle,...changes});await fade(0,1,reduced()?65:125);
      selected=null;Object.assign(room.puzzle,changes);room.view=view;if(event)logOnce(room,event);write();render();
      const origins={room:'50% 50%',desk:'48% 82%',bookcase:'12% 30%',reader:'38% 60%',board:'80% 28%'};
      const plane=$('.r2-artplane');
      plane.style.transformOrigin=origins[view==='room'?previous:view]||'50% 50%';
      const settle=reduced()?null:clock.play(plane.animate([{transform:'scale(.993)'},{transform:'scale(1)'}],{duration:155,easing:'ease-out'}));
      await Promise.all([settle,fade(1,0,reduced()?75:155)]);
    });
    focus(returnFocus || (view==='room'?previous:caseViews.includes(view)?'case-close':'back'));
  }
  async function closeHypothesis(){
    const toRoom=room.view==='board';
    await run(async()=>{
      const destination=toRoom?'room':room.view;
      await waitPlane(destination,null,null);
      const outgoing=toRoom?$('.r2'):$('.r2-modal');
      room.view=destination;room.panel=null;
      if(toRoom)room.puzzle.study.boardFrom='room';
      selected=null;write();sound.effect('putdown');
      if(toRoom){
        render();
        // Keep the visible board above the fully drawn room until the dissolve finishes.
        scene.append(outgoing);
      }
      outgoing.inert=true;outgoing.setAttribute('aria-hidden','true');
      try {
        await clock.play(outgoing.animate([{opacity:1},{opacity:0}],{duration:reduced()?105:340,easing:'ease-in-out',fill:'forwards'}));
      } finally {
        outgoing.remove();
        if(!toRoom)render();
      }
    });
    focus(room.puzzle.content.started?(room.puzzle.content.key==='pocket'?'report':'bookcase'):'reader');
  }
  async function panel(next,onReady) {
    const previous=room.panel;study.reset();
    await run(async()=>{
      await waitPlane(room.view,next,null);await clock.wait(0);
      if(next==='report'){room.reportRead=true;logOnce(room,'report');}
      if(previous==='result'&&!next)room.puzzle.board.resultOpen=false;
      onReady?.();
      room.panel=next;selected=null;write();sound.effect(next==='notebook'?'folder':next?'paper':'putdown');render();
    });
    focus(next==='notebook'?'tab-'+room.tab:next?'close':previous==='theme-result'?'board-result3':previous==='timeline-result'?'board-result2':previous==='result'?'board-report':previous==='hypothesis'?'reader':previous==='reader-index'?'reader-index':previous);
    if(!next&&['work-detail','work-original'].includes(previous))scene.querySelector('[data-node="'+room.puzzle.board.detail+'"]')?.focus({preventScroll:true});
  }
  function paintCall() {
    const root=$('.r2');
    root.querySelector('.r2-callshade')?.remove();
    for(const node of root.querySelectorAll('.r2-space,.r2-inventory'))node.inert=Boolean(room.panel||room.phone);
    const modal=root.querySelector('.r2-modal');
    if(modal)modal.inert=Boolean(room.phone);
    root.querySelector('[data-r2="hud"]').setAttribute('aria-expanded',String(Boolean(room.phone)));
    if(room.phone)root.insertAdjacentHTML('beforeend',phoneCall(room,showingHint?hint():null,preview,callState()));
  }
  async function call(source) {
    if(source && room.phone){focus('hangup');return;}
    support.dismiss();
    const previous=room.phone;
    await run(async()=>{
      await waitPlane(room.view,room.panel,source||previous);await clock.wait(0);
      if(source) {
        room.phone=source;showingHint=false;confirmation=false;offered=currentInvestigation(room,r);write();
        $('.r2-artplane').insertAdjacentHTML('beforeend',phoneLayers(room.view,r));
        paintCall();$('.r2-callshade').hidden=true;
      }
      const receiver=$('.r2-handset'),t=r.phones[room.view]?.rigidLiftXY;
      const lifted=t?`translate(${t[0]*.75}px,${t[1]*.75}px)`:'none';
      if(receiver) {
        const frames=[{transform:'translate(0,0)'},{transform:lifted}];
        await clock.play(receiver.animate(source?frames:frames.reverse(),{duration:reduced()?75:230,easing:'ease-in-out',fill:'forwards'}));
      }
      if(source){sound.effect('connect');await clock.wait(reduced()?110:240);$('.r2-callshade').hidden=false;}
      else{
        room.phone=null;showingHint=false;offered=null;confirmation=false;reply=false;
        if(room.caseTransfer?.phase==='receipt')delete room.caseTransfer;
        write();
        $('.r2-phone-layers')?.remove();
        paintCall();
      }
    });
    focus(source?'support-hint':previous);
  }
  function callState(){
    const receipt=room.caseTransfer?.phase==='receipt'?caseById(room.caseTransfer.id):null;
    return { offered, offeredCase:availableCase(room), offeredAll:availableAll(room), receipt,
      all:room.caseTransfer?.all, confirmation, reply };
  }
  async function cue(selector, time=110){
    await clock.wait(0);
    const target=$(selector);
    target?.classList.add('r2-assist-target');
    await clock.wait(reduced()?Math.min(time,100):time);
    target?.classList.remove('r2-assist-target');
  }
  async function act(id, time){
    await cue('[data-r2="'+id+'"]',time);
    const previous=operation;
    const result=action(id);
    if(result)await result;
    else if(operation!==previous)await operation;
  }
  function assistanceContext(describe){
    return {room,resources:r,act,move,panel,board,dials,study,cue,select,describe};
  }
  function assistanceStatus(title){
    const status=document.createElement('p');
    status.className='r2-assist-status';status.setAttribute('role','status');
    status.textContent=title;
    const detail=document.createElement('small');
    status.append(detail);
    scene.before(status);
    return text=>{detail.textContent=text;};
  }
  async function assistanceReply(text){
    reply=true;paintCall();
    const line=$('.r2-call p');
    line.focus({preventScroll:true});
    await new Promise(resolve=>typeDialogue(text,line,{
      clock,delay:()=>state.settings.speed,key:()=>sound.effect('type'),finish:()=>{
        line.textContent=text;say(text);resolve();
      },
    }));
    await clock.wait(1170);
  }
  async function withAssistance(work,onError){
    if(assisting)return;
    assisting=true;support.sync();
    try{
      await work();
    } catch(error){
      console.error('조사 지원',error);
      onError?.();
      await fade(1,0,0);errorNotice('조사 지원이 중단되었습니다. 현재 조사 화면에서 이어가십시오.');
    } finally{
      assisting=false;reply=false;
      stage.querySelector('.r2-assist-status')?.remove();
      if(active()&&!settings.open){showBoardCue();reader.guideToReader();}
      support.sync();
    }
  }
  async function confirmSupport(){
    const task=currentInvestigation(room,r);
    if(!sameTask(task,offered)){
      confirmation=false;offered=task;paintCall();focus(task?'support-solve':'support-hint');return;
    }
    if(!writeAssistance()){
      confirmation=false;offered=null;paintCall();
      errorNotice('조사 기록을 저장할 수 없습니다. 저장 상태를 확인한 뒤 다시 요청하십시오.');focus('support-hint');
      return;
    }
    await withAssistance(async()=>{
      await assistanceReply(confirmedLine);
      await call(null);
      const describe=assistanceStatus('조사 지원 · '+task.label);
      await solveInvestigation(task,assistanceContext(describe));
      await clock.wait(reduced()?320:680);
    });
  }
  function openReceipt(all=false){
    const current=all?availableAll(room):availableCase(room);
    if(!current)return;
    if(all && room.caseTransfer?.phase==='choice')return runCaseTransfer(false);
    room.caseTransfer={id:current.id,phase:'receipt',...(all?{all:true}:{})};
    if(!writeAssistance()){
      delete room.caseTransfer;
      errorNotice('인계서를 저장하지 못했습니다. 조사 화면에서 다시 요청하십시오.');
      return;
    }
    paintCall();focus('support-case-cancel');
  }
  function cancelReceipt(){
    const all=room.caseTransfer?.all;
    delete room.caseTransfer;
    if(!writeAssistance())errorNotice('인계서의 취소 상태를 저장하지 못했습니다.');
    paintCall();focus(all?'support-all':'support-case');
  }
  function confirmReceipt(){
    if(assisting)return;
    const job=room.caseTransfer;
    const offer=job?.all?availableAll(room):availableCase(room);
    if(job?.phase!=='receipt' || offer?.id!==job.id){
      cancelReceipt();return;
    }
    job.phase='accepted';
    if(!writeAssistance()){
      job.phase='receipt';
      errorNotice('인수 요청을 저장하지 못했습니다. 다시 요청하십시오.');
      return;
    }
    return runCaseTransfer(true);
  }
  async function openCaseReport(current){
    if(room.panel===current.end)return;
    if(room.panel)await act('close');
    if(room.view!=='board')await move('board');
    await act({'01':'board-report','02':'board-result2','03':'board-result3'}[current.id]);
    if(room.panel!==current.end)throw Error('현재 조사보고서를 열 수 없습니다.');
  }
  async function runCaseTransfer(announce){
    const job=room.caseTransfer,current=caseById(job?.id);
    if(!current)return;
    await withAssistance(async()=>{
      if(announce)await assistanceReply(job.all?'남은 기록을 한 사건씩 전달하겠습니다.':'이번 사건의 남은 기록을 전달하겠습니다.');
      if(room.phone)await call(null);
      const previous=currentCase(room);
      if(job.all && previous.next===current.id && caseComplete(room,previous.id)){
        await openCaseReport(previous);
        await reader.turn();
      }
      if(currentCase(room)?.id!==current.id)throw Error('기록 인수 사건 변경');

      const pause=job.all && current.next;
      if(pause && caseComplete(room,current.id)){
        await openCaseReport(current);
      }else{
        const describe=assistanceStatus('기록 인수 · '+current.number+' '+current.title);
        describe('남은 조사 기록을 복원합니다.');
        await transferCase(current.id,assistanceContext(describe),{describe,guideReader:reader.guideToReader});
        if(pause)describe('복원 완료 · 보고서에서 다음 사건의 진행 방식을 선택하십시오.');
        await clock.wait(reduced()?400:1140);
      }

      if(pause){
        job.phase='choice';
        write();render();focus('transfer-direct');
      }else{
        delete room.caseTransfer;write();
        focus(current.end?'report-next':'preface-node');
      }
    },()=>{
      const reached=currentCase(room);
      if(job.all && reached?.next && caseComplete(room,reached.id)){
        room.caseTransfer={id:reached.id,phase:'choice',all:true};
      }else delete room.caseTransfer;
      writeAssistance();
      render();
    });
  }
  function chooseTransfer(keepGoing){
    const next=caseDecision(room);
    if(!next || assisting)return;
    if(!keepGoing){
      return withAssistance(()=>reader.turn(()=>{delete room.caseTransfer;}));
    }
    const waiting=room.caseTransfer;
    room.caseTransfer={id:next.id,phase:'accepted',all:true};
    if(!writeAssistance()){
      room.caseTransfer=waiting;
      errorNotice('다음 사건의 인수 요청을 저장하지 못했습니다. 다시 요청하십시오.');
      return;
    }
    return runCaseTransfer(false);
  }
  async function pickup(id) {
    const isPaper=id==='stencil';
    if(isPaper && (room.view!=='drawer'||room.puzzle.stencil!=='world'))return;
    const atTable=room.view==='worktable'&&id==='magnifier';
    if(!room.reportRead||!isPaper&&(room.held.includes(id)||(!atTable&&!['room','desk'].includes(room.view))))return;
    await run(async()=>{
      const l=atTable?{stageRect:[440,795,75,169],file:'desk/magnifier.png'}:isPaper?r.case.tray.views.inside.layers.stencil:r.objects.views[room.view].layers[id];
      const box=l.stageRect||l.logicalRect;
      const slot=isPaper?{stageRect:[96,992,64,64]}:r.objects.inventory[id];
      const title=isPaper?'판독지':toolNames[id];
      await decode(isPaper?stencilIcon:bundle+slot.retina);await clock.wait(0);
      selected=null;traveling=id;render();
      const item=document.createElement('img');item.src=(isPaper?drawer:bundle)+l.file;item.className='r2-travel';item.style.cssText=rect(box);
      const name=document.createElement('div');name.className='r2-itemname';name.textContent=title;name.hidden=true;
      $('.r2').append(item,name);
      const [x,y,w,h]=box,[sx,sy]=slot.stageRect;
      const cx=x+w/2,cy=y+h/2;
      const transform=(dx,dy,k)=>`translate(${dx}px, ${dy}px) scale(${k})`;
      const speed=reduced();
      const lift=transform(0,-30,1.15),inspect=transform(960-cx,495-cy,Math.min(2.2,235/Math.max(w,h)));
      sound.effect('putdown');
      if(!speed) {
        await clock.play(item.animate([{transform:'none'},{transform:lift}],{duration:300,fill:'forwards'}));
        name.hidden=false;
        await clock.play(item.animate([{transform:lift},{transform:inspect,offset:.62},{transform:inspect}],{duration:400,fill:'forwards'}));
        name.hidden=true;
        await clock.play(item.animate([{transform:inspect},{transform:transform(sx+32-cx,sy+32-cy,48/Math.max(w,h))}],{duration:400,easing:'ease-in',fill:'forwards'}));
      } else await clock.wait(130);
      if(isPaper)room.puzzle.stencil='slot';else room.held.push(id);logOnce(room,id);traveling=null;write();render();say(title+' 획득');
      const target=$(`[data-r2="slot-${id}"]`);
      await clock.play(target.animate([{boxShadow:'0 0 16px 4px #d5b778'},{boxShadow:'0 0 0 transparent'}],{duration:speed?90:300}));
    });
    focus('slot-'+id);
  }
  function back() {
    if(room.phone)return call(null);
    if(room.view==='board'&&!room.panel&&room.puzzle.study.boardFrom==='reader')return move('reader',{study:{...room.puzzle.study,boardFrom:'room'}});
    if(final.back())return;
    if(['hypothesis','content-report'].includes(room.panel))return closeHypothesis();
    if(room.panel)return panel(room.panel==='request-copy'?'notebook':null);
    if(content.back())return;
    if(studyViews.includes(room.view)||(room.view==='board'&&room.puzzle.study.boardFrom==='worktable'))return study.back();
    if(caseViews.includes(room.view)){
      const c=room.puzzle,id={drawer:'drawer',sheet:'sheet',lock:'locked-number',cabinet:'cabinet',application:'application',index:'volume-'+c.volume}[room.view];
      return move(caseCaller(room.view,c),{},null,id);
    }
    if(room.view==='room')return leave();
    return move('room');
  }
  function slideDrawer(open) {
    const dy=room.view==='room'?28:48;
    const frames=[{transform:'translateY(-'+dy+'px)',opacity:.65},{transform:'none',opacity:1}];
    sound.effect('drawerSlide');
    return clock.play($('.c1-open-front').animate(open?frames:frames.reverse(),{duration:reduced()?70:240,easing:'ease-in-out'}));
  }
  function openDrawer() {
    room.puzzle.drawerOpen=true;logOnce(room,'drawer');write();render();
    run(()=>slideDrawer(true));
    focus('drawer');
  }
  async function closeDrawer() {
    const caller=room.puzzle.drawerCaller;
    await move(caller,{},null,'drawer');
    if(room.view!==caller)return;
    await run(async()=>{
      await slideDrawer(false);
      room.puzzle.drawerOpen=false;write();render();
    });
    focus('drawer-toggle');
  }
  function mountPaper(mount) {
    const c=room.puzzle;
    if(room.view!=='sheet'||c.stencil!==(mount?'slot':'mounted'))return;
    return run(async()=>{
      await waitPlane('sheet',null,null,{...c,stencil:mount?'mounted':'slot'});
      selected=null;c.stencil=mount?'mounted':'slot';if(mount)logOnce(room,'mount');
      sound.effect('paper');write();render();focus(mount?'rotate':'slot-stencil');
    });
  }
  function rotatePaper() {
    const c=room.puzzle;if(c.stencil!=='mounted'||room.view!=='sheet')return;
    return run(async()=>{
      const el=$('.c1-mounted'),degrees=c.turn*90;
      sound.effect('paper');
      await clock.play(el.animate([{transform:'rotate('+degrees+'deg)'},{transform:'rotate('+(degrees+90)+'deg)'}],{duration:reduced()?65:230,easing:'ease-in-out'}));
      c.turn=(c.turn+1)%4;
      if(!c.turn){c.aligned=true;logOnce(room,'aligned');sound.effect('paperAlign');}
      write();render();focus('rotate');
      if(!c.turn)await clock.play($('.c1-mounted').animate([{filter:'drop-shadow(0 0 5px #e6c988)'},{filter:'none'}],{duration:reduced()?80:300}));
    });
  }
  const verdict=support.verdict;
  const study=studyController({room,scene,stage,resources:()=>r,decode,move,render,write,focus,sound,run,verdict,
    ready:()=>active()&&!room.phone&&!room.panel&&!settings.open&&!isBusy()});
  const folders=folderControls({room,scene,stage,data:()=>r.study,ui:study.ui,render,write,run,clock,reduced,sound,focus,decode,verdict,
    ready:()=>active()&&!room.phone&&!room.panel&&!settings.open&&!isBusy()});
  const board=boardControls({room,scene,stage,data:()=>r.study,bookLayout:()=>r.book,sound,render,write,clock,reduced,run,panel,verdict,ready:()=>active()&&!room.phone&&!room.panel&&!settings.open&&!isBusy()});
  const content=contentControls({room,scene,ui:study.ui,preview:()=>boardView(room.puzzle.study,room.puzzle.board,r.study,true),selected:()=>selected,select,move,panel,render,write,run,clock,reduced,sound,focus,say,verdict,
    ready:()=>active()&&!room.panel&&!room.phone&&!settings.open&&!isBusy(),inventory:()=>slots(room,r,study.ui,true)});
  const reader=readerControls({room,scene,data:()=>r.case,studyData:()=>r.study,run,write,render,focus,waitPlane,clock,reduced,sound,panel,verdict});
  const final=finalControls({room,scene,run,clock,reduced,sound,write,render,focus,panel,say,waitPlane,ending,verdict});
  const dials=cabinetDials({scene,room,stage,clock,sound,reduced,run,ready:()=>active()&&!settings.open&&!isBusy(),render,write,log:e=>logOnce(room,e),fade,focus});
  function action(id) {
    if(!active()||settings.open||isBusy())return;
    if(id==='back'||id==='case-close')return back();
    if(room.phone) {
      if(id==='hangup')return call(null);
      if(room.caseTransfer?.phase==='receipt'){
        if(id==='support-case-confirm')return confirmReceipt();
        if(id==='support-case-cancel')return cancelReceipt();
        return;
      }
      if(id==='support-case'&&!showingHint&&!confirmation)return openReceipt();
      if(id==='support-all'&&!showingHint&&!confirmation)return openReceipt(true);
      if(id==='support-solve'&&offered&&!showingHint){
        confirmation=true;paintCall();focus('support-cancel');return;
      }
      if(id==='support-cancel'&&confirmation){
        confirmation=false;paintCall();focus('support-solve');return;
      }
      if(id==='support-confirm'&&confirmation&&!assisting)return confirmSupport();
      if(id==='support-hint'&&!showingHint){
        showingHint=true;
        const h=hint();
        if(h.key&&!room.hints[h.key]){room.hints[h.key]=1;write();}
        paintCall();focus(h.next?'hint':'hangup');return;
      }
      if(id==='hint'&&showingHint){
        const h=hint();
        if(h.next){room.hints[h.key]=(room.hints[h.key]||1)+1;write();paintCall();focus(hint().next?'hint':'hangup');}
      }
      if(id==='hud')focus('hangup');
      return;
    }
    if(id==='reader-board'&&room.view==='reader'&&!room.panel)return move('board',{study:{...room.puzzle.study,boardFrom:'reader'}});
    if(id==='hud'||id==='physical')return call(id);
    if(id==='transfer-continue'||id==='transfer-direct')return chooseTransfer(id==='transfer-continue');
    if(['result','timeline-result','theme-result'].includes(room.panel)&&id==='report-next'&&!caseDecision(room))return reader.turn();
    if(final.handle(id)||content.handle(id)||reader.handle(id))return;
    if(room.panel) {
      if(room.panel==='work-detail'&&id==='original-detail'&&room.puzzle.reader.arrived.includes(room.puzzle.board.detail))return panel('work-original');
      if(room.panel==='work-original'&&id==='published-detail')return panel('work-detail');
      if(['work-detail','work-original'].includes(room.panel)&&room.puzzle.board.detail==='W-05'&&id==='detail-turn'){
        const b=room.puzzle.board;b.detailPage=b.detailPage===1?2:1;write();sound.effect('paper');render();focus(id);return;
      }
      if(id==='close')return back();
      if(room.panel==='notebook'&&id==='note-request'&&room.puzzle.request)return panel('request-copy');
      if(room.panel==='notebook'&&['note-prev','note-next'].includes(id)){
        room.notePage=Math.max(0,room.notePage+(id==='note-next'?1:-1));write();sound.effect('paper');render();focus(id);return;
      }
      if(room.panel==='notebook'&&id.startsWith('tab-')&&Object.hasOwn(tabs,id.slice(4))){
        const tab=id.slice(4);if(room.tab!==tab){room.tab=tab;room.notePage=0;write();sound.effect('paper');render();focus(id);}
      }
      return;
    }

    if(room.reportRead&&(board.handle(id)||folders.handle(id)||study.handle(id)))return;
    if(id.startsWith('slot-')){const tool=id.slice(5);if(room.held.includes(tool)||tool==='stencil'&&room.puzzle.stencil==='slot')select(selected===tool?null:tool);return;}
    if(id==='sheet-target'&&selected==='stencil')return mountPaper(true);
    if(selected)select(null);
    if(id==='report'&&room.puzzle.reader.started)return panel('hypothesis');
    if(id==='report'||id==='notebook')return panel(id);
    if(!room.reportRead)return;
    const c=room.puzzle;
    if(id==='application')return move('application',{request:true,requestCaller:room.view},'application');
    if(id.startsWith('volume-')){
      const volume=Number(id.slice(7));
      if(room.view!=='index')return move('index',{volume},'index');
      if(c.volume!==volume){
        c.volume=volume;write();
        $('.c1-index-print').innerHTML=indexPrint(c,r.case);
        focus(id);
      }
      return;
    }
    if(id.startsWith('row-')&&room.view==='index'){
      const i=Number(id.slice(4));if(r.case.rows[i]?.volume!==c.volume)return;
      if(!c.rows.includes(i))c.rows.push(i);
      c.lastRow=i;write();sound.effect('paper');
      $('.c1-entry.marked')?.classList.remove('marked');
      $(`[data-r2="${id}"]`).classList.add('marked');focus(id);return;
    }
    if(id==='drawer-toggle')return openDrawer();
    if(id==='drawer-shut')return closeDrawer();
    if(id==='drawer'&&c.drawerOpen)return move('drawer',{drawerCaller:room.view});
    if(id==='sheet')return move('sheet',{sheetSeen:true},'sheet');
    if(id==='stencil')return pickup(id);
    if(id==='rotate')return rotatePaper();
    if(id==='detach')return mountPaper(false);
    if(id==='locked-number')return move(c.unlocked?'cabinet':'lock');
    if(id==='cabinet'&&c.unlocked)return move('cabinet');
    if(id.startsWith('locked-') && room.view==='bookcase'){
      const target=$('[data-r2="'+id+'"]');
      say('잠겨 있습니다.');
      return run(()=>clock.play(target.animate([{fill:'transparent'},{fill:'#e9cd8960',offset:.35},{fill:'transparent'}],{duration:reduced()?95:230})));
    }
    if(Object.hasOwn(toolNames,id))return pickup(id);
    if(['desk','bookcase','reader','board'].includes(id))return move(id);
  }
  // Native puzzle controllers also listen for gestures on the scene.
  for(const event of ['click','pointerdown','pointermove','pointerup','wheel','keydown']){
    scene.addEventListener(event,e=>{
      if(assisting){e.preventDefault();e.stopImmediatePropagation();}
    },{capture:true,passive:false});
  }
  scene.addEventListener('click',e=>{
    if(!active()||settings.open||isBusy())return;
    if(study.lensClick(e))return;
    const target=e.target.closest('[data-r2]');
    if(target && !target.closest('[inert]'))action(target.dataset.r2);
    else if(selected&&!room.phone)select(null);
  });
  scene.addEventListener('pointerdown',e=>{
    const slot=e.target.closest('.r2-slot[data-r2^="slot-"]');
    if(!slot||!slot.querySelector('img')||slot.closest('[inert]')||settings.open||isBusy()||e.button!==0)return;
    drag={slot,id:slot.dataset.r2.slice(5),x:e.clientX,y:e.clientY,pointer:e.pointerId};
    slot.setPointerCapture(e.pointerId);
  });
  scene.addEventListener('pointermove',e=>{
    if(drag?.pointer!==e.pointerId)return;
    if(!drag.ghost&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
    if(!drag.ghost){drag.ghost=drag.slot.querySelector('img').cloneNode();drag.ghost.className='r2-drag';$('.r2').append(drag.ghost);drag.slot.classList.add('dragging');}
    const b=stage.getBoundingClientRect(),s=b.width/1920;
    drag.ghost.style.left=(e.clientX-b.left)/s-32+'px';drag.ghost.style.top=(e.clientY-b.top)/s-32+'px';
  });
  function endDrag(e){
    if(!drag||e.pointerId!=null&&drag.pointer!==e.pointerId)return;
    if(drag.ghost){
      const mount=e.type==='pointerup'&&drag.id==='stencil'&&room.view==='sheet'&&!settings.open&&!isBusy()&&document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-r2="sheet-target"]');
      drag.ghost.remove();drag.slot.classList.remove('dragging');select(null);if(mount)mountPaper(true);
      if(e.type==='pointerup'&&drag.id==='key'&&active()&&!room.panel&&!room.phone&&!settings.open&&!isBusy()&&document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-r2="c3-lock"]'))content.insert();
      if(e.type==='pointerup'&&drag.id==='magnifier'&&document.elementFromPoint(e.clientX,e.clientY)?.closest('.a3-document'))study.equip(e);
      // Pointer capture would otherwise turn this same release into a slot click.
      const stop=event=>{event.stopImmediatePropagation();};
      scene.addEventListener('click',stop,{capture:true,once:true});
      setTimeout(()=>scene.removeEventListener('click',stop,true),0);
    }
    drag=null;
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(type,endDrag);
  function cancelGestures(){
    if(assisting)return;
    endDrag({});dials.cancel();board.cancel();content.cancel();
  }
  settings.addEventListener('focusin',()=>{
    cancelGestures();
    if(study.ui.lens&&!assisting){study.reset();render();}
  });
  window.addEventListener('blur',cancelGestures);
  document.addEventListener('keydown',e=>{
    if(!active()||settings.open||isBusy()||assisting||board.reading()||e.repeat)return;
    if(e.key==='Escape'){
      e.preventDefault();
      if(room.phone){
        if(room.caseTransfer?.phase==='receipt')return cancelReceipt();
        return confirmation?action('support-cancel'):call(null);
      }
      if(!room.panel&&content.clearTool())return;
      if(!room.panel&&room.view==='board'&&board.cancel())return;
      if(study.ui.lens){study.reset();render();focus('slot-magnifier');}
      else if(selected&&!room.panel)select(null);
      else back();
    }
    else if(['Enter',' '].includes(e.key)&&e.target.matches('.r2-hit')){e.preventDefault();action(e.target.dataset.r2);}
  });
  return {enter,leave};
}

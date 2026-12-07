import { renderSpecialIssue,warmIssueAssets } from './printing-issue.js';
import { showIssueViewer } from './printing-viewer.js';
import { printingVideo,showDelivery } from './printing-video.js';
import { selectedDesign } from './printing-design-options.js';
import { layout } from './printing-layout.js';
import { openDraft } from './printing-titles.js';
import { showDesignDesk } from './printing-design.js';
import { showRegistration } from './printing-registration.js';
import { packetLayer } from './printing-packet.js';

const art = '/xinqingnian/assets/art/room04/approved/';
export const overviewURL = art + layout.overview.background;
const [width, height] = layout.stageSpace;
const operatorBackground = "../operator-v02.webp";
const stackQuad = [[166,475],[503,475],[489,723],[92,723]];
const mountedQuad = [[738,398],[1126,398],[1153,675],[728,675]];
const operatorPivot = [1507,520];
const leverScale = 1.6;
const leverRestAngle = -25;
const feedArea = [633,395,650,337];

function position(node, [x,y,w,h]) {
  Object.assign(node.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
}

// Match the four corners of the visible A3 sheet to the photographed surface.
function project(quad) {
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]] = quad;
  const dx1=x1-x2, dx2=x3-x2, dx3=x0-x1+x2-x3;
  const dy1=y1-y2, dy2=y3-y2, dy3=y0-y1+y2-y3;
  const det=dx1*dy2-dx2*dy1;
  const g=(dx3*dy2-dx2*dy3)/det, h=(dx1*dy3-dx3*dy1)/det;
  const [,,w,t]=layout.press.paper.usableSpriteRect;
  return 'matrix3d('+[(x1-x0+g*x1)/w,(y1-y0+g*y1)/w,0,g/w,
    (x3-x0+h*x3)/t,(y3-y0+h*y3)/t,0,h/t,0,0,1,0,x0,y0,0,1].join(',')+')';
}
const offset = (quad,x,y) => quad.map(([a,b])=>[a+x,b+y]);

export function mountPrintingFlow(room, issue, {cue, reduced, paperColor='ivory', startAtPress=false, publicationScope=null, startAtTitles=false, volume=()=>.55, paused=()=>false, returnToArchive=null,revisitId=null}) {
  const plane=document.createElement('div');
  plane.className='print-plane';
  const hint=document.createElement('p');
  hint.className='print-hint';
  hint.setAttribute('role','status');
  room.replaceChildren(plane,hint);
  const fit=()=>{plane.style.transform='scale('+room.clientWidth/width+','+room.clientHeight/height+')';};
  const observer=new ResizeObserver(fit);
  observer.observe(room);
  fit();
  let step=startAtPress?'paper':'desk';
  if(publicationScope==='game')step='loading';
  let active=true, store=null, draft=null;
  const player=printingVideo({volume,paused});
  let pending=Promise.resolve();
  let storeReady,liftDelivery,proof,proofId;
  function prepareIssue(pub){
    if(proofId!==pub.id||!proof){
      proofId=pub.id;
      proof=renderSpecialIssue(pub);
      proof.catch(()=>{proof=null;});
    }
    return proof;
  }
  async function viewIssue(first){
    const pub=draft.publication;
    try{
      const rendered=await prepareIssue(pub);
      if(!active||step!=='picked')return;
      hint.hidden=true;
      await showIssueViewer({plane,pub,rendered,first,reduced,cue,leave:()=>returnToArchive?.(pub.id)});
      if(active&&step==='picked')room.dataset.printStep='viewing';
    }catch{
      if(!active)return;
      hint.hidden=false;
      hint.textContent='특별호 지면을 준비하지 못했습니다.';
      const retry=hot('특별호 다시 열기',[640,630,390,62],()=>{retry.remove();viewIssue(false);});
      retry.textContent='특별호 다시 열기';retry.classList.add('issue-tab');
    }
  }
  function storageError(e){
    if(!active)return;
    hint.hidden=false;
    hint.textContent=e.message||'발행 정보를 저장할 수 없습니다.';
  }
  async function openPublication(){
    try{
      await storeReady;
      if(!active)return;
      if(!store)throw Error('등록지 저장소를 열 수 없습니다. 기록관으로 돌아갔다가 다시 입장해 주세요.');
      draft=await store.begin();
      if(active)go('publication');
    }catch(e){storageError(e);}
  }
  function commit(revision,patch){
    // Start the transaction on the input event, in order, including on immediate reload.
    pending=store.update(revision,patch).catch(async e=>{
      if(!active)return;
      const latest=await store.read();
      if(active&&latest)restoreDraft(latest);
      storageError(e);
    }).catch(storageError);
  }
  function restoreDraft(saved,live=false){
    draft=saved;
    if(revisitId){
      if(saved?.publication?.id!==revisitId||!saved.press?.acquiredAt)
        throw Error('소장한 특별호를 불러오지 못했습니다. 기록관에서 다시 입장해 주세요.');
      paperColor=saved.publication.design.paper;
      go('revisit-overview');
      return;
    }
    if(saved.phase==='approved'){
      paperColor=saved.publication.design.paper;
      selected=false;
      if(saved.press?.videoOutcome){go(saved.press.acquiredAt?'picked':'tray');return;}
      player.prepare(paperColor);
      if(saved.press?.mounted)go(live&&saved.press.runId?'latched':'lever');
      else go('approved-overview');
    }else go('publication');
  }
  async function approve(){
    try{
      const saved=await store.approve(draft.revision);
      if(active)restoreDraft(saved);
    }catch(e){
      if(!active)return;
      try{
        const latest=await store.read();
        if(active&&latest)restoreDraft(latest);
      }finally{storageError(e);}
    }
  }
  let selected=false;
  let operating=false;
  // Persist only seated paper and a completed lever pull. Never save gesture coordinates.
  async function operate(action,animation){
    if(operating)return;
    operating=true;
    const previous=step;
    const revision=draft?.revision;
    try{
      const saved=store?await store.operate(draft.revision,draft.publication.id,action):null;
      if(saved)draft=saved;
      await animation;
      if(!active||step!==previous)return;
      selected=false;
      if(action==='mount'){
        cue('paperAlign');cue('pressClamp');go('lever');
      }else{
        cue('detent');go('latched');
        if(saved){
          const proceed=room.dispatchEvent(new CustomEvent('room04-print-start',{bubbles:true,cancelable:true,
            detail:{publicationId:saved.publication.id,runId:saved.press.runId,paper:paperColor,
              videoAssetId:{ivory:'VID-IVORY','off-white':'VID-OFF-WHITE',aged:'VID-AGED'}[paperColor]}}));
          if(proceed&&active){
            hint.hidden=true;
            player.start(plane,paperColor,outcome=>finishPress(outcome));
            if(returnToArchive)warmIssueAssets(saved.publication);
          }
        }
      }
    }catch(e){
      try{
        const latest=await store?.read();
        if(active&&latest){
          if(latest.press?.mounted)restoreDraft(latest,latest.revision!==revision);
          else{draft=latest;selected=false;go('paper');}
        }
      }finally{storageError(e);}
    }finally{operating=false;}
  }
  async function finishPress(action){
    const current=draft;
    if(action==='pickup'&&returnToArchive){
      try{await prepareIssue(current.publication);}catch{throw Error('issue-unavailable');}
      if(!active||step!=='tray')return;
    }
    try{
      const saved=await store.operate(current.revision,current.publication.id,action);
      if(!active)return;
      draft=saved;
      if(action==='pickup'){
        cue('editorialPage');
        step='picked';room.dataset.printStep=step;hint.hidden=true;
        liftDelivery(true);
        if(returnToArchive)viewIssue(true);
        room.dispatchEvent(new CustomEvent('room04-paper-acquired',{bubbles:true,
          detail:{publication:saved.publication,runId:saved.press.runId,acquiredAt:saved.press.acquiredAt}}));
      }else go('tray');
    }catch(e){
      if(!active)return;
      const latest=await store.read();
      if(!active)return;
      if(latest?.press?.videoOutcome){restoreDraft(latest);if(action==='pickup'&&!latest.press.acquiredAt)storageError(e);}
      else if(latest){restoreDraft(latest);storageError(e);}
    }
  }
  function picture(src,box,parent=plane) {
    const img=document.createElement('img');
    img.src=art+src; img.alt=''; img.draggable=false;
    position(img,box); parent.append(img);
    img.onerror=()=>{if(img.isConnected) hint.textContent='원화를 불러오지 못했습니다. 화면을 다시 열어 주세요.';};
    return img;
  }
  function hot(label,box,action) {
    const b=document.createElement('button');
    b.type='button'; b.className='print-hot'; b.ariaLabel=b.title=label;
    position(b,box); b.onclick=action; plane.append(b);
    return b;
  }
  function go(next,animate=false) {
    if(step==='latched'&&next!=='latched')player.stop();
    step=next; render(animate);
    plane.querySelector('button')?.focus({preventScroll:true});
  }
  function point(e) {
    const r=room.getBoundingClientRect();
    return [(e.clientX-r.left)*width/r.width,(e.clientY-r.top)*height/r.height];
  }
  // A stationary pointer uses the native click. A dragged pointer owns its release.
  function drag(button, move, finish) {
    let start=null, moved=false, suppress=false;
    button.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return;
      start=point(e); moved=false; suppress=false; button.setPointerCapture(e.pointerId);
    };
    button.onpointermove=e=>{
      if(!start || !e.isPrimary) return;
      const now=point(e);
      if(Math.hypot(now[0]-start[0],now[1]-start[1])>7) moved=true;
      if(moved) move(now,start);
    };
    const release=(e,cancel)=>{
      if(!start || !e.isPrimary) return;
      const origin=start; start=null;
      if(moved || cancel){suppress=true; finish(point(e),origin,cancel);}
    };
    button.onkeydown=e=>{
      if(e.key==='Escape'&&start){
        e.preventDefault();
        const origin=start;
        start=null;suppress=true;
        finish(origin,origin,true);
      }
    };
    button.onpointerup=e=>release(e,false);
    button.onpointercancel=e=>release(e,true);
    button.onlostpointercapture=e=>release(e,true);
    button.addEventListener('click',e=>{
      if(suppress && e.detail){e.stopImmediatePropagation();suppress=false;}
    },true);
  }

  function render(animate=false) {
    plane.replaceChildren();
    room.dataset.printStep=step;
    hint.hidden=false;
    if(step==='loading'){
      picture(layout.overview.background,[0,0,width,height]);
      hint.hidden=true;
      return;
    }
    if(step==='revisit-tray'){
      hint.textContent='받침대의 특별호를 눌러 다시 펼쳐 보세요.';
      showDelivery(plane,paperColor,{picked:false,reduced,acquire:()=>go('picked'),revisit:true});
      return;
    }
    if(step==='tray'||step==='picked'){
      const picked=step==='picked';
      if(returnToArchive)prepareIssue(draft.publication);
      hint.hidden=picked;
      hint.textContent=picked?'':'받침대에 놓인 종이를 눌러 들어 올리세요.';
      liftDelivery=showDelivery(plane,paperColor,{picked,acquire:()=>finishPress('pickup'),reduced,animate});
      if(picked&&returnToArchive)viewIssue(false);
      return;
    }
    if(step==='publication'){
      picture(layout.board.background,[0,0,width,height]);
      hint.hidden=true;
      function apply(patch){
        const revision=draft.revision;
        Object.assign(draft,patch,{revision:revision+1});
        if(patch.design)player.prepare(selectedDesign(patch.design)?.paper);
        commit(revision,patch);
      }
      function navigate(phase){
        apply({phase});
        render();
        plane.querySelector('[data-entry-focus]')?.focus({preventScroll:true});
      }
      if(['design','typeset-prep'].includes(draft.phase)){
        player.prepare(selectedDesign(draft.design)?.paper);
        showDesignDesk(plane,issue,draft,apply,navigate,cue,reduced,approve);
      }else{
        showRegistration(plane,issue,draft,commit,cue,()=>navigate('design'));
      }
      return;
    }
    if(step==='approved-overview'||step==='revisit-overview'){
      picture(layout.overview.background,[0,0,width,height]);
      const workpaper=document.createElement('span');
      workpaper.className='approved-workpaper';
      position(workpaper,layout.overview.bundle.box);
      plane.append(workpaper);
      hot('인쇄기 확대',[820,130,760,620],()=>go(revisitId?'revisit-tray':'paper')).classList.add('press-ready-target');
      hint.textContent='오른쪽 인쇄기를 누르세요.';
      return;
    }
    const overview=step==='desk'||step==='machine';
    const board=step==='lift'||step==='carry';
    const scene=overview?layout.overview:board?layout.board:layout.press;
    picture(overview||board ? scene.background : operatorBackground,[0,0,width,height]);
    if(overview||board){
      if(step!=='machine'){
        const shadow=picture(layout.shadows.bundle,scene.contactShadowBox);
        const packet=packetLayer(issue,scene.bundle);
        plane.append(packet);
        if(step==='carry'){
          packet.style.translate='0 -55px'; shadow.style.opacity='.18';
          if(!reduced()) packet.animate([{translate:'0 0'},{translate:'0 -55px'}],{duration:350});
        }
      }
      if(step==='desk'){
        hint.textContent='왼쪽 조판대의 원고 묶음을 살펴보세요.';
        hot('조판대 확대',[265,315,510,310],()=>go('lift'));
      }else if(step==='lift'){
        hint.textContent='묶음의 표지를 눌러 원고를 들어 올리세요.';
        hot('원고 묶음 들기',scene.bundle.box,()=>{cue('assignmentSlide');go('carry');});
      }else if(step==='carry'){
        if(publicationScope){
          hint.textContent='원고 묶음을 열어 특별호 제목을 고르세요.';
          hot('원고 묶음 열기',[690,201,300,355],openPublication);
          return;
        }
        hint.textContent='든 원고를 눌러 인쇄기 쪽으로 이동하세요.';
        hot('원고를 들고 전경으로',[690,201,300,355],()=>go('machine'));
      }else{
        hint.textContent='오른쪽 인쇄기를 눌러 종이를 준비하세요.';
        hot('인쇄기 확대',[820,130,760,620],()=>go('paper'));
      }
      return;
    }

    const {lever,paper}=layout.press;
    const [cx,cy]=operatorPivot;
    const [ax,ay]=lever.pivotInSprite.map(n=>n*leverScale);
    picture(layout.shadows.lever,[cx-50,cy-60,92,102]);
    const arm=picture(lever.asset,[cx-ax,cy-ay,lever.box[2]*leverScale,lever.box[3]*leverScale]);
    arm.style.transformOrigin=ax+'px '+ay+'px';
    const turn=degrees=>{arm.style.rotate=(leverRestAngle+degrees)+'deg';};
    turn(0);
    const cap=picture(operatorBackground,[0,0,width,height]);
    cap.style.clipPath='ellipse(60px 62px at 1515px 526px)';
    const sheet=paper.paperVariants[paperColor].asset;
    function surface(asset, shadow=false) {
      const holder=document.createElement('div');
      holder.className='print-sheet-plane';
      picture(asset,shadow?[-24,15,660,842]:[-12,-12,618,864],holder);
      plane.append(holder);
      return holder;
    }
    for(const y of [7,4,2]){
      surface(sheet).style.transform=project(offset(stackQuad,0,y));
    }
    const contact=surface(layout.shadows.paper,true);
    const top=surface(sheet);
    top.classList.add('press-moving-paper');
    function place(quad,lift=0){
      top.classList.toggle('lifted-edge',lift>0&&!reduced());
      contact.style.transform=project(offset(quad,3+lift*.3,3+lift*.35));
      contact.style.opacity=lift?'.85':'.62';
      const corners=offset(quad,0,-lift);
      if(lift&&!reduced()){corners[0][1]-=lift*.45;corners[1][1]+=lift*.2;}
      top.style.transform=project(corners);
    }
    const mounted=step!=='paper';
    place(mounted?mountedQuad:stackQuad);
    if(mounted){
      // The two brass guides in the approved plate overlap the top edge of the sheet.
      for(const polygon of ['709px 392px,768px 392px,768px 410px,710px 410px','1104px 391px,1168px 391px,1168px 409px,1104px 409px']){
        const guide=picture(operatorBackground,[0,0,width,height]);
        guide.style.clipPath='polygon('+polygon+')';
      }
    }
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,reduced()?0:ms));
    if(step==='paper'){
      function moveTo(quad,lift,duration=0){
        const from=top.style.transform,shadowFrom=contact.style.transform;
        for(const layer of [top,contact])for(const motion of layer.getAnimations())motion.cancel();
        place(quad,lift);
        if(!duration||reduced())return Promise.resolve();
        const timing={duration,easing:'cubic-bezier(.19,.72,.28,1)'};
        contact.animate([{transform:shadowFrom},{transform:contact.style.transform}],timing);
        return top.animate([{transform:from},{transform:top.style.transform}],timing).finished.catch(()=>{});
      }
      const mount=()=>{
        if(operating)return;
        target.hidden=true;pick.disabled=true;
        operate('mount',moveTo(mountedQuad,0,240));
      };
      const pick=hot('종이 한 장 들기',[88,462,425,277],()=>{
        selected=true;cue('editorialPage');moveTo(stackQuad,12,120);
        target.hidden=false;target.focus({preventScroll:true});
        hint.textContent='가운데 금속 장착부를 눌러 종이를 고정하세요.';
      });
      const target=hot('종이 장착',feedArea,mount);
      target.hidden=true;
      target.classList.add('print-target','press-feed-target');
      const instruction=paper.paperVariants[paperColor].label+' 종이 한 장을 왼쪽 급지 선반에서 가운데 장착부로 옮기세요.';
      hint.textContent=instruction;
      function putBack(){
        selected=false;target.hidden=true;moveTo(stackQuad,0,160);hint.textContent=instruction;
      }
      drag(pick,([x,y],[sx,sy])=>{
        if(!selected)cue('editorialPage');
        selected=true;target.hidden=false;
        moveTo(offset(stackQuad,x-sx,y-sy),12);
      },([x,y],_,cancel)=>{
        const [a,b,w,h]=feedArea;
        if(!cancel&&x>=a&&x<=a+w&&y>=b&&y<=b+h){mount();return;}
        putBack();
      });
      target.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();putBack();pick.focus();}};
    }else if(step==='lever'){
      hint.textContent='종이가 고정됐습니다. 오른쪽 레버를 시계 방향으로 당기거나 손잡이를 누르세요.';
      const limit=lever.previewTurnDegrees;
      const latch=()=>{
        if(operating)return;
        handle.disabled=true;
        arm.style.transition=reduced()?'none':'rotate 230ms cubic-bezier(.28,.65,.55,1)';
        turn(limit);
        operate('start',wait(230));
      };
      const handle=hot('레버 당기기',[1380,158,170,212],()=>{cue('pressHinge');latch();});
      const angle=([x,y])=>Math.atan2(y-cy,x-cx)*180/Math.PI;
      const travel=(p,s)=>Math.min(limit,Math.max(0,(angle(p)-angle(s)+540)%360-180));
      let pulling=false;
      drag(handle,(p,s)=>{
        if(operating)return;
        if(!pulling){cue('pressHinge');pulling=true;}
        arm.style.transition=reduced()?'none':'rotate 65ms ease-out';
        const degrees=travel(p,s);
        turn(degrees);
        if(degrees>=limit-.5)latch();
      },(p,s,cancel)=>{
        if(operating)return;
        pulling=false;
        if(!cancel&&travel(p,s)>=limit-.5){latch();return;}
        arm.style.transition=reduced()?'none':'rotate 180ms ease-out';
        turn(0);
      });
    }else{
      turn(lever.previewTurnDegrees);
      hint.textContent='레버가 체결되었습니다. 인쇄가 시작됩니다.';
    }
  }
  render();
  if(publicationScope){
    storeReady=openDraft(issue,publicationScope).then(async connection=>{
      if(!active){connection.close();return;}
      store=connection;
      store.onPublicationChange(async()=>{
        if(!active)return;
        try{
          const latest=await store.read();
          if(active&&latest?.phase==='approved'&&latest.revision>(draft?.revision??-1))restoreDraft(latest,true);
        }catch(e){storageError(e);}
      });
      const saved=await store.read();
      if(!active)return;
      if(saved||revisitId)restoreDraft(saved);
      else if(step==='loading')go('desk');
      else if(startAtTitles){draft=await store.begin();if(active)go('publication');}
    }).catch(storageError);
  }
  const release=()=>{active=false;player.dispose();observer.disconnect();pending.finally(()=>store?.close());};
  release.syncMedia=player.sync;
  return release;
}

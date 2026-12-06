import { task } from './tarantella-text.js';
import { editorialArt } from './editorial-view.js';

const {instruction,proof,options}=task;
export function experimentState(raw) {
  const choice=options.find(o=>o.option===raw?.option);
  const status=['instruction','work','complete'].includes(raw?.status) ? raw.status : 'inbox';
  if(status==='complete' && !choice) return {status:'work',option:null,deliveryMethod:null};
  return {status,option:status==='inbox'?null:choice?.option??null,
    deliveryMethod:status==='complete'?choice.deliveryMethod:null};
}
const slip = '<button class="task-slip" type="button"><span lang="en">EDITORIAL TASK 01</span>업무 지시서</button>';
function papers() {
  return '<section class="experiment-papers" aria-label="타란텔라 편집 실험">'+
  '<article class="task-proof"><header><span lang="zh-Hant">'+proof.masthead+'</span><small>'+proof.label+'</small></header>'+
  '<div class="proof-title"><h2 lang="zh-Hant">'+proof.workTitleZh+'</h2><p>'+proof.workTitleKo+'</p></div>'+
  '<div class="proof-setting" aria-live="polite"><p></p><small></small></div>'+
  '<footer>'+proof.credit.replace('新青年','<span lang="zh-Hant">新青年</span>')+'</footer>'+
  '<button type="button" class="proof-confirm" hidden>'+proof.confirmLabel+'</button></article>'+
  options.map(o=>'<button type="button" class="task-option" data-option="'+o.option+
    '"><span class="option-letter" aria-hidden="true">'+o.option+'</span><span><small>편집안 '+o.option+'</small><strong>'+o.label+'</strong></span></button>').join('')+slip+'</section>';
}
function instructionPage() {
  return '<div class="task-overlay commission-overlay"><div class="commission-dimmer"></div>'+
    '<article class="commission-page task-instruction" role="dialog" aria-modal="true" aria-labelledby="task-title"><div class="commission-copy">'+
    '<header><span lang="zh-Hant">新青年 編輯部</span><small lang="en"> / EDITORIAL TASK 01</small></header>'+
    '<h2 id="task-title">'+instruction.title+'</h2><div class="commission-body">'+instruction.paragraphs.map(p=>'<p>'+p+'</p>').join('')+
    '</div><footer><span lang="zh-Hant">'+instruction.signature+'</span></footer><button type="button" aria-label="업무 지시서 닫기">×</button></div></article></div>';
}

export function editorialExperiment({delivery,clock,lock,phase,focus,cue,reduced,progress,save}) {
  let desk,inbox,mail,bundle,work;
  const find=s=>desk.querySelector(s);
  const stablePhase=()=>({inbox:'tarantella-ready',instruction:'tarantella-instruction',work:'tarantella-work',complete:delivery.stablePhase()})[progress().status];
  const animate=(node,frames,ms)=>clock.play(node.animate(frames,{duration:reduced()?Math.max(1,ms*.16):ms,easing:'ease-in-out',fill:'both'}));
  const setState=(status,option=progress().option)=>save(experimentState({status,option}));
  function renderChoice() {
    const selected=options.find(o=>o.option===progress().option);
    const copy=find('.proof-setting p'), foot=find('.proof-setting small');
    if(selected){
      const line=selected.proofCopy, prefix='노라는 ', suffix=' 추려 한다.';
      const mark=document.createElement('mark');mark.textContent=line.slice(prefix.length,-suffix.length);
      copy.replaceChildren(prefix,mark,suffix);
    }else copy.textContent=proof.initialCopy;
    foot.textContent=selected?.note??'';foot.hidden=!foot.textContent;
    find('.proof-confirm').hidden=!selected;
    work.querySelectorAll('[data-option]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.option===selected?.option)));
  }
  function choose(node) {
    if(progress().status!=='work' || work.inert)return;
    setState('work',node.dataset.option);renderChoice();cue('paperAlign');
    for(const n of [node,find('.proof-setting')])n.getAnimations().forEach(a=>a.cancel());
    clock.play(node.animate([{transform:'translateY(0)'},{transform:'translateY(-4%)',offset:.45},{transform:'translateY(0)'}],{duration:reduced()?1:300}));
    for(const n of work.querySelectorAll('.proof-setting mark,.proof-setting small:not([hidden])'))
      clock.play(n.animate([{backgroundColor:'#d8b576bf'},{backgroundColor:'transparent'}],{duration:reduced()?1:650}));
  }
  function mountPapers() {
    desk.insertAdjacentHTML('beforeend',papers());work=find('.experiment-papers');
    work.querySelectorAll('[data-option]').forEach(n=>{n.onclick=()=>choose(n);});
    find('.proof-confirm').onclick=finish;
    find('.task-slip').onclick=()=>{setState('instruction');showInstruction();};
    renderChoice();
  }
  function showInstruction() {
    desk.insertAdjacentHTML('beforeend',instructionPage());bundle.inert=true;work.inert=true;
    const dialog=find('.task-overlay');
    dialog.querySelector('button').onclick=()=>{
      setState('work');dialog.remove();work.inert=false;bundle.inert=false;
      phase(stablePhase());focus(progress().option?'.task-option[aria-pressed=true]':'.task-option');
    };
    phase(stablePhase());focus('.task-overlay button');
  }
  function clearInbox() {
    inbox.hidden=true;desk.dataset.assignment='experiment';
    mail.hidden=true;
  }
  function shell() {
    const n=document.createElement('div');n.className='task-shell';
    n.innerHTML=['lining','flap-inner','pocket','flap','seal'].map(part=>'<img data-part="'+part+'" src="'+editorialArt+'assignment/'+part+'.png" alt="">').join('');
    desk.append(n);return n;
  }
  function openFlap(n,reverse=false) {
    const frames=[
      ['seal',[{opacity:1},{opacity:0,offset:.25},{opacity:0}]],
      ['flap',[{transform:'scaleY(1)'},{transform:'scaleY(0)',offset:.62},{transform:'scaleY(0)'}]],
      ['flap-inner',[{transform:'scaleY(0)'},{transform:'scaleY(0)',offset:.6},{transform:'scaleY(-.92)'}]]];
    return Promise.all(frames.map(([part,poses])=>{
      const node=n.querySelector('[data-part="'+part+'"]');
      return clock.play(node.animate(poses,{duration:reduced()?55:350,fill:'both',direction:reverse?'reverse':'normal'}));
    }));
  }
  // Translate the centre of one paper to another, preserving the desk's scaled coordinate system.
  function folded(from,to,scale,rotation=0) {
    const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
    return 'translate('+(b.left+b.width/2-a.left-a.width/2)+'px,'+(b.top+b.height/2-a.top-a.height/2)+'px) rotate('+rotation+'deg) scale('+scale+')';
  }
  async function open() {
    if(progress().status!=='inbox' || inbox.hidden)return;
    lock(true);phase('tarantella-opening');inbox.hidden=true;desk.dataset.assignment='experiment';
    const n=shell(), from=folded(n,mail,.83,88);mail.hidden=true;
    try {
      cue('assignmentSlide');await animate(n,[{transform:from},{transform:'none'}],350);
      cue('assignmentSeal');await openFlap(n);
      mountPapers();work.inert=true;cue('editorialPage');
      await Promise.all([...work.children].map(p=>animate(p,[{transform:folded(p,n,.24),opacity:0},{transform:'none',opacity:1}],500)));
      n.remove();[...work.children].forEach(p=>p.getAnimations().forEach(a=>a.cancel()));
      setState('instruction');showInstruction();
      const sheet=find('.task-instruction');
      await animate(sheet,[{transform:folded(sheet,find('.task-slip'),.24)},{transform:'none'}],300);
    }finally{lock(false);focus('.task-overlay button');}
  }
  async function finish() {
    if(progress().status!=='work' || !progress().option)return;
    lock(true);setState('complete');phase('tarantella-collecting');work.inert=true;
    const n=shell();n.dataset.collecting='true';
    try {
      cue('editorialPage');
      await Promise.all([...work.children].map(p=>animate(p,[{transform:'none',opacity:1},{transform:folded(p,n,.23),opacity:0}],450)));
      work.remove();work=null;await openFlap(n,true);
      cue('assignmentSlide');await animate(n,[{transform:'none'},{transform:'translateX(-390%) rotate(-6deg)'}],500);
    }finally{n.remove();delivery.bind(desk);lock(false);focus('.manuscript-bell');}
  }
  function bind(surface,target,envelope,stored) {
    desk=surface;inbox=target;mail=envelope;bundle=stored;work=null;
    inbox.onclick=open;
    if(progress().status!=='inbox'){
      clearInbox();
      if(progress().status==='complete')delivery.bind(desk);
      else mountPapers();
      if(progress().status==='instruction')showInstruction();
    }
    phase(stablePhase());
  }
  function review(active) {
    inbox.hidden=active || progress().status!=='inbox';
    if(work)work.hidden=active;
    if(progress().status==='complete')delivery.review(active);
  }
  return {bind,review,stablePhase};
}

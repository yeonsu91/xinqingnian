import { mountPrintingFlow, overviewURL } from './printing-flow.js';
import { readAcquiredPublication } from './printing-titles.js';
import { writeSave } from './save.js';
import { backIcon } from './investigation-icons.js';

// Both swinging leaves sample the actual facade at its current daylight and scale.
export function openDoor(door, scene, clock, duration) {
  const source = scene.querySelector('.archive-lighting [data-active]');
  if (!source) return clock.wait(duration);
  const room = scene.getBoundingClientRect();
  const box = door.getBoundingClientRect();
  const width = box.width / 2;
  const opening = document.createElement('span');
  opening.className = 'print-doorway';
  opening.ariaHidden = 'true';
  door.append(opening);
  const leaves = [-1,1].map((side,index)=>{
    const leaf = document.createElement('i');
    leaf.style.backgroundImage = 'url("' + source.currentSrc + '")';
    leaf.style.backgroundSize = (100 * room.width / width) + '% ' + (100 * room.height / box.height) + '%';
    leaf.style.backgroundPosition = (100 * (box.left - room.left + width * index) / (room.width - width)) + '% '
      + (100 * (box.top - room.top) / (room.height - box.height)) + '%';
    opening.append(leaf);
    const final = 'rotateY(' + (-side * 78) + 'deg)';
    leaf.style.transform = final;
    return clock.play(leaf.animate([{transform:'rotateY(0deg)'},{transform:final}],
      {duration,easing:'cubic-bezier(.35,0,.55,1)'}));
  });
  return Promise.all(leaves);
}

export function printingHouse({state,stage,scene,clock,sound,settings,reduced,setScreen,lock,write,say,
  collectedIssue,paintArchive,returnToArchive,fade}) {
  let releaseFlow;
  const doorSelector = '[data-door="04"]';
  const cue = name => sound.effect(name,()=>!settings.open);
  const focus = selector => { if (!settings.open) scene.querySelector(selector)?.focus({preventScroll:true}); };
  function fallback(message) {
    state.screen = 'archive';
    write();
    paintArchive();
    sound.mix(.55,0);
    if (message) {
      const note = document.createElement('p');
      note.className = 'archive-note';
      note.textContent = message;
      scene.append(note);
      say(message);
    }
  }

  async function enter(restore = false) {
    if (stage.dataset.busy === 'true' || (!restore && stage.dataset.screen !== 'archive')) return;
    const issue = state.archiveReturn && collectedIssue();
    if (!issue) {
      if (restore) fallback();
      else paintArchive();
      return;
    }
    lock(true);
    const short = reduced();
    const image = new Image();
    image.className = 'plate';
    image.alt = '창가 조판대와 오른쪽의 주철 활판 인쇄기';
    image.draggable = false;
    image.src = overviewURL;
    const decoded = image.decode().then(()=>true,()=>false);
    try {
      if (!restore) {
        sound.mix(0,0);
        cue('creak');
        if(!state.printingPublicationId) await openDoor(scene.querySelector(doorSelector),scene,clock,short ? 90 : 500);
        cue('detent');
        await clock.wait(short ? 30 : 180);
        cue('editorialPage');
        await fade(0,1,short ? 80 : 420);
      }
      if (!await decoded) {
        fallback('인쇄소 전경을 불러오지 못했습니다. 04번 문을 다시 눌러 주세요.');
        if (!restore) await fade(1,0,120);
        return;
      }
      const room = document.createElement('section');
      room.className = 'printing-room';
      room.tabIndex = -1;
      room.ariaLabel = '04 인쇄소';

      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'settings-button editorial-back';
      back.dataset.printBack = '';
      back.ariaLabel = back.title = '기록관으로 돌아가기';
      back.innerHTML = backIcon;
      state.screen = 'printing';
      if (!restore && write() === false) return;
      releaseFlow?.();
      scene.replaceChildren(room,back);
      releaseFlow=mountPrintingFlow(room,issue,{cue,reduced,publicationScope:'game',revisitId:state.printingPublicationId,returnToArchive:leave,volume:()=>state.settings.effects/100,paused:()=>settings.open});
      setScreen('printing');
      sound.mix(.32,.17);
      if (!restore) {
        await fade(1,0,short ? 120 : 900);
        const packet = room.querySelector('.r04-packet-art');
        if (!short && packet) await clock.play(packet.animate([
          {filter:'brightness(1)'},{filter:'brightness(1.13)',offset:.52},{filter:'brightness(1)'}
        ],{duration:800,easing:'ease-in-out'}));
      }
    } finally {
      lock(false);
      focus(stage.dataset.screen === 'printing' ? '.printing-room' : doorSelector);
    }
  }

  async function leave(publicationId) {
    if (stage.dataset.screen !== 'printing' || stage.dataset.busy === 'true') return;
    lock(true);
    let completed = false;
    try {
      if (publicationId && !state.printingPublicationId) {
        const acquired = await readAcquiredPublication(collectedIssue(),publicationId);
        if (!acquired) throw Error('소장한 특별호를 확인할 수 없습니다.');
        completed = true;
      }
      const leaf = scene.querySelector('.issue-leaf');
      if (leaf && publicationId && !reduced()) {
        await clock.play(leaf.animate([{transform:'translateY(0)'},{transform:'translateY(12%)',opacity:0}],
          {duration:430,easing:'ease-in',fill:'forwards'}));
      }
      cue('shut');
      const returned = await returnToArchive({room:'04',completed,commitReturn(transition){
        const next = {...state,screen:'archive'};
        if (completed) {
          next.archiveReturn = transition ? '04' : state.archiveReturn;
          next.printingPublicationId = publicationId;
        }
        if (writeSave(next,completed) === false) return false;
        Object.assign(state,next);
        return true;
      }});
      if (!returned) throw Error('복귀 기록을 저장하지 못했습니다. 다시 눌러 주세요.');
      releaseFlow?.();
      releaseFlow=null;
    } catch (error) {
      scene.querySelector('.issue-leaf')?.getAnimations().forEach(animation=>animation.cancel());
      const hint=scene.querySelector('.print-hint');
      if (hint) { hint.hidden=false; hint.textContent=error.message; }
      sound.mix(.32,.17);
      say(error.message);
    } finally {
      lock(false);
      if(stage.dataset.screen==='archive')focus(completed?'[data-door="05"]':doorSelector);
    }
  }

  async function selectExhibition() {
    if (stage.dataset.screen!=='archive' || stage.dataset.busy==='true') return;
    lock(true);
    let detail;
    try {
      detail = await readExhibitionHandoff(state,collectedIssue());
      if (!detail) throw Error('전시관에 가져갈 특별호를 확인할 수 없습니다.');
    } catch {
      showNotice('특별호를 불러오지 못했습니다. 05번 문을 다시 눌러 주세요.');
      return;
    } finally { lock(false); }
    const requested = new CustomEvent('room05-entry-request',{bubbles:true,cancelable:true,detail});
    if (stage.dispatchEvent(requested)) {
      showNotice('전시관 입장을 준비 중입니다. 소장한 특별호는 인쇄소에서 다시 펼쳐 볼 수 있습니다.');
    }
  }
  function showNotice(message) {
    let note = scene.querySelector('.archive-note');
    if (!note) {
      note=document.createElement('p'); note.className='archive-note'; scene.append(note);
    }
    note.textContent=message; say(message);
  }
  return {enter,leave,selectExhibition,syncMedia:()=>releaseFlow?.syncMedia()};
}

export async function readExhibitionHandoff(state,issue) {
  if (!['04','05'].includes(state.archiveReturn)) return null;
  const record = await readAcquiredPublication(issue,state.printingPublicationId);
  return record && {...record,room05Unlocked:true};
}

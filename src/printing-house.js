import { mountPrintingFlow, overviewURL } from './printing-flow.js';
import { backIcon } from './investigation-icons.js';



// Both swinging leaves sample the actual facade at its current daylight and scale.
function openDoor(door, scene, clock, duration) {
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
        await openDoor(scene.querySelector(doorSelector),scene,clock,short ? 90 : 500);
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
      releaseFlow=mountPrintingFlow(room,issue,{cue,reduced,publicationScope:'game',returnToArchive:leave,volume:()=>state.settings.effects/100,paused:()=>settings.open});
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

  async function leave() {
    if (stage.dataset.screen !== 'printing' || stage.dataset.busy === 'true') return;
    lock(true);
    try {
      state.screen = 'archive';
      if (write() === false) return;
      releaseFlow?.();
      releaseFlow=null;
      cue('shut');
      await returnToArchive({room:'04'});
    } finally {
      lock(false);
      focus(doorSelector);
    }
  }
  return {enter,leave,syncMedia:()=>releaseFlow?.syncMedia()};
}

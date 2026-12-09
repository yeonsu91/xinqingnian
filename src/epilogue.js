import {chapterFrames,finalQuestion} from './epilogue-state.js';
import {artFiles,doors,preload} from './art.js';
import {warmArchiveLight} from './archive-lighting.js';
import {shiftArchiveLight} from './archive-return.js';

const film='/xinqingnian/assets/epilogue/ny-1915.mp4';
const still='/xinqingnian/assets/epilogue/last-frame.png';
export function epiloguePlayer({state,scene,settings,clock,sound,write,paintArchive,setScreen,lock,fade,reduced}){
  const report=()=>state.room02.puzzle.final.report;
  const record=()=>report()?.epilogue;
  let video=null,pausedByGame=false,ready=false;
  const button=()=>scene.querySelector('.ep-action');
  const short=ms=>reduced()?Math.min(ms,130):ms;
  function blocked(label){
    const b=button();if(!b)return;
    b.textContent=label;b.hidden=false;
    if(!settings.open)b.focus({preventScroll:true});
  }
  async function play(){
    const current=video;
    if(!current||!ready||record()?.phase!=='playing'||settings.open||document.hidden)return;
    try{
      await current.play();
      if(video===current)button().hidden=true;
    }catch(error){
      if(video!==current||error.name==='AbortError')return;
      blocked(error.name==='NotAllowedError'?'에필로그 재생':'영상 다시 불러오기');
    }
  }
  function release(){
    if(!video)return;
    const old=video;video=null;old.pause();old.removeAttribute('src');old.load();
    pausedByGame=false;ready=false;
  }
  function drawQuestion(){
    release();
    scene.innerHTML='<section class="ep-screen" aria-label="에필로그의 마지막 질문"><img class="ep-still" src="'+still+'" alt="'+finalQuestion+'"><button type="button" class="ep-action ep-return" hidden>기록관으로 돌아가기</button></section>';
    const b=button();
    b.onclick=()=>{if(record()?.phase==='question')leave(false);};
    clock.after(500,()=>{
      if(!b.isConnected||record()?.phase!=='question')return;
      b.hidden=false;
      if(!settings.open)b.focus({preventScroll:true});
    });
  }
  function checkpoint(){
    if(!video||record()?.phase!=='playing'||video.seeking)return;
    const chapter=chapterFrames.findLastIndex(frame=>video.currentTime>=frame/24);
    if(chapter>record().chapter){record().chapter=chapter;write();}
  }
  function drawFilm(){
    release();
    scene.innerHTML='<section class="ep-screen" aria-label="에필로그"><video playsinline preload="auto" disablepictureinpicture aria-label="기록 수사실 에필로그"></video><button type="button" class="ep-action" hidden>에필로그 재생</button></section>';
    preload(still);
    const current=scene.querySelector('video');video=current;current.volume=state.settings.music/100;
    const b=button();
    b.onclick=()=>{if(current.error||current.readyState===0)current.load();else play();};
    current.onloadedmetadata=()=>{
      if(video!==current)return;
      if(!Number.isFinite(current.duration)||Math.abs(current.duration-15)>.08){blocked('영상 다시 불러오기');b.onclick=()=>drawFilm();return;}
      const target=chapterFrames[record().chapter]/24;
      if(target>0){current.onseeked=()=>{current.onseeked=null;ready=true;play();};current.currentTime=target;}else {ready=true;play();}
    };
    current.ontimeupdate=checkpoint;
    current.onerror=()=>{if(video===current)blocked('영상 다시 불러오기');};
    current.onended=()=>{
      if(video!==current||record().phase!=='playing'||Math.abs(current.currentTime-15)>.08)return;
      record().phase='question';record().chapter=5;
      if(write()===false)return;
      drawQuestion();
    };
    current.src=film;
  }
  function suspend(){
    if(!video)return;
    checkpoint();pausedByGame=!video.paused||pausedByGame;video.pause();
  }
  function resumeMedia(){
    if(!video||document.hidden||settings.open)return;
    if(pausedByGame||button()?.hidden){pausedByGame=false;play();}
  }
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():resumeMedia());
  window.addEventListener('pagehide',checkpoint);
  async function start(revisit){
    if(!report()||report().phase!=='approved'||(revisit?record()?.phase!=='done':!!record()))return;
    if(!revisit)await clock.wait(short(650));
    sound.mix(0,0);
    await fade(0,1,short(revisit?360:900));
    report().epilogue={phase:'playing',chapter:0,revisit};
    state.room02.panel=null;state.room02.phone=null;state.screen='epilogue';
    if(write()===false)return;
    setScreen('epilogue');drawFilm();await fade(1,0,short(240));
  }
  async function leave(restoring){
    const e=record();
    if(!e||!['returning','revealed','question'].includes(e.phase))return;
    if(!restoring){e.phase='returning';if(write()===false)return;}
    lock(true);
    try{
      await Promise.all([
        preload(artFiles.archive,artFiles.cutaway,artFiles.roomTwoCutaway,...doors.map(d=>d.light).filter(Boolean)),
        warmArchiveLight('morning'),
      ]);
      await fade(0,1,short(280));paintArchive();await fade(1,0,short(320));
      if(!e.revisit){
        const door=scene.querySelector('[data-door="02"]');
        if(e.phase==='returning'){
          const opening=door.querySelector('.cutaway');
          const duration=short(1400);
          await Promise.all([
            clock.play(opening.animate([{opacity:0},{opacity:1}],{duration,fill:'forwards'})),
            !state.archiveReturn && shiftArchiveLight(scene,clock,'morning',duration),
          ]);
          e.phase='revealed';if(write()===false)return;
          paintArchive();
        }
        const light=scene.querySelector('[data-door="03"] .door-light');
        if(light) await clock.play(light.animate([{opacity:0},{opacity:.88}],{duration:short(800),fill:'forwards'}));
      }
      e.phase='done';e.revisit=false;state.screen='archive';
      Object.assign(state.room02,{view:'room',panel:null,phone:null});
      if(write()===false)return;
      paintArchive();sound.mix(.55,0);
    }finally{lock(false);}
    if(!settings.open)scene.querySelector('[data-door="02"]')?.focus({preventScroll:true});
  }
  function restore(){
    setScreen('epilogue');sound.mix(0,0);
    const phase=record()?.phase;
    if(phase==='question')drawQuestion();
    else if(phase==='playing')drawFilm();
    else if(phase==='returning'||phase==='revealed')leave(true);
  }
  return {afterSeal:()=>start(false),startReplay:()=>start(true),restore,suspend,resumeMedia,
    syncVolume:()=>{if(video)video.volume=state.settings.music/100;}};
}

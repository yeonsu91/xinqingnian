// All three clips use the approved 1920 × 1080 camera and share the delivery tray.
const root='/xinqingnian/assets/art/room04/print-run/';
const trayPatch=[722,947,590,133];
const sheetLayer=[722,965,590,211];
const hitBounds=[747,965,536,115];

function box(node,[x,y,w,h]){
  Object.assign(node.style,{left:(100*x/1920)+'%',top:(100*y/1080)+'%',
    width:(100*w/1920)+'%',height:(100*h/1080)+'%'});
}

export function showDelivery(plane,paper,{picked,acquire,reduced,animate=false,revisit=false}){
  const still=new Image(),tray=new Image(),sheet=new Image();
  still.alt=tray.alt=sheet.alt='';
  still.src=root+paper+'-end.webp';tray.src=root+'empty-tray.webp';sheet.src=root+paper+'-lift.webp';
  box(still,[0,0,1920,1080]);box(tray,trayPatch);box(sheet,sheetLayer);
  sheet.className='press-lifted-sheet';
  plane.append(still);
  function lift(withMotion){
    plane.querySelector('.press-take')?.remove();
    plane.append(tray,sheet);
    if(withMotion&&!reduced())sheet.animate([{transform:'translateY(0)'},{transform:'translateY(-28%)'}],{duration:350,easing:'ease-out'});
  }
  if(picked){lift(animate);return lift;}
  const take=document.createElement('button');
  take.type='button';take.className='press-take';take.ariaLabel=revisit?'소장한 특별호 펼치기':'받침대에서 특별호 들기';
  box(take,hitBounds);
  take.onclick=async()=>{
    if(take.disabled)return;
    take.disabled=true;
    try{
      // The empty tray and single movable sheet must be ready for the same paint.
      await Promise.all([tray.decode(),sheet.decode()]);
      if(take.isConnected)await acquire();
    }catch(error){
      if(take.isConnected)plane.parentNode.querySelector('.print-hint').textContent=error.message==='issue-unavailable'?'특별호 자료를 불러오지 못했습니다. 받침대의 종이를 다시 눌러 주세요.':'종이를 들지 못했습니다. 받침대의 종이를 다시 눌러 주세요.';
    }finally{take.disabled=false;}
  };
  plane.append(take);
  return lift;
}

export function printingVideo({volume,paused}){
  let video=null,paper=null,session=null,timer;
  function stop(){
    const old=video;
    clearTimeout(timer);session=null;video=null;paper=null;
    if(!old)return;
    old.onended=old.onerror=old.ontimeupdate=old.onplaying=null;
    old.pause();old.remove();old.removeAttribute('src');old.load();
  }
  function prepare(choice){
    if(!choice||paper===choice)return;
    stop();paper=choice;video=document.createElement('video');
    video.playsInline=true;video.preload='auto';video.disablePictureInPicture=true;
    video.className='press-run-video';
    video.src=root+choice+'.mp4';
    video.load();
    const still=new Image();still.src=root+choice+'-end.webp';
  }
  function suspended(){return document.hidden||paused();}
  function arm(){
    clearTimeout(timer);
    if(session&&!suspended())timer=setTimeout(()=>failed(),9000);
  }
  function end(outcome){
    if(!session)return;
    const done=session.done;
    clearTimeout(timer);session=null;video.onended=video.onerror=video.ontimeupdate=video.onplaying=null;
    done(outcome);
  }
  function failed(){
    if(!session)return;
    const {host,choice,done,attempt}=session;
    if(attempt===2){end('fallback');return;}
    stop();start(host,choice,done,2);
  }
  function sync(){
    if(!session)return;
    const el=video,run=session;
    el.volume=Math.max(0,Math.min(1,volume()));
    el.muted=el.volume===0||run.muted;
    if(suspended()){clearTimeout(timer);el.pause();return;}
    if(el.ended){end('played');return;}
    arm();
    if(el.paused)el.play().catch(e=>{
      if(session!==run||suspended()||e.name==='AbortError')return;
      if(e.name==='NotAllowedError'&&!run.muted){run.muted=true;sync();return;}
      failed();
    });
  }
  function start(host,choice,done,attempt=1){
    prepare(choice);
    host.append(video);session={host,choice,done,attempt,muted:false};
    video.onended=()=>end('played');video.onerror=failed;
    video.ontimeupdate=video.onplaying=arm;
    if(video.error)failed();else sync();
  }
  document.addEventListener('visibilitychange',sync);
  return {prepare,start,stop,sync,dispose(){document.removeEventListener('visibilitychange',sync);stop();}};
}

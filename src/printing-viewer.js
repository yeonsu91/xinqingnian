import {issueFilename,issuePNG} from './printing-issue.js';

export async function showIssueViewer({plane,pub,rendered,first,reduced,cue,leave,leaveLabel='기록관으로 돌아가기',canSave=true,action}){
  const {canvas,regions}=rendered;
  const surface=document.createElement('section');surface.className='issue-view';surface.ariaLabel=pub.title;
  const leaf=document.createElement('div');leaf.className='issue-leaf';
  const front=document.createElement('div');front.className='issue-front';
  const back=document.createElement('div');back.className='issue-back';
  back.style.backgroundImage='url("/xinqingnian/assets/art/room04/approved/paper-'+pub.design.paper+'.webp")';
  canvas.setAttribute('role','img');canvas.ariaLabel=pub.masthead+' 특별호 '+pub.title+' · '+pub.byline;
  front.append(canvas);leaf.append(back,front);surface.append(leaf);plane.append(surface);
  const button=(label,cls,fn)=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.onclick=fn;return b;
  };
  if(first&&!reduced()){
    surface.dataset.turn='lift';
    leaf.style.visibility='hidden';
    await new Promise(r=>setTimeout(r,350));
    if(!surface.isConnected)return;
    plane.querySelector('.press-lifted-sheet')?.remove();
    leaf.style.visibility='visible';surface.dataset.turn='flip';cue('editorialPage');
    const move=leaf.animate([
      {transform:'translate(45px,646px) scale(.82) rotateY(180deg)',offset:0},
      {transform:'translate(28px,390px) scale(.84) rotateY(90deg)',offset:.23},
      {transform:'translate(8px,95px) scale(.88) rotateY(0deg)',offset:.435},
      {transform:'translate(0,0) scale(1) rotateY(0deg)',offset:1}
    ],{duration:1150,easing:'linear'});
    await move.finished.catch(()=>{});
    if(!surface.isConnected)return;
    cue('paperAlign');
  }
  plane.querySelector('.press-lifted-sheet')?.remove();
  surface.dataset.turn='open';back.remove();
  let zoom=1,x=0,y=0,drag=null,moved=false,lastArticle=null,blob=null;
  const nav=document.createElement('nav');nav.ariaLabel='특별호';nav.className='issue-tabs';
  if(canSave){
    const status=document.createElement('span');status.className='issue-save-status';status.setAttribute('role','status');
    const save=button('특별호 저장','issue-tab',async()=>{
      save.disabled=true;
      try{
        blob??=await issuePNG(canvas);
        if(!surface.isConnected)return;
        const url=URL.createObjectURL(blob),a=document.createElement('a');
        a.href=url;a.download=issueFilename(pub.title);document.body.append(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),60000);
      }catch{status.textContent='이미지를 저장하지 못했습니다. 특별호 저장을 다시 눌러 주세요.';}
      finally{save.disabled=false;}
    });
    nav.append(save,status);
  }
  if(action)nav.append(action);
  nav.append(button(leaveLabel,'issue-tab',leave));
  const close=button('×','issue-unzoom',()=>reset());close.ariaLabel='전체 지면으로';surface.append(nav,close);
  const W=leaf.offsetWidth,H=leaf.offsetHeight,buttons=[];
  function draw(){
    const enlarged=zoom>1.001;
    // Leave the opposite edge reachable even when zooming a narrow portrait page.
    const limitX=(W*zoom-W)/2,limitY=(H*zoom-H)/2;
    x=Math.max(-limitX,Math.min(limitX,x));y=Math.max(-limitY,Math.min(limitY,y));
    leaf.style.transform='translate('+x+'px,'+y+'px) scale('+zoom+')';
    surface.dataset.zoomed=String(enlarged);close.hidden=!enlarged;nav.hidden=enlarged;
    for(const b of buttons)b.tabIndex=enlarged?-1:0;
  }
  function reset(){zoom=1;x=y=0;moved=false;draw();(lastArticle||buttons[0]).focus({preventScroll:true});}
  for(const [index,r] of regions.entries()){
    const b=button('','issue-article',()=>{
      if(zoom>1.001||moved)return;
      lastArticle=b;zoom=Math.max(1.75,Math.min(3.5,1/r.h));
      x=(.5-r.x-r.w/2)*W*zoom;y=(.5-r.y-r.h/2)*H*zoom;
      draw();close.focus({preventScroll:true});
    });
    b.ariaLabel=pub.articles[index].title+' 기사 확대';
    Object.assign(b.style,{left:r.x*100+'%',top:r.y*100+'%',width:r.w*100+'%',height:r.h*100+'%'});
    front.append(b);buttons.push(b);
  }
  function local(e){
    const rect=surface.getBoundingClientRect();
    return [(e.clientX-rect.left)*surface.clientWidth/rect.width-surface.clientWidth/2,
      (e.clientY-rect.top)*surface.clientHeight/rect.height-leaf.offsetTop-H/2];
  }
  surface.addEventListener('wheel',e=>{
    e.preventDefault();
    const next=Math.max(1,Math.min(5,zoom*Math.exp(-.0025*e.deltaY*(e.deltaMode===1?16:1))));
    const [mx,my]=local(e);
    x=mx-(mx-x)*next/zoom;y=my-(my-y)*next/zoom;zoom=next;draw();
    if(zoom>1.001)close.focus({preventScroll:true});
    else (lastArticle||buttons[0]).focus({preventScroll:true});
  },{passive:false});
  leaf.onpointerdown=e=>{
    moved=false;if(zoom<=1.001||!e.isPrimary||e.button!==0)return;
    e.preventDefault();close.focus({preventScroll:true});
    drag=local(e);leaf.setPointerCapture(e.pointerId);
  };
  leaf.onpointermove=e=>{
    if(!drag)return;
    const [nx,ny]=local(e);x+=nx-drag[0];y+=ny-drag[1];drag=[nx,ny];moved=true;draw();
  };
  leaf.onpointerup=leaf.onlostpointercapture=leaf.onpointercancel=()=>{drag=null;};
  surface.onkeydown=e=>{if(e.key==='Escape'&&zoom>1.001){e.preventDefault();e.stopPropagation();reset();}};
  draw();buttons[0].focus({preventScroll:true});
}

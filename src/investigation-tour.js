import { typeDialogue } from './timing.js';

const supportBriefing = '조사에 어려움이 생기면 언제든 전화기로 연락하십시오. 필요한 도움을 드리겠습니다.';
const tours={
  room:[
    [null,'기록 수사실','단서를 찾아 작품과 번역자를 대조하면 수사 보드에 기록이 모입니다. 보드를 클릭하고 분석 레버를 당겨 조사보고서를 완성하십시오.'],
    ['[data-r2="notebook"]','조사 노트','왼쪽 첫 칸을 누르면 발견한 단서와 인물, 진행 기록을 다시 읽을 수 있습니다. 옆 칸에서 획득한 도구를 선택합니다.'],
    ['[data-r2="back"]','돌아가기','화살표를 누르면 펼친 기록을 덮거나 이전 장소로 돌아갑니다.'],
    ['#open-settings','설정','톱니바퀴에서 음량과 화면 설정을 조절합니다. 이제 책상 위 미완성 연구보고서를 펼치십시오.']
  ],
  reader:[
    ['.b1-slip','기록 판독기','왼쪽에서 작품을 골라 유리에 올리십시오.'],
    ['.b1-index','게재 색인','색인을 열고 작품의 원제와 권·호가 일치하는 행을 고르십시오.'],
    ['.b1-switch','글의 형식','두 황동 버튼에서 문학 또는 비문학을 고르십시오.'],
    ['.b1-lever','판독','오른쪽 레버를 누르면 선택한 기록을 판독합니다. 판독이 끝난 장부는 수사 보드에서 분석합니다.']
  ]
};
export function showTour(room,scene,write,briefing){
  const kind=room.view,base=tours[kind];
  if(!base||room.panel||room.phone||(kind==='room'?room.reportRead:!room.puzzle.reader.started)||room.tours[kind])return;
  const hasBriefing=kind==='room'&&!!briefing;
  const steps=hasBriefing?[...base,[null,'수사관',supportBriefing]]:base;
  const root=scene.querySelector('.r2'),layer=document.createElement('section');
  layer.className='room-tour';layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');
  let index=0, cancelTyping;
  const siblings=[...root.children],hud=document.querySelector('#hud');
  const prior=[...siblings,hud].filter(Boolean).map(el=>[el,el.inert]);
  for(const [el] of prior)el.inert=true;
  function finish(){
    cancelTyping?.();
    briefing?.end();
    room.tours[kind]=true;write();layer.remove();
    for(const [el,was] of prior)el.inert=was;
    root.querySelector(kind==='room'?'[data-r2="report"]':'.b1-slip')?.focus({preventScroll:true});
  }
  function paint(){
    const [selector,title,body]=steps[index];
    const last=index===steps.length-1;
    const introducing=hasBriefing&&last;
    let revealed=!introducing;
    layer.setAttribute('aria-label',title);layer.dataset.settings=String(selector==='#open-settings');
    layer.dataset.supportIntro=String(introducing);
    layer.innerHTML='<i class="tour-focus"></i><article><h2>'+title+'</h2><p>'+(introducing?'':body)+'</p><footer><button type="button" class="tour-skip">건너뛰기</button><button type="button" class="tour-next">'+(last?'조사 시작':'다음')+'</button></footer></article>';
    const target=selector&&document.querySelector(selector),hole=layer.firstElementChild;
    if(target){const b=target.getBoundingClientRect(),r=root.getBoundingClientRect(),k=1920/r.width;
      Object.assign(hole.style,{left:((b.x-r.x)*k-8)+'px',top:((b.y-r.y)*k-8)+'px',width:(b.width*k+16)+'px',height:(b.height*k+16)+'px'});}
    layer.querySelector('.tour-skip').onclick=finish;
    function reveal(){
      cancelTyping?.();
      revealed=true;
      layer.querySelector('p').textContent=body;
      briefing.say(body);
    }
    layer.querySelector('.tour-next').onclick=()=>{
      if(!revealed)reveal();
      else if(last)finish();
      else { index++;paint(); }
    };
    if(introducing){
      briefing.start();
      cancelTyping=typeDialogue(body,layer.querySelector('p'),{clock:briefing.clock,
        delay:briefing.delay,key:briefing.key,finish:reveal});
    }
    layer.querySelector('.tour-next').focus({preventScroll:true});
  }
  layer.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish();}};
  root.append(layer);paint();
}

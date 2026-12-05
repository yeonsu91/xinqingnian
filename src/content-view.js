import {rect,picture} from './investigation-art.js';
import {topicsByWork} from './theme-register.js';
import {registerOnDesk,openRegister,copyStack,registerPages,registerCover} from './theme-register-view.js';
import {boardView} from './board-view.js';
import {canEdit,statusAt} from './content-ruling.js';
import {works,themes} from './content-records.js';

export const contentArt='/xinqingnian/assets/art/room02/case03-reading/';
const archive='/xinqingnian/assets/art/room02/';
const desk=archive+'case01-dictionary-and-documents/shared/desk.png';
const envelope=archive+'case01-folders-and-supplement/layers/envelope-';
export const contentBackground={keycab:contentArt+'door-inspect.png',packet:desk,reading:desk};
export function contentAssets(view,panel,c){
  const urls=[];
  if(panel==='timeline-result'||panel==='content-report'||view==='board'&&c.started)urls.push(keyImage,envelope+'cover.png');
  if(c.started&&frames[view])urls.push(keyImage,contentArt+'door-front.png',archive+'case01-cabinet-runtime/empty-interior.png',envelope+'cover.png');
  if(view==='packet')urls.push(envelope+'cover.png',envelope+'inside.png');
  if(view==='reading')urls.push(registerPages,registerCover,contentArt+'stamp.png',contentArt+'ink-pad.png',contentArt+'pencil.png',contentArt+'pencil-cursor.png',archive+'case01-dictionary-and-documents/layers/M-02-paper.png',archive+'case01-dictionary-and-documents/layers/comparison-slip.png');
  return urls;
}
const btn=(id,label,body,cl,attr='')=>`<button type="button" data-r2="${id}" aria-label="${label}" class="${cl}" ${attr}>${body}</button>`;
const img=(src,cls='')=>`<img class="${cls}" src="${src}" alt="" draggable="false">`;
export const keyImage=contentArt+'key.png';
export function contentReport(c){
  const key=c.key==='pocket'?img(keyImage,'c3-pocket-key'):'';
  const tag=c.key==='pocket'?'내용 검토 자료 보관함':'빈 포켓';
  return `<article class="r2-leaf c3-report"><p class="r2-code" lang="en">FILE NO. NY-1915</p><h1>CASE 03. 지면 너머의 세계</h1>
    <section><h2>연구 가설</h2><p>서로 다른 형식의 번역문에도 공통된 시대적 문제의식이 나타났을 것이다.</p></section>
    <section><h2>조사 목표</h2><p>번역문의 내용을 살펴보고 작품과 주제 사이의 관계를 복원한다.</p></section>
    ${btn(c.discovered?'c3-take':'c3-pocket',c.discovered?'내용 검토 자료 보관함 열쇠 획득':'보고서의 포켓 조사',key+'<span>'+tag+'</span>','c3-pocket '+(c.discovered?'examined':''),c.key!=='pocket'?'disabled':'')}</article>`;
}
// Rectangles measured on each approved camera. All cabinet pieces share one door-local space.
const frames={room:[58,432,274,182],bookcase:[702,706,524,300],keycab:[224,153,1429,818]};
export function cabinetFace(view,c){
  if(!c.started||!frames[view])return '';
  const label='<span class="c3-plate">내용 검토 자료 보관함</span>';
  const key=c.key==='lock'?'<span class="c3-inserted">'+img(keyImage)+'</span>':'';
  const inside=c.open?'<div class="c3-depth">'+img(envelope+'cover.png')+'</div>':'';
  return '<div aria-hidden="true" class="c3-doorbox" style="'+rect(frames[view])+'">'+inside+
    (c.open?'<div class="c3-door opened">'+label+key+'</div>':label+key)+'</div>';
}
const sheets=Object.entries(works);
function verdict(status,part){
  if(!status||(part==='theme'&&['evidence','keep'].includes(status)))return '';
  const good=status==='pass'||(part==='evidence'&&status!=='evidence');
  return '<small class="c3-verdict '+(good?'confirmed':'retry')+'">'+(good?'<i aria-hidden="true"></i> 확인':'! '+(part==='theme'?'주제':'근거')+' 재검토')+'</small>';
}
export function evidenceDetail(c,id){
  const pairs=c.arrivals[id];
  if(!pairs)return c.copies.includes(id)?'<section class="c3-detail-pairs"><h2>기존 주제 장부</h2><p>'+topicsByWork[id].map(t=>themes[t].name).join(' · ')+'</p></section>':'';
  return '<section class="c3-detail-pairs"><h2>복원한 근거와 주제</h2>'+pairs.map(p=>'<p><b>'+themes[p.theme].name+'</b> '+works[id].sentences[p.evidence]+'</p>').join('')+'</section>';
}
function reading(room,study,ui){
  const c=room.puzzle.content,w=works[c.work],draft=c.drafts[c.work]||[];
  const done=!!c.arrivals[c.work],sent=Object.keys(c.arrivals).length;
  const preview=btn('c3-board','현재 수사 보드 열기',boardView(room.puzzle.study,room.puzzle.board,study,true),'c3-board-mini');
  const files=sheets.filter(([id])=>id!==c.work).map(([id,work])=>btn('c3-work-'+id,work.ko+' 펼치기',
    '<span lang="zh-Hant">'+work.han+'</span><small>'+work.ko+'</small>'+(c.arrivals[id]?'<i class="c3-file-seal">복원</i>':''),'c3-file')).join('');
  const deck=Object.entries(themes).map(([id,t])=>{
    const used=draft.some(s=>s?.theme===id);
    if(used)return '<div class="c3-card-rest" aria-hidden="true"></div>';
    return btn('c3-card-'+id,t.name+' 주제 카드','<strong>'+t.name+'</strong><small>'+t.definition+'</small>',
      'c3-card',!w||done?'disabled':'aria-pressed="'+(ui.theme===id)+'"');
  }).join('');
  const title='<header class="c3-heading"><small>CASE 03</small><h2>내용 조사 책상</h2></header>';
  let page='';
  if(w){
    const sentences=Object.entries(w.sentences).map(([id,line])=>{
      const marked=draft.some(s=>s?.evidence===id);
      return btn('c3-line-'+id,line,'<span>'+line+'</span>','c3-line '+(marked?'ink':''),(done?'disabled ':'')+'aria-pressed="'+marked+'"');
    }).join('');
    const pairs=Array.from({length:w.slots},(_,i)=>{
      const s=draft[i],t=s?.theme?themes[s.theme]:null;
      const status=statusAt(c,i);
      return '<section class="c3-pair" data-status="'+(status||'draft')+'"><h3>근거 '+(i+1)+'</h3>'+
        (s?btn('c3-remove-'+i,'근거 '+(i+1)+' 회수',verdict(status,'evidence')+w.sentences[s.evidence],'c3-copy',canEdit(c,i,'evidence')?'':'disabled'):'<div class="c3-empty">근거 첨부 자리</div>')+
        btn('c3-place-'+i,t?t.name+' 카드 떼기 또는 교체':'근거 '+(i+1)+'에 주제 카드 붙이기',(t?t.name:'주제 부착 자리')+verdict(status,'theme'),
        'c3-place '+(t?'attached':''),s&&canEdit(c,i,'theme')?'':'disabled')+'</section>';
    }).join('');
    page='<article class="c3-paper c3-original"><h2 lang="zh-Hant">'+w.han+'</h2><h3>'+w.ko+'</h3><p class="c3-kicker">게임용 내용 요약</p>'+sentences+
      btn('c3-pencil','붉은 연필 '+(ui.pencil?'내려놓기':'집기'),img(contentArt+'pencil.png')+'<span>붉은 연필</span>','c3-pencil',(done?'disabled ':'')+'aria-pressed="'+!!ui.pencil+'"')+'</article>'+
      '<article class="c3-paper c3-ruling"><h2>주제 판정 기록지</h2><p class="c3-kicker">근거 한 문장에 주제 한 장</p>'+pairs+(done?'<b class="c3-imprint">복원 완료</b>':'')+'</article>';
  }
  const ready=w&&draft.filter(s=>s?.theme).length===w.slots;
  const marks=c.checks[c.work]||[];
  const tool=(c.registerOpen?c.register!=='returned':w&&!done)?btn('c3-stamp',c.registerOpen?'장부에 통합 완료 도장 찍기':'도장으로 검증',img(contentArt+'stamp.png')+'<span>검증 도장</span>','c3-stamp'):'';
  const hint=c.registerOpen?(c.register==='returned'?'통합을 마친 원본 장부입니다.':c.register==='sending'?'등록용 사본이 수사 보드로 이동합니다.':'열세 작품의 기록을 확인하고 도장을 찍으십시오.'):done?(sent===4?(c.register==='returned'?'원본 장부가 돌아왔습니다. 수사 보드에서 THEME 레버를 당기십시오.':'네 작품의 사본이 도착했습니다. 왼쪽 아래의 기존 주제 장부를 펼치십시오.'):'복원한 사본이 수사 보드에 도착했습니다. 다음 작품을 펼치십시오.'):!w?'왼쪽에서 조사할 작품을 펼치십시오.':ui.theme?'선택한 주제 카드를 근거 아래에 붙이십시오.':ui.pencil?'근거 문장을 따라 긋거나 문장을 누르십시오.':
    draft.some(s=>s&&!s.theme)?'오른쪽에서 주제를 골라 근거 아래에 붙이십시오.':marks.includes('evidence')?'재검토 표시가 있는 근거 사본을 거두고 다른 문장을 고르십시오.':marks.includes('theme')?'근거는 확인했습니다. 재검토 표시가 있는 주제 카드를 바꾸십시오.':ready?'도장을 눌러 근거와 주제를 검증하십시오.':'붉은 연필을 집어 근거 문장에 밑줄을 그으십시오.';
  const surface=c.registerOpen?openRegister(c)+copyStack(c):'<nav class="c3-files" aria-label="직접 조사 자료">'+files+'</nav>'+registerOnDesk(c)+page+'<div class="c3-deck">'+deck+'</div>';
  return title+preview+surface+img(contentArt+'ink-pad.png','c3-pad')+tool+'<p class="c3-instruction" role="status">'+hint+'</p>';
}
export function contentSurface(room,data,ui){
  const c=room.puzzle.content;
  if(!c.started)return '';
  const close=btn('case-close','닫기','×','c3-close');
  if(room.view==='bookcase')return btn('c3-cab','내용 검토 자료 보관함 조사','','c3-door-target','style="'+rect(frames.bookcase)+'"');
  if(room.view==='keycab'){
    return close+(c.open?btn('c3-packet','보관함 안의 봉투 조사','','c3-packet-target'):
      btn('c3-lock',c.key==='lock'?'꽂힌 열쇠 돌리기':'열쇠구멍에 장착','','c3-keyhole'))+
      '<p class="c3-instruction">'+(c.open?'보관함 안의 봉투를 조사하십시오.':c.key==='lock'?'꽂힌 열쇠를 시계방향으로 돌리거나 누르십시오.':'보관함의 열쇠를 열쇠구멍에 맞추십시오.')+'</p>';
  }
  if(room.view==='packet'){
    const open=c.unsealed;
    return close+'<div class="c3-envelope '+(open?'opened':'')+'">'+img(envelope+(open?'inside':'cover')+'.png')+
      (open?btn('c3-read','개봉한 내용 검토 자료 펼치기','내용 검토 자료','c3-packet-title'):
        '<span class="c3-packet-title">내용 검토 자료</span>'+btn('c3-seam','윗접힘 절개','<i></i>','c3-seam'))+'</div>'+
      '<p class="c3-instruction">'+(open?'봉투에서 자료를 꺼내 책상에 펼치십시오.':'네 번째 칸의 페이퍼 나이프를 고른 뒤 봉투 윗부분을 누르거나 그으십시오.')+'</p>';
  }
  if(room.view==='reading')return reading(room,data,ui)+close;
  return '';
}

import {copyOrder,topicsByWork,registerAvailable} from './theme-register.js';
import {publications} from './ledger-records.js';
import {themes} from './content-records.js';

export const registerCover='/xinqingnian/assets/art/room02/case01-folders-and-supplement/layers/folder-cover.png';
export const registerPages='/xinqingnian/assets/art/room02/publication-index/layers/open-volume.png';
const subjects=id=>topicsByWork[id].map(t=>themes[t].name).join(' · ');
export function registerOnDesk(c){
  const active=registerAvailable(c);
  return '<button class="b1-file c3-register '+(active?'loose':'')+'" data-r2="c3-register" '+(active?'':'disabled')+' aria-label="기존 주제 장부 펼치기"><span>기존 주제 장부</span>'+(c.register==='returned'?'<i>통합 완료</i>':'')+'</button>';
}
export function openRegister(c){
  const row=id=>'<li data-register-work="'+id+'"><b lang="zh-Hant">'+publications[id].han+'</b><span>'+publications[id].ko+'</span><small>'+subjects(id)+'</small></li>';
  return '<article class="c3-register-spread" aria-label="기존 주제 장부"><section><h2>기존 주제 장부</h2><ol>'+copyOrder.slice(0,6).map(row).join('')+'</ol></section>'+
    '<section><h2>수록 작품과 주제</h2><ol start="7">'+copyOrder.slice(6).map(row).join('')+'</ol></section>'+
    (c.register==='returned'?'<b class="c3-imprint">통합 완료</b>':'')+'</article>';
}
export function copyFace(id){
  return '<b lang="zh-Hant">'+publications[id].han+'</b><span>'+publications[id].ko+'</span><small>'+subjects(id)+'</small>';
}
export function copyStack(c){
  if(c.register==='returned')return '';
  const id=copyOrder[c.copies.length];
  return '<div class="c3-copy-stack" aria-label="등록용 사본"><div class="c3-top-copy">'+(id?copyFace(id):'')+'</div></div>';
}
export function themeReport(decision){
  return '<article class="r2-leaf b2-result c3-result"><p class="r2-code" lang="en">FILE NO. NY-1915</p><h1>CASE 03. 지면 너머의 세계</h1>'+
    '<section><h2>3차 조사 완료</h2><p>복원한 번역문에는 노동과 계급, 가족, 전쟁, 과학, 사회의 변화에 관한 다양한 문제의식이 담겨 있었다.</p><p>서로 다른 형식으로 소개된 글들도 같은 시대의 고민과 연결되어 있었다.</p></section>'+
    '<section><p>흩어져 있던 기록은 이제 하나의 관계망을 이루고 있다.</p><p>그 안에는 아직 발견하지 못한 연결이 남아 있지 않을까?</p></section>'+(decision || '<button class="c3-next" data-r2="report-next" aria-label="다음 장 · FINAL CASE 보이지 않는 연결">다음 장 <span aria-hidden="true">›</span></button>')+'</article>';
}

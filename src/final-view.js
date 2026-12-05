import {publications} from './ledger-records.js';
import {themes} from './content-records.js';
import {topicsByWork} from './theme-register.js';
import {checked,conditions,roles,translators,secondChecks,secondConditions,publicationOrder} from './final-state.js';
import {evidenceDetail} from './content-view.js';

const forms=['정세 보고','동화','희곡','논설','희곡','견문기','논설','인물 논평','공개서한','논설','소설','소설','민담','희곡','소설','시','논설'];
const names={roles:'번역자',volumes:'게재 권',forms:'글의 형식',topic:'공통 주제'};
const messages={roles:'번역자의 기록을 다시 확인하십시오.',volumes:'두 작품이 소개된 시기를 비교해 보십시오.',forms:'글의 형식이 서로 다른지 살펴보십시오.',topic:'두 작품에 함께 연결된 주제를 확인하십시오.'};
const btn=(key,body,cl='',extra='')=>'<button type="button" data-r2="'+key+'" class="'+cl+'" '+extra+'>'+body+'</button>';
const han=s=>'<span lang="zh-Hant">'+s+'</span>';
const person=p=>han(p.han)+'('+p.ko+')';
const doneText='서로 다른 두 번역문에서 공통된 문제의식이 확인되었습니다.';
const slotName=(i,second)=>i===2&&!second?'공통 주제':'증거 0'+(i+1);

export function finalIntro(){
  return '<article class="r2-leaf b2-result final-intro"><p class="r2-code" lang="en">FILE NO. NY-1915</p><h1>FINAL CASE. 보이지 않는 연결</h1>'+
    '<section><h2>최종 조사</h2><p>번역자, 게재 시기, 작품의 내용.</p><p>흩어져 있던 기록은 모두 복원되었다.</p><p>이제 각각의 기록이 아닌, 기록과 기록 사이의 관계를 살펴볼 차례다.</p></section>'+
    '<section><h2>조사 목표</h2><p>서로 다른 번역 기록을 비교하여 그 사이에 나타나는 연결을 확인한다.</p></section></article>';
}
function recordSlot(room,data,i){
  const final=room.puzzle.final,second=final.second,f=second||final;
  const ids=second?.sorted?publicationOrder(second):f.works;
  const subject=!second&&i===2,id=subject?f.topic:ids[i],work=publications[id];
  const label=second?'':i===2?'두 작품에 함께 연결된 주제':person(data.people[roles[i]])+'의 번역문';
  const meta=work?translators(room.puzzle.board,id).map(t=>person(data.people[t])).join(' · ')+' · 제'+work.volume+'권 · '+work.form:'';
  const copy=work?'<strong>'+han(work.han)+'</strong><span>'+work.ko+'</span><small>'+meta+'</small>':id?'<strong>'+themes[id].name+'</strong>':'';
  const action=id?'회수':'기록할 자리 선택';
  const paper=id?(f.complete?'<div class="final-copy">'+copy+'</div>':btn('final-remove-'+i,copy,'final-copy','aria-label="'+slotName(i,second)+' 사본 회수" title="사본 회수"')):
    btn('final-target-'+i,f.target===i?'보드에서 '+(subject?'주제':'작품')+'를 선택하십시오.':'보드에서 '+(subject?'주제':'작품')+'를 골라 채택','final-empty','aria-label="'+slotName(i,second)+' '+action+'"');
  const replace=id&&!f.complete?btn('final-target-'+i,f.target===i?'선택됨':'교체','final-replace','aria-label="'+slotName(i,second)+' 교체할 자리 선택"'):'';
  return '<section class="final-slot '+(f.target===i?'target ':'')+(subject?'subject':'')+'" data-slot="'+i+'" data-copy="'+(id||'')+'"><header><b>'+slotName(i,second)+'</b><span>'+label+'</span>'+replace+'</header>'+paper+(second?.sorted&&id==='W-05'?historyTab('slip'):'')+'</section>';
}
export function recordSheet(room,data){
  const f=room.puzzle.final;
  if(f.second)return secondSheet(room,data);
  const v=checked(f,room.puzzle.board);
  const status=conditions.map(k=>'<span class="'+(v[k]===true?'pass':v[k]===false?'retry':'')+'">'+names[k]+(v[k]===true?' · 확인':v[k]===false?' · 재검토':'')+'</span>').join('');
  return '<article class="final-sheet" aria-label="교차 조사 기록지"><header class="final-sheet-title"><small>교차 조사 Ⅰ</small><h1>같은 문제, 서로 다른 번역</h1></header>'+
    '<p class="final-question">'+person(data.people['TR-02'])+'과 '+person(data.people['TR-01'])+'의 번역 기록을 비교해 보십시오. 서로 다른 시기에 서로 다른 형식으로 소개된 두 번역문에서 공통된 주제를 찾아보십시오.</p>'+
    [0,1,2].map(i=>recordSlot(room,data,i)).join('')+'<footer><div class="final-checks">'+status+'</div>'+
    (f.complete?'<p class="final-success">'+doneText+'</p><b class="final-seal">조사 완료</b>'+btn('final-next','다음 장','final-next'):btn('final-verify','기록 검증','final-verify')+(Object.values(v).includes(false)?btn('final-feedback','판정 기록 펼치기','final-feedback'):'')+'<output class="final-message" aria-live="polite"></output>')+'</footer></article>';
}
const secondNames={roles:'번역자',volumes:'게재 권',topic:'전쟁과 폭력'};
const secondMessages={topic:'세 기록이 모두 같은 주제에 연결되어 있는지 확인하십시오.',roles:'선택한 기록의 번역자를 다시 비교해 보십시오.',volumes:'세 작품이 소개된 권을 살펴보시지요.'};
function historyTab(source){
  return btn('preface-'+source,'<i aria-hidden="true"></i>역자 서문 2','preface-tab','aria-label="역자 서문 2 열람"');
}
function secondSheet(room,data){
  const s=room.puzzle.final.second,v=secondChecks(s,room.puzzle.board);
  const status=secondConditions.map(k=>'<span class="'+(v[k]===true?'pass':v[k]===false?'retry':'')+'">'+secondNames[k]+(v[k]===true?' · 확인':v[k]===false?' · 재검토':'')+'</span>').join('');
  const controls=btn('final-verify','기록 검증','final-verify')+(Object.values(v).includes(false)?btn('final-feedback','판정 기록 펼치기','final-feedback'):'')+'<output class="final-message" aria-live="polite"></output>';
  return '<article class="final-sheet second-sheet" aria-label="교차 조사 II 기록지"><header class="final-sheet-title"><small>교차 조사 Ⅱ</small><h1>시대를 건너는 기록</h1></header><p class="final-question">전쟁과 폭력이라는 주제에 연결된 기록 가운데 서로 다른 세 명의 번역자가 서로 다른 세 권에 소개한 작품을 찾아보십시오.</p>'+
    [0,1,2].map(i=>recordSlot(room,data,i)).join('')+'<footer><div class="final-checks">'+status+'</div>'+(s.complete?'<b class="final-seal">조사 완료</b>':controls)+'</footer></article>';
}
export function finalFeedback(room){
  const f=room.puzzle.final,second=f.second;
  const v=second?secondChecks(second,room.puzzle.board):checked(f,room.puzzle.board);
  return '<article class="r2-leaf final-feedback-leaf"><p class="r2-code" lang="en">CROSS REFERENCE / '+(second?'II':'I')+'</p><h1>교차 조사 판정 기록</h1>'+(second?secondConditions:conditions).map(k=>'<section><h2>'+(second?secondNames:names)[k]+' · '+(v[k]===false?'재검토':v[k]===true?'확인':'미검증')+'</h2>'+(v[k]===false?'<p>'+(second?secondMessages:messages)[k]+'</p>':'')+'</section>').join('')+'</article>';
}
export function finalDetail(room,data){
  const f=room.puzzle.final,id=f.detail,w=publications[id];
  if(!w&&!themes[id])return '';
  const kind=w?'작품 기록':'주제 기록';
  const body=w?'<h1>'+han(w.han)+' <small>'+w.ko+'</small></h1><section><h2>번역 및 게재 기록</h2><p>'+
    translators(room.puzzle.board,id).map(t=>person(data.people[t])).join(' · ')+'　제'+w.volume+'권 '+w.issues.map(n=>'제'+n+'호').join(' / ')+'　'+w.form+' · '+forms[Number(id.slice(2))-1]+'</p></section>'+
    '<section><h2>게임용 내용 요약</h2><p>'+w.summary+'</p></section>'+evidenceDetail(room.puzzle.content,id):
    '<h1>'+themes[id].name+'</h1><section><h2>주제 정의</h2><p>'+themes[id].definition+'</p></section><section><h2>연결된 작품</h2><p>'+Object.keys(publications).filter(w=>topicsByWork[w].includes(id)).map(w=>publications[w].ko).join(' · ')+'</p></section>';
  const s=f.second;
  if(s){
    let actions='';
    if(s.sorted&&id==='W-05')actions=historyTab('detail');
    else if(w&&!s.complete){
      if(s.works.includes(id))actions='<p>조사 기록지에 채택한 증거입니다.</p>';
      else{
        const slot=s.target??s.works.indexOf(null);
        actions=slot>=0?btn('final-adopt-'+slot,slotName(slot,true)+(s.works[slot]?' 교체':'에 채택'),'final-adopt'):'<p>기록지에서 교체할 자리를 먼저 고르십시오.</p>';
      }
    }
    return '<article class="r2-leaf final-detail"><p class="r2-code">교차 조사 Ⅱ · '+kind+'</p>'+body+'<footer>'+actions+'</footer></article>';
  }
  const assigned=w?f.works.includes(id):f.topic===id;
  const slots=w?([0,1].includes(f.target)?[f.target]:[0,1]):[2];
  const actions=f.complete?'':assigned?'<p>조사 기록지에 채택한 증거입니다.</p>':slots.map(i=>{
    const replace=(i===2?f.topic:f.works[i])!==null;
    return btn('final-adopt-'+i,slotName(i)+(replace?' 교체':'에 채택'),'final-adopt');
  }).join('');
  return '<article class="r2-leaf final-detail"><p class="r2-code">교차 조사 Ⅰ · '+kind+'</p>'+body+'<footer>'+actions+'</footer></article>';
}


export function historicalLeaf(){
  return '<article class="r2-leaf preface-leaf"><header><p class="r2-code" lang="en">ARCHIVE / NY-1915</p><h1>'+han('譯者序二')+' <small>역자 서문 2</small></h1><p>'+han('魯迅')+'(노신) · 1919년 11월 24일 작성</p></header>'+
    '<section><h2>중국어 원문 발췌</h2><blockquote lang="zh-Hant">所以我以為這劇本也很可以醫許多中國舊思想上的痼疾，因此也很有翻成中文的意義。</blockquote></section>'+
    '<section><h2>한국어 번역</h2><p>그러므로 나는 이 희곡이 중국의 낡은 사상에 뿌리 깊게 남은 여러 병폐를 치유하는 데 도움이 될 수 있다고 생각한다. 그런 점에서 중국어로 번역할 의미도 충분히 있다.</p></section>'+
    '<footer>『'+han('新青年')+'』 제7권 · '+han('一個青年的夢')+'(한 청년의 꿈) 부속 자료<br>원문 출처 · 위키문헌 『'+han('一個青年的夢')+'』 수록 「'+han('譯者序二')+'」</footer></article>';
}
export function reportCover(phase){
  const struck=phase==='struck'||phase==='approved';
  const approval=phase==='approved'?'<div class="approval-ink"><strong>최종 승인</strong></div>':'';
  return `<article class="r2-leaf final-cover"><p class="r2-code" lang="en">FILE NO. NY-1915</p>
    <h1>최종 연구보고서</h1><p>『${han('新青年')}』의 번역 활동에 관한 연구</p>
    <div class="research-imprints"><div class="rejected-stamp"><strong>반려</strong><span lang="en">NOT APPROVED</span></div>
    <i class="cancel-ink" aria-hidden="true" ${struck?'':'hidden'}></i>${approval}</div></article>`;
}

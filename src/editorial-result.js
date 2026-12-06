import { works } from './editorial-circulation.js';
import { editorialArt } from './editorial-view.js';

const profilePlates = new Map([
  ['마음의 발견자', ['p01','서로에게 건네는 편지']],
  ['질문을 던지는 사람', ['p02','익숙한 세계 너머로 열린 문']],
  ['이야기를 잇는 사람', ['p03','서로 다른 세계를 연결하는 다리']],
  ['여운을 수집하는 사람', ['p04','책갈피 사이에 간직한 꽃']],
  ['세계를 여는 사람', ['p05','낯선 풍경을 향해 열린 창문']],
  ['지식의 탐험가', ['p06','별을 관찰하는 망원경과 책']]
]);

function plate(item) {
  const img = new Image();
  img.src = editorialArt+'manuscripts/'+works.get(item.id).art;
  img.alt = item.workTitle+' 삽화';
  img.draggable = false;
  return img;
}

export function showIssueResult(desk,result,prepare) {
  const lead = result.items.find(item=>item.id===result.representativeId);
  const report = document.createElement('article');
  report.className = 'issue-result';
  report.setAttribute('aria-labelledby','result-name');
  report.innerHTML = '<section class="result-portrait"><header><span lang="zh-Hant">新青年 編輯部</span><small>2026</small></header>'
    +'<figure class="result-plate"></figure><div class="result-nameplate">'
    +'<p>이번 특별호에서 당신은</p><h2 id="result-name" tabindex="-1"></h2><p class="result-description"></p></div></section>'
    +'<section class="result-records"><header><h3>나의 편집 기록</h3></header>'
    +'<section class="result-entry result-reader"><h4>나의 출발점</h4><strong></strong><p></p></section>'
    +'<section class="result-entry result-delivery"><h4>나의 전달 방식</h4><strong></strong><p></p></section>'
    +'<section class="result-entry result-world"><h4>내가 발견한 세계</h4><ol></ol></section>'
    +'<section class="result-entry result-story"><h4>내가 전하고 싶은 이야기</h4><strong></strong><p></p></section>'
    +'<footer><button type="button" class="press-prepare">발행 준비하기</button></footer></section>';
  const set=(selector,value)=>{report.querySelector(selector).textContent=value;};
  const [plateId,motif] = profilePlates.get(result.profile);
  const portrait = new Image();
  portrait.src = editorialArt+'profiles/'+plateId+'-v01.webp';
  portrait.alt = result.profile+' 유형 삽화. '+motif;
  portrait.draggable = false;
  portrait.dataset.profilePlate = plateId;
  report.querySelector('.result-plate').prepend(portrait);
  set('h2',result.profile);
  set('.result-description',result.description);
  set('.result-reader strong',result.reader.purpose);
  set('.result-reader p','“'+result.reader.heading+'”');
  set('.result-delivery strong',result.delivery.method);
  set('.result-delivery p','타란텔라 '+result.delivery.option+'안 / '+result.delivery.label);
  set('.result-story strong',lead.title);
  set('.result-story p','편집안 '+lead.option+' / '+lead.viewpoint);
  const list = report.querySelector('ol');
  for (const item of result.items) {
    const card = document.createElement('li');
    card.dataset.resultWork = item.id;
    const title = document.createElement('strong');
    const state = document.createElement('small');
    title.textContent = item.workTitle;
    state.textContent = item.option ? '편집안 '+item.option : '기본 문안';
    card.append(plate(item),title,state);
    if (item.id===lead.id) {
      const ribbon = document.createElement('span');
      ribbon.className = 'rep-ribbon';
      ribbon.setAttribute('role','img');
      ribbon.ariaLabel = '대표 원고';
      card.append(ribbon);
    }
    list.append(card);
  }
  const button = report.querySelector('.press-prepare');
  if (prepare) button.onclick = prepare;
  else button.remove();
  desk.append(report);
  return report;
}

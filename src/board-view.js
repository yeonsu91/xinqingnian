import {themeReady} from './theme-register.js';
import {hasArrivals,themeInk} from './content-board.js';
import {fullyFiled} from './reader-state.js';
import {publicationInk} from './reader-publications.js';
import {degreeGraph} from './degree-view.js';
import {boardCards,boardLinks,canAnalyze,mounts,cardPin,foldersOpen} from './board-state.js';
const art='/xinqingnian/assets/art/room02/case01-investigation-board/';
const unit='0 0 1920 1080';
const image=(path,x,y,w,h,cls='')=>`<image href="${art+path}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" class="${cls}"/>`;
export function cardName(id,data){
  return id.startsWith('TR')?data.people[id].ko:data.cards[id].text[1];
}
export function connectionPath(a,b,id,fixed){
  const [p,w]=id.split('/'),dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  let bend=Math.min(22,length*.045)*(Number(w?.slice(-2))%2?1:-1);
  if(w==='W-03')bend=p==='TR-04'?24:-22;
  return `M ${a} Q ${(a[0]+b[0])/2+bend*.32},${(a[1]+b[1])/2+Math.min(fixed?35:56,length*(fixed ? .095 : .14))} ${b}`;
}
function thread(d,status,selected=false){
  const dash=status==='wrong'?'stroke-dasharray="10 7.5"':'';
  return `<g class="a4-fibres" fill="none" stroke-linecap="round"><path d="${d}" stroke="#271911" stroke-width="7.2" transform="translate(.6 1.7)" opacity=".84" ${dash}/>
    <path d="${d}" stroke="#A4382D" stroke-width="5" ${dash}/><path d="${d}" stroke="#F5A288" stroke-width="${selected?2.25:1.48}" transform="translate(-.25 -.95)" opacity=".88" ${dash}/>
    ${dash?'':`<path d="${d}" stroke="#63271C" stroke-width=".82" stroke-dasharray="1 5" opacity=".65"/>`}</g>`;
}
export function graph(s,b,data,ui={},mini=false){
  if(data.cross||['on','running'].includes(data.content?.analysis)||b.degree==='degree'||b.degree==='running'||(data.reader?.timeline&&data.reader.timeline!=='off'))return degreeGraph(b,data,ui,mini);
  const cards=boardCards(b,s),centers={},pins={};let body='',threads='',ends='',heads='';
  const fixed=new Set();
  for(const id of cards){
    centers[id]=ui.moving?.id===id?ui.moving.point:(b.positions[id]||mounts[id]);
    pins[id]=cardPin(id,centers[id]);
  }
  for(const [key,status] of Object.entries(boardLinks(b))){
    const [a,z]=key.split('/'),d=connectionPath(pins[a],pins[z],key,status==='fixed');
    const line=thread(d,status,ui.edge===key);
    const clips='a4-tail-'+a+z;
    threads+=line;
    if(!mini&&status!=='fixed')threads+=`<path class="a4-hit-thread" data-edge="${key}" d="${d}" tabindex="0" role="button" aria-label="${cardName(a,data)} · ${cardName(z,data)} 실 선택"/>`;
    ends+=`<defs><clipPath id="${clips}">${[a,z].map(id=>`<circle cx="${pins[id][0]}" cy="${pins[id][1]}" r="17"/>`).join('')}</clipPath></defs><g clip-path="url(#${clips})">${line}</g>`;
    if(status==='fixed'){fixed.add(a);fixed.add(z);}
  }
  if(ui.anchor){
    const start=pins[ui.anchor],d=connectionPath(start,ui.tip||start,'',false);
    threads+='<g class="a4-loose" pointer-events="none" visibility="'+(ui.tip?'visible':'hidden')+'">'+thread(d,'pending')+'</g>';
  }
  for(const id of cards){
    const [x,y]=centers[id],[,,w,h,angle]=mounts[id],[px,py]=pins[id],name=cardName(id,data);
    body+=`<g data-card="${id}" class="a4-card" transform="translate(${x} ${y}) rotate(${angle})">${image('cards/mounted/'+id+'.png',-w/2,-h/2,w,h,'a4-paper')}</g>`;
    if(fixed.has(id))heads+=`<path d="M ${px-9} ${py+3} q 9 12 17 -2" fill="none" stroke="#9a3829" stroke-width="3.6"/>`;
    heads+=`<g data-pin="${id}" class="a4-pin" ${mini?'':`tabindex="0" role="button" aria-label="${name} 핀"`}>
      <circle cx="${px}" cy="${py}" r="17" fill="transparent"/>${image('hardware/pin.png',px-8.5,py-8.5,17,17,'a4-brass')}
      <circle class="a4-ring ${ui.anchor===id?'active':''}" cx="${px}" cy="${py}" r="13"/></g>`;
  }
  const [x,y,k]=mini?[0,0,1]:ui.camera||b.camera;
  return `<g transform="translate(${x} ${y}) scale(${k})">${threads}${themeInk(data.content,centers,false,mini)}${publicationInk(data.reader,centers)}${body}<g pointer-events="none">${ends}</g>${heads}</g>`;
}
const button=(id,label,box,content,disabled=false)=>`<button class="a4-control" data-r2="${id}" aria-label="${label}" title="${label}" style="left:${box[0]}px;top:${box[1]}px;width:${box[2]}px;height:${box[3]}px" ${disabled?'disabled':''}>${content}</button>`;
export function boardView(s,b,data,mini=false){
  const id=mini?'a4-mini':'a4-fabric',cross=!mini&&!!data.cross;
  const svg=`<svg class="a4-board${cross?' final-map':''}" viewBox="${cross?'151 107 1616 802':unit}" ${mini?'aria-hidden="true"':'aria-label="수사 보드"'}><defs><clipPath id="${id}"><rect x="151" y="107" width="1616" height="802"/></clipPath></defs>
    <g clip-path="url(#${id})" class="a4-graph">${graph(s,b,data,{},mini)}</g></svg>`;
  if(mini)return svg;
  const glyph=d=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>`;
  if(cross)return svg+'<header class="final-board-title"><small lang="en">FINAL CASE</small><h2>보이지 않는 연결</h2></header>'+
    '<div class="b2-legend final-legend" aria-label="관계망 범례"><span class="literary">문학</span><span class="nonfiction">비문학</span><span class="translation">번역</span><span class="publication">게재 권</span><span class="c3-theme-legend">주제</span></div><div class="final-tools">'+[['board-out','축소','−'],['board-in','확대','+'],['board-pan','화면 이동','이동'],['board-fit','전체 맞춤','전체 맞춤'],['board-degree','DEGREE 분석','DEGREE'],['board-result3','3차 조사보고서 다시 열기','3차 조사보고서'],...(data.cross.report?[['research-open','최종 연구보고서 열기','최종 연구보고서']]:[])].map(([id,label,name])=>'<button data-r2="'+id+'" aria-label="'+label+'" '+(id==='board-degree'?'aria-pressed="'+(b.degree==='degree')+'"':'')+'>'+name+'</button>').join('')+'</div>';
  const available=canAnalyze(b,s);
  const leverState=b.degree==='degree'?'complete':b.degree==='running'?'pull':available?'ready':'inactive';
  const reader=data.reader,timeline=reader?.timeline,unlocked=available&&fullyFiled(reader);
  const timeLever=reader?.started?'<button class="a5-lever b2-time-lever" data-r2="board-timeline" aria-label="TIMELINE 분석" aria-pressed="'+(timeline==='on')+'" '+(unlocked?'':'disabled')+'><img alt="" src="'+art+'hardware/lever-'+(timeline==='on'?'complete':timeline==='running'?'pull':unlocked?'ready':'inactive')+'.png"><span>TIMELINE</span></button>':'';
  const c=data.content,themeOn=['on','running'].includes(c?.analysis),availableTheme=themeReady(c,b,s,reader);
  const themeLever=c?.started?'<button class="a5-lever b2-time-lever c3-theme-lever" data-r2="board-theme" aria-label="THEME 분석" aria-pressed="'+themeOn+'" '+(availableTheme?'':'disabled')+'><img alt="" src="'+art+'hardware/lever-'+(themeOn?'complete':availableTheme?'ready':'inactive')+'.png"><span>THEME</span></button>':'';
  const legend=themeOn||timeline==='on'||timeline==='running'?'<div class="b2-legend" aria-label="관계망 범례"><span class="literary">문학</span><span class="nonfiction">비문학</span><span class="translation">번역</span><span class="publication">게재</span>'+(hasArrivals(data.content)?'<span class="c3-theme-legend">주제</span>':'')+'</div>':'';
  const prompt=availableTheme&&!c.themeReported?'THEME':unlocked&&!reader.timelineReported?'TIMELINE':available&&!b.reported?'DEGREE':'';
  const connecting=!reader?.started&&!foldersOpen(b)&&!b.reported;
  const connectionGuide=Object.keys(b.positions).length?
    '번역자 카드와 작품 카드의 핀을 차례로 눌러 실을 이으십시오. 왼쪽 위 조사 노트에서 사인 대조 기록을 확인할 수 있습니다.':
    '작품에 남은 번역가의 사인을 조사한 뒤 보드로 돌아오십시오.';
  const guide=prompt?prompt+' 레버를 당겨 분석하십시오.':connecting?connectionGuide:'';
  return svg+(guide?'<p class="a3-guide board-guide'+(prompt?'':' board-connect-guide')+'">'+guide+'</p>':'')+legend+timeLever+themeLever+(c?.themeReported?button('board-result3','3차 조사보고서 열기',[1362,59,228,48],'3차 조사보고서'):'')+`<button class="a5-lever" data-r2="board-degree" aria-label="${b.degree==='degree'?'분석 해제':'DEGREE 분석 레버 당기기'}" ${available?'':'disabled'}><img draggable="false" alt="" src="${art}hardware/lever-${leverState}.png"></button>`+
    '<button type="button" class="a4-bookmark" data-r2="board-notebook" aria-haspopup="dialog" aria-label="조사 노트 열기">조사 노트</button>'+
    (reader?.timelineReported?button('board-result2','2차 조사보고서 열기',[964,951,228,52],'2차 조사보고서'):'')+
    (b.reported?button('board-report','1차 조사보고서 열기',reader?.timelineReported?[786,951,182,52]:[728,951,302,52],'1차 조사보고서'):button('board-verify','관계 검증',[800,951,164,52],`<img alt="관계 검증" src="${art}hardware/verify.png">`,!Object.values(b.edges).includes('pending')))+
    button('board-out','축소',[1218,951,46,58],glyph('M4 12h16'))+button('board-in','확대',[1270,951,46,58],glyph('M4 12h16 M12 4v16'))+
    button('board-pan','화면 이동',[1323,951,94,58],glyph('M1 12h22 M12 1v22 M1 12l4-4m-4 4 4 4m18-4-4-4m4 4-4 4M12 1l-4 4m4-4 4 4m-4 18-4-4m4 4 4-4')+'이동')+
    button('board-fit','전체 맞춤',[1420,951,158,58],glyph('M2 9V2h7m6 0h7v7m0 6v7h-7m-6 0H2v-7')+'전체 맞춤')+
    (foldersOpen(b)?button('board-table','기록철 살펴보기',[181,944,251,66],'기록철 살펴보기'):'')+
    '<button class="a4-remove" data-r2="board-remove" hidden>실 풀기</button><output class="a4-status" aria-live="polite"></output>';
}


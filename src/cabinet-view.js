import { picture, rect } from './investigation-art.js';
import {complete,documents} from './study-state.js';
import { caseViews } from './cabinet-state.js';

const root = '/xinqingnian/assets/art/room02/';
export const drawer = root + 'case01-central-drawer/';
const index = root + 'publication-index/';
const cabinet = root + 'number-cabinet/';
const runtime = root + 'case01-cabinet-runtime/';
const request = root + 'case01-records-and-stencil/request/';
export const stencilIcon = drawer + 'inventory/stencil@2x.png';
const sheetArt = drawer + 'records/storage-number-sheet.png';
const stencilArt = drawer + 'records/reading-stencil.png';
const volumeNames = ['第三卷','第四卷','第五卷','第六卷','第七卷','第八卷'];
const full = [0,0,1920,1080];
const shelfFit = 1080 / 941;
const shelfOffset = (1920 - 1672 * shelfFit) / 2;
const logical = ([x,y,w,h]) => [shelfOffset+x*shelfFit, y*shelfFit, w*shelfFit, h*shelfFit];
const digits = id => String(id).padStart(2,'0');
export const viewNames = { drawer:'중앙 서랍', sheet:'보관 번호표', application:'열람 신청서',
  index:'게재 색인', lock:'숫자 자물쇠', cabinet:'자료 보관함 내부' };

export async function cabinetResources(read) {
  const [tray, books, rows, wheels, application] = await Promise.all([
    read(drawer+'placements.json'), read(index+'source/placement.json'), read(index+'source/public-fields.json'),
    read(cabinet+'wheels/geometry.json'), read(request+'public-fields.json'),
  ]);
  return {tray,books,rows,wheels,application};
}

export function caseBackground(view, c) {
  if (view === 'room' && c.unlocked) return cabinet+'room-return-2560.png';
  if (view === 'bookcase' || view === 'index') return c.unlocked ? cabinet+'bookcase-return-2560.png' : index+'layers/shelf-with-labels.png';
  if (view === 'drawer' || view === 'sheet') return drawer+'inside/empty-base.png';
  if (view === 'lock') return cabinet+'lock/fixed-sockets.png';
  if (view === 'cabinet') return documents.some(id=>complete(c.study,id)) ? runtime+'empty-interior.png' : cabinet+'interior-2560.png';
  if (view === 'application') return '/xinqingnian/assets/art/investigation-desk.png';
}

function drawerPieces(view, c, data, travel) {
  const cam = view === 'drawer' ? 'inside' : view;
  if (!['inside','desk','room'].includes(cam) || !c.drawerOpen) return [];
  const layers = data.tray.views[cam].layers;
  const keys = cam === 'inside' ? [] : ['cavity-patch','front-shadow','open-tray','open-front'];
  keys.push('sheet-shadow');
  const loose = c.stencil === 'world' && travel !== 'stencil';
  if (loose) keys.push('stencil-shadow');
  keys.push(c.stencil !== 'mounted' ? 'sheet' : ['mounted-aligned','mounted-90','extra','extra'][c.turn]);
  if (loose) keys.push('stencil');
  return keys.map(key => {
    const l = layers[key === 'extra' ? 'sheet' : key];
    return {url:key === 'extra' ? runtime+cam+'-turn-'+c.turn+'.png' : drawer+l.file, box:l.logicalRect, key};
  });
}

export function caseAssets(view, c, data, panel) {
  // At either desk camera, the drawer must be ready for two consecutive clicks.
  const trayState = view==='room' || view==='desk' ? {...c,drawerOpen:true} : c;
  const urls = drawerPieces(view,trayState,data).map(l=>l.url);
  if (['room','desk','application'].includes(view) || panel === 'request-copy') urls.push(request+'application-ab.png');
  if (view === 'index') urls.push(index+'layers/open-volume.png');
  if (view === 'sheet') urls.push(sheetArt,stencilArt);
  if (view === 'lock') {
    urls.push(...Object.values(data.wheels.layers).map(l=>cabinet+l.file));
    for (const w of data.wheels.geometry) urls.push(cabinet+w.atlas, runtime+'wheel-'+w.id+'-quarters.png');
    urls.push(cabinet+'cabinet/moving-bolt.png',cabinet+'interior-2560.png');
  }
  if (c.stencil === 'slot') urls.push(stencilIcon);
  return urls;
}
function button(id, label, box, cls='', content='') {
  return `<button class="c1-control ${cls}" data-r2="${id}" aria-label="${label}" style="${rect(box)}">${content}</button>`;
}

const tableRequest = {room:[712,743,273,118],desk:[743,511,417,215]};
export function caseLayers(room,data,travel) {
  const {view,puzzle:c} = room;
  let html = drawerPieces(view,c,data,travel).map(l=>picture(l.url,l.box,'c1-'+l.key)).join('');
  if (room.reportRead && tableRequest[view]) html += picture(request+'application-ab.png',tableRequest[view],'c1-table-paper');
  if (view === 'sheet') {
    html += picture(sheetArt,[325,59,1120,752],'c1-number-sheet');
    if (c.stencil === 'mounted') html += `<img alt="" class="r2-layer c1-mounted" src="${stencilArt}" style="${rect([693,211,480,480])};transform:rotate(${c.turn*90}deg)">`;
  }
  if (view === 'lock') {
    const {layers,geometry} = data.wheels;
    const ribs = layers['stationary-ribs'], frame = layers['bezel-window'];
    html += picture(cabinet+ribs.file,logical(ribs.xywh));
    for (const w of geometry) {
      const n=c.wheels[w.id-1];
      html += `<i class="c1-face" data-face="${w.id}" style="${rect(logical(w.position))};background-image:url('${cabinet+w.atlas}');background-position:0 ${n/9*100}%"></i>`;
    }
    html += picture(cabinet+'cabinet/moving-bolt.png',logical([1445,415,36,22]),'c1-bolt');
    html += picture(cabinet+frame.file,logical(frame.xywh));
  }
  return html;
}

// Produce intermediate images using the same shaft phases in both directions, including 9 ↔ 0.
export function wheelPhase(element,wheel,from,step,quarter) {
  const row = step>0 ? from : (from+9)%10;
  const column = step>0 ? quarter-1 : 3-quarter;
  element.style.backgroundImage = `url('${runtime}wheel-${wheel}-quarters.png')`;
  element.style.backgroundSize = '300% 1000%';
  element.style.backgroundPosition = `${column*50}% ${row/9*100}%`;
}

export function caseTargets(room,data,hit) {
  const {puzzle:c,view} = room;
  if (!room.reportRead) return '';
  const paths=[];
  function poly(id,label,points,transform='') {
    paths.push(hit(id,label,'M '+points.map(p=>p.join(' ')).join(' L ')+' Z',transform));
  }
  if (tableRequest[view]) {
    const [x,y,w,h]=tableRequest[view];
    poly('application','열람 신청서',[ [x+.03*w,y+.09*h],[x+.94*w,y],[x+w,y+.9*h],[x,y+h] ]);
    const geometry=data.tray.views[view];
    if(c.drawerOpen) {
      const tray=geometry.hitDraftLogical['open-inspect'], front=geometry.hitDraftLogical['open-front'];
      poly('drawer','중앙 서랍 내부 조사',[tray[0],tray[1],front[1],front[2],front[3],front[0]]);
    } else {
      const scale=data.tray.stage[0]/data.tray.raster[0];
      poly('drawer-toggle','중앙 서랍 열기',geometry.closedFrontQuad,`scale(${scale})`);
    }
  }
  if(view==='bookcase') {
    const transform=`translate(${shelfOffset} 0) scale(${shelfFit})`;
    for(const s of data.books.spines) poly('volume-'+s.volume,'제'+s.volume+'권 게재 색인',s.silhouette,transform);
    if(c.unlocked) poly('cabinet','열린 자료 보관함 조사',[[635,390],[1053,389],[1058,583],[633,597]],transform);
  }
  if(view==='drawer'){
    const h=data.tray.views.inside.hitDraftLogical;
    poly('drawer-shut','중앙 서랍 닫기',[[31,871],[1888,871],[1900,905],[1857,1079],[56,1079],[18,905]]);
    poly('sheet','보관 번호표',h['storage-number-sheet']);
    if(c.stencil==='world') poly('stencil','판독지 획득',h['reading-stencil']);
  }
  return paths.join('');
}
export function requestPage(data) {
  const alt=data.application.records.map(e=>e.record+' '+e.originalTitle+'('+e.koreanTitle+')').join(', ');
  return `<img class="r2-layer c1-application" alt="열람 신청서. ${alt}" src="${request}application-ab.png" style="${rect([310,120,1296,804])}">`;
}
export function indexPrint(c,data) {
  const vol=c.volume, layout=data.books.draftInteractions['bookcase-'+digits(vol)];
  const controls=layout.volumeChoices.map((box,i)=>button('volume-'+(i+3),'제'+(i+3)+'권',box,
    'c1-volume'+(i+3===vol?' current':''),'제'+(i+3)+'권')).join('');
  const rows=data.rows.map((r,i)=>({r,i})).filter(({r})=>r.volume===vol);
  const entries=rows.map(({r,i},j)=>button('row-'+i,r.originalTitle+' '+r.koreanTitle+' 제'+r.volume+'권 제'+r.issue+'호',
    layout.rowReadingOrSelectionBounds[j],'c1-entry'+(c.lastRow===i?' marked':''),
    `<span><span class="c1-zh" lang="zh-Hant">${r.originalTitle}</span><span class="c1-ko">${r.koreanTitle}</span></span><span class="c1-issue">제${vol}권 제${r.issue}호</span>`)).join('');
  const headers=[350,1022].map(x=>`<p class="c1-columns" style="left:${x}px"><span>작품명</span><span>게재 권호</span></p>`).join('');
  return `<h1 class="c1-title">게재 색인</h1><h2 class="c1-volume-title" lang="zh-Hant">${volumeNames[vol-3]}</h2>${headers}${controls}${entries}`;
}
export function indexSpread(c,data) {
  const width=1524/950*874;
  return picture(index+'layers/open-volume.png',[960-width/2,86,width,874],'c1-index-book')+
    '<div class="c1-index-print">'+indexPrint(c,data)+'</div>';
}
export function caseControls(room,data) {
  const {view,puzzle:c}=room;
  if(!caseViews.includes(view)) return '';
  let html='';
  if(view==='application') html=requestPage(data);
  if(view==='index')html=indexSpread(c,data);
  if(view==='sheet') {
    html=button('sheet-target','보관 번호표에 판독지 놓기',[325,59,1120,752],'c1-sheet-target');
    if(c.stencil==='mounted') html += button('rotate','판독지 시계 방향으로 회전',[774,772,230,64],'c1-paper-action','<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20 11a8 8 0 1 0-2 7M20 4v7h-7"/></svg> 회전')+
      button('detach','판독지 분리',[1016,772,180,64],'c1-paper-action','분리');
  }
  if(view==='lock') html=data.wheels.geometry.map(w=>{
    const i=w.id-1,n=c.wheels[i];
    return `<button class="c1-dial" data-r2="wheel-${i}" aria-label="${i+1}번째 숫자 휠, ${n}" title="위·아래 클릭 또는 세로로 돌리기" style="${rect(logical(w.hitNative))}"></button>`;
  }).join('');
  const close=view==='sheet'?[1388,69,46,46]:view==='application'?[1554,122,48,48]:[1674,86,58,58];
  return html+button('case-close','이전 조사면으로 돌아가기',close,'c1-close '+view,'×');
}


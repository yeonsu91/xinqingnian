import { works } from './editorial-circulation.js';
import { showIssueResult } from './editorial-result.js';
import { editorialArt } from './editorial-view.js';

// Each strand has a separate plane so the crossing and knot can tighten in order.
function cordPlane(paths) {
  const layer = document.createElement('canvas');
  layer.width = 720;
  layer.height = 900;
  layer.ariaHidden = 'true';
  const ctx = layer.getContext('2d');
  ctx.scale(2,2);
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const path of paths) {
    const strand = new Path2D(path);
    ctx.save();
    ctx.translate(1,2);
    ctx.strokeStyle = '#38221674';
    ctx.lineWidth = 4.8;
    ctx.stroke(strand);
    ctx.restore();
    ctx.lineWidth = 4.1;
    ctx.strokeStyle = '#58452f';
    ctx.stroke(strand);
    ctx.lineWidth = 2.9;
    ctx.strokeStyle = '#b19366';
    ctx.stroke(strand);
    ctx.save();
    ctx.setLineDash([1,2.6]);
    ctx.strokeStyle = '#e1c59b';
    ctx.lineWidth = 1.45;
    ctx.stroke(strand);
    ctx.restore();
  }
  return layer;
}

function buildPacket(result) {
  const packet = document.createElement('div');
  packet.className = 'press-packet';
  const sheets = result.items.map((item,i)=>{
    const sheet = document.createElement('div');
    sheet.className = 'press-sheet';
    sheet.dataset.work = item.id;
    sheet.style.setProperty('--spread-x',i%2 ? '11cqw' : '-11cqw');
    sheet.style.setProperty('--spread-y',i<2 ? '-9.3cqw' : '9.3cqw');
    sheet.style.setProperty('--tilt',[-2,1.5,1,-1.5][i]+'deg');
    sheet.innerHTML = '<img alt="" draggable="false"><strong></strong><small></small>';
    sheet.querySelector('img').src = editorialArt+'manuscripts/'+works.get(item.id).art;
    sheet.querySelector('strong').textContent = item.workTitle;
    sheet.querySelector('small').textContent = item.option ? item.title : '기본 문안';
    if (item.id===result.representativeId) {
      const ribbon = document.createElement('span');
      ribbon.className = 'rep-ribbon';
      sheet.append(ribbon);
    }
    return sheet;
  });
  const lead = sheets.find(sheet=>sheet.dataset.work===result.representativeId);
  const others = sheets.filter(sheet=>sheet!==lead);
  [...others,lead].forEach((sheet,i)=>{
    sheet.style.zIndex = i+1;
    sheet.style.setProperty('--rest','translate('+((3-i)*.12)+'cqw,'+((3-i)*.15)+'cqw) rotate('+[-1.3,.8,-.7,0][i]+'deg)');
    packet.append(sheet);
  });
  const cover = document.createElement('div');
  cover.className = 'press-wrapper';
  cover.innerHTML = '<header><span lang="zh-Hant">新青年 編輯部</span><small>2026</small></header>'
    +'<div class="press-label"><small>인쇄소 전달용</small><strong>발행 원고</strong><span></span></div>';
  cover.querySelector('.press-label span').textContent = '수록 4편 / 대표 원고 '+result.items.find(item=>item.id===result.representativeId).workTitle;
  const cords = [
    cordPlane(['M100,-4 C99,59 104,191 102,279 S105,402 105,454']),
    cordPlane(['M-3,283 C51,284 75,280 103,279 S246,274 364,275']),
    cordPlane(['M103,279 C83,280 53,271 58,257 C62,244 89,258 103,278',
      'M104,278 C111,262 135,238 141,251 C148,264 120,276 105,281',
      'M104,278 C95,283 91,299 78,309 Q70,318 66,326',
      'M105,279 C111,293 130,297 134,310','M97,276 Q101,273 109,281 L104,285 Q102,280 98,282 Z'])
  ];
  const pick = document.createElement('button');
  pick.type = 'button';
  pick.className = 'press-pick';
  pick.innerHTML = '<span>원고 묶음 집어 들기</span>';
  packet.append(cover,...cords,pick);
  return {packet,sheets,lead,others,cover,cords,pick};
}

export function collectedPacket(result) {
  const {packet, pick} = buildPacket(result);
  pick.remove();
  packet.setAttribute('role','img');
  packet.ariaLabel = packet.querySelector('.press-label span').textContent;
  return packet;
}

export function publicationDesk(desk,{state,advance,exit,clock,reduced,cue,focus,phase,lock}) {
  let parts, report, moving = false;
  function ready() {
    parts = buildPacket(state().issueResult);
    desk.append(parts.packet);
    parts.pick.onclick = collect;
  }
  const animate = (node,frames,ms,delay=0) => clock.play(node.animate(frames,{
    duration:reduced()?45:ms,delay:reduced()?0:delay,easing:'ease-in-out',fill:'backwards'
  }));
  async function prepare() {
    if (moving || state().bundleStage) return;
    moving = true;
    lock(true);
    try {
      if (!await advance('prepare-bundle')) return;
      phase('bundle-assembling');
      ready();
      const {packet,sheets,lead,others,cover,cords,pick} = parts;
      packet.dataset.assembling = '';
      pick.hidden = true;
      cover.hidden = true;
      cords.forEach(c=>c.hidden=true);
      for (const sheet of sheets) sheet.classList.add('spread');
      cue('editorialPage');
      await animate(report,[{opacity:1},{opacity:0,transform:reduced()?'none':'translateY(2%) scale(.96)'}],350);
      report.remove();
      const gather=(sheet,ms,delay=0)=>{
        const from = getComputedStyle(sheet).transform;
        sheet.classList.remove('spread');
        return animate(sheet,reduced()?[{opacity:.65},{opacity:1}]:[{transform:from},{transform:getComputedStyle(sheet).transform}],ms,delay);
      };
      cue('assignmentSlide');
      await Promise.all(others.map((sheet,i)=>gather(sheet,430,i*60)));
      cue('paperAlign');
      await gather(lead,400);
      cue('assignmentUnfold');
      cover.hidden=false;
      await animate(cover,[{opacity:.05,transform:reduced()?'none':'perspective(60cqw) translateY(-6%) rotateX(35deg)'},{opacity:1,transform:'none'}],400);
      cue('bindingPull');
      cords.forEach(c=>c.hidden=false);
      const [warp,weft,knot]=cords;
      await Promise.all([
        animate(warp,[{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0)'}],230),
        animate(weft,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}],230,130),
        animate(knot,[{opacity:0,scale:'1.05'},{opacity:1,scale:'1'}],180,320)
      ]);
      delete packet.dataset.assembling;
      pick.hidden=false;
      phase('bundle-ready');
    } finally {
      moving=false;
      lock(false);
      if (parts) focus('.press-pick');
    }
  }

  async function collect() {
    if (moving || state().bundleStage!=='ready') return;
    moving=true;
    lock(true);
    let collected=false;
    try {
      collected=await advance('collect-bundle');
      if (!collected) return;
      phase('bundle-lifting');
      parts.pick.hidden=true;
      cue('assignmentSlide');
      await animate(parts.packet,reduced()?[{opacity:1},{opacity:0}]:[
        {opacity:1,transform:'none'}, {opacity:1,transform:'translateY(-6%) scale(1.07) rotate(-2deg)',offset:.5},
        {opacity:0,transform:'translateY(40%) scale(1.17) rotate(-3deg)'}],560);
      parts.packet.remove();
    } finally {
      moving=false;
      lock(false);
    }
    if (collected) await exit();
  }

  function show() {
    if (state().bundleStage==='ready') {
      ready();
      focus('.press-pick');
    } else {
      report=showIssueResult(desk,state().issueResult,state().bundleStage==='collected'?null:prepare);
      focus('#result-name');
    }
  }
  return {show};
}

import { works } from './editorial-circulation.js';
import { editorialArt } from './editorial-view.js';
import { variants } from './manuscript-variants.js';

function travel(from, to) {
  const dx = to.left + to.width/2 - from.left - from.width/2;
  const dy = to.top + to.height/2 - from.top - from.height/2;
  return 'translate('+dx+'px,'+dy+'px) scale('+to.width/from.width+','+to.height/from.height+')';
}

export function representativeProof(desk,{state,preview,clock,reduced,cue}) {
  let sheet, options, panel, content;

  function renderChoice() {
    if (!panel) return;
    const {representativeId:id, previewOption:key} = state();
    const work = works.get(id), copy = variants[id].options[key];
    content.querySelector('h2').textContent = copy ? copy.title : work.coverLine;
    const body = (copy ? copy.intro : work.intro).split(/\n\s*\n/).map(text => {
      const p = document.createElement('p');
      p.textContent = text;
      return p;
    });
    content.querySelector('.rep-intro').replaceChildren(...body);
    const closing = content.querySelector('.rep-closing');
    closing.textContent = copy?.closingLine ?? '';
    closing.hidden = !copy;
    for (const button of options.children) {
      button.setAttribute('aria-pressed', String(button.dataset.repOption === key));
    }
  }

  function mount(id) {
    if (panel) return;
    const work = works.get(id);
    panel = document.createElement('section');
    panel.className = 'rep-workspace';
    panel.ariaLabel = '대표 원고 교정쇄와 편집안';
    panel.innerHTML = '<article class="rep-proof"><span class="rep-ribbon" aria-hidden="true"></span>'
      +'<header class="rep-mast"><span><b lang="zh-Hant">新青年</b> 2026</span><span>대표 원고 교정쇄</span></header>'
      +'<div class="rep-source"><img draggable="false"><div><p class="rep-original" lang="zh-Hant"></p>'
      +'<h3></h3><p class="rep-author"></p><p class="rep-translator"></p></div></div>'
      +'<div class="rep-copy" aria-live="polite" aria-atomic="true"><h2></h2><div class="rep-intro"></div>'
      +'<p class="rep-closing"></p></div></article><div class="rep-options" role="group" aria-label="편집안 비교"></div>';
    sheet = panel.querySelector('.rep-proof');
    content = sheet.querySelector('.rep-copy');
    options = panel.querySelector('.rep-options');
    const art = sheet.querySelector('img');
    art.src = editorialArt+'manuscripts/'+work.art;
    art.alt = work.title.ko+' 삽화';
    sheet.querySelector('.rep-original').textContent = work.title.zh;
    sheet.querySelector('h3').textContent = work.title.ko;
    sheet.querySelector('.rep-author').textContent = work.author;
    sheet.querySelector('.rep-translator').textContent = variants[id].translator;
    for (const [key,copy] of Object.entries(variants[id].options)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rep-option';
      button.dataset.repOption = key;
      button.innerHTML = '<span class="rep-letter" aria-hidden="true"></span><span><small></small><strong></strong></span>';
      button.querySelector('.rep-letter').textContent = key;
      button.querySelector('small').textContent = '편집안 '+key+' / '+copy.label;
      button.querySelector('strong').textContent = copy.title;
      button.onclick = () => {
        if (panel.inert || state().previewOption === key || !preview(id,key)) return;
        renderChoice();
        cue('paperAlign');
        content.getAnimations().forEach(animation => animation.cancel());
        if (!reduced()) clock.play(content.animate([{opacity:.67},{opacity:1}],{duration:160}));
      };
      options.append(button);
    }
    desk.append(panel);
    renderChoice();
  }

  function show(id) {
    mount(id);
    desk.classList.add('editing-representative');
    for (const paper of desk.querySelectorAll('[data-filed]')) {
      paper.hidden = paper.dataset.filed === id;
    }
    panel.inert = false;
  }

  async function unfold(id, tray) {
    mount(id);
    panel.inert = true;
    sheet.style.visibility = options.style.visibility = 'hidden';
    const cards = [...tray.querySelectorAll('.tray-manuscript')];
    const chosen = cards.find(card => card.querySelector('[data-tray-work]').dataset.trayWork === id);
    const ribbon = document.createElement('span');
    ribbon.className = 'rep-ribbon';
    ribbon.ariaHidden = 'true';
    chosen.append(ribbon);
    const short = reduced();
    const play = (node,frames,ms) => clock.play(node.animate(frames,{
      duration:short ? 45 : ms, easing:'ease-in-out',fill:'both'
    }));
    try {
      await play(ribbon,short ? [{opacity:0},{opacity:1}] : [{transform:'scaleY(.12)'},{transform:'scaleY(1)'}],250);
      cue('assignmentSlide');
      await Promise.all(cards.filter(card=>card!==chosen).map(async card=>{
        const otherId = card.querySelector('[data-tray-work]').dataset.trayWork;
        const destination = desk.querySelector('[data-filed="'+otherId+'"]');
        const move = travel(card.getBoundingClientRect(),destination.getBoundingClientRect());
        await play(card,short ? [{opacity:1},{opacity:0}] : [{transform:'none'},{transform:move}],500);
        card.style.visibility = 'hidden';
        destination.style.visibility = 'visible';
      }));
      const from = chosen.getBoundingClientRect();
      tray.hidden = true;
      sheet.style.visibility = '';
      cue('assignmentUnfold');
      await play(sheet,short ? [{opacity:0},{opacity:1}] : [
        {transform:travel(sheet.getBoundingClientRect(),from),opacity:.75},{transform:'none',opacity:1}
      ],350);
      options.style.visibility = '';
      await Promise.all([...options.children].map((button,i)=>{
        const start = {transform:'translate(8%,'+(-10*i)+'%) rotate(-2deg)',opacity:0};
        return clock.play(button.animate(short ? [{opacity:0},{opacity:1}] : [start,{transform:'none',opacity:1}],{
          duration:short?50:300,delay:short?0:i*50,fill:'backwards',easing:'ease-out'
        }));
      }));
    } finally {
      tray.hidden = true;
      sheet.style.visibility = options.style.visibility = '';
      show(id);
    }
  }
  return {show,unfold,renderChoice};
}

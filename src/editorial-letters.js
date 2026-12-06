import { proofPhase } from './editorial-circulation.js';
import { letters } from './reader-letter-text.js';
import { editorialArt } from './editorial-view.js';
import { readerClip, clipImages } from './editorial-clip.js';
import { place } from './art.js';

// Logical desktop coordinates and the physical dimensions of each envelope.
const envelopes = [
  { box: [469,305,294,167], turn: -4 },
  { box: [825,292,256,184], turn: 1.5 },
  { box: [1156,312,279,157], turn: -1.4 },
  { box: [651,610,253,177], turn: -2 },
  { box: [982,613,307,162], turn: 3.2 },
];
const ids = letters.map(letter => letter.id);
export function readerState(raw,experimentStatus='inbox',collection={}) {
  const spread = raw?.spread === true;
  const read = ids.filter(id => spread && Array.isArray(raw.read) && raw.read.includes(id));
  const confirmed = read.length===ids.length && read.includes(raw?.confirmed) ? raw.confirmed : null;
  const tentative = confirmed || (read.includes(raw?.tentative) ? raw.tentative : null);
  const bundled = !!confirmed && raw.bundled===true;
  const arrived = bundled && raw.arrived===true;
  const manuscriptTask = proofPhase(collection) ?? (collection.finalManuscripts ? 'manuscripts-finalized' : collection.manuscripts ? 'manuscripts-spread' : 'manuscripts-ready');
  const task = arrived ? ({inbox:'tarantella-inbox',instruction:'tarantella-instruction',work:'tarantella-work',complete:manuscriptTask})[experimentStatus]
    : confirmed?'filing-letters':spread?'reader-letters':'awaiting-letters';
  return { spread, read, current: read.includes(raw?.current) ? raw.current : null,
    tentative, confirmed, selectionFinal:!!confirmed, readerPurpose:letters.find(l=>l.id===confirmed)?.readerPurpose ?? null,
    bundled, arrived, task };

}
const stationery = editorialArt + 'assignment/';
export const readerImages = ['sheet','folded','seal','seal-released'].map(name => stationery + name + '.png').concat(clipImages);
function envelope(letter) {
  return `<i class="post-base"></i><i class="post-lid-wrap"><i class="post-lid"></i></i>
    <img class="post-insert" alt="" draggable="false" src="${stationery}folded.png">
    <i class="post-front"></i><i class="post-closed"><i class="post-lid"></i></i>
    <i class="post-wax"></i><i class="post-released"></i>
    <small lang="en">LETTER ${letter.id.slice(-2)}</small>`;
}
function paper(letter) {
  return `<article class="post-page commission-page" data-stock="${letter.id}" role="dialog" aria-labelledby="post-heading">
    <div class="post-copy commission-copy"><header><span lang="zh-Hant">讀者來信</span><small lang="en"> / LETTER ${letter.id.slice(-2)}</small></header>
    <h2 id="post-heading">${letter.heading}</h2>
    <div class="post-prose">${letter.paragraphs.map(p=>'<p>'+p+'</p>').join('')}</div>
    <footer>${letter.signature}</footer><button type="button" data-assignment-close aria-label="독자 편지 닫기">×</button>
    </div></article>`;
}

export function readerLetters({experiment,scene, clock, reduced, cue, lock, phase, focus, progress, save}) {
  const desk = () => scene.querySelector('.editorial-desk');
  const row = () => desk().querySelector('.post-array');
  const button = id => row().querySelector('[data-letter="'+id+'"]');
  const motion = (node, frames, duration) => clock.play(node.animate(frames, {
    duration: reduced() ? Math.round(duration*.17) : duration, easing:'ease-in-out',
  }));
  const selection = readerClip({experiment,desk,row,envelopes,letters,clock,reduced,cue,lock,phase,focus,progress,save});
  function mount() {
    desk().querySelector('[data-assignment-target=inbox]')?.remove();
    desk().querySelector('[data-editorial-prop="PROP-R03-INCOMING-LETTERS"]').hidden = true;
    desk().querySelector('[data-incoming-shadow]').hidden = true;
    desk().dataset.assignment = 'letters';
    const group = document.createElement('div');
    group.className = 'post-array';
    for (const [i,letter] of letters.entries()) {
      const node = document.createElement('button');
      node.type = 'button';
      node.dataset.letter = letter.id;
      node.style.cssText = place(envelopes[i].box) + ';--turn:'+envelopes[i].turn+'deg';
      node.dataset.read = String(progress().read.includes(letter.id));
      node.ariaLabel = letter.id + ' ' + letter.heading;
      node.innerHTML = envelope(letter);
      node.onclick = () => { if (!selection.clicked(letter.id)) open(letter); };
      group.append(node);
    }
    desk().append(group);
  }
  async function spread() {
    if (row()) return;
    lock(true);
    phase('letters-moving');
    mount();
    cue('editorialPage');
    try {
      await Promise.all(Array.from(row().children, (node,i) => {
        const { box:[x,y,w,h], turn } = envelopes[i];
        const shift = (dx,dy,k,angle) => 'translate('+dx/w*100+'%,'+dy/h*100+'%) scale('+k+') rotate('+angle+'deg)';
        return motion(node, [
          { transform:shift(74-x,104+22*(4-i)-y,.79,0) },
          { transform:shift(76-x,80+18*(4-i)-y,.84,-2),offset:.208 },
          { transform:shift(-15,7,1.03,turn-2),offset:.74+i*.012 },
          { transform:'rotate('+turn+'deg)' },
        ],1200);
      }));
      cue('paperAlign');
      save({spread:true,read:[],current:null});
      selection.mount();
      phase('letters-ready');
    } finally { lock(false); }
    focus('[data-letter="LETTER-01"]');
  }
  function showPage(letter) {
    row().inert = true;
    selection.block(true);
    desk().insertAdjacentHTML('beforeend','<div class="post-overlay commission-overlay"><div class="commission-dimmer"></div>'+paper(letter)+'</div>');
    desk().querySelector('[data-assignment-close]').onclick = () => {
      save({...progress(),current:null});
      desk().querySelector('.post-overlay').remove();
      row().inert = false;
      selection.block(false);
      phase(selection.stable());
      focus('[data-letter="'+letter.id+'"]');
    };
  }
  async function open(letter) {
    if (row().inert || desk().querySelector('.post-overlay')) return;
    lock(true);
    row().inert = true;
    selection.block(true);
    phase('letter-opening');
    const node = button(letter.id);
    const first = !progress().read.includes(letter.id);
    try {
      if (first) {
        cue('assignmentSeal');
        await motion(node.querySelector('.post-wax'),[{opacity:1},{opacity:0}],110);
        node.dataset.read = 'true';
        cue('editorialPage');
        await motion(node.querySelector('.post-lid-wrap'),[{transform:'scaleY(1)'},{transform:'scaleY(-.62)'}],170);
        cue('assignmentSlide');
        await motion(node.querySelector('.post-insert'),[{transform:'translateY(0)'},{transform:'translateY(-65%)'}],180);
      }
      showPage(letter);
      const sheet = desk().querySelector('.post-page');
      const from = node.getBoundingClientRect(), to = sheet.getBoundingClientRect();
      const dx = from.x+from.width/2-to.x-to.width/2, dy=from.y+from.height/2-to.y-to.height/2;
      if (first) cue('assignmentUnfold');
      await Promise.all([
        motion(sheet,[{transform:'translate('+dx+'px,'+dy+'px) scale(.34,.24)'},{transform:'none'}],first?240:160),
        motion(desk().querySelector('.post-overlay .commission-dimmer'),[{opacity:0},{opacity:1}],first?240:160),
      ]);
      save({...progress(),spread:true,read:[...new Set([...progress().read,letter.id])],current:letter.id});
      phase('letter-reading');
    } finally { lock(false); }
    focus('[data-assignment-close]');
  }
  function resume() {
    mount();
    if (progress().confirmed) selection.restore(); else selection.mount();
    const current = letters.find(letter=>letter.id===progress().current);
    if (current) {
      showPage(current);phase('letter-reading');focus('[data-assignment-close]');
    } else if (!progress().confirmed) { phase('letters-ready');focus('[data-letter="LETTER-01"]'); }
  }
  return {spread,resume};
}

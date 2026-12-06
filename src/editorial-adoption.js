import { editorialArt } from './editorial-view.js';

function filedSheet(work) {
  const sheet = document.createElement('div');
  sheet.className = 'filed-sheet';
  const image = new Image();
  image.src = editorialArt + 'manuscripts/' + work.art;
  image.alt = '';
  image.draggable = false;
  const title = document.createElement('span');
  title.className = 'filed-title';
  title.textContent = work.title.ko;
  const mark = document.createElement('span');
  mark.lang = 'zh-Hant';
  mark.className = 'adoption-imprint';
  mark.textContent = '採用';
  sheet.append(image, title, mark);
  return sheet;
}

function centerOffset(from, to) {
  const x = to.left + to.width / 2 - from.left - from.width / 2;
  const y = to.top + to.height / 2 - from.top - from.height / 2;
  return 'translate(' + x + 'px,' + y + 'px)';
}

export function adoptionStation(desk, { clock, reduced, cue }) {
  const tray = desk.querySelector('[data-editorial-prop="PROP-R03-ADOPTED-TRAY"]');
  const stampArt = desk.querySelector('[data-editorial-prop="PROP-R03-STAMP"]');
  const stack = document.createElement('section');
  stack.className = 'adopted-stack';
  stack.ariaLabel = '채택 원고함';
  stack.style.cssText = tray.style.cssText;
  stack.style.zIndex = 23;
  desk.append(stack);

  function shelve(work) {
    const sheet = filedSheet(work);
    sheet.dataset.filed = work.id;
    sheet.setAttribute('aria-label', work.title.ko + ' 채택');
    stack.append(sheet);
    return sheet;
  }

  function prepare(overlay, onStamp) {
    const stamp = document.createElement('button');
    stamp.className = 'adoption-stamp';
    stamp.type = 'button';
    stamp.ariaLabel = stamp.title = '채택 도장 찍기';
    stamp.style.cssText = stampArt.style.cssText;
    const image = new Image();
    image.src = stampArt.src;
    image.alt = '';
    image.draggable = false;
    stamp.append(image);
    overlay.append(stamp);
    stamp.onclick = onStamp;
  }

  async function file(overlay, work) {
    const stamp = overlay.querySelector('.adoption-stamp');
    const book = overlay.querySelector('.manuscript-book');
    const plate = book.querySelector('.book-plate');
    const paper = book.querySelector('.book-text');
    const imprint = document.createElement('span');
    imprint.className = 'adoption-imprint book-imprint';
    imprint.lang = 'zh-Hant';
    imprint.textContent = '採用';
    paper.append(imprint);
    book.getAnimations({subtree:true}).forEach(a => a.cancel());
    const move = centerOffset(stamp.getBoundingClientRect(), imprint.getBoundingClientRect());
    const short = reduced();
    const animate = (node, frames, ms) => clock.play(node.animate(frames, {
      duration:ms, easing:'ease-in-out', fill:'forwards'
    }));

    await animate(stamp, short ? [{opacity:1},{opacity:.85}] :
      [{transform:'none'},{transform:move+' scale(1.06)'}], short ? 30 : 200);
    cue('stamp');
    imprint.style.visibility = 'visible';
    await animate(stamp, short ? [{opacity:.85},{opacity:1}] :
      [{transform:move+' scale(1.06)'},{transform:move+' scale(.96)',offset:.38},
       {transform:move+' scale(1.02)'}], short ? 45 : 150);
    await animate(stamp, short ? [{opacity:1},{opacity:1}] :
      [{transform:move+' scale(1.02)'},{transform:'none'}], short ? 25 : 300);

    cue('editorialPage');
    if (short) {
      shelve(work);
      return;
    }
    const face = filedSheet(work);
    face.classList.add('fold-back');
    plate.append(face);
    book.classList.add('folding');
    await animate(plate, [{transform:'rotateY(0deg)'},{transform:'rotateY(180deg)'}], 350);
    const folded = paper.getBoundingClientRect();
    // Fly the same sheet that will remain in the tray. Flush the backdrop first
    // so the lower desk layers can display the moving sheet above the books.
    overlay.hidden = true;
    cue('assignmentSlide');
    const destination = shelve(work);
    const slot = destination.getBoundingClientRect();
    const start = centerOffset(slot, folded) + ' scale(' + folded.width / slot.width + ',' + folded.height / slot.height + ')';
    stack.classList.add('filing');
    try {
      await animate(destination, [{transform:start},{transform:'none'}], 450);
    } finally {
      stack.classList.remove('filing');
    }
  }
  return { prepare, file, shelve };
}

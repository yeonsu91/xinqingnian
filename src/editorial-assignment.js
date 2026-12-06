import { editorialArt } from './editorial-view.js';

const directory = editorialArt + 'assignment/';
const envelope = 'PROP-R03-ASSIGNMENT-ENVELOPE';
const tray = 'PROP-R03-INCOMING-TRAY';
const parts = ['lining', 'flap-inner', 'folded', 'pocket', 'flap', 'seal', 'seal-released'];
export const assignmentImages = [...parts, 'sheet'].map(name => directory + name + '.png');

function letter() {
  return `<article class="commission-page" role="dialog" aria-labelledby="commission-title">
    <div class="commission-copy">
      <header><span lang="zh-Hant">新青年 編輯部</span><h2 id="commission-title">편집 의뢰서</h2>
      <small lang="en">SPECIAL ISSUE 2026</small></header>
      <div class="commission-body">
        <p>한 세기 전 『신청년』에 소개된 수많은 이야기가 이곳에 모여 있습니다.</p>
        <p>그중 오늘날의 독자에게 전하고 싶은 글을 골라 새로운 특별호를 만들어 주십시오.</p>
        <p>어떤 글을 선택할지, 누구에게 전할지, 어떻게 소개할지는 모두 당신의 판단에 맡기겠습니다.</p>
      </div>
      <dl><div><dt>발행물</dt><dd><span lang="zh-Hant">新青年</span> 2026</dd></div>
      <div><dt>수록 원고</dt><dd>4편</dd></div></dl>
      <footer><p>당신의 첫 업무는 독자들의 편지를 읽는 것입니다.</p>
      <span lang="zh-Hant">新青年 編輯部</span></footer>
      <button type="button" data-assignment-close aria-label="편집 의뢰서 닫기">×</button>
    </div></article>`;
}

export function assignment({ scene, clock, reduced, cue, lock, phase, focus, commit, post, isSpread }) {
  const find = selector => scene.querySelector(selector);
  const prop = id => find('[data-editorial-prop="' + id + '"]');
  const desk = () => find('.editorial-desk');

  function target(id, name, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'commission-hit';
    button.dataset.assignmentTarget = name;
    button.ariaLabel = label;
    button.style.cssText = prop(id).style.cssText;
    desk().append(button);
    return button;
  }
  function removeEnvelope() {
    prop(envelope)?.remove();
    find('.commission-envelope')?.remove();
    find('[data-assignment-shadow]')?.remove();
  }
  function ready() {
    phase('assignment-ready');
    desk().dataset.assignment = 'ready';
    target(envelope, 'open', '편집 의뢰서 봉투 열기').onclick = open;
    focus('[data-assignment-target="open"]');
  }
  function inbox() {
    removeEnvelope();
    find('.commission-overlay')?.remove();
    if (isSpread()) { post.resume(); return; }
    phase('inbox-ready');
    desk().dataset.assignment = 'inbox';
    target(tray, 'inbox', '독자 편지 수신함').onclick = post.spread;
    focus('[data-assignment-target="inbox"]');
  }
  function overlay() {
    desk().insertAdjacentHTML('beforeend','<div class="commission-overlay"><div class="commission-dimmer"></div>' + letter() + '</div>');
  }
  function read() {
    if (!find('.commission-overlay')) overlay();
    desk().dataset.assignment = 'reading';
    phase('assignment-reading');
    const close = find('[data-assignment-close]');
    close.onclick = () => {
      if (desk().dataset.assignment !== 'reading') return;
      commit('done');
      inbox();
    };
    focus('[data-assignment-close]');
  }
  function shellLayers(box) {
    const shell = document.createElement('div');
    shell.className = 'commission-envelope';
    shell.style.cssText = box;
    shell.innerHTML = parts.map(part => '<img data-part="' + part + '" alt="" src="' + directory + part + '.png">').join('');
    desk().append(shell);
    return shell;
  }
  async function open(event) {
    if (desk().dataset.assignment !== 'ready') return;
    const box = prop(envelope).style.cssText;
    event.currentTarget.remove();
    lock(true);
    desk().dataset.assignment = 'opening';
    phase('assignment-opening');
    prop(envelope).hidden = true;
    const shell = shellLayers(box);
    const part = name => shell.querySelector('[data-part="' + name + '"]');
    const short = reduced();
    const move = (node, frames, duration) => clock.play(node.animate(frames, {
      duration: short ? Math.round(duration * .16) : duration, fill: 'forwards', easing: 'ease-in-out',
    }));
    try {
      cue('assignmentSeal');
      await move(part('seal'), [{ transform:'none' }, { transform:'translate(1%, -1.8%) rotate(-2deg)',opacity:0 }],250);
      part('seal-released').style.opacity = '1';
      cue('editorialPage');
      await Promise.all([
        move(part('flap'), [{transform:'scaleY(1)'},{transform:'scaleY(0)',offset:.5},{transform:'scaleY(0)'}],300),
        move(part('flap-inner'), [{transform:'scaleY(0)'},{transform:'scaleY(0)',offset:.5},{transform:'scaleY(-1)'}],300),
      ]);
      cue('assignmentSlide');
      await move(part('folded'), [{transform:'translateY(0)'},{transform:'translateY(-105%)'}],400);
      part('folded').hidden = true;
      overlay();
      cue('assignmentUnfold');
      const page = find('.commission-page');
      const leaf = document.createElement('i');
      leaf.className = 'commission-fold';
      page.prepend(leaf);
      await Promise.all([
        move(leaf, [{transform:'perspective(52cqw) rotateX(-163deg)',filter:'brightness(.83)'},
          {transform:'perspective(52cqw) rotateX(0deg)',filter:'brightness(1)'}],450),
        move(page, [{transform:'translate(-.6%, -16%) scale(.42,.19)'},{transform:'translate(-.3%, -6%) scale(.62,.45)',offset:.48},{transform:'none'}],450),
        move(find('.commission-dimmer'), [{opacity:0},{opacity:1}],450),
      ]);
      leaf.remove();
      commit('reading');
      shell.dataset.open = 'true';
      read();
    } finally {
      lock(false);
      if (desk()?.dataset.assignment === 'reading') focus('[data-assignment-close]');
    }
  }
  return { show(status) {
    if (status === 'done') inbox();
    else if (status === 'reading') {
      shellLayers(prop(envelope).style.cssText).dataset.open = 'true';
      prop(envelope).hidden = true;
      read();
    }
    else ready();
  } };
}

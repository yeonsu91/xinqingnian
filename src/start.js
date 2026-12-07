import {finishRestart, resetPending, syncReset} from './progress-reset.js';

window.addEventListener('pageshow', syncReset);
window.addEventListener('storage', syncReset);
if (resetPending) {
  try { await finishRestart(); }
  catch {
    const scene = document.getElementById('scene');
    scene.innerHTML = '<button type="button" class="resume-retry">기록 삭제를 마치지 못했습니다. 다시 시도</button>';
    scene.firstElementChild.onclick = () => location.reload();
    scene.firstElementChild.focus();
  }
} else {
  await import('./app.js');
}

// A reset generation keeps suspended tabs and their pending writes out of a new game.
export const gameSaveKey = 'new-youth-archive:v1';
export const exhibitionProgressPrefix = 'new-youth-archive:exhibition:v1:';
export const exhibitionEndingPrefix = 'new-youth-archive:exhibition-ending:v1:';
export const exhibitionVisitKey = 'new-youth-archive:exhibition:visit';
const printingDatabase = 'new-youth-archive:printing:v1';
const generationKey = 'new-youth-archive:reset';
const editorialKeys = ['new-youth-archive:editorial:v1', 'new-youth-archive:room03:step02-c-review'];

function readGeneration() {
  try { return localStorage.getItem(generationKey); } catch { return null; }
}
const generation = readGeneration();
export const resetPending = generation?.startsWith('{');
export const currentGame = () => !resetPending && readGeneration() === generation;

export function requestRestart(settings) {
  if (currentGame()) localStorage.setItem(generationKey, JSON.stringify({id:crypto.randomUUID(), settings}));
  location.reload();
}

function clearJournal() {
  sessionStorage.removeItem(exhibitionVisitKey);
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith('new-youth-archive:printing:pending:') ||
        editorialKeys.some(editor => key === editor + ':pending-manuscript')) sessionStorage.removeItem(key);
  }
}

export function syncReset() {
  if (readGeneration() !== generation) location.reload();
}

// A restored or duplicated tab may have an old journal even after the reset finished.
if (generation && !resetPending) {
  try {
    if (sessionStorage.getItem(generationKey) !== generation) {
      clearJournal();
      sessionStorage.setItem(generationKey, generation);
    }
  } catch { /* session storage can be disabled */ }
}

export function openPrintingDatabase() {
  return new Promise((resolve,reject) => {
    const open = indexedDB.open(printingDatabase, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('drafts');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

export async function finishRestart() {
  async function finish() {
    if (readGeneration() !== generation) return;
    const {id, settings} = JSON.parse(generation);
    const db = await openPrintingDatabase();
    try {
      await new Promise((resolve,reject) => {
        const tx = db.transaction('drafts','readwrite');
        tx.objectStore('drafts').clear();
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
      });
      if (readGeneration() !== generation) return;
      clearJournal();
      for (const key of editorialKeys) localStorage.removeItem(key);
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(exhibitionProgressPrefix) || key.startsWith(exhibitionEndingPrefix)) localStorage.removeItem(key);
      }
      localStorage.setItem(gameSaveKey, JSON.stringify({settings}));
      localStorage.setItem(generationKey, id);
    } finally { db.close(); }
  }
  if (navigator.locks) await navigator.locks.request(generationKey, finish);
  else await finish();
  location.reload();
}

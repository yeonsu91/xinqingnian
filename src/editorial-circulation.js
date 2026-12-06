import { catalog } from './manuscript-catalog.js';

import { savedIssue } from './issue-result.js';

export const works = new Map(catalog.map(work => [work.id, work]));
export const filePageSize = 6;

const validBatch = ids => Array.isArray(ids) && ids.length === 3 && new Set(ids).size === 3
  && ids.every(id => works.has(id));

const validOption = key => ['A','B','C'].includes(key);

export function proofPhase({representativeId,editingId,issueResult,bundleStage}) {
  if (bundleStage==='ready') return 'bundle-ready';
  if (issueResult) return 'issue-result';
  if (!representativeId) return null;
  if (!editingId) return 'issue-editing';
  return editingId === representativeId ? 'representative-proof' : 'manuscript-proof';
}

export function manuscriptState(saved = {}) {
  const history = saved.deliveredManuscripts;
  const validHistory = Array.isArray(history) && history.length > 0 && history.length % 3 === 0
    && new Set(history).size === history.length && history.every(id => works.has(id));
  const deliveredManuscripts = validHistory ? history : validBatch(saved.manuscripts) ? saved.manuscripts : [];
  const manuscripts = deliveredManuscripts.length ? deliveredManuscripts.slice(-3) : null;
  const final = saved.finalManuscripts;
  const finalManuscripts = Array.isArray(final) && final.length === 4 && new Set(final).size === 4
    && final.every(id => deliveredManuscripts.includes(id)) ? [...final] : null;
  const representativeId = finalManuscripts?.includes(saved.representativeId) ? saved.representativeId : null;
  // The first required proof is also the entry point for saves made before individual editing.
  const confirmedEdits = {};
  let editingId = representativeId;
  if (representativeId && validOption(saved.confirmedEdits?.[representativeId])) {
    for (const id of finalManuscripts) {
      if (validOption(saved.confirmedEdits[id])) confirmedEdits[id] = saved.confirmedEdits[id];
    }
    editingId = finalManuscripts.includes(saved.editingId) ? saved.editingId : null;
  }
  const issueResult = savedIssue(saved.issueResult,finalManuscripts,representativeId,confirmedEdits);
  const bundleStage = issueResult && ['ready','collected'].includes(saved.bundleStage) ? saved.bundleStage : null;
  if (issueResult) editingId = null;
  const previewOption = editingId && validOption(saved.previewOption) ? saved.previewOption : null;
  const adoptedManuscripts = finalManuscripts ?? [...new Set(Array.isArray(saved.adoptedManuscripts) ? saved.adoptedManuscripts : [])]
    .filter(id => deliveredManuscripts.includes(id)).slice(0,4);
  const vacatedSlots = (manuscripts ?? []).filter(id => adoptedManuscripts.includes(id)
    || (Array.isArray(saved.vacatedSlots) && saved.vacatedSlots.includes(id)));
  const trayOpen = !!finalManuscripts || (adoptedManuscripts.length > 0 && saved.trayOpen === true);
  const filePage = !finalManuscripts && deliveredManuscripts.length && Number.isInteger(saved.filePage)
    ? Math.max(0,Math.min(saved.filePage,Math.ceil(deliveredManuscripts.length/filePageSize)-1)) : null;
  const readable = trayOpen ? adoptedManuscripts : filePage !== null ? deliveredManuscripts : (manuscripts ?? []).filter(id => !vacatedSlots.includes(id));
  const openedManuscript = !representativeId && readable.includes(saved.openedManuscript) ? saved.openedManuscript : null;
  const readManuscripts = deliveredManuscripts.filter(id => adoptedManuscripts.includes(id) || id === openedManuscript
    || (Array.isArray(saved.readManuscripts) && saved.readManuscripts.includes(id)));
  return { deliveredManuscripts, manuscripts, adoptedManuscripts, vacatedSlots, filePage, openedManuscript, readManuscripts, trayOpen, finalManuscripts, representativeId, confirmedEdits, editingId, previewOption, issueResult, bundleStage };
}

function shuffled(items) {
  const result = [...items];
  for (let i=result.length-1; i>0; i--) {
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}

export function nextManuscripts(letter, delivered) {
  const remaining = shuffled(catalog.filter(work => !delivered.includes(work.id)));
  if (remaining.length < 3) return [];
  // Aim for one match and two discoveries. Reserve enough nonfiction for later
  // deliveries when several trios fit the current reader equally well.
  const nonfiction = remaining.filter(work => work.nonfiction).length;
  const later = remaining.length / 3 - 1;
  let best, bestGap = Infinity, bestShortfall = Infinity;
  for (let i=0; i<remaining.length-2; i++) {
    for (let j=i+1; j<remaining.length-1; j++) {
      for (let k=j+1; k<remaining.length; k++) {
        const trio = [remaining[i],remaining[j],remaining[k]];
        const essays = trio.filter(work => work.nonfiction).length;
        if (nonfiction > 0 && essays === 0) continue;
        const gap = Math.abs(trio.filter(work => work.high.includes(letter)).length - 1);
        const shortfall = Math.max(0, later - (nonfiction - essays));
        if (gap === 0 && shortfall === 0) return trio.map(work => work.id);
        if (gap < bestGap || (gap === bestGap && shortfall < bestShortfall)) {
          best = trio;
          bestGap = gap;
          bestShortfall = shortfall;
        }
      }
    }
  }
  return best.map(work => work.id);
}

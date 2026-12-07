import { catalog } from './manuscript-catalog.js';
import { variants } from './manuscript-variants.js';
import { letters } from './reader-letter-text.js';
import { task } from './tarantella-text.js';

const descriptions = new Map([
  ['마음의 발견자','다른 사람의 감정과 내면에 주목하고, 그들의 마음을 독자에게 전하는 편집자.'],
  ['세계를 여는 사람','낯선 문화와 생활 방식, 자신과 다른 환경에서 살아가는 사람들의 이야기를 소개하는 편집자.'],
  ['질문을 던지는 사람','익숙한 관습과 믿음에 새로운 질문을 던지고 다른 관점을 제안하는 편집자.'],
  ['지식의 탐험가','새로운 지식과 사고방식을 발견하고 독자가 이를 이해하도록 돕는 편집자.'],
  ['여운을 수집하는 사람','이야기의 아름다움과 인상적인 순간을 발견하고 독자의 마음에 오래 남기는 편집자.'],
  ['이야기를 잇는 사람','다른 세계의 이야기를 오늘날 우리의 삶과 연결하고 새로운 대화를 시작하는 편집자.']
]);

export function editionManuscript(id, option) {
  const work = catalog.find(item => item.id === id);
  const edit = variants[id].options[option];
  return { id, option, workTitle: work.title.ko, title: edit?.title ?? work.title.ko,
    intro: edit?.intro ?? work.intro, closingLine: edit?.closingLine ?? null, viewpoint: edit?.label ?? null };
}

export function finishIssue(state) {
  const { finalManuscripts, representativeId, confirmedEdits, editingId } = state;
  const letter = letters.find(item=>item.id===state.letters.confirmed);
  const delivery = task.options.find(item=>item.option===state.experiment.option);
  const profile = variants[representativeId]?.options[confirmedEdits[representativeId]]?.profileLabel;
  if (editingId || !descriptions.has(profile) || finalManuscripts?.length!==4 ||
      !finalManuscripts.includes(representativeId) || !letter || state.experiment.status !== 'complete' || !delivery) return null;
  const items = finalManuscripts.map(id => editionManuscript(id, confirmedEdits[id] ?? null));
  return {version:1,representativeId,profile,description:descriptions.get(profile),items,
    reader:{id:letter.id,purpose:letter.readerPurpose,heading:letter.heading},
    delivery:{option:delivery.option,method:delivery.deliveryMethod,label:delivery.label}};
}

// Keep the actual printed copy, including the absence of a chosen viewpoint on default manuscripts.
export function savedIssue(result, final, lead, edits) {
  if (!result || result.version!==1 || !lead || !edits[lead] || !final ||
      result.representativeId!==lead || !descriptions.has(result.profile) || typeof result.description!=='string' ||
      !letters.some(l=>l.id===result.reader?.id) || typeof result.reader.purpose!=='string' || typeof result.reader.heading!=='string' ||
      !task.options.some(o=>o.option===result.delivery?.option) || typeof result.delivery.method!=='string' || typeof result.delivery.label!=='string' ||
      !Array.isArray(result.items) || result.items.length!==4) return null;
  return result.items.every((item,i)=>item?.id===final[i] && item.option===(edits[item.id] ?? null) &&
    typeof item.workTitle==='string' && typeof item.title==='string' && typeof item.intro==='string' &&
    (item.option ? typeof item.closingLine==='string' && typeof item.viewpoint==='string' : item.closingLine===null && item.viewpoint===null))
    ? result : null;
}

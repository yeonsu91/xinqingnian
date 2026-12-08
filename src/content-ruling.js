// CASE 03 direct evidence keys from docs/data/puzzle-answer-key.json.
import {works} from './content-records.js';

const accepted={
  'E-W12-02':'TH-01','E-W12-03':'TH-02','E-W04-02':'TH-04',
  'E-W14-01':'TH-03','E-W14-02':'TH-03','E-W14-03':'TH-02',
  'E-W06-01':'TH-05','E-W06-02':'TH-01'
};
export function grade(id,slots){
  const work=works[id];
  if(!Object.hasOwn(works,id)||!Array.isArray(slots)||slots.length!==work.slots||!Array.from(slots).every(s=>s?.theme&&Object.hasOwn(work.sentences,s.evidence)))return null;
  if(new Set(slots.map(s=>s.evidence)).size!==work.slots||new Set(slots.map(s=>s.theme)).size!==work.slots)return null;
  // Two war passages can support the same topic. Reserve it first for the correctly paired one.
  const reserved=new Set(slots.filter(s=>accepted[s.evidence]===s.theme).map(s=>s.theme));
  return slots.map(s=>{
    const theme=accepted[s.evidence];
    if(theme===s.theme)return 'pass';
    if(!theme||reserved.has(theme))return 'evidence';
    reserved.add(theme);return 'theme';
  });
}
const snapshot=slots=>slots.map(({evidence,theme})=>({evidence,theme}));
function valid(id,slots){return grade(id,slots)?.every(v=>v==='pass');}
export function restoreRulings(c,raw){
  for(const id of Object.keys(works)){
    const arrived=raw.arrivals?.[id];
    if(valid(id,arrived)){
      c.arrivals[id]=snapshot(arrived);c.drafts[id]=snapshot(arrived);continue;
    }
    const checked=raw.checks?.[id],draft=c.drafts[id];
    if(!draft||!Array.isArray(checked))continue;
    c.checks[id]=draft.map((s,i)=>{
      if(!s)return null;
      const v=checked[i];
      if(v==='pass'&&accepted[s.evidence]===s.theme)return v;
      if(v==='evidence'&&s.theme)return v;
      if((v==='theme'||v==='keep')&&accepted[s.evidence])return v;
      return null;
    });
  }
  const job=raw.pending;
  if(job&&!c.arrivals[job.work]&&valid(job.work,job.pairs)){
    c.pending={work:job.work,pairs:snapshot(job.pairs)};c.work=job.work;c.drafts[c.work]=snapshot(job.pairs);
  }
}
export function judge(c){
  const id=c.work;
  if(!id||c.pending||c.arrivals[id])return false;
  const result=grade(id,c.drafts[id]);
  if(!result)return false;
  c.checks[id]=result;
  if(result.every(v=>v==='pass'))c.pending={work:id,pairs:snapshot(c.drafts[id])};
  return true;
}
export function arrive(c){
  if(!c.pending)return;
  const {work,pairs}=c.pending;
  c.arrivals[work]=pairs;delete c.checks[work];c.pending=null;
}
export function statusAt(c,i){
  if(c.arrivals[c.work]||c.pending?.work===c.work)return 'pass';
  return c.checks[c.work]?.[i]||null;
}
export function canEdit(c,i,part){
  const status=statusAt(c,i);
  if(c.pending||c.arrivals[c.work]||status==='pass')return false;
  return part==='theme'||(status!=='keep'&&status!=='theme');
}
export function clearRuling(c,i,part){
  const prev=statusAt(c,i);
  if(c.checks[c.work])c.checks[c.work][i]=part==='theme'&&(prev==='theme'||prev==='keep')?'keep':null;
}
const evidenceOptions = id => Object.keys(works[id].sentences).flatMap(evidence =>
  accepted[evidence] ? [[evidence,accepted[evidence]]] : []);
export function remainingHelp(c){
  const draft=c.drafts[c.work]||[],confirmed=new Set(draft.filter((s,i)=>s&&statusAt(c,i)==='pass').map(s=>s.theme));
  return evidenceOptions(c.work).filter(([,theme])=>!confirmed.has(theme));
}
// Reserve fully correct pairs before compatible partial evidence. Return only
// replacements and missing topics, so the normal controls can save each edit.
export function evidenceRepairs(c) {
  const slots=c.drafts[c.work];
  const left=new Map(evidenceOptions(c.work).map(([evidence,theme])=>[theme,evidence]));
  const keep=new Set();
  for(const i of slots.keys()) {
    const slot=slots[i];
    if(slot?.theme && accepted[slot.evidence]===slot.theme) {
      keep.add(i);left.delete(slot.theme);
    }
  }
  for(const i of slots.keys()) {
    if(keep.has(i))continue;
    const theme=accepted[slots[i]?.evidence];
    if(!left.has(theme))continue;
    keep.add(i);left.delete(theme);
  }
  const remove=slots.flatMap((slot,i)=>slot&&!keep.has(i)?[i]:[]);
  const clear=slots.flatMap((slot,i)=>keep.has(i)&&slot.theme&&accepted[slot.evidence]!==slot.theme?[i]:[]);
  return {remove,clear,add:[...left.values()]};
}
export const evidenceTheme = evidence => accepted[evidence];
export {topicEdges as themeEdges} from './theme-register.js';

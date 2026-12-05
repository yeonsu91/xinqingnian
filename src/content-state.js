import {restoreRulings,canEdit,clearRuling} from './content-ruling.js';
import {restoreRegister} from './theme-register.js';
import {works,themes} from './content-records.js';

export const contentNames={keycab:'내용 검토 자료 보관함',packet:'내용 검토 자료 봉투',reading:'내용 조사 책상'};
export function restoreContent(raw,reader){
  const started=reader.timelineReported && raw?.started===true;
  const c={started,discovered:false,key:'pocket',open:false,unsealed:false,caller:'room',work:null,drafts:{},checks:{},arrivals:{},pending:null,registerOpen:false,register:'idle',copies:[],analysis:'off',themeReported:false,focusTheme:null};
  if(!started)return c;
  c.discovered=raw.discovered===true;
  if(c.discovered && ['slot','lock'].includes(raw.key))c.key=raw.key;
  c.open=c.key==='lock' && raw.open===true;
  c.unsealed=c.open && raw.unsealed===true;
  if(!c.unsealed)return c;
  if(raw.caller==='packet')c.caller='packet';
  if(Object.hasOwn(works,raw.work))c.work=raw.work;
  for(const [id,w] of Object.entries(works)){
    if(!Array.isArray(raw.drafts?.[id]))continue;
    const evidence=new Set(),cards=new Set();
    c.drafts[id]=Array.from({length:w.slots},(_,i)=>{
      const pair=raw.drafts[id][i];
      if(!pair||!Object.hasOwn(w.sentences,pair.evidence)||evidence.has(pair.evidence))return null;
      evidence.add(pair.evidence);
      const theme=Object.hasOwn(themes,pair.theme)&&!cards.has(pair.theme)?pair.theme:null;
      cards.add(theme);return {evidence:pair.evidence,theme};
    });
  }
  restoreRulings(c,raw);restoreRegister(c,raw);
  return c;
}
export function attachEvidence(c,id){
  const w=works[c.work];
  if(!w||c.pending||c.arrivals[c.work]||!Object.hasOwn(w.sentences,id))return false;
  const slots=c.drafts[c.work]??=Array(w.slots).fill(null);
  const i=slots.indexOf(null);
  if(i<0||slots.some(s=>s?.evidence===id))return false;
  slots[i]={evidence:id,theme:null};return true;
}
export function attachTheme(c,i,id){
  const slots=c.drafts[c.work];
  if(!canEdit(c,i,'theme')||!slots?.[i]||!Object.hasOwn(themes,id)||slots.some(s=>s?.theme===id))return false;
  clearRuling(c,i,'theme');slots[i].theme=id;return true;
}

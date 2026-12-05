import {originals} from './reader-records.js';

import {constrainCamera} from './board-state.js';
import {ledgerIds} from './ledger-records.js';

export const registeredWorks = r => r ? [...r.arrived,...(r.copies||[])] : [];
export const folderAvailable = r => r?.arrived.length===5 && Object.keys(originals).every(id=>r.arrived.includes(id));
export function fullyFiled(r){
  return folderAvailable(r) && r.batch==='filed' && r.copies?.length===ledgerIds.length && ledgerIds.every(id=>r.copies.includes(id));
}
export const rowKey = row => row.originalTitle + '/' + row.volume + '/' + row.issue;
const forms = ['문학','비문학'];
export function confirmedRow(work,key) {
  return work.issues.some(issue=>key===rowKey({originalTitle:work.han,volume:work.volume,issue}));
}
export function freshDraft() {
  return {row:null,form:null,testedRow:null,testedForm:null};
}
export function results(work,d) {
  return {row:d.row && d.row===d.testedRow ? confirmedRow(work,d.row) : null,
    form:d.form && d.form===d.testedForm ? d.form===work.form : null};
}
export function restoreReader(raw,reported,hypothesisOpen=false) {
  const started=reported && raw?.started===true;
  const r={started,cuePending:false,volume:3,current:null,drafts:{},arrived:[],pending:null, ledgerOpen:false,spread:0,batch:null,copies:[],timeline:"off",timelineReported:false,timelineCamera:[0,0,1],focusVolume:null};
  if(!started)return r;
  // Earlier saves can already be on the first, still unread hypothesis.
  r.cuePending=raw.cuePending===true || (raw.cuePending===undefined && hypothesisOpen && !Object.keys(raw.drafts||{}).length);
  if(Number.isInteger(raw.volume)&&raw.volume>=3&&raw.volume<=8)r.volume=raw.volume;
  for(const [id,work] of Object.entries(originals)){
    const saved=raw.drafts?.[id];if(!saved)continue;
    const d=freshDraft();
    if(typeof saved.row==='string'&&saved.row.length<180)d.row=saved.row;
    if(forms.includes(saved.form))d.form=saved.form;
    if(saved.testedRow===d.row)d.testedRow=d.row;
    if(saved.testedForm===d.form)d.testedForm=d.form;
    r.drafts[id]=d;
    const check=results(work,d);
    if(check.row && check.form && ((Array.isArray(raw.arrived)&&raw.arrived.includes(id)) || raw.pending===id))r.arrived.push(id);
  }
  // Preserve arrival order, including a committed delivery interrupted in flight.
  const committed=new Set(r.arrived);
  r.arrived=[...new Set([...(Array.isArray(raw.arrived)?raw.arrived:[]),raw.pending])].filter(id=>committed.has(id));
  if(Object.hasOwn(originals,raw.current)&&!r.arrived.includes(raw.current)){
    r.current=raw.current;r.drafts[r.current]??=freshDraft();
  }
  if(folderAvailable(r)){
    r.spread=Number.isInteger(raw.spread)?Math.max(0,Math.min(5,raw.spread)):0;
    r.ledgerOpen=raw.ledgerOpen===true;
    // The lever commits one bound register. Legacy saves may contain some individual arrivals.
    if(raw.batch==='sending'||(raw.batch==='filed'&&Array.isArray(raw.copies)&&raw.copies.length===12&&ledgerIds.every(id=>raw.copies.includes(id)))){
      r.batch='filed';r.copies=[...ledgerIds];
      if(Array.isArray(raw.timelineCamera)&&raw.timelineCamera.length===3&&raw.timelineCamera.every(Number.isFinite))r.timelineCamera=constrainCamera(...raw.timelineCamera);
      if(raw.batch==='sending')r.ledgerOpen=false;
      r.timelineReported=raw.timelineReported===true||raw.timeline==='running';
      r.timeline=r.timelineReported&&['running','on'].includes(raw.timeline)?'on':'off';
      r.focusVolume=r.timeline==='on'&&/^VOL-0[3-8]$/.test(raw.focusVolume)?raw.focusVolume:null;
    }
  }
  return r;
}

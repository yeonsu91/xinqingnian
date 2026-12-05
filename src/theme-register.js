import {boardLinks,canAnalyze,contents,pairs} from './board-state.js';
import {fullyFiled,registeredWorks} from './reader-state.js';
import {publications} from './ledger-records.js';
import {works} from './content-records.js';

// Ordered archive copies and destinations from the approved CASE 03 answer key and graph.
export const copyOrder=["W-01","W-02","W-03","W-05","W-07","W-08","W-09","W-10","W-11","W-13","W-15","W-16","W-17"];
export const topicsByWork = {
  'W-01': ['TH-01'],
  'W-02': ['TH-01'],
  'W-03': ['TH-02'],
  'W-04': ['TH-04'],
  'W-05': ['TH-03'],
  'W-06': ['TH-01', 'TH-05'],
  'W-07': ['TH-01'],
  'W-08': ['TH-05'],
  'W-09': ['TH-05'],
  'W-10': ['TH-05'],
  'W-11': ['TH-02'],
  'W-12': ['TH-01', 'TH-02'],
  'W-13': ['TH-01', 'TH-03'],
  'W-14': ['TH-02', 'TH-03'],
  'W-15': ['TH-03'],
  'W-16': ['TH-02'],
  'W-17': ['TH-04'],
};
export const topicEdges=c=>Object.entries(topicsByWork).flatMap(([id,topics])=>{
  if(c?.arrivals?.[id])return c.arrivals[id].map(p=>[id,p.theme]);
  return c?.copies?.includes(id)?topics.map(topic=>[id,topic]):[];
});
const sameSet=(a,b)=>a.length===b.length&&new Set(a).size===b.length&&b.every(x=>a.includes(x));
export function registerAvailable(c){
  return Object.keys(works).every(id=>sameSet((c.arrivals[id]||[]).map(p=>p.theme),topicsByWork[id]));
}
export function acceptCopy(c,id){
  if(c.register!=='sending'||copyOrder[c.copies.length]!==id)return false;
  c.copies.push(id);return true;
}
export function restoreRegister(c,raw){
  if(!registerAvailable(c))return;
  c.registerOpen=raw.registerOpen===true;
  if(!['sending','returned'].includes(raw.register))return;
  const received=Array.isArray(raw.copies)?raw.copies:[];
  for(const id of copyOrder){
    if(received[c.copies.length]!==id)break;
    c.copies.push(id);
  }
  c.register=c.copies.length===copyOrder.length&&raw.register==='returned'?'returned':'sending';
  if(c.register==='sending')c.registerOpen=true;
}
export function themeReady(c,b,s,r){
  if(c?.register!=='returned'||!sameSet(c.copies,copyOrder)||!canAnalyze(b,s)||!fullyFiled(r))return false;
  const translated=Object.entries(boardLinks(b)).filter(([,v])=>v==='fixed').map(([k])=>k);
  const expected=[...pairs,...Object.values(contents).flatMap(([p,...ids])=>ids.map(w=>p+'/'+w))];
  return sameSet(translated,expected)&&sameSet(registeredWorks(r),Object.keys(publications))&&
    sameSet(topicEdges(c).map(e=>e.join('/')),Object.entries(topicsByWork).flatMap(([w,ts])=>ts.map(t=>w+'/'+t)));
}

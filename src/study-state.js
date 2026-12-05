export const studyViews = ['worktable','document','directory','comparison','folder'];
export const documents = ['M-01','M-02','M-03','M-04','M-05'];
const people = ['TR','REF'].flatMap((prefix, group) =>
  Array.from({length:group ? 8 : 7}, (_,i)=>prefix+'-0'+(i+1)));
export const marks = {'M-01':['TR-01'],'M-02':['TR-02'],'M-03':['TR-04','TR-03'],'M-04':['TR-05'],'M-05':['TR-06']};
export function signatureAct(doc,person){
  if(doc!=='M-03')return '';
  return {'TR-04':'제1·2막','TR-03':'제3막'}[person]||'';
}
export const complete=(s,id)=>marks[id]?.every(person=>s.identified.includes(person))===true;
const unique = (values, allowed) => Array.isArray(values) ? [...new Set(values.filter(x=>allowed.includes(x)))] : [];
function deal() {
  const order=people.slice();
  for(let i=order.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
  }
  return order;
}
export function restoreStudy(raw,unlocked) {
  const order=unique(raw?.order,people);
  const s=unlocked ? raw : null;
  const seen=unique(s?.seen,documents);
  const possible=seen.flatMap(id=>marks[id]);
  const captured=unique(s?.captured,possible);
  const identified=unique(s?.identified,captured);
  return {order:order.length===15?order:deal(),seen,
    doc:seen.includes(s?.doc)?s.doc:null,page:s?.page===2&&seen.includes('M-05')?2:1,
    captured,identified,trace:s?.trace===true||captured.includes('TR-05'),lensUsed:s?.lensUsed===true,
    mark:captured.includes(s?.mark)&&marks[s?.doc]?.includes(s.mark)?s.mark:null,
    tableFrom:s?.tableFrom==='desk'?'desk':'cabinet',
    bookFrom:['desk','room'].includes(raw?.bookFrom)?raw.bookFrom:
      ['worktable','document'].includes(s?.bookFrom)?s.bookFrom:'worktable',
    boardCueShown:s?.boardCueShown===true,
    boardFrom:['worktable','reading','reader'].includes(s?.boardFrom)?s.boardFrom:'room'};
}
export const pageId=s=>s.doc==='M-05'?'M-05-p'+s.page:s.doc;
export function cardsFor(s) {
  return [...new Set(s.identified.flatMap(person=>[person,
    documents.find(id=>marks[id].includes(person)).replace('M-','W-')]))];
}


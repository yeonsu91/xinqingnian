import {catalog} from './manuscript-catalog.js';
import {bibliography} from './printing-bibliography.js';
import {options,selectedDesign} from './printing-design-options.js';

const fontFiles={
  'traditional-serif':['room04/DeskSerifTC.woff2','room04/MaruBuri-Bold.woff2','room04/SourceHanSerifKR.woff2'],
  'modern-sans':['room04/DeskGothicTC.woff2','pretendard.woff2'],
  'literary-script':['room04/DeskScriptTC.woff2','room04/DeskScriptKR.woff2']
};

export const emptySlots=()=>[null,null,null,null];

export function validSlots(issue,slots){
  if(issue.items.length!==4||!Array.isArray(slots)||slots.length!==4)return false;
  const used=new Set();
  return Array.from(slots).every((id,index)=>{
    if(id===null)return true;
    if(used.has(id)||!issue.items.some(work=>work.id===id)||(id===issue.representativeId)!==(index===0))return false;
    used.add(id);
    return true;
  });
}

// Semantic slots always read lead → first → second → third, across layouts.
export function placement(issue,slots,id,destination){
  if(!validSlots(issue,slots)||!issue.items.some(work=>work.id===id))return slots;
  const from=slots.indexOf(id);
  if(from===destination)return slots;
  const next=slots.slice();
  if(destination===-1){
    if(from>=0)next[from]=null;
    return next;
  }
  if(!Number.isInteger(destination)||destination<0||destination>3||
     (destination===0)!==(id===issue.representativeId))return slots;
  if(from>=0)next[from]=next[destination];
  next[destination]=id;
  return next;
}

export function freezePublication(issue,draft,id,notice){
  const slots=draft.slots,design=selectedDesign(draft.design);
  if(draft.phase!=='typeset-prep'||!validSlots(issue,slots)||slots.includes(null)||
     !draft.title.trim()||!design||!Object.keys(options).every(k=>options[k].some(row=>row.id===design[k])))
    throw Error('제목과 디자인을 확인하고 네 편을 모두 배치해 주세요.');
  const articles=slots.map(manuscriptId=>{
    const work=issue.items.find(row=>row.id===manuscriptId);
    const original=catalog.find(row=>row.id===manuscriptId);
    if(!original?.art||!bibliography[manuscriptId])throw Error('원고의 삽화와 서지를 확인해 주세요.');
    return {...work,names:original.title,bibliography:bibliography[manuscriptId],
      art:'/xinqingnian/assets/art/room03/manuscripts/'+original.art,copyVersion:work.id+'-'+(work.option||'base')+'@room03-v1'};
  });
  return {id,version:1,designVersion:'room04-stage04-v1',renderVersion:'room04-a3-v1',
    fonts:{version:'stage02c-stage04-v1',files:fontFiles[design.typeface].map(path=>'/xinqingnian/assets/fonts/'+path)},
    title:draft.title,nickname:draft.nickname,byline:draft.nickname.trim()||'익명의 편집자',
    profile:issue.profile,publisher:'新青年 記錄館',imprint:'2026 SPECIAL ISSUE / 特別號',
    masthead:'新青年',secondaryMasthead:'LA JEUNESSE',curationNotice:notice,design,
    reader:issue.reader,delivery:issue.delivery,representativeId:issue.representativeId,order:slots.slice(),articles};
}

import {restoreEpilogue} from './epilogue-state.js';
import {boardLinks,constrainCamera} from './board-state.js';
import {publications} from './ledger-records.js';
import {themes} from './content-records.js';
import {topicsByWork} from './theme-register.js';

export const conditions=['roles','volumes','forms','topic'];
export const roles=['TR-02','TR-01'];
export function translators(board,id){
  return Object.keys(boardLinks(board)).filter(edge=>edge.endsWith('/'+id)).map(edge=>edge.split('/')[0]);
}
function signature(f,key){
  return (key==='topic'?[...f.works,f.topic]:f.works).join('/');
}
function workConditions(f,board){
  const [left,right]=f.works.map(w=>publications[w]);
  if(!left||!right||f.works[0]===f.works[1])return null;
  return {
    roles:roles.every((p,i)=>translators(board,f.works[i]).includes(p)),
    volumes:left.volume!==right.volume,
    forms:left.form!==right.form
  };
}
export function verdict(f,board){
  const work=workConditions(f,board);
  if(!work||!Object.hasOwn(themes,f.topic))return null;
  return {...work,topic:f.works.every(w=>topicsByWork[w].includes(f.topic))};
}
export function checked(f,board){
  const result=verdict(f,board)||workConditions(f,board)||{};
  return Object.fromEntries(conditions.filter(k=>Object.hasOwn(result,k)&&f.checked[k]===signature(f,k)).map(k=>[k,result[k]]));
}
export function setEvidence(f,slot,id){
  if(!f.active||f.complete||![0,1,2].includes(slot))return false;
  if(slot===2){
    if(id!==null&&!Object.hasOwn(themes,id)||f.topic===id)return false;
    f.topic=id;delete f.checked.topic;
  }else{
    if(id!==null&&(!Object.hasOwn(publications,id)||f.works.includes(id))||f.works[slot]===id)return false;
    f.works[slot]=id;f.checked={};
  }
  f.target=null;return true;
}
export function verifyFinal(f,board){
  if(!f.active||f.complete)return false;
  const result=verdict(f,board);if(!result)return false;
  f.checked=Object.fromEntries(conditions.map(k=>[k,signature(f,k)]));
  f.complete=Object.values(result).every(Boolean);
  if(f.complete)f.target=null;
  return true;
}
export const secondConditions=['topic','roles','volumes'];
export const warTheme='TH-03';
export function newSecond(){
  return {works:[null,null,null],target:null,tested:null,complete:false,sorted:false,opened:false,firstClosed:false,source:null};
}
export function secondVerdict(s,board){
  if(!s.works.every(id=>Object.hasOwn(publications,id))||new Set(s.works).size!==3)return null;
  const byWork=s.works.map(id=>translators(board,id));
  const people=byWork.flat();
  return {
    topic:s.works.every(id=>topicsByWork[id].includes(warTheme)),
    roles:byWork.every(group=>group.length>0)&&new Set(people).size===people.length,
    volumes:new Set(s.works.map(id=>publications[id].volume)).size===3
  };
}
export function secondChecks(s,board){
  return s.tested===s.works.join('/')?secondVerdict(s,board)||{}:{};
}
export function publicationOrder(s){
  return [...s.works].sort((a,b)=>publications[a].volume-publications[b].volume);
}
export function setSecondEvidence(s,slot,id){
  if(s.complete||![0,1,2].includes(slot)||s.works[slot]===id)return false;
  if(id!==null&&(!Object.hasOwn(publications,id)||s.works.includes(id)))return false;
  s.works[slot]=id;s.tested=null;s.target=null;
  return true;
}
export function verifySecond(s,board){
  if(s.complete)return false;
  const flags=secondVerdict(s,board);
  if(!flags)return false;
  s.tested=s.works.join('/');
  s.complete=Object.values(flags).every(Boolean);
  if(s.complete)s.target=null;
  return true;
}
function restoreSecond(raw,board){
  const s=newSecond();
  for(let i=0;i<3;i++){
    const id=raw.works?.[i];
    if(Object.hasOwn(publications,id)&&!s.works.includes(id))s.works[i]=id;
  }
  if(raw.tested===s.works.join('/')&&secondVerdict(s,board))s.tested=raw.tested;
  const flags=secondChecks(s,board);
  s.complete=raw.complete===true&&secondConditions.every(k=>flags[k]===true);
  if(!s.complete&&[0,1,2].includes(raw.target))s.target=raw.target;
  // A committed success interrupted during sorting resumes at the settled paper positions.
  s.sorted=s.complete;
  s.opened=s.sorted&&raw.sorted===true&&raw.opened===true;
  s.firstClosed=s.opened&&raw.firstClosed===true;
  if(s.opened&&['node','slip','detail'].includes(raw.source))s.source=raw.source;
  return s;
}
export function restoreFinal(raw,eligible,board){
  const f={started:false,active:false,works:[null,null],topic:null,target:null,detail:null,checked:{},complete:false,camera:[0,0,1]};
  if(!eligible||raw?.started!==true)return f;
  f.started=true;f.active=raw.active===true;
  const cam=raw.camera;
  if(Array.isArray(cam)&&cam.length===3&&cam.every(Number.isFinite))f.camera=constrainCamera(...cam);
  if(!f.active)return f;
  for(const i of [0,1]){const id=raw.works?.[i];if(Object.hasOwn(publications,id)&&!f.works.includes(id))f.works[i]=id;}
  if(Object.hasOwn(themes,raw.topic))f.topic=raw.topic;
  if(Object.hasOwn(themes,raw.detail)||Object.hasOwn(publications,raw.detail))f.detail=raw.detail;
  for(const k of conditions){
    if(f.works.every(Boolean)&&(k!=='topic'||f.topic)&&raw.checked?.[k]===signature(f,k))f.checked[k]=raw.checked[k];
  }
  const verified=checked(f,board);
  f.complete=raw.complete===true&&conditions.every(k=>verified[k]===true);
  if(!f.complete&&[0,1,2].includes(raw.target))f.target=raw.target;
  if(f.complete)f.second=raw.second&&typeof raw.second==='object'?restoreSecond(raw.second,board):newSecond();
  if(f.second?.firstClosed){
    const {phase,caller}=raw.report||{};
    // An interrupted opening settles on the spread. A committed seal completes silently.
    f.report={phase:['requested','struck','approved'].includes(phase)?'approved':'reading',
      caller:['desk','room'].includes(caller)?caller:'board'};
    const epilogue=f.report.phase==='approved'&&restoreEpilogue(raw.report?.epilogue);
    if(epilogue)f.report.epilogue=epilogue;
  }
  return f;
}


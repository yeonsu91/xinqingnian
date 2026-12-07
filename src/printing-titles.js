import {representative,collection,reader,tags} from './printing-title-data.js';
import {currentGame, openPrintingDatabase} from './progress-reset.js';
import {freezePublication} from './printing-placement.js';

const workTags=new Map(tags.map(row=>[row.manuscriptId,row.themeIds]));
export function collectionTheme(ids,lead){
  const counts=new Map();
  for(const id of ids) for(const tag of workTags.get(id)??[]) counts.set(tag,(counts.get(tag)??0)+1);
  const high=Math.max(0,...counts.values());
  if(high<3)return 'no-common-theme';
  const top=[...counts.keys()].filter(tag=>counts.get(tag)===high);
  if(top.length===1)return top[0];
  const preferred=top.filter(tag=>workTags.get(lead)?.includes(tag));
  return preferred.length===1?preferred[0]:'no-common-theme';
}

export function recommend(issue,random=Math.random){
  const ids=issue.items.map(x=>x.id);
  const lead=issue.items.find(x=>x.id===issue.representativeId);
  const headline=representative.find(x=>x.manuscriptId===lead?.id)?.titles[lead?.option];
  const letter=reader.find(x=>x.readerLetterId===issue.reader.id);
  if(ids.length!==4||new Set(ids).size!==4||!ids.every(id=>workTags.has(id))||!headline||!letter)
    throw Error('편집국의 대표 원고·편집안·독자 편지를 확인해 주세요.');
  const group=collection.find(row=>row.themeId===collectionTheme(ids,lead.id));
  const picks=[{id:lead.id+'-'+lead.option,text:headline}];
  for(const [key,titles] of [[group.themeId,group.titles],[letter.readerLetterId,letter.titles]]){
    const pool=titles.map((text,i)=>({id:key+'/'+(i+1),text})).filter(x=>!picks.some(p=>p.text===x.text));
    if(!pool.length) throw Error('서로 다른 제목을 찾을 수 없습니다.');
    picks.push(pool[Math.floor(random()*pool.length)]);
  }
  return picks;
}

const segmenter=new Intl.Segmenter('ko',{granularity:'grapheme'});
export const characters=text=>Array.from(segmenter.segment(text),x=>x.segment);
export const titleLimit=24;
export const curationNotice='본 특별호는 『신청년』에 실제 게재된 번역 작품을 바탕으로 현대 독자를 위해 재구성한 큐레이션입니다. 작품 소개 및 편집 문안은 원작 전문의 번역이 아닙니다.';

// A separate database keeps the ROOM 03 issue immutable and serializes writes across tabs.
function draftKey(issue,scope){
  return JSON.stringify([scope,issue.representativeId,issue.reader.id,issue.delivery.option,issue.items.map(x=>[x.id,x.option])]);
}

export async function readAcquiredPublication(issue, expectedId) {
  if (!issue || !expectedId || !currentGame()) return null;
  const db = await openPrintingDatabase();
  try {
    const saved = await new Promise((resolve,reject) => {
      const request = db.transaction('drafts').objectStore('drafts').get(draftKey(issue,'game'));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (saved?.phase !== 'approved' || saved.publication?.id !== expectedId ||
        !saved.press?.acquiredAt || !saved.press.videoOutcome || !currentGame()) return null;
    return {publication:saved.publication, acquiredAt:saved.press.acquiredAt, published:true};
  } finally { db.close(); }
}

export async function openDraft(issue,scope){
  const key=draftKey(issue,scope);
  const db=await openPrintingDatabase();
  function access(kind,change){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('drafts',kind), store=tx.objectStore('drafts'), get=store.get(key);
      let result, error;
      get.onsuccess=()=>{
        try{
          if (!currentGame()) throw Error('진행 기록이 초기화되었습니다.');
          const old=get.result;
          result=change?change(old):old;
          if(change && result!==old)store.put(result,key);
        }catch(e){error=e;tx.abort();}
      };
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(error??tx.error??Error('등록지 저장을 마치지 못했습니다.'));
    });
  }
  // Navigation can abort an IndexedDB transaction. Keep uncommitted edits in this
  // tab until the database acknowledges them, then replay only matching ancestry.
  const journalKey='new-youth-archive:printing:pending:'+key;
  let head=null;
  let journal=JSON.parse(sessionStorage.getItem(journalKey)??'[]');
  function flushJournal(){
    if (!currentGame()) return;
    if(journal.length)sessionStorage.setItem(journalKey,JSON.stringify(journal));
    else sessionStorage.removeItem(journalKey);
  }
  function advance(old,entry){
    if(entry.press){
      if(old?.phase!=='approved'||old.publication?.id!==entry.publicationId)
        throw Error('인쇄 승인을 마친 특별호를 확인해 주세요.');
      if(old.revision!==entry.revision||old.token!==entry.parent)
        throw Error('인쇄기의 최신 상태를 불러왔습니다.');
      const mounted=old.press?.mounted===true;
      if(entry.press==='mount'&&!mounted)
        return {...old,press:{mounted:true,runId:null},revision:old.revision+1,token:entry.token};
      if(entry.press==='start'&&mounted&&!old.press.videoOutcome)
        return {...old,press:{mounted:true,runId:old.press.runId||entry.token},revision:old.revision+1,token:entry.token};
      if(mounted&&old.press.runId){
        let press;
        if(['played','fallback'].includes(entry.press)&&!old.press.videoOutcome)
          press={...old.press,videoOutcome:entry.press};
        if(entry.press==='pickup'&&old.press.videoOutcome&&!old.press.acquiredAt)
          press={...old.press,acquiredAt:entry.acquiredAt};
        if(press)return {...old,press,revision:old.revision+1,token:entry.token};
      }
      throw Error('종이 장착 상태를 확인해 주세요.');
    }
    if(old?.phase==='approved'){
      if(entry.approve)return old;
      throw Error('이미 인쇄 승인을 마친 특별호입니다.');
    }
    if(!old||old.version!==1||old.revision!==entry.revision||(old.token??null)!==entry.parent)
      throw Error('다른 화면의 최신 등록지를 다시 불러옵니다.');
    if(entry.approve&&characters(old.title).length>titleLimit)throw Error('특별호 제목의 길이를 확인해 주세요.');
    const patch=entry.approve
      ? {phase:'approved',publication:freezePublication(issue,old,entry.token,curationNotice)}
      : entry.patch;
    return {...old,...patch,revision:entry.revision+1,token:entry.token};
  }
  let resumedApproval=false;
  if(journal.length){
    const restored=await access('readwrite',old=>{
      let current=old;
      for(const entry of journal){
        if(current?.revision===entry.revision&&(current.token??null)===entry.parent)
          current=advance(current,entry);
      }
      return current;
    });
    resumedApproval=restored?.phase==='approved';
    journal=[];flushJournal();
  }
  function remember(draft){
    if(draft && (draft.version!==1||!Number.isInteger(draft.revision)||
       !Array.isArray(draft.picks)||draft.picks.length!==3||
       !draft.picks.every(p=>typeof p?.id==='string'&&typeof p.text==='string')||
       typeof draft.title!=='string'||typeof draft.nickname!=='string'||
       !['title','record','registered','design','typeset-prep','approved'].includes(draft.phase)))
      throw Error('저장한 발행 등록지의 형식을 확인할 수 없습니다.');
    head=draft?.token??null;
    return draft;
  }
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('new-youth-archive:printing:approval'):null;
  if(resumedApproval)channel?.postMessage(key);
  async function write(revision,change){
    const entry={revision,...change,parent:head,token:crypto.randomUUID()};
    journal.push(entry);
    try{
      flushJournal();
      head=entry.token;
      const result=await access('readwrite',old=>advance(old,entry));
      if(entry.approve||entry.press)channel?.postMessage(key);
      return result;
    }finally{
      journal=journal.filter(row=>row.token!==entry.token);
      flushJournal();
    }
  }
  return {
    read:()=>access('readonly').then(remember),
    begin:()=>access('readwrite',old=>old??{version:1,revision:0,picks:recommend(issue),source:null,title:'',nickname:'',phase:'title'}).then(remember),
    update:(revision,patch)=>write(revision,{patch}),
    approve:revision=>write(revision,{approve:true}),
    operate:(revision,publicationId,press)=>write(revision,{publicationId,press,...(press==='pickup'?{acquiredAt:new Date().toISOString()}:{})}),
    onPublicationChange(callback){if(channel)channel.onmessage=event=>{if(event.data===key)callback();};},
    close(){channel?.close();db.close();}
  };
}

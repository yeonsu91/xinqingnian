// Frame indices in the approved 24 fps master, inclusive starts.
export const chapterFrames = [0,89,139,192,240,295];
export const finalQuestion = '그렇다면 오늘날의 당신은, 어떤 세계를 우리의 언어로 옮기고 싶은가?';

export function restoreEpilogue(raw){
  if(!raw || !['playing','question','returning','revealed','done'].includes(raw.phase))return null;
  const chapter=Number.isInteger(raw.chapter)?Math.max(0,Math.min(5,raw.chapter)):0;
  return {phase:raw.phase,chapter:raw.phase==='playing'?chapter:5,revisit:raw.phase!=='done'&&raw.revisit===true};
}
export function roomRevealed(e){
  return !!e&&(e.revisit||e.phase==='revealed'||e.phase==='done');
}
export function nextRoomLit(e){
  return !!e&&(e.revisit||e.phase==='done');
}

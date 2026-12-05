import {cardsFor,marks,documents,complete} from './study-state.js';

// Centers and inclinations from the approved 05-G direct-eleven layout.
export const mounts={
  'TR-01':[302,224,145,89,-1.4], 'W-01':[325,583,244,91,-1.4],
  'TR-02':[717,224,145,89,1.1], 'W-02':[1222,609,244,91,1.1],
  'TR-04':[978,233,145,89,1], 'W-03':[931,580,244,91,-.55],
  'TR-03':[1210,212,145,89,-.55], 'TR-05':[1451,235,145,89,-1.1],
  'W-04':[625,608,244,91,1], 'TR-06':[1633,216,145,89,.65], 'W-05':[1534,571,244,91,-1.1],
  'TR-07':[501,249,145,89,1.4],
  'W-06':[304,397,244,91,0.65],
  'W-07':[562,405,244,91,1.4],
  'W-08':[304,762,244,91,-1.4],
  'W-09':[562,770,244,91,1.1],
  'W-10':[826,750,244,91,-0.55],
  'W-11':[826,385,244,91,1.0],
  'W-12':[1086,414,244,91,-1.1],
  'W-13':[1086,779,244,91,0.65],
  'W-14':[1343,759,244,91,1.4],
  'W-15':[1343,394,244,91,-1.4],
  'W-16':[1604,403,244,91,1.1],
  'W-17':[1604,768,244,91,-0.55]
};
export const folderIds=['F-01','F-02','F-03','F-04'];
// The folder key fixes the translator and the ordered contents of its original.
export const contents={
  'F-01':['TR-01','W-06','W-07','W-08','W-09','W-10'],
  'F-02':['TR-02','W-11','W-12','W-13','W-14'],
  'F-03':['TR-03','W-15','W-16'],
  'F-04':['TR-07','W-17']
};
export function boardLinks(b){
  const links={...b.edges};
  for(const id of b.attached){
    const [person,...works]=contents[id];
    for(const w of works)if(b.arrived.includes(w))links[person+'/'+w]='fixed';
  }
  return links;
}
export function boardCards(b,study){
  return [...new Set([...cardsFor(study),...Object.keys(boardLinks(b)).flatMap(key=>key.split('/'))])];
}
export function canAnalyze(b,study){
  if(!foldersOpen(b)||!documents.every(id=>complete(study,id))||b.attached.length!==4||b.arrived.length!==12)return false;
  const links=boardLinks(b);
  return folderIds.every(id=>b.attached.includes(id)&&contents[id].slice(1).every(w=>links[contents[id][0]+'/'+w]==='fixed'))&&
    Object.keys(links).length===18&&boardCards(b,study).length===24;
}
export const pairs=Object.entries(marks).flatMap(([doc,people])=>people.map(p=>p+'/'+doc.replace('M-','W-')));
export const fabric={x:151,y:107,w:1616,h:802};
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function canonical(a,b){
  if(!Object.hasOwn(mounts,a)||!Object.hasOwn(mounts,b)||a[0]===b[0])return null;
  return a[0]==='T'?a+'/'+b:b+'/'+a;
}
export function withinFabric(id,x,y){
  const [,,w,h,deg]=mounts[id],a=Math.abs(deg*Math.PI/180);
  const mx=(w*Math.cos(a)+h*Math.sin(a))/2+9,my=(h*Math.cos(a)+w*Math.sin(a))/2+9;
  return [clamp(x,fabric.x+mx,fabric.x+fabric.w-mx),clamp(y,fabric.y+my,fabric.y+fabric.h-my)];
}
export function constrainCamera(x,y,k){
  k=clamp(k,1,2.8);
  if(k===1)return [0,0,1];
  return [clamp(x,-(k-1)*(fabric.x+fabric.w),-(k-1)*fabric.x),clamp(y,-(k-1)*(fabric.y+fabric.h),-(k-1)*fabric.y),k];
}
export function foldersOpen(b){
  return Object.keys(b.edges).length===pairs.length&&pairs.every(k=>b.edges[k]==='fixed');
}
export function restoreBoard(raw,study){
  const cards=cardsFor(study),positions={},edges={};
  for(const [key,status] of Object.entries(raw?.edges||{})){
    const [a,b]=key.split('/');
    if(!cards.includes(a)||!cards.includes(b)||key!==canonical(a,b))continue;
    if(status==='pending'||(status==='fixed'&&pairs.includes(key))||(status==='wrong'&&!pairs.includes(key)))edges[key]=status;
  }
  const camera=raw?.camera;
  const board={edges,positions,camera:Array.isArray(camera)&&camera.length===3&&camera.every(Number.isFinite)?constrainCamera(...camera):[0,0,1],
    folder:folderIds.includes(raw?.folder)?raw.folder:'F-01'};
  const open=foldersOpen(board);
  board.attached=open&&Array.isArray(raw?.attached)?[...new Set(raw.attached.filter(id=>folderIds.includes(id)))]:[];
  // A committed tag owns its delivery. On reload settle unfinished copies exactly once.
  board.arrived=board.attached.flatMap(id=>contents[id].slice(1));
  board.tags={};board.folderReads={};
  for(const id of folderIds){
    if(open&&!board.attached.includes(id)&&study.order.includes(raw?.tags?.[id]))board.tags[id]=raw.tags[id];
    if(board.attached.includes(id)||board.tags[id])board.folderReads[id]='compared';
    else if(open&&['inside','compared'].includes(raw?.folderReads?.[id]))board.folderReads[id]=raw.folderReads[id];
  }
  board.face=open&&['inside','compare','cover'].includes(raw?.face)?raw.face:'inside';
  if(board.attached.includes(board.folder)&&board.face==='compare')board.face='cover';
  for(const id of boardCards(board,study)){
    const p=raw?.positions?.[id];
    if(Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))positions[id]=withinFabric(id,...p);
  }
  const eligible=canAnalyze(board,study);
  board.degree=eligible&&['running','degree'].includes(raw?.degree)?'degree':'paper';
  board.reported=eligible&&(raw?.reported===true||board.degree==='degree');
  board.resultOpen=board.reported&&(raw?.resultOpen===true||(raw?.degree==='running'&&!raw?.reported));
  board.detail=board.reported&&Object.hasOwn(mounts,raw?.detail)&&raw.detail.startsWith('W-')?raw.detail:null;
  board.detailPage=board.detail==='W-05'&&raw?.detailPage===2?2:1;
  board.focusPerson=board.degree==='degree'&&Object.hasOwn(mounts,raw?.focusPerson)&&raw.focusPerson.startsWith('TR-')?raw.focusPerson:null;
  const ac=raw?.analysisCamera;
  board.analysisCamera=Array.isArray(ac)&&ac.length===3&&ac.every(Number.isFinite)?constrainCamera(...ac):[0,0,1];
  placeCards(board,study);return board;
}
export function cardPin(id,center){
  const [,,,,deg]=mounts[id],r=deg*Math.PI/180,dy=id[0]==='T'?37.5:-38.5;
  return [center[0]-dy*Math.sin(r),center[1]+dy*Math.cos(r)];
}

export function clearance(id,point,other,center){
  const box=mounts[id],peer=mounts[other];
  return Math.abs(point[0]-center[0])>(box[2]+peer[2])/2+9 ||
    Math.abs(point[1]-center[1])>(box[3]+peer[3])/2+9;
}
export function placeCards(b,s){
  const cards=boardCards(b,s);
  for(const id of cards){
    if(b.positions[id])continue;
    const home=mounts[id].slice(0,2);
    const [cx,cy,k]=b.camera,[,,w,h]=mounts[id];
    const visible=([x,y])=>cx+k*(x-w/2)>=fabric.x && cx+k*(x+w/2)<=fabric.x+fabric.w &&
      cy+k*(y-h/2)>=fabric.y && cy+k*(y+h/2)<=fabric.y+fabric.h;
    const fits=point=>Object.entries(b.positions).every(([key,center])=>clearance(id,point,key,center));
    if(visible(home)&&fits(home)){b.positions[id]=home;continue;}
    const free=[];
    for(let y=165;y<=850;y+=50)for(let x=240;x<=1690;x+=66){
      const point=withinFabric(id,x,y);
      if(fits(point))free.push(point);
    }
    free.sort((a,z)=>Math.hypot(a[0]-home[0],a[1]-home[1])-Math.hypot(z[0]-home[0],z[1]-home[1]));
    b.positions[id]=free.find(visible)||free[0]||home;
  }
}

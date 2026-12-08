import {studyArt,paperPosition} from './study-view.js';

export async function lensImages(decode,key,doc){
  const files=['layers/'+doc.paper+'-paper.png','layers/type/'+key+'.png','layers/lens-clip.png','layers/lens-frame.png',
    ...doc.signs.map(s=>s.person==='TR-05'?'shared/signs/lens.png':'shared/signs/SIG-'+s.person+'.svg')];
  return Promise.all(files.map(file=>decode(studyArt+file)));
}
export function readingLens(scene,stage,data,doc,images){
  const [paper,type,clip,frame,...inks]=images;
  const [px,py,k]=paperPosition(doc,'document');
  const {center:[ax,ay],size:[w,h],magnification:m}=data.lens;
  const strokes=doc.signs.map((sign,i)=>{
    const [sx,sy]=sign.center;
    const scale=sign.person==='TR-05'?m:k*m;
    const iw=Math.round(sign.size[0]*scale),ih=Math.round(sign.size[1]*scale);
    return {person:sign.person,image:inks[i],iw,ih,mx:px+sx*k,my:py+sy*k};
  });
  let cx=960,cy=540;
  const canvas=scene.querySelector('.a3-optics'),ctx=canvas.getContext('2d');
  function draw(x,y){
    cx=x;cy=y;const dx=ax+m*(px-x),dy=ay+m*(py-y);
    canvas.style.transform='translate('+(x-ax)+'px,'+(y-ay)+'px)';
    ctx.clearRect(0,0,w,h);
    for(const layer of [paper,type])ctx.drawImage(layer,dx,dy,doc.size[0]*k*m,doc.size[1]*k*m);
    for(const s of strokes)ctx.drawImage(s.image,ax+m*(s.mx-x)-s.iw/2,ay+m*(s.my-y)-s.ih/2,s.iw,s.ih);
    ctx.globalCompositeOperation='destination-in';ctx.drawImage(clip,0,0,w,h);
    ctx.globalCompositeOperation='source-over';ctx.drawImage(frame,0,0,w,h);
  }
  function coords(e){
    const b=stage.getBoundingClientRect(),s=1920/b.width;
    return [(e.clientX-b.left)*s,(e.clientY-b.top)*s];
  }
  draw(cx,cy);
  function aim(person) {
    const sign=strokes.find(item=>item.person===person);
    if(sign)draw(sign.mx,sign.my);
  }
  return {draw,coords,aim,at:()=>[cx,cy]};
}


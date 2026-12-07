import {options} from './printing-design-options.js';

const base='/xinqingnian/assets/art/room04/issue/';
const pixelWidth=3508,pixelHeight=4961;
async function resource(url){
  const response=await fetch(url);
  if(!response.ok)throw Error('특별호 자료를 불러오지 못했습니다.');
  return response;
}
async function dataURL(url){
  const blob=await (await resource(url)).blob();
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
const families={'literary-script':['WenTC','WenKR'],'modern-sans':['HanSansTW','Pretendard'],
  'traditional-serif':['HanSerifTW','Maru','HanSerifKR']};
function node(doc,name,text,cls){
  const el=doc.createElement(name);
  if(text!=null)el.textContent=text;
  if(cls)el.className=cls;
  return el;
}

function issuePage(doc,pub,art,paper){
  const d=pub.design,literary=d.template==='literary';
  const el=(name,text,cls)=>node(doc,name,text,cls);
  const page=el('main',null,d.template+(literary?'':' cover-study'));
  page.lang='ko';page.dataset.face=d.typeface;page.dataset.mark=d.ornament;
  page.style.setProperty('--ink',options.ink.find(v=>v.id===d.ink).hex);
  page.style.backgroundColor=options.paper.find(v=>v.id===d.paper).hex;
  page.style.backgroundImage='url("'+paper+'")';page.style.backgroundSize='108% 108%';page.style.backgroundPosition='center';
  page.style.fontFamily='var(--body)';
  const header=el('header'),mast=el('div',pub.masthead,'mast'),side=el('div',null,'mastside');
  mast.lang='zh-Hant';side.append(el('i',pub.secondaryMasthead),el('span',pub.imprint));header.append(mast,side);
  page.append(header,el('h1',pub.title));
  const group=el(literary?'section':'div',null,literary?'':'articles');
  pub.articles.forEach((a,i)=>{
    const article=el('article',null,i?'column':'lead'),img=el('img');
    img.src=art[i];img.alt=a.names.ko+' 삽화';
    const copy=el('div',null,'copy'),work=el('div',null,'work'),zh=el('span',a.names.zh);
    zh.lang='zh-Hant';work.append(zh,'　'+a.names.ko);
    copy.append(work,el('h2',a.title),el('p',a.intro,'intro'));
    if(a.closingLine)copy.append(el('p',a.closingLine,'closing'));
    const b=a.bibliography,credits=el('div',null,'credits');
    credits.append(el('div',b.authorDisplay+' 원작'),el('div',b.translatorDisplay),el('div','『新青年』 '+b.issueDisplay+' 게재'));
    copy.append(credits);article.append(img,copy);
    (literary&&i===0?page:group).append(article);
  });
  const footer=el('footer'),imprint=el('div');
  imprint.append(el('strong',pub.publisher),el('span',pub.byline+'　·　'+pub.profile));
  footer.append(imprint,el('p',pub.curationNotice));page.append(group,footer);
  return page;
}

function fits(page){
  const footer=page.querySelector('footer').getBoundingClientRect();
  if(footer.bottom>1550||page.querySelector('h1').scrollWidth>page.clientWidth-80)return false;
  return [...page.querySelectorAll('article')].every(article=>{
    const box=article.getBoundingClientRect();
    return [...article.querySelectorAll('img,.work,h2,p,.credits')].every(el=>{
      const r=el.getBoundingClientRect();
      return r.bottom<=Math.min(box.bottom,footer.top)+1&&r.right<=box.right+1&&el.scrollWidth<=el.clientWidth+1;
    });
  });
}

let cachedId,cachedIssue;
export function renderSpecialIssue(pub, { cache = true } = {}){
  if(!cache)return composeIssue(pub);
  if(cachedId===pub.id&&cachedIssue)return cachedIssue;
  cachedId=pub.id;
  const pending=composeIssue(pub);
  cachedIssue=pending;
  pending.catch(()=>{if(cachedIssue===pending)cachedIssue=null;});
  return pending;
}

let assetId,assets;
export function warmIssueAssets(pub){
  if(assetId===pub.id&&assets)return assets;
  assetId=pub.id;
  const group=loadIssueAssets(pub, url=>resource(url).then(response=>response.text()), dataURL);
  assets=group;
  group.catch(()=>{if(assets===group)assets=null;});
  return group;
}

function loadIssueAssets(pub, loadText, loadData){
  return Promise.all([
    loadText(base+(pub.design.template==='literary'?'literary':'columns')+'.css'),
    loadText(base+'fit.css'),Promise.all(pub.fonts.files.map(loadData)),
    Promise.all(pub.articles.map(a=>loadData(a.art))),loadData('/xinqingnian/assets/art/room04/approved/paper-'+pub.design.paper+'.webp')
  ]);
}

export function createIssueThumbnailRenderer(){
  const recent=new Map();
  function keep(url, load){
    if(recent.has(url)){
      const hit=recent.get(url);
      recent.delete(url);
      recent.set(url,hit);
      return hit;
    }
    if(recent.size>=20)recent.delete(recent.keys().next().value);
    const pending=load(url);
    recent.set(url,pending);
    pending.catch(()=>{if(recent.get(url)===pending)recent.delete(url);});
    return pending;
  }
  const loadText=url=>keep(url, href=>resource(href).then(response=>response.text()));
  const loadData=url=>keep(url,dataURL);
  const readAssets=pub=>loadIssueAssets(pub,loadText,loadData);
  const width=288, height=Math.round(width*pixelHeight/pixelWidth);
  return pub=>composeIssue(pub, width, height, readAssets);
}

async function composeIssue(pub, width=pixelWidth, height=pixelHeight, readAssets=warmIssueAssets){
  const d=pub.design;
  const [layout,fit,fonts,art,paper]=await readAssets(pub);
  const names=families[d.typeface];
  const fontCSS=fonts.map((url,i)=>'@font-face{font-family:'+names[i]+';src:url('+url+') format("woff2");font-weight:100 900}').join('\n');
  const css=fontCSS+layout+fit+'\nhtml,body{margin:0}main h1{overflow-wrap:anywhere}';
  const frame=document.createElement('iframe');frame.tabIndex=-1;frame.ariaHidden='true';
  frame.style.cssText='position:fixed;left:-12000px;top:0;width:1120px;height:1584px;border:0;pointer-events:none';
  document.body.append(frame);
  try{
    const doc=frame.contentDocument;
    const style=doc.createElement('style');style.textContent=css;doc.head.append(style);
    const page=issuePage(doc,pub,art,paper);doc.body.append(page);
    await Promise.all([...doc.images].map(img=>img.decode()));
    await Promise.all(names.map(name=>doc.fonts.load('20px '+name)));
    await doc.fonts.ready;
    for(const cls of ['fit','tight']){if(fits(page))break;page.classList.add(cls);}
    if(!fits(page))throw Error('특별호 지면의 기사 배치를 확인해 주세요.');
    const regions=[...page.querySelectorAll('article')].map(el=>{
      const r=el.getBoundingClientRect();return {x:r.x/1120,y:r.y/1584,w:r.width/1120,h:r.height/1584};
    });
    const wrap=doc.createElement('div');wrap.append(style.cloneNode(true),page.cloneNode(true));
    const xml=new XMLSerializer().serializeToString(wrap);
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 1120 1584" preserveAspectRatio="none"><foreignObject width="1120" height="1584">'+xml+'</foreignObject></svg>';
    const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await img.decode();
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    canvas.getContext('2d').drawImage(img,0,0);
    if(readAssets===warmIssueAssets&&assetId===pub.id)assets=null;
    return {canvas,regions};
  }finally{frame.remove();}
}

// Canvas encoders default to 96 ppi. Replace the PNG physical-resolution chunk with 300 ppi.
export async function issuePNG(canvas){
  const blob=await new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('PNG 저장 실패')),'image/png'));
  const bytes=new Uint8Array(await blob.arrayBuffer()),view=new DataView(bytes.buffer);
  const phys=new Uint8Array(21),pv=new DataView(phys.buffer);
  pv.setUint32(0,9);phys.set([112,72,89,115],4);pv.setUint32(8,11811);pv.setUint32(12,11811);phys[16]=1;
  let crc=0xffffffff;for(const byte of phys.subarray(4,17)){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  pv.setUint32(17,(crc^0xffffffff)>>>0);
  const parts=[bytes.subarray(0,8)];
  for(let offset=8;offset<bytes.length;){
    const end=offset+12+view.getUint32(offset),type=String.fromCharCode(...bytes.subarray(offset+4,offset+8));
    if(type!=='pHYs')parts.push(bytes.subarray(offset,end));
    if(type==='IHDR')parts.push(phys);
    offset=end;
  }
  return new Blob(parts,{type:'image/png'});
}
export function issueFilename(title){
  const safe=title.normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'');
  return '新青年2026_'+(safe||'특별호')+'.png';
}

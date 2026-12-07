import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const publicRoot = resolve(project, 'public');
const sourceRoot = resolve(project, 'src');
const reviewRoot = resolve(project, 'qa/room03/step02-c');
const types = { '.svg':'image/svg+xml', '.json':'application/json', '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
  '.mp4': 'video/mp4', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.txt': 'text/plain' };

const host = '127.0.0.1';
const port = Number(process.env.ARCHIVE_PORT ?? 4173);
const reviewFiles = port === 4273 && process.env.ARCHIVE_ROOM03_REVIEW === '1'
  ? new Map([['/room03-review/', 'preview.html'], ['/room03-review/fixture.json', 'review-fixture.json']])
  : new Map();
if (port === 4329 && process.env.ARCHIVE_ROOM04_REVIEW === '1') {
  reviewFiles.set('/review/', 'preview.html');
  reviewFiles.set('/review-fixture.json', 'review-fixture.json');
}
http.createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://' + host).pathname);
    const source = path.startsWith('/src/');
    const reviewFile = reviewFiles.get(path);
    const root = path === '/review/' && reviewFile ? resolve(project,'qa/room04/stage09-return') : reviewFile ? reviewRoot : source ? sourceRoot : publicRoot;
    const relative = reviewFile ?? (source ? path.slice(5) : path === '/' ? 'index.html' : path.slice(1));
    const file = resolve(root, relative);
    if (!file.startsWith(root + sep)) return response.writeHead(403).end();
    const info = await stat(file);
    if (!info.isFile()) return response.writeHead(404).end();
    const headers={'Content-Type':types[extname(file)]??'application/octet-stream','Cache-Control':'no-cache','Content-Length':info.size};
    let range;
    if(extname(file)==='.mp4'){
      headers['Accept-Ranges']='bytes';
      if(request.headers.range){
        const match=/^bytes=(\d*)-(\d*)$/.exec(request.headers.range);
        const suffix=match&&!match[1]&&match[2];
        const start=suffix?Math.max(0,info.size-Number(suffix)):Number(match?.[1]);
        const end=suffix||!match?.[2]?info.size-1:Math.min(Number(match[2]),info.size-1);
        if(!match||(!match[1]&&!match[2])||!Number.isSafeInteger(start)||start>end){
          response.writeHead(416,{'Content-Range':'bytes */'+info.size}).end();return;
        }
        range={start,end};headers['Content-Range']=`bytes ${start}-${end}/${info.size}`;headers['Content-Length']=end-start+1;
      }
    }
    response.writeHead(range?206:200,headers);
    if(request.method==='HEAD')response.end();
    else{
      const stream=createReadStream(file,range);
      response.on('close',()=>stream.destroy());
      stream.on('error',()=>response.destroy());stream.pipe(response);
    }
  } catch { response.writeHead(404).end(); }
}).listen(port, host, () => console.log('http://' + host + ':' + port));

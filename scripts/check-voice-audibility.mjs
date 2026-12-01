import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),out='.local/audio-completion-20261201';
const ffmpeg=path.resolve('.local/audio-tools/node_modules/ffmpeg-static/ffmpeg.exe'),run=promisify(execFile),samples=[];
for(const e of read('content/courses/editions.json').filter(e=>e.active)) {
  const course=e.language+'-'+e.level.toLowerCase(),manifest=read('apps/web/public/assets/voices/'+course+'-gemini/manifest.json');
  const logFile=out+'/'+course+'.log';
  const keys=fs.existsSync(logFile)?[...fs.readFileSync(logFile,'utf8').matchAll(/Generated \d+\/\d+ \S+ ([a-f0-9]{24})/g)].map(m=>m[1]):read('content/editorial/'+e.prefix+'/speech-bindings.json').map(b=>b.key);
  const clips=[...new Map(keys.map(k=>[k,manifest.clips[k]])).values()].filter(Boolean);
  for(const clip of [clips[0],clips[Math.floor(clips.length/2)],clips.at(-1)])if(clip&&!samples.some(s=>s.clip.path===clip.path))samples.push({course,clip});
}
const rows=[];let cursor=0;
await Promise.all(Array.from({length:3},async()=>{
  while(cursor<samples.length){
    const {course,clip}=samples[cursor++];
    const {stderr}=await run(ffmpeg,['-hide_banner','-i','apps/web/public/'+clip.path,'-af','volumedetect','-f','null','-'],{windowsHide:true,maxBuffer:2e6});
    const mean=Number(/mean_volume: ([-\w.]+) dB/.exec(stderr)?.[1]),peak=Number(/max_volume: ([-\w.]+) dB/.exec(stderr)?.[1]);
    rows.push({course,path:clip.path,meanDb:mean,peakDb:peak,audible:Number.isFinite(mean)&&mean>-55&&peak>-40});
  }
}));
fs.writeFileSync(out+'/audibility.json',JSON.stringify(rows,null,2)+'\n');
console.log(JSON.stringify({samples:rows.length,inaudible:rows.filter(r=>!r.audible).length}));
if(rows.some(r=>!r.audible))process.exitCode=1;

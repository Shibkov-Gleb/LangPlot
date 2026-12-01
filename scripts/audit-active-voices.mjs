import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {courseEditions} from '../apps/api/src/course-editions.ts';
import {voiceKey,sceneSpeech,editionSpeechKey} from '../apps/api/src/voiceover.ts';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const out='.local/audio-completion-20261201';
fs.mkdirSync(out,{recursive:true});
const report={checkedAt:new Date().toISOString(),courses:[],problems:[],decoded:0};
const files=new Map();
for(const e of courseEditions.filter(e=>e.active)) {
  const course=e.language+'-'+e.level.toLowerCase(),dir='content/editorial/'+e.prefix+'/';
  const profiles=read('content/courses/'+e.prefix+'-voices.json');
  const directions=fs.existsSync(dir+'speech-directions.json')?read(dir+'speech-directions.json'):{};
  const bindings=read(dir+'speech-bindings.json');
  const manifest=read('apps/web/public/assets/voices/'+course+'-gemini/manifest.json');
  const catalogue=read('content/courses/'+e.prefix+'-catalog.json');
  const expected=new Map(),missing=[],unconnected=[];
  for(const entry of catalogue.sections.flatMap(s=>s.lessons).flatMap(l=>l.routes??[l])) {
    const p=read('content/lessons/'+entry.slug+'.json');
    for(const s of p.scenes.filter(s=>s.layout==='line'||s.layout==='reading'&&bindings.some(b=>b.slug===entry.slug&&b.sceneId===s.id))) {
      const b=bindings.find(b=>b.slug===entry.slug&&b.sceneId===s.id),speaker=s.layout==='reading'?'reader':s.speakerId??'reader';
      const delivery=b?.emotion??'neutral',key=voiceKey(speaker,s.text,delivery),profile=profiles.voices[speaker];
      if(!profile)throw Error('Missing casting '+course+'/'+speaker);
      if(b&&(b.text!==s.text||b.speaker!==speaker||b.key!==key))report.problems.push({course,scene:s.id,reason:'Stale speech binding'});
      const direction=profile.direction+(directions[key]??'')+(delivery!=='neutral'?(delivery==='warm'?' In this scene speak with quiet warm reassurance and a small sincere smile.':' In this scene speak with restrained concern, a short thoughtful pause, never melodramatic.'):'');
      const line={key,text:s.text,speaker,...profile,direction,delivery};
      const clip=manifest.clips[key],file=clip?'apps/web/public/'+clip.path:undefined;
      const valid=clip&&clip.text===line.text&&clip.speaker===speaker&&clip.model===profiles.model&&clip.voice===profile.voice&&clip.direction===direction&&clip.language===profile.language&&clip.protocol&&(!(delivery!=='neutral'||directions[key])||clip.protocol==='directed-interactions-v1')&&file&&fs.existsSync(file);
      expected.set(key,line);
      if(!valid)missing.push({slug:entry.slug,sceneId:s.id,key,speaker,text:s.text});
      else {
        const stat=fs.statSync(file);
        if(stat.size!==clip.bytes||stat.size<500||!(clip.duration>0.08)||clip.duration>Math.max(10,s.text.split(/\s+/).length*3+5))report.problems.push({course,key,reason:'Invalid file size or duration'});
        files.set(file,{bytes:stat.size,mtime:stat.mtimeMs});
        const resource=p.resources.find(r=>r.id===s.voiceId);
        const actual=sceneSpeech(e.language,e.level,s,resource?.path,true,editionSpeechKey(p.manifest.id,s.id));
        if(actual!=='/'+clip.path)unconnected.push({slug:entry.slug,sceneId:s.id,key});
      }
    }
  }
  const missingKeys=new Set(missing.map(s=>s.key));
  const summary={course,edition:e.id,scenes:[...expected.values()].length,ready:expected.size-missingKeys.size,pending:missingKeys.size,unconnected:unconnected.length};
  report.courses.push(summary);
  fs.writeFileSync(out+'/'+course+'-audit.json',JSON.stringify({summary,missing,unconnected},null,2)+'\n');
  console.log(JSON.stringify(summary));
}
if(process.argv.includes('--decode')) {
  const cachePath=out+'/decode-cache.json',cache=fs.existsSync(cachePath)?read(cachePath):{};
  const pending=[...files].filter(([p,s])=>cache[p]?.bytes!==s.bytes||cache[p]?.mtime!==s.mtime);
  const ffmpeg=process.env.FFMPEG_PATH??path.resolve('.local/audio-tools/node_modules/ffmpeg-static/ffmpeg.exe');
  const run=promisify(execFile),groups=[];
  for(let i=0;i<pending.length;i+=128)groups.push(pending.slice(i,i+128));
  let cursor=0;
  await Promise.all(Array.from({length:3},async()=>{
    while(cursor<groups.length) {
      const group=groups[cursor++],list=out+'/decode-'+cursor+'.ffconcat';
      fs.writeFileSync(list,group.map(([p])=>"file '"+path.resolve(p).replaceAll('\\','/').replaceAll("'","'\\''")+"'").join('\n'));
      try {
        await run(ffmpeg,['-hide_banner','-v','error','-xerror','-f','concat','-safe','0','-i',path.resolve(list),'-f','null','-'],{windowsHide:true,maxBuffer:2e6});
        for(const [p,s] of group)cache[p]=s;
      }catch {
        for(const [p,s] of group)try {await run(ffmpeg,['-v','error','-xerror','-i',p,'-f','null','-'],{windowsHide:true});cache[p]=s;}catch {report.problems.push({file:p,reason:'MP3 decoding failed'});}
      }finally {fs.unlinkSync(list);}
      fs.writeFileSync(cachePath,JSON.stringify(cache));
    }
  }));
  report.decoded=[...files].filter(([p,s])=>cache[p]?.bytes===s.bytes&&cache[p]?.mtime===s.mtime).length;
}
report.files=files.size;
fs.writeFileSync(out+'/audit.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({files:report.files,decoded:report.decoded,problems:report.problems.length}));
if(report.problems.length||report.courses.some(c=>c.unconnected||c.pending)&&!process.argv.includes('--allow-pending'))process.exitCode=1;

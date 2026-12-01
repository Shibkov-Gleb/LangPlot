import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),run=promisify(execFile),assets=new Set(),errors=[],courses=[];
const auditRoot='.local/english-intensive-2026';
for(const level of ['a1','a2','b1']){
 const bindings=read('content/editorial/en-'+level+'-v3/speech-bindings.json'),profiles=read('content/courses/en-'+level+'-v3-voices.json'),manifest=read('apps/web/public/assets/voices/en-'+level+'-gemini/manifest.json'),packages=new Map();
 for(const b of bindings){
  const c=manifest.clips[b.key];
  if(!packages.has(b.slug))packages.set(b.slug,read('content/lessons/'+b.slug+'.json'));
  const p=packages.get(b.slug),scene=p.scenes.find(s=>s.id===b.sceneId),resource=p.resources.find(r=>r.id===scene?.voiceId);
  if(!c||c.text!==b.text||c.speaker!==b.speaker||c.model!==profiles.model||c.voice!==profiles.voices[b.speaker]?.voice||c.language!=='en-US'||!c.protocol||resource?.path!==c.path){errors.push('Voice binding '+b.slug+'/'+b.sceneId);continue;}
  const target=path.resolve('apps/web/public',c.path);
  if(!fs.existsSync(target)||fs.statSync(target).size<500)errors.push('Missing/empty '+c.path);else assets.add(target);
 }
 courses.push({level,bindings:bindings.length,uniqueClips:new Set(bindings.map(b=>b.key)).size});
}
let decoded=0;
if(process.argv.includes('--decode')){
 const all=[...assets],groups=Array.from({length:Math.ceil(all.length/96)},(_,i)=>all.slice(i*96,(i+1)*96));let cursor=0;
 await Promise.all(Array.from({length:3},async()=>{while(cursor<groups.length){const i=cursor++,group=groups[i],file=path.resolve(auditRoot+'/en-decode-'+i+'.ffconcat');fs.writeFileSync(file,'ffconcat version 1.0\n'+group.map(p=>"file '"+p.replaceAll('\\','/').replaceAll("'","'\\''")+"'").join('\n')+'\n');try{await run(path.resolve('.local/audio-tools/node_modules/ffmpeg-static/ffmpeg.exe'),['-hide_banner','-loglevel','error','-xerror','-f','concat','-safe','0','-i',file,'-vn','-af','asetpts=N/SR/TB','-f','null','-'],{windowsHide:true,maxBuffer:1024*1024});decoded+=group.length;}catch(e){errors.push('Decode group '+i+': '+e.message.slice(0,500));}}}));
}
const report={courses,files:assets.size,decoded,errors};fs.writeFileSync(auditRoot+'/audio-audit.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));assert.equal(errors.length,0,'English audio audit');

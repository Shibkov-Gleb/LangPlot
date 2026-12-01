/** One-time preservation of already accepted November 22 recordings.
 * Surviving B1 recipes are unchanged. A2's recast Dot voice is excluded, never relabelled.
 */
import fs from'node:fs';import path from'node:path';import{createHash}from'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const jobs={a2:['07bwyhmhcy6hla9d5lrtf7669fkzscdiehd1','gyfqch3d3kmmq2u0ceh8uwlvfrcrcamaiqsr','pdc3lzj40l3e7w5ccfxdf7heolrpjjh3fq42'],b1:['vsutj8didbzuapkym3bk99k6uhrhadptdjnp','5msx97kl485ohazcaawjtww9c9oz1l2877f2','cfiyscpcza2e6lskim3351otodf6yiuzchqj','5k6fv85veutknsqrr7e379se6bft0wt7xs12']};
const report=[];
for(const[level,names]of Object.entries(jobs)){
 const profiles=read('content/courses/en-'+level+'-v2-voices.json'),bindings=read('content/editorial/en-'+level+'-v2/speech-bindings.json'),lines=new Map(bindings.map(b=>{
  const key=createHash('sha256').update(b.speaker+'\0'+b.text+(b.emotion==='neutral'?'':'\0'+b.emotion)).digest('hex').slice(0,24),p=profiles.voices[b.speaker];
  return[key,{key,text:b.text,speaker:b.speaker,...p,direction:p.direction+(b.emotion==='warm'?' In this scene speak with quiet warm reassurance and a small sincere smile.':b.emotion==='concerned'?' In this scene speak with restrained concern, a short thoughtful pause, never melodramatic.':''),delivery:b.emotion}];
 }));
 for(const filename of fs.readdirSync('.local/tts').filter(n=>/^batch-[a-f0-9]{24}\.json$/.test(n))){const file=path.join('.local/tts',filename),state=read(file);if(!state.jobs.some(j=>names.includes(j.name.slice(8))))continue;
  for(const j of state.jobs){if(j.processed)continue;j.model=profiles.model;j.recipes={};j.ignoredKeys=[];for(const key of j.keys){const line=lines.get(key);if(!line||level==='a2'&&line.speaker==='voice')j.ignoredKeys.push(key);else j.recipes[key]=line;}}
  fs.writeFileSync(file+'.tmp',JSON.stringify(state));fs.renameSync(file+'.tmp',file);
  report.push({course:'en-'+level,edition:level==='a2'?'last-roll-call-learning-2026':'between-stops-learning-2026',fingerprint:filename.slice(6,-5),state:file,jobs:state.jobs.map(j=>({name:j.name,processed:j.processed,ignoredKeys:j.ignoredKeys??[]})),note:level==='a2'?'Recast Dot takes are deliberately excluded from old results.':'Surviving spoken text and casting have not changed.'});
 }
}
fs.writeFileSync('content/editorial/english-accepted-batches.json',JSON.stringify({preservedAt:new Date().toISOString(),providerBlock:'TTS_LOCATION_UNSUPPORTED',courses:report},null,2)+'\n');console.log(report.map(r=>({course:r.course,fingerprint:r.fingerprint,pending:r.jobs.filter(j=>!j.processed).length})));

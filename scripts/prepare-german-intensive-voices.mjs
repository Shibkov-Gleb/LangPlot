import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const key=(speaker,text,delivery='neutral')=>createHash('sha256').update(speaker+'\0'+text+(delivery==='neutral'?'':'\0'+delivery)).digest('hex').slice(0,24);
for(const level of ['a1','a2','b1']) {
  const prefix='de-'+level+'-v4', parent='de-'+level+'-v3';
  const profiles=read('content/courses/'+parent+'-voices.json');
  const original=read('content/editorial/'+parent+'/speech-bindings.json');
  const overrideFile='content/editorial/'+parent+'/speech-directions.json';
  const overrides=fs.existsSync(overrideFile)?read(overrideFile):{};
  const manifest=read('apps/web/public/assets/voices/de-'+level+'-gemini/manifest.json');
  const byPath=new Map(Object.values(manifest.clips).map(c=>[c.path,c]));
  const catalogue=read('content/courses/'+prefix+'-catalog.json');
  const bindings=[], directions={};
  for(const entry of catalogue.sections.flatMap(s=>s.lessons).flatMap(l=>l.routes??[l])) {
    const p=read('content/lessons/'+entry.slug+'.json');
    for(const s of p.scenes.filter(s=>s.layout==='line')) {
      const speaker=s.speakerId??'reader';
      assert(profiles.voices[speaker],prefix+': missing casting '+speaker);
      const resource=p.resources.find(r=>r.id===s.voiceId);
      const clip=byPath.get(resource?.path);
      const inherited=original.find(b=>b.sceneId===s.id&&b.speaker===speaker&&b.text===s.text);
      const emotion=clip?.speaker===speaker&&clip.text===s.text ? clip.delivery??'neutral' : inherited?.emotion??'neutral';
      const k=key(speaker,s.text,emotion);
      bindings.push({slug:entry.slug,sceneId:s.id,speaker,text:s.text,emotion,key:k});
      if(overrides[k])directions[k]=overrides[k];
    }
  }
  write('content/courses/'+prefix+'-voices.json',profiles);
  write('content/editorial/'+prefix+'/speech-bindings.json',bindings);
  write('content/editorial/'+prefix+'/speech-directions.json',directions);
  console.log(JSON.stringify({prefix,scenes:bindings.length,unique:new Set(bindings.map(b=>b.key)).size,directed:bindings.filter(b=>b.emotion!=='neutral'||directions[b.key]).length}));
}

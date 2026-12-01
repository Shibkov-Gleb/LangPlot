import fs from'node:fs';
for(const level of['a1','a2','b1']){
 const dir='content/editorial/en-'+level+'-v2/',file=dir+'dialogues.txt';if(!fs.existsSync(file))continue;
 const translations=fs.existsSync('content/editorial/english-local-translations.json')?JSON.parse(fs.readFileSync('content/editorial/english-local-translations.json','utf8')):{},out={},speakers=fs.existsSync(dir+'dialogue-speakers.json')?JSON.parse(fs.readFileSync(dir+'dialogue-speakers.json','utf8')):{};
 for(const row of fs.readFileSync(file,'utf8').split(/\r?\n/).filter(l=>l&&!l.startsWith('#'))){const[key,body]=row.split('|');const old=JSON.parse(fs.readFileSync('content/lessons/'+(level==='a1'?'a1-':level==='b1'?'b1-':'a2-')+key.padStart(3,'0')+'.json','utf8')),lines=old.scenes.filter(s=>/^line-\d+$/.test(s.id)).sort((a,b)=>Number(a.id.slice(5))-Number(b.id.slice(5)));
  const actors=speakers[key]??lines.map(s=>s.speakerId);out[key]=body.split(' ~ ').map((text,i)=>({speaker:actors[i]??actors[i%actors.length],text,translation:translations[text]??'',source:lines[Math.min(i,lines.length-1)].id}));
 }
 fs.writeFileSync(dir+'dialogues.json',JSON.stringify(out,null,2)+'\n');console.log(level,Object.keys(out).length,'expanded scenes');
}

import fs from'node:fs';import assert from'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),folder='content/editorial/en-a1-v2/',curated=read(folder+'dialogues.json'),catalog=read('content/courses/en-a1-legacy-catalog.json'),support=read('content/courses/en-a1-language-support.json');
const translations=new Map(support.lines.map(l=>[l.packageId+'\0'+l.sceneId,l.translation])),beats=new Map();
for(const row of fs.readFileSync(folder+'continuation-beats.txt','utf8').trim().split(/\r?\n/)){const[n,speaker,...rest]=row.split('|'),lines=beats.get(Number(n))??[];lines.push({speaker,text:rest.join('|')});beats.set(Number(n),lines);}
const fixes={191:{'line-1':['Hello, Marta. I am here to help.','Здравствуйте, Марта. Я здесь, чтобы помочь.']},201:{'line-4':['You remember that. We can leave the rest for now.','Это Вы помните. Остальное пока можно оставить.']},203:{'line-4':['Is it quiet there?','Там тихо?']}};
for(const e of catalog.sections.flatMap(s=>s.lessons).filter(e=>e.number>=109)){
 const p=read('content/lessons/'+e.slug+'.json');assert(beats.get(e.number)?.length===4,'Four authored beats required '+e.number);
 curated[e.number]=p.scenes.filter(s=>/^line-\d+$/.test(s.id)).sort((a,b)=>Number(a.id.split('-').at(-1))-Number(b.id.split('-').at(-1))).map(s=>({speaker:s.speakerId,text:fixes[e.number]?.[s.id]?.[0]??s.text,translation:fixes[e.number]?.[s.id]?.[1]??translations.get(p.manifest.id+'\0'+s.id)})).concat(beats.get(e.number));
}
fs.writeFileSync(folder+'dialogues.json',JSON.stringify(curated,null,2)+'\n');console.log('Expanded',beats.size,'source scenes');

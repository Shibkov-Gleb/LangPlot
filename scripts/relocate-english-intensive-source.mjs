import fs from'node:fs';import{read,write}from'./english-intensive-data.mjs';
const d='content/editorial/en-b1-v3/',old='content/lessons/b1-intensive-photographs.json',destination=d+'sources/photographs.json';
if(fs.existsSync(old)){const p=read(old);for(const s of p.scenes){delete s.introduces;delete s.learningOnly;for(const c of s.choices)delete c.translation;}write(destination,p);fs.unlinkSync(old);}
const units=read(d+'units.json');units.find(u=>u.number===289).sourceFile='editorial/en-b1-v3/sources/photographs.json';write(d+'units.json',units);
const a='content/editorial/en-a2-v3/',aUnits=read(a+'units.json');for(const u of aUnits.filter(u=>u.slug.startsWith('a2-intensive-interlude-'))){const old='content/lessons/'+u.slug+'.json',target=a+'sources/'+u.slug+'.json';if(fs.existsSync(old)){write(target,read(old));fs.unlinkSync(old);}u.sourceFile=target.slice('content/'.length);}write(a+'units.json',aUnits);

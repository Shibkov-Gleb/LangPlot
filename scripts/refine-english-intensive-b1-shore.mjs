import{read,write}from'./english-intensive-data.mjs';import{wordUse}from'./english-intensive-language.mjs';
const p='content/editorial/en-b1-v3/',gs=read(p+'groups.json'),vs=read(p+'vocabulary.json'),word=vs.find(w=>w.title==='shore');
for(const f of['words','newVocabulary','reviewVocabulary'])gs[65][f]=gs[65][f].filter(k=>k!==word.key);for(const f of['words','newVocabulary'])if(!gs[89][f].includes(word.key))gs[89][f].push(word.key);
const key='b1.path.66.seedling';if(!vs.some(w=>w.key===key))vs.push({key,title:'seedling',meaning:'сеянец; молодой саженец',novel:true});for(const f of['words','newVocabulary'])if(!gs[65][f].includes(key))gs[65][f].push(key);
const file=p+'drafts/090.json',d=read(file),seg=d.units[0].segments[0];seg.lines[0][1]='Keep the captions beside the pictures. The boats float inside the bay, away from the shore in this one.';seg.lines[0][2]='Оставь подписи у снимков. На этом лодки держатся на воде в бухте, дальше от берега.';
for(const k of new Set([...d.uses.filter(u=>u.line===0).map(u=>u.key),word.key])){d.uses=d.uses.filter(u=>u.key!==k);d.uses.push(wordUse(vs.find(w=>w.key===k),'289','main',seg.lines,0,gs[89].words.map(k=>vs.find(w=>w.key===k))));}
write(file,d);write(p+'groups.json',gs);write(p+'vocabulary.json',vs);

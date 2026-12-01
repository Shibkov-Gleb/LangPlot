import{read,write}from'./english-intensive-data.mjs';import{wordUse}from'./english-intensive-language.mjs';
const p='content/editorial/en-b1-v3/',gs=read(p+'groups.json'),vs=read(p+'vocabulary.json'),word=vs.find(w=>w.title==='look up');
for(const f of['words','newVocabulary']){gs[85][f]=gs[85][f].filter(k=>k!==word.key);if(!gs[30][f].includes(word.key))gs[30][f].push(word.key);}
const key='b1.scene.single-file';if(!vs.some(w=>w.key===key))vs.push({key,title:'single file',meaning:'по одному, друг за другом',novel:true});for(const f of['words','newVocabulary'])if(!gs[85][f].includes(key))gs[85][f].push(key);
const file=p+'drafts/031.json',d=read(file),seg=d.units.find(u=>u.source==='101').segments[0];seg.lines[0][1]='I do not want to learn your whole speech by heart. I can look up that clever word, but it would still not sound like me.';seg.lines[0][2]='Не хочу учить твою речь целиком наизусть. Могу посмотреть умное слово в словаре, но всё равно будет не по-моему.';
for(const k of new Set([...d.uses.filter(u=>u.source==='101'&&u.line===0).map(u=>u.key),word.key])){d.uses=d.uses.filter(u=>u.key!==k);d.uses.push(wordUse(vs.find(w=>w.key===k),'101','main',seg.lines,0,gs[30].words.map(k=>vs.find(w=>w.key===k))));}
write(file,d);write(p+'groups.json',gs);write(p+'vocabulary.json',vs);

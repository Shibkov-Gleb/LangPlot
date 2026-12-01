import{read,write}from'./english-intensive-data.mjs';
const p='content/editorial/en-b1-v3/',gs=read(p+'groups.json'),vs=read(p+'vocabulary.json'),from=gs[43],to=gs[40];
for(const title of['religion','sculpture']){const word=vs.find(w=>w.title===title);for(const f of['words','newVocabulary']){from[f]=from[f].filter(k=>k!==word.key);if(!to[f].includes(word.key))to[f].push(word.key);}}
for(const[title,meaning]of[['teammate','товарищ по команде'],['replay','переигрывать; переигровка']]){const key='b1.extra.'+title;if(!vs.some(w=>w.key===key))vs.push({key,title,meaning,novel:true});for(const f of['words','newVocabulary'])if(!from[f].includes(key))from[f].push(key);}
write(p+'groups.json',gs);write(p+'vocabulary.json',vs);

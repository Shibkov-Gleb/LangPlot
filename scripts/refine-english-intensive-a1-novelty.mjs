import{read,write}from'./english-intensive-data.mjs';
const p='content/editorial/en-a1-v3/',v=read(p+'vocabulary.json');
const repeated=new Set(['I like swimming.','What are your hobbies?',"Let's play football.",'I can play the guitar.','tooth, teeth']);
for(const x of v)if(repeated.has(x.title)){x.novel=false;x.noveltyReason='Повторение слов или конструкции, уже введённых раньше в связной сцене; не увеличивает число новых активных единиц.';}
write(p+'vocabulary.json',v);const by=new Map(v.map(x=>[x.key,x]));write(p+'groups.json',read(p+'groups.json').map(g=>({...g,newVocabulary:g.words.filter(k=>by.get(k).novel),reviewVocabulary:g.words.filter(k=>!by.get(k).novel)})));

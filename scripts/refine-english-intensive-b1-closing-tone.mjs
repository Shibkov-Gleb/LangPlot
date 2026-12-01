import{read,write}from'./english-intensive-data.mjs';import{wordUse}from'./english-intensive-language.mjs';
const p='content/editorial/en-b1-v3/',gs=read(p+'groups.json'),vs=read(p+'vocabulary.json'),word=vs.find(w=>w.title==='sincerely');
word.meaning='искренне; «С уважением» в конце делового письма';for(const f of['words','newVocabulary']){gs[85][f]=gs[85][f].filter(k=>k!==word.key);if(!gs[34][f].includes(word.key))gs[34][f].push(word.key);}
const key='b1.scene.steady-pace';if(!vs.some(w=>w.key===key))vs.push({key,title:'steady pace',meaning:'ровный темп',novel:true});for(const f of['words','newVocabulary'])if(!gs[85][f].includes(key))gs[85][f].push(key);
const file=p+'drafts/035.json',d=read(file),seg=d.units.find(u=>u.source==='112').segments[0],line=['nell','I ended the email Sincerely, Nell Dale. It is strange how applying for work turns me into a full name.','Закончила письмо «С уважением, Нэлл Дейл». Странно, как заявка на работу превращает меня в полное имя.',''];let i=seg.lines.findIndex(l=>l[1]===line[1]);if(i<0){i=seg.lines.length;seg.lines.push(line);}d.uses=d.uses.filter(u=>u.key!==word.key);d.uses.push(wordUse(word,'112','main',seg.lines,i,gs[34].words.map(k=>vs.find(w=>w.key===k))));write(file,d);
const a=read(p+'drafts/084.json');a.grammar=a.grammar.filter(g=>g.key!=='b1.g11');write(p+'drafts/084.json',a);
write(p+'groups.json',gs);write(p+'vocabulary.json',vs);
const loc=read(p+'locations.json');loc['289'].background='assets/english-v2/bookbindery.webp';write(p+'locations.json',loc);

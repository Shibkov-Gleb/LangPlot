import{read,write}from'./english-intensive-data.mjs';import{wordUse}from'./english-intensive-language.mjs';
const p='content/editorial/en-b1-v3/',gs=read(p+'groups.json'),vs=read(p+'vocabulary.json');
const reason=vs.find(w=>w.title==='The main reason is the high cost.');reason.title='the main reason is …';reason.meaning='основная причина — …';
for(const[title,to,source,speaker,en,ru]of[
 ['Although it was raining, we went out.',61,199,'nell','Although it was raining, we went out. We came back before the ice. The next approach needs that same return plan.','Хотя шёл дождь, вышли. Вернулись до льда. Следующему подходу нужен тот же план возвращения.'],
 ['I missed the bus, so I was late.',46,151,'ilya','I learned this the old way: I missed the bus, so I was late. That is why I write the new time large.','Узнал это старым способом: пропустил автобус, поэтому опоздал. Поэтому новое время пишу крупно.'],
 ['retirement',22,74,'ilya','I am not sure this is retirement. I still want some work, just not every job that arrives at the door.','Не уверен, что это уход на покой. Всё ещё хочу немного работы, не каждое дело у двери.']
]){const word=vs.find(w=>w.title===title);for(const f of['words','newVocabulary']){gs[83][f]=gs[83][f].filter(k=>k!==word.key);if(!gs[to-1][f].includes(word.key))gs[to-1][f].push(word.key);}const file=p+'drafts/'+String(to).padStart(3,'0')+'.json',d=read(file),seg=d.units.find(u=>u.source===String(source)).segments[0];let i=seg.lines.findIndex(l=>l[1]===en);if(i<0){i=seg.lines.length;seg.lines.push([speaker,en,ru,'']);}d.uses=d.uses.filter(u=>u.key!==word.key);d.uses.push(wordUse(word,String(source),'main',seg.lines,i,gs[to-1].words.map(k=>vs.find(w=>w.key===k))));write(file,d);}
write(p+'groups.json',gs);write(p+'vocabulary.json',vs);

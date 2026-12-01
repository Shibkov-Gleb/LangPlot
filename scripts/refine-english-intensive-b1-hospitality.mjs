import{read,write}from'./english-intensive-data.mjs';import{wordUse,findSurface}from'./english-intensive-language.mjs';
const p='content/editorial/en-b1-v3/',gs=read(p+'groups.json'),vs=read(p+'vocabulary.json');
function move(title,a,b){const word=vs.find(w=>w.title===title);for(const f of['words','newVocabulary']){gs[a-1][f]=gs[a-1][f].filter(k=>k!==word.key);if(!gs[b-1][f].includes(word.key))gs[b-1][f].push(word.key);}}
move('compete',53,44);for(const t of['competitor','defeat'])move(t,54,44);
for(const t of['travel agency','The best part of the trip was the food.',"I'd rather travel independently.",'Could you recommend a local restaurant?','It was worth the journey.','trade'])move(t,52,51);
move('report a loss',55,51);
const suitcase=vs.find(w=>w.title==="My suitcase hasn't arrived.");suitcase.title='luggage';suitcase.meaning='багаж';
for(const[title,meaning]of[['landmark','ориентир'],['route log','журнал маршрутов'],['junction','перекрёсток; развилка'],['public access','общественный доступ'],['agreed path','согласованный путь'],['turnaround point','точка возвращения']]){const key='b1.extra.'+title.replaceAll(' ','-');if(!vs.some(w=>w.key===key))vs.push({key,title,meaning,novel:true});for(const f of['words','newVocabulary'])if(!gs[51][f].includes(key))gs[51][f].push(key);}
write(p+'groups.json',gs);write(p+'vocabulary.json',vs);
const f=p+'drafts/044.json',d=read(f),seg=d.units.find(u=>u.source==='143').segments[0];
for(const l of[['nell','I still wanted to compete and beat them. A draw is harder to complain about than a defeat.','Всё равно хотела соревноваться и обыграть их. На ничью труднее жаловаться, чем на поражение.',''],['tom','That competitor just gave you bread. You can put the score down while you eat.','Тот соперник только что дал тебе хлеб. Пока ешь, можешь отложить счёт.',''],['nell','All right. The bread won.','Хорошо. Хлеб победил.','']])if(!seg.lines.some(x=>x[1]===l[1]))seg.lines.push(l);
for(const k of gs[43].newVocabulary.filter(k=>!d.uses.some(u=>u.key===k))){const word=vs.find(w=>w.key===k),i=seg.lines.findIndex(l=>findSurface(l[1],word.title));if(i<0)throw Error(word.title);d.uses.push(wordUse(word,'143','main',seg.lines,i,gs[43].words.map(k=>vs.find(w=>w.key===k))));}write(f,d);

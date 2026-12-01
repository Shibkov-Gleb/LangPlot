import{read,write}from'./english-intensive-data.mjs';import{wordUse}from'./english-intensive-language.mjs';
const p='content/editorial/en-b1-v3/',gs=read(p+'groups.json'),vs=read(p+'vocabulary.json');
function move(title,a,b){const word=vs.find(w=>w.title===title);for(const f of['words','newVocabulary']){gs[a-1][f]=gs[a-1][f].filter(k=>k!==word.key);if(!gs[b-1][f].includes(word.key))gs[b-1][f].push(word.key);}}
for(const t of['credit','financial','firm','goods'])move(t,47,22);
move('immigration',48,14);move('grant',48,38);move('industry',49,35);
for(const[n,title,meaning]of[[47,'boarding','посадка в транспорт'],[47,'handrail','поручень'],[49,'hood','капот автомобиля']]){const key='b1.extra.'+title;if(!vs.some(w=>w.key===key))vs.push({key,title,meaning,novel:true});for(const f of['words','newVocabulary'])if(!gs[n-1][f].includes(key))gs[n-1][f].push(key);}
write(p+'groups.json',gs);write(p+'vocabulary.json',vs);
for(const[n,source,lines]of[
 [14,49,[['person-a497d2ea','Your immigration papers can stay with your personal things. Please do not put originals in my copy of the contract.','Иммиграционные документы могут остаться с личными вещами. Не кладите оригиналы в мой экземпляр договора.','']]],
 [22,73,[['ilya','This old invoice is from the parts firm. Goods sold on credit. I need to check the payment before adding it to the financial plan.','Этот старый счёт от фирмы запчастей. Товары в кредит. Нужно проверить оплату до включения в финансовый план.',''],['lev','Then leave it in a separate pile for checking. We do not have to guess the amount for supper from it.','Тогда оставь отдельной стопкой для проверки. Не нужно по нему угадывать сумму на ужин.','']]],
 [35,113,[['nell','A chance to stay in this industry as a paid worker. Not as somebody doing everyone a favor.','Возможность остаться в этой отрасли на оплачиваемой работе. Не делая всем одолжения.','']]],
 [38,123,[['person-7446a8ec','The grant paid for these materials, not for one particular evening. We can still use them after the search.','Грант оплатил эти материалы, не один конкретный вечер. После поиска всё ещё сможем ими пользоваться.','']]]
]){const file=p+'drafts/'+String(n).padStart(3,'0')+'.json',d=read(file),seg=d.units.find(u=>u.source===String(source)).segments[0];for(const l of lines)if(!seg.lines.some(x=>x[1]===l[1]))seg.lines.push(l);for(const k of gs[n-1].newVocabulary.filter(k=>!d.uses.some(u=>u.key===k))){const word=vs.find(w=>w.key===k),i=seg.lines.findIndex(l=>l[1].toLowerCase().includes(word.title));if(i<0)throw Error('Missing relocated '+word.title);d.uses.push(wordUse(word,String(source),'main',seg.lines,i,gs[n-1].words.map(k=>vs.find(w=>w.key===k))));}write(file,d);}
console.log('Moved finance and paperwork to the scenes where they belong.');

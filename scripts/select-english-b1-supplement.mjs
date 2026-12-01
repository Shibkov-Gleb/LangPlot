import {read,write,sourceInput} from './english-intensive-data.mjs';import {editorialJson} from './english-editorial-client.mjs';
process.env.ENGLISH_EDITORIAL_MODEL='aliceai-llm/latest';
const dir='content/editorial/en-b1-v3/',units=read(dir+'units.json'),candidates=new Set(read('.local/english-intensive-2026/reference/candidates.json'));let out=[];
try{out=read(dir+'supplement-curated.json');}catch{}
for(const x of out)candidates.delete(x.title.toLowerCase());
for(const sectionIndex of [...new Set(units.map(u=>u.sectionIndex))]){
 let current=out.filter(w=>w.sectionIndex===sectionIndex);
 for(let pass=0;current.length<20&&pass<5;pass++){
  const d=await editorialJson('Выбери полезные НОВЫЕ английские слова для связных бытовых сцен детективной новеллы B1. Все слова должны быть из allowed, это допустимая по уровню лексика, которой пока нет в нашей программе. Выбирай те, что естественно войдут в эти события, отношения и повседневные дела. Не придумывай расследованию новые факты. Предпочитай разговорную лексику, эмоции, общение, организацию работы; не только термины опасности. Верни JSON {"words":[{"title":"строго одно слово из allowed","meaning":"русское значение для этой истории"}]}. Дай requested+8 кандидатов, не повторяй уже выбранное.',{chapter:units.find(u=>u.sectionIndex===sectionIndex).section,scenes:units.filter(u=>u.sectionIndex===sectionIndex&&u.number%4===0).map(u=>({title:u.title,stage:u.stage.slice(0,350)})),allowed:[...candidates],alreadySelected:current.map(w=>w.title),requested:20-current.length},4200);
  for(const w of d.words??[]){const title=w.title?.toLowerCase().trim();if(current.length>=20)break;if(!candidates.has(title)||!w.meaning)continue;const row={key:'b1.x'+String(sectionIndex+1).padStart(2,'0')+'.'+String(current.length+1).padStart(2,'0'),kind:'word',title,meaning:w.meaning,sectionIndex,reference:'Cambridge B1 Preliminary vocabulary list, August 2025; original Russian explanation'};current.push(row);out.push(row);candidates.delete(title);}
  write(dir+'supplement-curated.json',out);console.log('Curated B1',sectionIndex+1,current.length);
 }if(current.length!==20)throw Error('Incomplete B1 supplement '+sectionIndex);
}
write(dir+'supplement.json',out);

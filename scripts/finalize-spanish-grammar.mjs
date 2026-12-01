import fs from 'node:fs';
import {editorialJson} from './spanish-editorial-client.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
process.env.SPANISH_EDITORIAL_MODEL='deepseek-v4.1-flash';
for(const level of ['a1','a2','b1']){
 const dir='content/editorial/es-'+level+'-v2/',source=read(dir+'source.json');fs.mkdirSync(dir+'grammar-drafts',{recursive:true});
 for(let i=0;i<source.grammar.length;i+=3){
  const topics=source.grammar.slice(i,i+3).filter(g=>!fs.readdirSync(dir+'grammar-drafts').some(f=>read(dir+'grammar-drafts/'+f).articles.some(a=>a.key==='es.'+level+'.'+g.id.toLowerCase())));if(!topics.length)continue;
  const result=await editorialJson('Ты преподаватель испанского, пишущий подробный справочник по-русски. Для каждой темы объясни значение, образование, утверждение/отрицание/вопрос, границы употребления, важные исключения и контраст с похожими конструкциями. Нужны конкретные объяснения, полезные таблицы, 4–6 переведённых примеров, 2 ошибки с исправлениями. Не используй шаблонную таблицу из вопроса теста и ответа. Примеры бытовые, не сюжетные. Не своди ser/estar к постоянному/временному, учитывай региональные различия perfecto/indefinido. Верни JSON {"articles":[{"key":"точный ключ","title":"заголовок","overview":"когда и зачем","sections":[{"title":"раздел","paragraphs":["развёрнутое правило"],"examples":[{"en":"испанский","ru":"русский","explanation":"пояснение"}],"table":{"headers":["колонка","колонка"],"rows":[["ячейка","ячейка"]]}}],"mistakes":[{"wrong":"неверный пример","right":"исправление","explanation":"почему"}],"recap":["конкретное правило"]}]}. 3–5 разделов на тему. Если таблица не нужна, не указывай table. Не оставляй пустых ячеек.',{level:level.toUpperCase(),topics:topics.map(g=>({...g,key:'es.'+level+'.'+g.id.toLowerCase()}))},10000);
  fs.writeFileSync(dir+'grammar-drafts/remaining-'+String(i).padStart(2,'0')+'.json',JSON.stringify(result,null,2)+'\n');console.log(level,'grammar completed',topics.map(t=>t.id).join(','));
 }
}

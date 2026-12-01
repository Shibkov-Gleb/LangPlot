import fs from 'node:fs';
import {editorialJson} from './spanish-editorial-client.mjs';
const file='content/editorial/spanish-grammar-model-translations.json',rows=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):[];
const input=JSON.parse(fs.readFileSync('.local/spanish-learning-2026/grammar-models.json'));
for(let i=0;i<input.length;i+=20){const pending=input.slice(i,i+20).filter(x=>!rows.some(r=>r.text===x.text));if(!pending.length)continue;const out=await editorialJson('Переведи испанские учебные примеры на русский естественно и точно. Уже русскую вводную часть сохрани. Не заменяй перевод объяснением правила, не добавляй сведений. Верни JSON {"rows":[{"text":"точный оригинал","translation":"русский перевод"}]} для каждого входного текста.',pending,4500);for(const r of out.rows??[])if(pending.some(p=>p.text===r.text)&&/[а-яё]/i.test(r.translation))rows.push(r);fs.writeFileSync(file,JSON.stringify(rows,null,2)+'\n');console.log('translated models',rows.length);}
if(input.some(x=>!rows.some(r=>r.text===x.text)))throw Error('Incomplete model translations');

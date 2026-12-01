import fs from 'node:fs';import assert from 'node:assert/strict';import {editorialJson} from './english-editorial-client.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,v)=>{fs.mkdirSync(p.slice(0,p.lastIndexOf('/')),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
const levels=process.argv.find(a=>a.startsWith('--level='))?.slice(8).split(',')??['a1','a2','b1'];
const [shard,total]=(process.argv.find(a=>a.startsWith('--shard='))?.slice(8)??'0/1').split('/').map(Number);
for(const level of levels){const dir='content/editorial/en-'+level+'-v3/',units=read(dir+'units.json'),groups=read(dir+'groups.json'),vocabulary=read(dir+'vocabulary.json'),byKey=new Map(vocabulary.map(w=>[w.key,w]));
 for(const sectionIndex of [...new Set(groups.map(g=>g.sectionIndex))]){
  if(sectionIndex%total!==shard)continue;
  const file=dir+'arrangements/'+sectionIndex+'.json';let result;
  if(fs.existsSync(file))result=read(file);else{
   const gs=groups.filter(g=>g.sectionIndex===sectionIndex),words=gs.flatMap(g=>g.words).map(k=>byKey.get(k)),fixed=level==='a1'&&sectionIndex===0?['a1.v01.01','a1.v01.03','a1.v01.06','a1.v01.08','a1.v01.09','a1.v01.11','a1.v01.12','a1.v01.13','a1.v01.14','a1.v01.15']:undefined;
   // Bring the beginner's ten useful expressions together without a greeting list.
   if(fixed){for(const key of fixed)if(!words.some(w=>w.key===key)){const donor=groups.find(g=>g.words.includes(key));assert(donor.sectionIndex===0);words.push(byKey.get(key));}}
   let errors=[];
   for(let pass=0;pass<4;pass++){
    result=await editorialJson('Ты методист и сценарный редактор LangPlot. Распредели словарь главы по данным готовым сюжетным эпизодам. Не меняй порядок событий и количество эпизодов. В каждом должно быть минимум 10 NEW слов/выражений. Все позиции из pool должны попасть ровно в один урок; ключи не выдумывай. Повторяемые REVIEW не считаются новыми. Выбирай наиболее естественные темы: семья в разговоре о семье, еда за приготовлением еды, а не перечень разных тем в одном месте. Не сваливай всё в первый эпизод. Сохраняй 10–14 новых на урок, если это позволяет общее количество. Избегай нагрузки более 18 позиций включая REVIEW. Если задан fixedFirst, первый урок получает ровно эти позиции; прочие распределяются дальше. Верни только JSON {"lessons":[{"number":1,"words":["точные ключи"],"lexicalTheme":"короткая тема по-русски","scenePurpose":"содержательная цель сцены по-русски"}]}. scenePurpose должен описывать действие и отношения людей, а не требовать произнести список слов.',{level,lessons:gs.map(g=>({number:g.number,sources:g.sources.map(n=>units.find(u=>u.number===n&&u.route==='D')).map(u=>({title:u.title,stage:u.stage.slice(0,450)}))})),pool:words.map(w=>({key:w.key,word:w.title,meaning:w.meaning,status:w.novel?'NEW':'REVIEW'})),fixedFirst:fixed,errors,previous:pass?result:undefined},7000);
    errors=[];const assigned=new Set();result.lessons??=[];
    for(const g of gs){let row=result.lessons.find(l=>l.number===g.number);if(!row){row={number:g.number,words:[],lexicalTheme:g.section,scenePurpose:units.find(u=>u.number===g.sources[0]).title};result.lessons.push(row);}row.words=(row.words??[]).filter(k=>words.some(w=>w.key===k)&&!assigned.has(k)&&!!assigned.add(k));}
    if(fixed){for(const row of result.lessons)row.words=row.words.filter(k=>row.number!==1?!fixed.includes(k):fixed.includes(k));result.lessons.find(l=>l.number===1).words=[...fixed];}
    for(const w of words)if(!result.lessons.some(l=>l.words.includes(w.key))){const dest=result.lessons.filter(l=>!fixed||l.number!==1).sort((a,b)=>a.words.length-b.words.length)[0];dest.words.push(w.key);}
    for(const row of result.lessons)while(row.words.filter(k=>byKey.get(k).novel).length<10){const donor=result.lessons.filter(l=>l.words.filter(k=>byKey.get(k).novel).length>10).sort((a,b)=>Math.abs(a.number-row.number)-Math.abs(b.number-row.number))[0];if(!donor)break;const key=donor.words.filter(k=>byKey.get(k).novel).at(-1);donor.words.splice(donor.words.indexOf(key),1);row.words.push(key);}
    const all=result.lessons.flatMap(l=>l.words);if(all.length!==words.length||new Set(all).size!==words.length)errors.push('Все ключи pool должны использоваться ровно один раз.');
    for(const g of gs){const l=result.lessons?.find(l=>l.number===g.number);if(!l||l.words.filter(k=>byKey.get(k)?.novel).length<10)errors.push('Не хватает десяти NEW в уроке '+g.number);if(fixed&&g.number===1&&JSON.stringify([...l.words].sort())!==JSON.stringify([...fixed].sort()))errors.push('Первый урок должен получить ровно fixedFirst.');}
    if(!errors.length)break;
   }
   if(errors.length)throw Error(level+'/'+sectionIndex+': '+errors.join(' '));write(file,result);console.log('Arranged',level,sectionIndex+1);
  }
  for(const row of result.lessons){const g=groups.find(g=>g.number===row.number);g.words=row.words;g.newVocabulary=row.words.filter(k=>byKey.get(k).novel);g.reviewVocabulary=row.words.filter(k=>!byKey.get(k).novel);g.lexicalTheme=row.lexicalTheme;g.scenePurpose=row.scenePurpose;}
 }
 // Apply all finished chapters together; independent workers never overwrite one another's chapter.
 const sections=[...new Set(groups.map(g=>g.sectionIndex))];if(sections.every(i=>fs.existsSync(dir+'arrangements/'+i+'.json'))){for(const i of sections)for(const row of read(dir+'arrangements/'+i+'.json').lessons){const g=groups.find(g=>g.number===row.number);Object.assign(g,{words:row.words,newVocabulary:row.words.filter(k=>byKey.get(k).novel),reviewVocabulary:row.words.filter(k=>!byKey.get(k).novel),lexicalTheme:row.lexicalTheme,scenePurpose:row.scenePurpose});}assert.equal(new Set(groups.flatMap(g=>g.words)).size,vocabulary.length,'Allocation coverage');assert(groups.every(g=>g.newVocabulary.length>=10),'Minimum load');write(dir+'groups.json',groups);console.log('Applied',level,groups.length);}
}

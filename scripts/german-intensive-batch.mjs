import fs from'node:fs';import{read,write,maskAnswer}from'./german-intensive-data.mjs';import{addPractice}from'./german-intensive-authoring.mjs';
export function batch(level){const dir='content/editorial/de-'+level+'-v4/',get=(name,fallback)=>fs.existsSync(dir+name+'.json')?read(dir+name+'.json'):fallback;
return{
reviews(text){const x=get('review-overrides',{});for(const row of text.trim().split('\n').filter(Boolean)){const[k,de,ru,answer,caption,w]=row.split('|');if(!maskAnswer(de,answer)||!w||w.split(';').length!==2)throw Error('Invalid review '+row);x['de.'+level+'.'+k]={text:de,translation:ru,answer,caption,wrong:w.split(';')};}write(dir+'review-overrides.json',x);},
reviseAdded(n,from,to,translation,route=''){const x=get('dialogue-additions',{}),lines=x[String(n)+route]??[],line=lines.find(l=>l[1]===from);if(line){line[1]=to;line[2]=translation;write(dir+'dialogue-additions.json',x);}else if(!lines.some(l=>l[1]===to))throw Error('Missing added line '+n+': '+from);},
append(n,rows,route=''){const x=get('dialogue-additions',{}),key=String(n)+route,old=x[key]??[];for(const row of rows){if(!row[0]||!/[а-яё]/i.test(row[2]))throw Error('Invalid line '+n);if(!old.some(l=>l[1]===row[1]))old.push(row);}x[key]=old;write(dir+'dialogue-additions.json',x);},
drills(text){for(const row of text.trim().split('\n').filter(Boolean)){const[k,de,ru,a,caption,wrong]=row.split('|');if(!wrong||wrong.split(';').length!==2)throw Error('Invalid practice '+row);addPractice(level,'de.'+level+'.'+k,de,ru,a,'Вспомните смысл и употребление в показанной сцене. Проверьте форму по изученному правилу.',{caption,wrong:wrong.split(';')});}},
edit(id,source,text,translation,rest={}){const x=get('scene-overrides',{});x[id]={...x[id],source,...(text?{text}:{}),...(translation?{translation}:{}),...rest};write(dir+'scene-overrides.json',x);},
phone(n,contact,role,opening,goal,answers){const x=get('phones',{});x[n]={contact,role,opening,goal,answers};write(dir+'phones.json',x);},
};}

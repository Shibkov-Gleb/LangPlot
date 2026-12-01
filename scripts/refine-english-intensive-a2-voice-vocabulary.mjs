import{read,write}from'./english-intensive-data.mjs';import{findSurface,wordUse}from'./english-intensive-language.mjs';
const p='content/editorial/en-a2-v3/',v=read(p+'vocabulary.json'),g=read(p+'groups.json');
function move(title,to){const x=v.find(x=>x.title===title&&x.source===53);if(!x)throw Error(title);for(const a of g)a.words=a.words.filter(k=>k!==x.key);g[to-1].words.push(x.key);}
for(const t of['exercise','fit','healthy','unhealthy'])move(t,8);
for(const t of['weight','height','energy','keep fit','lose weight / put on weight'])move(t,34);
const clothingFit=v.find(x=>x.title==='fit'&&x.source===29);for(const a of g)a.words=a.words.filter(k=>k!==clothingFit.key);g[26].words.push(clothingFit.key);
for(const[t,m]of[['breathe','дышать'],['swallow','глотать'],['shiver','дрожать от холода или страха'],['shake','дрожать; трясти'],['echo','эхо; повторяющийся звук'],['let go','отпустить'],['own name','собственное имя'],['lip','губа']]){if(v.some(x=>x.key==='a2.voice.'+t.replaceAll(' ','-')))continue;const x={key:'a2.voice.'+t.replaceAll(' ','-'),kind:'word',title:t,meaning:m,source:53,novel:true,origin:'scene-supplement'};v.push(x);g[49].words.push(x.key);}
const target=v.find(x=>x.title==='spend time doing something');if(target){target.originalExample={en:target.title,ru:target.meaning};target.title='spend time …';}
const by=new Map(v.map(x=>[x.key,x]));for(const a of g){a.words=[...new Set(a.words)];a.newVocabulary=a.words.filter(k=>by.get(k).novel);a.reviewVocabulary=a.words.filter(k=>!by.get(k).novel);}write(p+'vocabulary.json',v);write(p+'groups.json',g);
function extend(n,route,extra){const f=p+'drafts/'+String(n).padStart(3,'0')+(route==='F'?'b':'')+'.json',d=read(f);if(!d.editorial.manual)throw Error('Needs manual draft');const a=d.units.at(-1).segments[0];if(!a.lines.some(l=>l[1]===extra[0][1]))a.lines.push(...extra);const words=g[n-1].words.map(k=>by.get(k));d.uses=d.uses.filter(u=>g[n-1].words.includes(u.key));for(const x of words)if(!d.uses.some(u=>u.key===x.key)){for(const unit of d.units){const seg=unit.segments[0],i=seg.lines.findIndex(l=>findSurface(l[1],x.title));if(i>=0){d.uses.push(wordUse(x,unit.source,seg.id,seg.lines,i,words));break;}}}write(f,d);}
extend(8,'D',[
 ['lev','You do a lot of exercise here, walking round the bus. Do you use a gym too?','Тут много физической нагрузки, пока обходишь автобус. Ещё и в спортзал ходишь?',''],
 ['owen','This keeps me fit. But working without a break is unhealthy.','Эта работа помогает быть в форме. Но работать без перерыва вредно.',''],
 ['lev','Then we can have a healthy lunch before the next check.','Тогда перед следующей проверкой можем нормально пообедать.','']
]);
for(const route of['D','F'])extend(34,route,route==='D'?[
 ['owen','My height helped in school games. I did not have to move much.','В школьных играх помогал мой рост. Много двигаться не требовалось.',''],
 ['lev','You have no energy now. Is this what you do to keep fit?','Теперь у тебя нет сил. Так ты поддерживаешь форму?',''],
 ['owen','No. I lost weight last winter when I forgot to eat. I put on weight again when I started having lunch.','Нет. Прошлой зимой похудел, когда забывал есть. Снова набрал вес, когда начал обедать.',''],
 ['lev','Then lunch is part of the plan. Not just one more hour at work.','Тогда обед — часть плана. Не просто ещё час работы.','']
]:[
 ['nell','Ben put the hoop at my height. I did not need to jump for it.','Бен вешал кольцо под мой рост. До него не нужно было допрыгивать.',''],
 ['lev','Do you still walk to keep fit?','Ты ещё гуляешь, чтобы быть в форме?',''],
 ['nell','Yes. I lost weight when my dog was sick. I had no energy to cook. I put on weight after I started eating with Mom again.','Да. Когда собака болела, похудела. На готовку не было сил. Снова набрала вес, когда начала есть с мамой.',''],
 ['lev','Then a game, and something to eat. We can leave time for both.','Тогда игра и что-нибудь поесть. Можем найти время и для того и для другого.','']
]);console.log('Moved fitness language into the ordinary shift and game; reserved the possession scene for what happens.');

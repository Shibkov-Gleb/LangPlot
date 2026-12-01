import {read,write,sourcePackage} from './english-intensive-data.mjs';
import {findSurface,wordUse} from './english-intensive-language.mjs';
const dir='content/editorial/en-a2-v3/',g=read(dir+'groups.json')[0],all=read(dir+'vocabulary.json'),words=g.words.map(k=>all.find(w=>w.key===k)),u=read(dir+'units.json').find(u=>u.number===1),p=sourcePackage('a2',u),support=read('content/courses/en-a2-language-support.json');
const tr=new Map(support.lines.filter(l=>l.packageId===p.manifest.id).map(l=>[l.sceneId,l.translation]));
const main=p.scenes.filter(s=>/^line-\d+$/.test(s.id)).map(s=>[s.speakerId,s.text,tr.get(s.id),'']);
const grammar=[
 ['lev','I usually take the train. Today I am taking the bus.','Обычно я езжу на поезде. Сегодня я еду на автобусе.','Лев объясняет, почему растерялся в незнакомом салоне.'],
 ['ilya',"Yes. A different trip. You can take your time.",'Да. Другая поездка. Можешь не торопиться.','Илья смотрит на билет, чтобы не смотреть в конец салона.'],
 ['owen','Your ticket is getting wet. Fold it once, like this.','Твой билет намокает. Сложи его один раз, вот так.','Оуэн показывает жестом, но не забирает билет из ладони Льва.']
];
const transport=[
 ['lev','Can I get to town by public transport tomorrow?','Завтра я могу добраться в город на общественном транспорте?','Лев ищет обычный вопрос, чтобы перестать прислушиваться к салону.'],
 ['owen',"Sure. This bus stop is right outside your uncle's workshop.",'Конечно. Эта автобусная остановка прямо у мастерской твоего дяди.','Он показывает на освещённую вывеску через дорогу.'],
 ['lev',"I'm the last passenger tonight. Will the bus be full in the morning?",'Сегодня вечером я последний пассажир. Утром автобус будет полным?','Лев смотрит на пустую ступеньку у двери.'],
 ['owen','Usually. Look at the timetable. We leave at seven.','Обычно да. Посмотри на расписание. Мы отправляемся в семь.','Оуэн показывает время на щите у остановки.'],
 ['lev','This route goes into town and back here?','Этот маршрут идёт в город и обратно сюда?','Он ведёт пальцем по сплошной линии на схеме.'],
 ['owen','Yes. Stay on until the library. The fare is four dollars.','Да. Езжай до библиотеки. Проезд стоит четыре доллара.','Теперь голос Оуэна звучит как обычный голос водителя.'],
 ['lev','Can I buy a ticket here tomorrow?','Завтра я могу купить билет здесь?','Лев смотрит на маленькое окошко рядом со щитом.'],
 ['owen','The ticket office is closed on Saturdays. You can pay me on the bus.','По субботам билетная касса закрыта. Ты можешь заплатить мне в автобусе.','Он показывает на прорезь для денег возле своей кабины.'],
 ['lev','This poster says "single ticket." Is that one way?','На этом плакате написано «single ticket». Это в одну сторону?','На старом плакате другие цвета и цены.'],
 ['owen',"Yes. Dad brought that poster from Britain. We say 'one-way ticket' here.",'Да. Папа привёз этот плакат из Британии. Здесь мы говорим «one-way ticket».','Оуэн разглаживает отставший угол плаката.'],
 ['lev','And a return ticket takes me back here too?','А билет «return ticket» даёт мне и обратную дорогу сюда?','Он показывает на две стрелки под рисунком автобуса.'],
 ['owen',"Right. A round trip. And that coach is a bus between cities, like the one you took today.",'Верно. Туда и обратно. А этот «coach» — автобус между городами, как тот, на котором ты сегодня приехал.','Оуэн кивает на нарисованный багажный отсек.'],
 ['lev','The tram in the picture looks older than this bus.','Трамвай на картинке выглядит старше этого автобуса.','На рисунке видны рельсы посреди улицы.'],
 ['owen',"Much older. We don't have one here. No subway either; this town is too small.",'Намного старше. У нас здесь такого нет. И метро тоже нет: город слишком маленький.','Он впервые слегка улыбается.'],
 ['lev','But there is a railroad on the map. Can I take a train?','Но на карте есть железная дорога. Я могу поехать на поезде?','Лев замечает тонкую чёрную линию за рекой.'],
 ['owen',"Not now. The railroad closed years ago. That platform is empty.",'Сейчас нет. Железная дорога закрылась много лет назад. Та платформа пустует.','За стеклом темнеет длинный навес у старых путей.'],
 ['ilya',"Come on, Lev. It's getting cold.",'Пойдём, Лев. Холодает.','Илья не смотрит ни на карту, ни на последний ряд.'],
 ['owen',"I'll leave the glove here. Someone may come back for it.",'Я оставлю варежку здесь. Возможно, кто-нибудь за ней вернётся.','Оуэн проверяет, чтобы красная шерсть не касалась мокрого стекла.']
];
const segments=[{id:'main',stage:p.scenes[0].text,lines:main},{id:'grammar',replaceScenes:['grammar-read'],lines:grammar},{id:'transport',replaceScenes:['poster-1','poster-2','poster-3'],lines:transport}];
const uses=[];for(const w of words){let found;for(const s of segments){const i=s.lines.findIndex(l=>findSurface(l[1],w.title));if(i>=0){found=wordUse(w,'1',s.id,s.lines,i,words);break;}}if(!found)throw Error('Missing first A2 expression '+w.title);uses.push(found);}
write(dir+'drafts/001.json',{title:'Последний ряд',units:[{source:'1',segments}],uses,grammar:[{key:'g04',source:'1',segment:'grammar',line:0,surface:'I usually take the train. Today I am taking the bus.',practice:['lev','I usually take the train. Today I ____ the bus.','Обычно я езжу на поезде. Сегодня я еду на автобусе.','am taking','take','taking','Usually показывает обычный способ поездки: I take. Today здесь описывает сегодняшнюю поездку: I am taking. Для Continuous нужны и am, и форма taking.']}],phone:{goal:'Мэй сверяет последний рейс: сообщите время на билете или подтвердите, что отдали его Оуэну.',opening:["Hi, Lev. It's Mae. What time is on your ticket?",'Привет, Лев. Это Мэй. Какое время указано на твоём билете?'],answers:[['It says 6:10 PM.','На нём указано 18:10.',"Thanks, Lev. I'll check the station log.",'Спасибо, Лев. Я проверю журнал станции.']],closing:['Goodbye.','До свидания.']},editorial:{protocol:'contextual-intensive-v3',manual:true}});
console.log('Authored first A2: hook, ticket choice, practical transport conversation.');

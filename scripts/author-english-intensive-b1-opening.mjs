import{read,write,sourceInput}from'./english-intensive-data.mjs';import{findSurface,wordUse}from'./english-intensive-language.mjs';
const dir='content/editorial/en-b1-v3/',g=read(dir+'groups.json')[0],v=read(dir+'vocabulary.json'),words=g.words.map(k=>v.find(w=>w.key===k)),us=read(dir+'units.json'),L=(id,en,ru,note='')=>[id,en,ru,note];
const dialogues={1:[
L('jo',"Careful with that box, Tom. Is carpentry part of your background?",'Осторожнее с этим ящиком, Том. Ты раньше работал с деревом?','Том ставит маленький ящик для птиц на стойку.'),
L('tom','Not really. My childhood home had birds under the roof. I liked watching them.','Не совсем. В доме моего детства под крышей жили птицы. Мне нравилось наблюдать за ними.'),
L('lev','Did you build boxes for them in your youth?','Ты делал для них домики в юности?'),
L('tom',"No. I used to break things. I wasn't very good at fixing them.",'Нет. Раньше я всё ломал. Чинить у меня не очень получалось.'),
L('jo',"This generation of schoolchildren needs you to do better than that.",'Нынешним школьникам нужно, чтобы у тебя получалось получше.','Она проверяет, не осталось ли под ящиком воды от кружки.'),
L('tom',"Adulthood is full of surprises. The kids approve of this one, anyway.",'Во взрослой жизни хватает сюрпризов. Этот домик дети, во всяком случае, одобряют.'),
L('lev','I admire anyone who can make a roof stay on. Mine never do.','Я восхищаюсь всеми, кто умеет надёжно крепить крышу. Мои никогда не держатся.'),
L('tom',"Bring yours later. A little life experience and two good screws can help.",'Принесёшь свой потом. Немного жизненного опыта и два хороших шурупа могут помочь.'),
L('jo','Take this one next door first. Then your soup will be ready.','Сначала отнеси этот в соседнее здание. К тому времени суп будет готов.'),
L('tom',"No apology needed if you start without me. But leave me some bread.",'Если начнёте без меня, извиняться не надо. Только оставьте мне хлеба.','Он берёт ящик обеими руками и выходит во двор.'),
L('mae','Has Tom come back? He has not arrived at the storage room.','Том вернулся? До склада он не дошёл.','Спустя двадцать минут Мэй входит через ту же дверь. На стойке уже стоит суп.'),
L('lev','I watched him leave. He only had to cross the yard.','Я видел, как он вышел. Ему надо было только пересечь двор.','Из окна по-прежнему видна дверь склада.')
],2:[
L('jo',"I'll move his plate away from the edge. He always catches it with his sleeve.",'Подвину его тарелку подальше от края. Он вечно задевает её рукавом.'),
L('lev','Does he often forget a meal?','Он часто забывает поесть?'),
L('jo',"Never mine. That's my favorite thing about him.",'Мою еду — никогда. Это мне в нём больше всего нравится.'),
L('mae','Perhaps he went to the school. He knows people there.','Может, он пошёл в школу. Он там всех знает.'),
L('jo',"After his father's death, he used to work there most evenings.",'После смерти отца он почти каждый вечер работал там.'),
L('lev','Is that a recent memory?','Это было недавно?'),
L('jo',"No. Years ago. Today he said next door. That's what matters.",'Нет. Много лет назад. Сегодня он сказал, что идёт в соседнее здание. Вот что важно.'),
L('lev','And this card? It has a date of birth on it.','А эта карточка? На ней дата рождения.'),
L('jo',"For the birds in the school project. He doesn't throw those cards away.",'Птиц из школьного проекта. Он эти карточки не выбрасывает.','Она кладёт карточку рядом с тарелкой, не в карман.'),
L('mae',"We can ask at the school. But we still don't know where he is.",'Можем спросить в школе. Но мы пока не знаем, где он.')
],3:[
L('ilya','Did anyone see him?','Кто-нибудь его видел?','Илья выходит с коробкой из мастерской и ставит её на землю.'),
L('mae','Not yet. We are asking people to check the places he knows.','Пока нет. Мы просим людей проверить знакомые ему места.'),
L('lev',"You have a bird box too. That roof isn't finished.",'У тебя тоже птичий домик. Крыша ещё не готова.'),
L('ilya','Tom promised to show me. His ambition was to make twelve before winter.','Том обещал показать, как её крепить. Он хотел сделать двенадцать до зимы.'),
L('lev',"That sounds like a lot. Was it a dream of his?",'Немало. Это была его мечта?'),
L('ilya',"A small one. Finishing something can be an achievement. It doesn't need to be a whole house.",'Маленькая. Довести дело до конца — уже достижение. Не обязательно строить целый дом.'),
L('mae','Our goal now is simpler. One person, and the places he knows.','Сейчас у нас задача проще. Один человек и знакомые ему места.'),
L('ilya','I used to think asking for help meant failure.','Раньше я считал, что попросить помощи — значит признать поражение.','Он убирает руку с недоделанной крыши.'),
L('lev',"You can help us now. You don't have to do it alone.",'Сейчас ты можешь помочь нам. Тебе не нужно делать это одному.'),
L('mae','This is an opportunity to be useful, Ilya. Where should we start?','Илья, сейчас ты можешь помочь. С чего начнём?'),
L('lev','Give us one place. We will come back afterwards.','Назови нам одно место. Потом мы вернёмся.')
]};
const units=g.sources.map(n=>{let stage=sourceInput('b1',us.find(u=>u.number===n)).segments[0].stage;if(n===1)stage='Прошло три недели после октябрьских событий в Олдер-Свитче. Лев помогает дяде переехать из проданной мастерской. В кафе школьный завхоз Том забирает маленький ящик для птиц. Через окно видно дверь соседнего склада: надо только пересечь двор. Джо ставит перед Львом хлеб, пока Том поправляет верёвочную ручку.';return{source:String(n),segments:[{id:'main',stage,lines:dialogues[n]}]};}),uses=[];
for(const w of words){let use;for(const u of units){const s=u.segments[0],i=s.lines.findIndex(l=>findSurface(l[1],w.title));if(i>=0){use=wordUse(w,u.source,s.id,s.lines,i,words);break;}}if(!use)throw Error('B1 opening missing '+w.title);uses.push(use);}
write(dir+'drafts/001.json',{title:'Через один двор',units,uses,grammar:[{key:'b1.g06',source:'1',segment:'main',line:3,surface:'I used to break things',practice:['tom','I ____ break things. I am better at fixing them now.','Раньше я всё ломал. Теперь я лучше умею чинить.','used to','use to','am used to','Used to + начальная форма говорит о прежней привычке, которая изменилась. В утверждении пишем used с -d. Am used to — другая конструкция: «я привык к», после неё нужно существительное или форма с -ing.']}],phone:{goal:'Мэй координирует поиск. Подтвердите, что знаете, с чего начать, и сообщите, когда вернётесь.',opening:['Do you have a place to start, Lev?','Ты знаешь, с какого места начать, Лев?'],answers:[['Yes. We will check a place Tom knows. I will message you when we are back.','Да. Мы проверим знакомое Тому место. Я напишу, когда мы вернёмся.','Thank you. I will keep my phone on.','Спасибо. Я буду на связи.']],closing:['Talk to you soon.','До скорого.']},editorial:{protocol:'contextual-intensive-v3',manual:true}});
console.log('Authored B1 opening: ordinary warmth, missing Tom, evidence limits, used to.');

import{read,write}from'./english-intensive-data.mjs';import{findSurface,wordUse}from'./english-intensive-language.mjs';
const dir='content/editorial/en-a1-v3/',g=read(dir+'groups.json')[0],v=read(dir+'vocabulary.json'),words=g.words.map(k=>v.find(w=>w.key===k));
const one=[
['clerk','Good afternoon. I am Jane.','Добрый день. Я Джейн.','Джейн поворачивает бейдж к Илье.'],
['ilya','Hello. I am Ilya.','Здравствуйте. Я Илья.','Он произносит знакомую фразу целиком.'],
['clerk','Ilya Somov?','Илья Сомов?','Она смотрит на фамилию на его бумаге.'],
['ilya','Yes. I am Ilya Somov.','Да. Я Илья Сомов.','Илья показывает адрес мастерской.'],
['clerk','You are here for work?','Вы приехали работать?','Она касается строчки с адресом.'],
['ilya','Yes. Sorry, my English is not very good.','Да. Простите, мой английский пока не очень хороший.','Он перестаёт торопиться.'],
['clerk',"That's OK. We can go slowly.",'Ничего страшного. Мы можем говорить медленно.','Она отодвигает кружку и освобождает край стойки.'],
['ilya','Slowly, please.','Помедленнее, пожалуйста.','Он кладёт бумагу перед ней.'],
['clerk','The next desk is by the window.','Следующая стойка — у окна.','Джейн показывает через зал.'],
['ilya','Excuse me. This desk?','Извините. Эта стойка?','Он указывает слишком близко.'],
['clerk','No. The desk by the window.','Нет. Стойка у окна.','Она ждёт, пока он проследит за её рукой.'],
['ilya','Thank you, Jane.','Спасибо, Джейн.','Теперь он смотрит в нужную сторону.'],
['clerk',"You're welcome. Take your paper with you.",'Не за что. Возьмите свою бумагу с собой.','Джейн придерживает край листка, который Илья едва не оставил.']
];
const two=[
['clerk','Goodbye, Ilya.','До свидания, Илья.','Джейн возвращается к экрану.'],
['ilya','Goodbye, Jane.','До свидания, Джейн.','Он делает несколько шагов и проверяет, где окно.'],
['clerk-two','Hello. Please come here.','Здравствуйте. Подойдите сюда, пожалуйста.','Сотрудница соседней стойки машет ему рукой.'],
['ilya','Good afternoon. I am Ilya Somov.','Добрый день. Я Илья Сомов.','Второй раз имя произнести легче.'],
['clerk-two','Yes. This is the right desk.','Да. Это нужная стойка.','Она замечает сложенную бумагу в его руке.'],
['ilya','Sorry. My English is not very good.','Простите. Мой английский пока не очень хороший.','Илья не кивает вместо ответа.'],
['clerk-two',"That's OK. Your paper, please.",'Ничего страшного. Вашу бумагу, пожалуйста.','Она не тянется за листком, пока он сам не подаст его.'],
['ilya','Yes. Here you are.','Да. Вот, пожалуйста.','Илья подаёт адрес.'],
['clerk-two',"Thank you. Let's look at it together.",'Спасибо. Давайте посмотрим вместе.','Она разворачивает лист к нему, а не к себе.'],
['ilya','Thank you.','Спасибо.','Впервые за весь зал он понимает, что будет дальше.']
];
const units=[{source:'1',segments:[{id:'main',stage:'Июнь 2006 года. Зал прилёта американского аэропорта. Илья держит адрес мастерской в Олдер-Свитче. У справочной стойки Джейн замечает, что он оглядывается на выход. За стеклом дневной свет; чемоданные колёса стучат по швам пола.',lines:one}]},{source:'2',segments:[{id:'main',stage:'Другая стойка в том же зале. До неё всего несколько шагов, но Илья сверяет направление, прежде чем уходить от Джейн. Сотрудница у окна замечает его заминку и подзывает ближе.',lines:two}]}],uses=[];
for(const w of words){let done=false;for(const u of units){const s=u.segments[0],i=s.lines.findIndex(l=>findSurface(l[1],w.title));if(i>=0){uses.push(wordUse(w,u.source,'main',s.lines,i,words));done=true;break;}}if(!done)throw Error('Opening word missing '+w.title);}
write(dir+'drafts/001.json',{title:'Адрес на бумаге',units,uses,grammar:[{key:'a1.g01',source:'1',segment:'main',line:1,surface:'I am Ilya',practice:['ilya','____ am Ilya.','Я Илья.','I','You','He','I называет говорящего: I am Ilya — «Я Илья». В английском полном сообщении нужен и тот, о ком говорят, и глагол.']}],phone:{goal:'Джейн написала после помощи в зале. Поблагодарите её — новый вопрос решать не нужно.',opening:['Hello, Ilya. It is Jane.','Здравствуйте, Илья. Это Джейн.'],answers:[['Thank you, Jane.','Спасибо, Джейн.',"You're welcome, Ilya. Goodbye.",'Не за что, Илья. До свидания.'],['Thank you. Goodbye.','Спасибо. До свидания.','Goodbye, Ilya.','До свидания, Илья.']],closing:['Goodbye.','До свидания.']},editorial:{protocol:'contextual-intensive-v3',manual:true}});
write(dir+'plot-overrides.json',{'1':{decision:{text:'Прежде чем уходить, Илья решает, как закончить разговор.',choices:[{label:'Thank you, Jane.',translation:'Спасибо, Джейн.'},{label:'Excuse me. This desk?',translation:'Извините. Эта стойка?'}]},'response-0':{text:"You're welcome, Ilya.",translation:'Не за что, Илья.'},'response-1':{text:'No. The desk by the window.',translation:'Нет. Стойка у окна.'}},'2':{'previous-0':{text:'Илья поблагодарил Джейн и пошёл к окну. Теперь он сравнивает обе стойки, прежде чем подойти.'},'previous-1':{text:'Джейн ещё раз показала на окно. Илья дождался жеста, вместо того чтобы кивнуть наугад.'}}});
console.log('Authored opening: 10 contextual expressions, clear grammar and guided phone');

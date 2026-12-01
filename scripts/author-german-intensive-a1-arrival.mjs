import{addPractice as p}from'./german-intensive-authoring.mjs';
const hint='Вспомните, что человек хочет сделать этой репликой: поздороваться, попросить, поблагодарить или отказаться.';
const rows=[
['v01.01','Hallo, Frau Richter.','Здравствуйте, госпожа Рихтер.','Hallo','Поздоровайтесь с сотрудницей, которая уже вам представилась.',['Danke','Nein']],
['v01.08','Die Karte, bitte.','Карточку, пожалуйста.','bitte','Попросите передать карточку.',['nein','hallo']],
['v01.09','Danke, Frau Richter.','Спасибо, госпожа Рихтер.','Danke','Сотрудница вернула карточку. Поблагодарите её.',['Nein','Entschuldigung']],
['v01.14','Ja, ich bin Artjom Voronov.','Да, я Артём Воронов.','Ja','Вас правильно назвали по имени. Подтвердите это.',['Nein','Bitte']],
['v01.15','Nein, ich bin nicht Frau Richter.','Нет, я не госпожа Рихтер.','Nein','Вас приняли за сотрудницу. Исправьте ошибку.',['Ja','Danke']],
['v01.02','Guten Morgen, Frau Richter.','Доброе утро, госпожа Рихтер.','Guten Morgen','На часах девять утра. Поздоровайтесь с сотрудницей.',['Guten Tag','Auf Wiedersehen']],
['v01.03','Guten Tag, Frau Richter.','Добрый день, госпожа Рихтер.','Guten Tag','Представьте похожую встречу после обеда. Вы начинаете разговор.',['Auf Wiedersehen','Nein']],
['v01.06','Auf Wiedersehen, Herr Voronov.','До свидания, господин Воронов.','Auf Wiedersehen','Закончите разговор от лица сотрудницы, которая прощается с Артёмом.',['Guten Morgen','Entschuldigung']],
['v01.12','Entschuldigung, Frau Richter?','Извините, госпожа Рихтер?','Entschuldigung','Нужно вежливо привлечь внимание сотрудницы.',['Danke','Auf Wiedersehen']],
['v01.13','Entschuldigen Sie, Herr Voronov.','Извините, господин Воронов.','Entschuldigen Sie','Сотрудница обращается к Артёму на «Вы» и извиняется.',['Auf Wiedersehen','Guten Morgen']],
];
for(const[key,de,ru,answer,caption,wrong]of rows)p('a1','de.a1.'+key,de,ru,answer,hint,{caption,wrong});
p('a1','de.a1.g02.1','Guten Tag. Ich bin Frau Richter.','Добрый день. Я госпожа Рихтер.','bin','Определите, кто говорит о себе. После ich нужна форма первого лица.',{caption:'Восстановите представление сотрудницы в похожем разговоре.',wrong:['ist','sind']});
p('a1','de.a1.g16.1','Sie sind Herr Voronov.','Вы господин Воронов.','sind','Здесь вежливое обращение Sie. У него та же форма глагола, что у множественного sie.',{caption:'Теперь сотрудница называет человека перед собой.',wrong:['bin','ist']});
console.log('Authored first A1 transfer practice: greetings and two introduction frames.');

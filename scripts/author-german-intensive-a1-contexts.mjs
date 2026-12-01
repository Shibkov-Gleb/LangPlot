import{read,write,lemma}from'./german-intensive-data.mjs';import{addWords,addDialogue}from'./german-intensive-authoring.mjs';
const root='content/editorial/de-a1-v4/';
const sets={
22:[['ausländisch','иностранный'],['international','международный'],['klar','ясный; понятный']],
27:[['vermieten','сдавать в аренду'],['der Vermieter, - / die Vermieterin, -nen','арендодатель; хозяин сдаваемого жилья'],['umziehen','переезжать'],['die Möbel (Pl.)','мебель']],
53:[['pünktlich','вовремя; пунктуальный'],['dauern','длиться'],['eilig','срочный; спешащий']],
68:[['der Eintritt (Sg.)','вход; плата за посещение'],['besichtigen','осматривать достопримечательность или здание']],
74:[['der Ausflug, Ausflüge','поездка или прогулка на один день'],['die Halbpension (Sg.)','проживание с завтраком и ужином'],['das Reisebüro, -s','туристическое агентство']],
92:[['möglich','возможный'],['die Vorsicht (Sg.)','осторожность']],
94:[['der Glückwunsch, Glückwünsche','поздравление'],['herzlich','сердечный; сердечно']],
97:[['automatisch','автоматический; автоматически'],['die Maschine, -n','машина; механизм']],
101:[['fremd','чужой; незнакомый'],['bekannt','известный; знакомый'],['normal','обычный; нормальный']],
102:[['früher','раньше; в прошлом'],['die Welt, -en','мир'],['der Blick, -e','взгляд'],['durch','через; сквозь']],
103:[['die Lösung, -en','решение задачи или проблемы'],['das Ergebnis, -se','результат'],['der Schluss (Sg.)','конец; заключение']],
105:[['die Aussage, -n','высказывание; показание свидетеля'],['das Thema, Themen','тема']],
106:[['ausmachen','выключать свет или прибор']],
107:[['drucken','печатать на принтере'],['der Drucker, -','принтер']],
108:[['der Empfänger, - / die Empfängerin, -nen','получатель письма или отправления'],['gültig','действительный; имеющий силу']],
109:[['zufrieden','довольный'],['wunderbar','замечательный']],
110:[['die Klasse, -n','класс; учебная группа'],['mitmachen','участвовать; делать вместе с другими'],['kennenlernen','знакомиться с кем-либо'],['selbstständig','самостоятельный; самостоятельно']]
};for(const[n,rows]of Object.entries(sets))addWords('a1',Number(n),rows);
const lines={
22:[['artjom','Hier lernen Menschen aus vielen Ländern. Ist die Schule international?','Здесь учатся люди из многих стран. Школа международная?'],['emre','Ja. Auch das Café hat viele ausländische Gäste.','Да. В кафе тоже много иностранных гостей.'],['artjom','Langsam ist die Frage klar. Ich möchte selbst antworten.','Постепенно вопрос становится понятен. Я хочу ответить сам.']],
27:[['artjom','Wer ist der Vermieter?','Кто арендодатель?'],['emre','Die Frau mit dem Vertrag. Sie möchte das Zimmer vermieten.','Женщина с договором. Она хочет сдать комнату.'],['artjom','Die Möbel bleiben hier?','Мебель остаётся здесь?'],['emre','Ja. Du musst nur mit deinem Koffer umziehen.','Да. Тебе нужно переехать только со своим чемоданом.']],
53:[['artjom','Wie lange kann das noch dauern? Ist es eilig?','Как долго это ещё может длиться? Дело срочное?'],['sofia','Wir nehmen uns Zeit. Komm am Montag bitte pünktlich.','Мы не будем торопиться. Пожалуйста, приходи в понедельник вовремя.']],
68:[['artjom','Können wir das Museum heute besichtigen?','Мы можем сегодня осмотреть музей?'],['lena','Heute nicht. Und hier steht nichts über den Eintritt. Wir fragen morgen.','Сегодня нет. И здесь ничего не сказано о плате за вход. Спросим завтра.']],
74:[['emre','Ein Ausflug ist nicht dasselbe wie eine Schule.','Поездка на день — не то же самое, что школа.'],['hotel-clerk','Hier steht Halbpension: Frühstück und Abendessen. Das ist ein Angebot vom Reisebüro.','Здесь указан полупансион: завтрак и ужин. Это предложение туристического агентства.'],['artjom','Ich möchte nur die Adresse prüfen. Nichts reservieren.','Я хочу только проверить адрес. Ничего не бронировать.']],
92:[['artjom','Ist ein anderer Weg möglich?','Другой путь возможен?'],['mara','Vielleicht. Aber nur mit Vorsicht. Wir prüfen den Ausgang zuerst.','Возможно. Но только с осторожностью. Сначала проверим выход.']],
94:[['artjom','Ein Glückwunsch ist keine Einladung.','Поздравление — это не приглашение.'],['lena','Ja. Ich schreibe herzlich, aber ohne ein Datum für ein Fest.','Да. Я напишу сердечно, но без даты праздника.']],
97:[['artjom','Geht das Licht automatisch an?','Свет включается автоматически?'],['mara','Ich sehe nur das Licht. Wie diese Maschine arbeitet, weiß ich nicht sicher.','Я вижу только свет. Я точно не знаю, как работает этот механизм.']],
101:[['artjom','Mein Name ist bekannt. Die alte Karte ist mir fremd.','Моё имя знакомо. Старая карточка мне чужая.'],['lena','Beides zusammen ist nicht normal. Wir vergleichen nur, was hier liegt.','Всё это вместе необычно. Сравним только то, что лежит здесь.']],
102:[['artjom','Durch die Tür sehe ich den Hof. Aber die Welt dort sieht anders aus.','Сквозь дверь я вижу двор. Но мир там выглядит иначе.'],['lena','Mein Blick geht zum Baum. Früher war er kleiner. Hier bei uns ist er noch klein.','Я смотрю на дерево. Раньше оно было меньше. Здесь у нас оно ещё маленькое.']],
103:[['artjom','Du hast also nicht für alles eine Lösung.','Значит, у тебя нет решения для всего.'],['mara','Nein. Auch ich kenne das Ergebnis nicht.','Нет. Я тоже не знаю результата.'],['artjom','Dann ist das kein Schluss. Ich muss weiter fragen.','Значит, это ещё не конец. Мне нужно дальше задавать вопросы.']],
105:[['policewoman','Das Thema ist jetzt Ihre Aussage. Bitte sagen Sie nur, was Sie selbst gesehen haben.','Сейчас речь о Ваших показаниях. Пожалуйста, говорите только о том, что видели сами.'],['artjom','Ja. Eine Aussage über meine Fotos, nicht über alle Fotos.','Да. Показания о моих фотографиях, а не обо всех фотографиях.']],
106:[['emre','Soll ich die Lampe ausmachen?','Мне выключить лампу?'],['artjom','Noch nicht. Ich möchte die Seite lesen. Danach kannst du sie ausmachen.','Пока нет. Я хочу прочитать страницу. Потом можешь её выключить.']],
107:[['sofia','Der Drucker ist wieder frei. Ich kann dir eine Kopie drucken.','Принтер снова свободен. Я могу распечатать тебе копию.'],['artjom','Bitte mit der alten Zahl und der neuen Zahl.','Пожалуйста, со старым числом и с новым числом.']],
108:[['school-clerk','Wer ist der Empfänger der Kopie? Sie selbst?','Кто получатель копии? Вы сами?'],['artjom','Ja. Und ist meine neue Karte noch gültig?','Да. А моя новая карточка ещё действительна?'],['school-clerk','Ja. Die Adresse für den Unterricht bleibt gleich.','Да. Адрес занятий остаётся прежним.']],
109:[['emre','Bist du mit dem Bild zufrieden?','Ты доволен рисунком?'],['artjom','Ja. Es ist wunderbar. Sogar deine Tasse ist da.','Да. Он замечательный. Даже твоя чашка здесь.']],
110:[['artjom','Ich möchte die neue Klasse kennenlernen.','Я хочу познакомиться с новой группой.'],['lena','Du kannst erst zuhören und dann mitmachen.','Ты можешь сначала послушать, а потом присоединиться.'],['artjom','Und selbstständig fragen. Auch wenn ich noch Hilfe brauche.','И самостоятельно задавать вопросы. Даже если мне ещё нужна помощь.']]
};for(const[n,rows]of Object.entries(lines))addDialogue('a1',Number(n),rows);
// These two target nouns were previously only names in a cast/label, not introduced in a scene.
addDialogue('a1',34,[['artjom','Auf dem alten Foto ist Michail noch ein Junge. Hier ist er ein Mann.','На старой фотографии Михаил ещё мальчик. Здесь он взрослый мужчина.'],['emre','Du entscheidest, welches Foto du zeigen möchtest.','Ты решаешь, какую фотографию хочешь показать.']]);
addDialogue('a1',95,[['artjom','Sind Sie Polizistin?','Вы полицейская?'],['policewoman','Ja. Ich bin die Polizistin hier. Sie können sich Zeit nehmen.','Да. Здесь я полицейская. Вы можете не спешить.']]);
const extra=read(root+'supplements.json');for(const w of extra){if(lemma(w.title)==='hausaufgabe')w.novel=false;}write(root+'supplements.json',extra);

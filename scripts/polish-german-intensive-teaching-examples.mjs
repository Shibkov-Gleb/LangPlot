import{batch}from'./german-intensive-batch.mjs';import{sheet}from'./german-intensive-drill-sheet.mjs';const a=batch('a1'),b=batch('a2'),c=batch('b1');
a.append(35,[['lena','Dieses Foto ist größer. Ich sehe das Gesicht jetzt besser.','Это фото больше. Теперь я лучше вижу лицо.',{'de.a1.g32.1':'Dieses Foto ist größer.'}]]);
a.append(26,[['lena','Am zweiten Mai habe ich Zeit. Unser Termin ist aber am dritten Mai.','Второго мая я свободна. Но наша встреча третьего мая.',{'de.a1.g30.1':'Am zweiten Mai'}]]);
a.append(68,[['lena','Die Information ist im ersten Stock. Der Leseraum ist im zweiten Stock.','Информация на первом этаже над нижним. Читальный зал — на втором этаже над нижним.',{'de.a1.g30.2':'im zweiten Stock'}]]);
b.append(5,[['michail','Ich habe zugehört. Ich habe noch nicht alles verstanden.','Я слушал. Я ещё не всё понял.',{'de.a2.g02.2':'Ich habe noch nicht alles verstanden.'},'Михаил тихо повторяет для себя, что знает после разговора.']]);
sheet('a2',`g02.2|Wir haben die Erklärung verstanden.|Мы поняли объяснение.|verstanden|geverstanden;verstehen|После приставки ver- у Partizip II нет ge-. Выберите завершённое действие в Perfekt.`);
b.append(17,[['nora','Würdest du mir bitte sagen, wann der Husten angefangen hat?','Не мог бы ты сказать мне, когда начался кашель?',{'de.a2.g06.2':'Würdest du mir bitte sagen'}],['michail','Gestern. Ich schreibe es noch einmal mit dem Datum auf.','Вчера. Я ещё раз запишу это с датой.']]);
b.append(89,[['jan','Ich hänge die Zeichnung ein bisschen höher. Jetzt ist sie im Licht.','Я повешу чертёж немного выше. Теперь он на свету.',{'de.a2.g29.2':'Ich hänge die Zeichnung ein bisschen höher.'}]]);
b.append(89,[['mara','Ich hänge die Zeichnung ein bisschen höher. Jetzt ist sie im Licht.','Я повешу чертёж немного выше. Теперь он на свету.',{'de.a2.g29.2':'Ich hänge die Zeichnung ein bisschen höher.'}]],'b');
b.append(92,[['artjom','Von allen Fragen ist diese am kürzesten: Möchtest du Tee?','Из всех вопросов этот самый короткий: хочешь чаю?',{'de.a2.g30.2':'am kürzesten'}],['michail','Ja. Diese Antwort musst du wenigstens nicht für mich geben.','Да. Этот ответ тебе хотя бы не нужно давать за меня.']]);
c.append(36,[['eva','Dass jemand dabei verliert, ist nichts Neues. Gerade deshalb müssen wir die Menschen selbst fragen.','То, что кто-то при этом проиграет, — не новость. Именно поэтому нам нужно спросить самих людей.',{'de.b1.g12.2':'nichts Neues'}]]);
sheet('b1',`
g12.2|Auf diesem Blatt steht etwas Neues.|На этом листе написано кое-что новое.|Neues|Neue;Neuen|После etwas субстантивированное прилагательное в Nominativ/Akkusativ получает -es и пишется с большой буквы.
v06.20|Ich möchte erst überlegen, ob ich dem Vorschlag zustimme.|Я хочу сначала подумать, соглашусь ли с предложением.|überlegen|gießen;anschnallen
v39.13|Sie musste sich umdrehen, um zu sehen, wer hinter ihr gesprochen hatte.|Ей пришлось обернуться, чтобы увидеть того, кто говорил позади неё.|umdrehen|registrieren;verloben
v04.20|Sie macht sich Sorgen um ihren Bruder, weil er noch nicht da ist.|Она тревожится за брата, потому что его ещё нет.|Sorgen|Geduld;Heimweh
x45.das-motorrad|Das Motorrad hat zwei Räder und einen Motor.|У мотоцикла два колеса и двигатель.|Motorrad|Fahrrad;Sportgerät
x122.das-zeug-zeug|Räum bitte das Zeug vom Tisch; ich brauche Platz für den Bericht.|Пожалуйста, убери вещи со стола: мне нужно место для отчёта.|Zeug|Abitur;Diplom|Выберите разговорное обозначение вещей вообще, без уточнения их вида.
`);
c.reviews('g12.2|Hier steht nichts Wichtiges für unseren Auftrag.|Здесь нет ничего важного для нашего задания.|Wichtiges|Нужно субстантивированное прилагательное после nichts.|Wichtige;Wichtigen');

import{read,write}from'./german-intensive-data.mjs';import{batch}from'./german-intensive-batch.mjs';const b=batch('b1'),file='content/editorial/de-b1-v4/dialogue-additions.json',a=read(file);
const line=a[71].find(l=>l[1].startsWith('Ein freier Tag'));line[3]={'de.b1.v25.07':'freier Tag'};write(file,a);
b.append(15,[['craftsman','Das Werkzeug nehme ich wieder mit. Den Hammer haben Sie inzwischen gefunden?','Инструмент я снова заберу с собой. Молоток вы уже нашли?']]);
b.append(32,[['lena','Die Beschwerde bleibt bei der Bestellung. Wir bestätigen nicht nur die neue Lieferung.','Жалоба останется при заказе. Мы подтвердим не только новую доставку.']]);
b.append(50,[['lena','Ich habe deine Stimme gehört. Jetzt brauche ich die genaue Nachricht, die wir den Bewohnern geben.','Я услышала твой голос. Теперь мне нужно точное сообщение, которое мы передадим жителям.']]);
b.append(96,[['mara','Der Samen stammt aus derselben Pflanze. Ich lege ihn getrennt dazu, ohne schon ein Ergebnis zu behaupten.','Семя от того же растения. Я положу его отдельно рядом, не утверждая заранее результат.']]);
b.append(122,[['eva','Die Überschrift bleibt eine Frage. Niemand soll deine Antwort lesen, bevor du sie selbst gegeben hast.','Заголовок останется вопросом. Никто не должен прочесть твой ответ раньше, чем ты сам его дашь.']]);
const file2='content/editorial/de-b1-v4/documents.json',docs=read(file2);
for(const[n,text,translation]of[
[148,'Einen Start ohne Bestätigung gibt es hier nicht als sicheren Weg. Erst prüfen, dann starten.','Запуск без подтверждения здесь не считается безопасным путём. Сначала проверить, потом запустить.'],
[151,'Wer Hilfe braucht, kann eine Begleitung anfordern. Eine Person kann die Gruppe bis zum bestätigten Punkt begleiten.','Кому нужна помощь, может запросить сопровождение. Один человек может провести группу до подтверждённого пункта.'],
[152,'Zuletzt die Quelle der zweiten Bestätigung nennen. Das spätere Datum allein ersetzt die Prüfung nicht.','В последнюю очередь назвать источник второго подтверждения. Одна более поздняя дата не заменяет проверку.'],
[157,'Durch eine Änderung können neue Verbindungen entstehen. Ihre Wirkung wird nicht allein durch das gewünschte Ziel bestätigt.','Из-за изменения могут возникнуть новые связи. Их результат не подтверждается одной желаемой целью.'],
[160,'Alternativ einen zweiten geprüften Weg nennen. Ein Ergebnis in Worte fassen, ohne eine Wiederholung einer alten Aufnahme als neue Meldung auszugeben.','Как альтернативу назвать второй проверенный путь. Сформулировать результат, не выдавая повтор старой записи за новое сообщение.'],
[161,'Vollständig ist die Prüfung erst, wenn jede erforderliche Bestätigung vorliegt.','Проверка полная только тогда, когда есть каждое необходимое подтверждение.'],
[163,'Die Mappe enthält alle Blätter dieses Vorgangs. Eine lose Seite ist keine vollständige Übergabe.','Папка содержит все листы этого дела. Один отдельный лист — не полная передача.'],
[166,'Nicht eine Zeichnung mit einem bestätigten Ort verwechseln. Eine schöne Linie ist kein Nachweis.','Не путать чертёж с подтверждённым местом. Красивая линия — не доказательство.'],
[167,'Am Rand steht die Quelle. Eine fehlende Adresse bestätigt weder Schuld noch Tod einer Person.','На краю указан источник. Отсутствие адреса не подтверждает ни вину, ни смерть человека.'],
[170,'Eine Fortsetzung darf neue Fragen stellen. Sie darf die bestätigten Folgen dieser Geschichte nicht still löschen.','Продолжение может ставить новые вопросы. Оно не может молча стирать подтверждённые последствия этой истории.'],
]){if(!docs[n].some(d=>d.text===text))docs[n].push({caption:'Дополнительная запись в том же деле',text,translation});}write(file2,docs);
// There is no new live radio reply after loss of contact or under the forced regime.
// Reuse the recorded phone ending at this cut, with a separately labelled historical record.
const units=read('content/editorial/de-b1-v4/units.json'),u=units.find(u=>u.source===165&&u.route==='D');
b.phone(165,'lena','Связь с внешней группой',['Warum warten wir zwischen zwei Schritten?','Почему мы ждём между двумя шагами?'],'Объяснить смысл независимого подтверждения без объявления финальной победы.',[
['Wir brauchen die zweite Bestätigung.','Нам нужно второе подтверждение.','Genau. Eine Pause gehört zum geprüften Ablauf.','Именно. Пауза — часть проверенного порядка.'],
['Eine Zeichnung ist noch kein Ergebnis.','Чертёж — ещё не результат.','Ja. Wir unterscheiden Modell und bestätigten Zustand.','Да. Мы различаем модель и подтверждённое состояние.']]);

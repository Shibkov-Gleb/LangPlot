import{batch}from'./german-intensive-batch.mjs';const b=batch('b1');
const rows=`
1|eva|Auf dem Bildschirm war eine Abbildung von Ihnen. Älter, aber mit denselben Augen.|На экране было ваше изображение. Старше, но с теми же глазами.
1|artjom|Den Bildschirm lasse ich aus. Hier sind nur Lena und ich anwesend. Robert ist gerade abwesend.|Экран я оставлю выключенным. Здесь присутствуем только мы с Леной. Роберт сейчас отсутствует.
1|eva|Im Erwachsenenalter habe ich gelernt, Menschen nicht an Bildern zu erkennen. Das nennt man wohl Lebenserfahrung.|Во взрослом возрасте я научилась не судить о людях по изображениям. Наверное, это называют жизненным опытом.
1|lena|Ihre Erinnerung gehört Ihnen. Auch Fragen über den Tod anderer Menschen dürfen warten.|Ваши воспоминания принадлежат вам. Вопросы о смерти других людей тоже могут подождать.
2|eva|Mein berufliches Ziel? Das war einmal ein einfaches Feld. Abitur, Ausbildung, später ein Diplom.|Моя профессиональная цель? Когда-то это была простая графа. Выпускной экзамен, обучение, позже диплом.
2|artjom|Das Feld bleibt heute leer. Sie müssen hier keinen Fortschritt beweisen.|Сегодня графа останется пустой. Вам не нужно доказывать здесь успехи.
2|eva|Als Kind wollte ich ins Ausland ziehen. Dort aufzuwachsen war kein Traum von mir. Ich konnte es nur nicht wählen.|В детстве я хотела переехать за границу. Вырасти там не было моей мечтой. Просто я не могла выбирать.
2|lena|Diese Veränderung ist schon eine Herausforderung. Eine Gelegenheit zum Ausruhen wäre jetzt wichtiger als ein Lebenslauf.|Эта перемена уже сама по себе трудность. Возможность отдохнуть сейчас важнее резюме.
3|robert|Die Presse wird unseren Alltag trotzdem zeigen wollen. Selbstständig werden, ein Ziel erreichen — solche Geschichten mögen sie.|Пресса всё равно захочет показать наши будни. Стать независимым, достичь цели — такие истории ей нравятся.
3|lena|Dann sollen sie meinen Text nicht einfach abschreiben. Darin steht auch, wann wir einen Plan aufgeben mussten.|Тогда пусть не просто списывают мой текст. В нём написано и о том, когда нам пришлось отказаться от плана.
3|artjom|Wir konnten neu anfangen, weil Menschen ihre Fehler anerkennen konnten. Das gehört auch dazu.|Мы смогли начать заново, потому что люди смогли признать свои ошибки. Это тоже часть истории.
3|robert|Ich wollte in Rente gehen, bevor das nächste Projekt beginnt. Jetzt rede ich schon wieder wie ein Verkäufer.|Я хотел уйти на пенсию до начала следующего проекта. А теперь опять говорю как продавец.
3|lena|Dann nehmen wir das als Lehre: erst fragen, dann eine Geschichte daraus machen.|Тогда извлечём урок: сначала спросить, потом делать из этого историю.
4|artjom|Ich war so erleichtert, dass ich nicht mehr gezählt habe. Darauf bin ich nicht stolz.|Я так обрадовался облегчению, что перестал считать. Этим я не горжусь.
4|eva|Sie dürfen erfreut sein. Ich bin trotzdem besorgt. Beides passt in denselben Raum.|Вы можете радоваться. Я всё равно обеспокоена. И то и другое помещается в одной комнате.
4|lena|Die Stimmung muss nicht für alle gleich sein. Wer einsam ist, kann später zu uns kommen.|Настроение у всех не обязано быть одинаковым. Тот, кому одиноко, может позже прийти к нам.
4|artjom|Ich bin gerade verlegen. Ich habe laut gute Laune verlangt und selbst nicht zugehört.|Мне сейчас неловко. Я громко требовал хорошего настроения и сам не слушал.
4|eva|Das war peinlich. Aber Sie müssen jetzt nicht lächeln, damit ich es vergesse. Fragen Sie einfach noch einmal.|Это было неловко. Но вам не нужно теперь улыбаться, чтобы я забыла. Просто спросите ещё раз.
5|robert|Von den Zahlen bin ich begeistert. Es würde mich enttäuschen, wenn wir die Technik nur verstecken.|Я в восторге от показателей. Меня разочарует, если мы будем только прятать эту технологию.
5|lena|Und ich habe die Hoffnung, dass wir sie benutzen können, ohne Menschen zu verletzen. So optimistisch bin ich noch.|А я надеюсь, что мы сможем ей пользоваться, не причиняя людям вреда. Такой оптимизм у меня пока есть.
5|artjom|Ich bin zu gestresst für eine Feier. Wenn ich heute etwas verspreche, könnte ich es morgen bereuen.|Я слишком напряжён для праздника. Если я сегодня что-то пообещаю, завтра могу пожалеть.
6|eva|Ich mache mir Sorgen um die Menschen dort. Das Heimweh wird dadurch nicht kleiner.|Я тревожусь за людей там. Тоска по дому от этого не становится меньше.
6|michail|Sie müssen sich nicht für uns beruhigen oder wieder fröhlich werden. Ich habe Geduld.|Вам не нужно ради нас успокаиваться или снова веселиться. У меня есть терпение.
6|eva|Ich vermisse jemanden, den ich nie wieder besuchen kann. Mehr möchte ich heute nicht sagen.|Я скучаю по человеку, к которому больше никогда не смогу прийти. Больше я сегодня говорить не хочу.
7|eva|Zwei auf dem Flur sind verlobt. Sie möchten heiraten, sobald sie selbst darüber entscheiden können.|Двое в коридоре помолвлены. Они хотят пожениться, как только смогут сами это решать.
7|lena|Dann gehört ihre Beziehung ihnen. Nicht unserer Zimmerliste.|Тогда их отношения принадлежат им. А не нашему списку комнат.
7|eva|Das Kind hat eben einen Kuss von beiden bekommen. Die Frage nach dem richtigen Feld war ihm egal.|Ребёнок только что получил по поцелую от обоих. Вопрос о правильной графе ему был безразличен.
8|michail|Ich möchte dich unterstützen. Aber dieser Konflikt macht mir Angst. Du redest von Regeln, ich höre Misstrauen.|Я хочу тебя поддержать. Но этот конфликт меня пугает. Ты говоришь о правилах, а я слышу недоверие.
8|artjom|Vertrauen bedeutet für mich auch Respekt vor den anderen. Ihre Ehe oder Scheidung geht uns nichts an, wenn wir nur ein Zimmer suchen.|Доверие для меня означает и уважение к другим. Их брак или развод нас не касается, если мы просто ищем комнату.
8|lena|Wir können darüber streiten und trotzdem Rücksicht nehmen. Dafür müssen wir nicht jedes private Blatt öffnen.|Мы можем об этом спорить и всё равно считаться с другими. Для этого не нужно открывать каждый личный лист.
9|eva|Sie sind mir heute schon zweimal auf dem Flur begegnet. Ich habe jedes Mal gedacht, ich müsste etwas unterschreiben.|Вы сегодня уже дважды встретились мне в коридоре. Каждый раз я думала, что должна что-то подписать.
9|lena|Wir können Sie weiter siezen. Oder wir können uns duzen, wenn Sie das möchten.|Мы можем и дальше обращаться к вам на «вы». Или можем перейти на «ты», если вы хотите.
9|eva|Später vielleicht. Ich möchte mich erst mit Ihnen verstehen, ohne gleich alles erzählen zu müssen.|Может быть, позже. Я хочу сначала научиться ладить с вами без обязанности сразу всё рассказывать.
9|artjom|Wer ein Kind erzieht, braucht Unterstützung. Wer allein kommt, auch. Dafür brauchen wir kein Urteil.|Тому, кто воспитывает ребёнка, нужна поддержка. Тому, кто приезжает один, тоже. Для этого нам не нужен приговор.
10|eva|Beim Familienstand haben Sie wieder ein leeres Feld gelassen.|В графе семейного положения вы опять оставили пустое место.
10|artjom|Wir fragen nur nach einer Kontaktperson. Das kann ein Angehöriger sein, muss es aber nicht.|Мы спрашиваем только о контактном лице. Это может быть родственник, но не обязательно.
11|eva|Auf dem Umschlag steht die falsche Anrede. Ich bin keine Frau Doktor.|На конверте неверное обращение. Я не доктор.
11|robert|Ich ändere es. Das Schreiben ist auch nicht von einer Botschaft, sondern von unserer Firma.|Я исправлю. И письмо не из посольства, а от нашей компании.
11|eva|Gut. Ein Schlüssel mit dem falschen Namen fühlt sich weniger wie meiner an.|Хорошо. Ключ с чужим именем меньше ощущается моим.
12|neighbour|In diesem Stadtteil hört man jeden Wagen im Hof. Ich wohne nicht in einem stillen Vorort.|В этом районе слышно каждую машину во дворе. Я живу не в тихом пригороде.
12|artjom|Wir fragen die ganze Nachbarschaft nach ruhigen Zeiten. Das Gebäude hat auch einen alten Dachboden; dort suchen wir den Fehler nicht selbst.|Мы спросим всех соседей о времени тишины. В здании есть и старый чердак; там мы не будем искать неисправность сами.
12|neighbour|Gut. Falls es nach Gas riecht, rufen Sie sofort den Notdienst. Dann warten wir nicht auf den nächsten Termin.|Хорошо. Если запахнет газом, сразу звоните в аварийную службу. Тогда мы не будем ждать следующей встречи.
13|eva|Wenn wir zwei Räume einrichten, brauchen wir keine neue Garderobe. Die Jacken passen an die Haken.|Если мы обставим две комнаты, новая вешалка нам не нужна. Куртки поместятся на крючках.
13|robert|Dann schaffen wir nur ein zusätzliches Bett an. Zuerst messe ich die Tür.|Тогда приобретём только дополнительную кровать. Сначала я измерю дверь.
14|eva|Den Backofen kann ich bedienen. Beim Gefrierschrank verstehe ich diese Taste nicht.|Духовкой я умею пользоваться. У морозильника я не понимаю эту кнопку.
14|lena|Die Bedienungsanleitung liegt hier. Wir stellen den Haushalt zusammen um, nicht nur die Geräte.|Инструкция здесь. Мы вместе меняем устройство домашнего хозяйства, а не только расстановку приборов.
14|artjom|Die Hausarbeit verteilen wir morgen. Heute muss niemand beweisen, dass er genug getan hat.|Домашние дела распределим завтра. Сегодня никому не нужно доказывать, что он достаточно сделал.
15|craftsman|Geben Sie mir die Zange, bitte. Der Hammer bleibt liegen; wir wollen die Verbindung lösen, nicht schlagen.|Подайте мне плоскогубцы, пожалуйста. Молоток пусть лежит; мы хотим разъединить соединение, а не бить по нему.
15|artjom|Und dieser Defekt hat schon einen Schaden am Boden gemacht?|И эта неисправность уже повредила пол?
15|craftsman|Ja. Erst trocknen lassen. Jetzt bitte nicht staubsaugen, solange hier Wasser steht.|Да. Сначала дать высохнуть. Сейчас, пожалуйста, не пылесосьте, пока здесь вода.
16|lena|Der Boden ist feucht. Ich weiß nicht, welche Flüssigkeit das ist.|Пол влажный. Я не знаю, что это за жидкость.
16|artjom|Dann lassen wir das Teil ersetzen. Etwas neu zu installieren ist Aufgabe des Betriebs.|Тогда поручим заменить эту деталь. Установка нового — задача сервисной организации.
16|lena|Und erst nach der Prüfung sagen wir, ob alles wieder funktionieren kann.|И только после проверки скажем, может ли всё снова работать.
17|eva|Auf der alten Packung standen nur die Kalorien. Ich habe daraus den Bedarf für alle gerechnet.|На старой упаковке были указаны только калории. Я по ним рассчитала потребность всех.
17|lena|Ein Nahrungsmittel ist mehr als eine Zahl. Die Suppe hat Eiweiß und etwas Fett; dazu gibt es Gemüse mit Vitaminen.|Продукт питания — это больше, чем число. В супе есть белок и немного жира; к нему овощи с витаминами.
17|eva|Dort haben wir jeden Mangel einzeln gemeldet. Hier möchte ich erst fragen, was jemand essen kann.|Там мы сообщали о каждом дефиците отдельно. Здесь я хочу сначала спрашивать, что человек может есть.
18|eva|Dieser Topf ist vegan, also ohne Ei und Milch. Ist der andere nur vegetarisch?|Этот суп веганский, то есть без яиц и молока. А другой только вегетарианский?
18|lena|Ja. Fettarm muss heute nicht alles sein. Wir wollen ausgewogen essen, nicht möglichst wenig.|Да. Сегодня не всё обязано быть обезжиренным. Мы хотим питаться сбалансированно, а не как можно меньше.
18|michail|Das Gemüse war tiefgekühlt. Diese Frucht daneben können wir roh essen. Essig gebe ich nur in meine Schüssel.|Овощи были замороженными. Этот фрукт рядом можно есть сырым. Уксус я добавлю только в свою тарелку.
18|eva|Jetzt bekomme ich wirklich Appetit. Das kam lange nicht mehr vor.|Теперь у меня действительно появляется аппетит. Такого давно не было.
19|artjom|Ist die Suppe sehr scharf? Ich rieche den Pfeffer.|Суп очень острый? Я чувствую запах перца.
19|michail|Nein, nur etwas salzig. Ich habe das Maß auf dem Löffel falsch gelesen.|Нет, только немного солёный. Я неверно прочитал мерку на ложке.
19|artjom|Ich will gerade weder abnehmen noch zunehmen. Ich möchte nur endlich mit dir essen.|Я сейчас не хочу ни худеть, ни набирать вес. Я просто хочу наконец поесть с тобой.
20|lena|Die Messung braucht noch Zeit. Nehmen Sie eine Aprikose, wenn Sie möchten.|Для измерения ещё нужно время. Возьмите абрикос, если хотите.
20|eva|Danke. Ich nehme die Pflaume. Meine Mutter hätte beide mitgenommen.|Спасибо. Я возьму сливу. Моя мама взяла бы оба.
20|artjom|Ich lasse die Schale hier. Sie müssen den Brief nicht weiter vorlesen.|Я оставлю вазу здесь. Вам не нужно дальше читать письмо вслух.
`;
for(const row of rows.trim().split('\n')){const[n,s,de,ru]=row.split('|');b.append(+n,[[s,de,ru]]);}

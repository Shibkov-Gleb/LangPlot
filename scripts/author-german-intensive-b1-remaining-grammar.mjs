import{batch}from'./german-intensive-batch.mjs';import{sheet}from'./german-intensive-drill-sheet.mjs';const b=batch('b1');
const rows=[
[80,'artjom','Es ist wichtig, die Menschen selbst zu fragen. Ich möchte nicht nur ihre Unterschriften lesen.','Важно спросить самих людей. Я хочу читать не только их подписи.','g23.1','Es ist wichtig, die Menschen selbst zu fragen.'],
[82,'mara','Ich möchte heute gehen, ohne alles zu erklären. Morgen können wir weiterreden.','Сегодня я хочу уйти, не объясняя всего. Завтра сможем продолжить.','g23.2','ohne alles zu erklären'],
[85,'eva','Sowohl die Hilfe als auch das Ergebnis werden genannt. Nicht nur der erste Platz zählt an diesem Abend.','Будут названы и помощь, и результат. В этот вечер имеет значение не только первое место.','g24.1','Sowohl die Hilfe als auch das Ergebnis'],
[87,'lena','Wir haben weder unbegrenzte Energie noch unbegrenzte Zeit. Wir müssen die beiden Wege genau planen.','У нас нет ни бесконечной энергии, ни бесконечного времени. Нужно точно спланировать оба пути.','g24.2','weder unbegrenzte Energie noch unbegrenzte Zeit'],
[90,'artjom','Eva braucht das Blatt. Ich gebe es ihr. Die andere Kopie bleibt bei dir.','Эве нужен лист. Я дам его ей. Другая копия остаётся у тебя.','g25.1','Ich gebe es ihr.'],
[91,'lena','Ich gebe ihr den Bericht, bevor wir die Gäste informieren. Eva soll die Zahl selbst lesen.','Я дам ей отчёт до того, как мы сообщим гостям. Эва должна сама прочитать число.','g25.2','Ich gebe ihr den Bericht'],
[94,'mara','Ich fahre morgen mit dem Bus zur Beratung. Die Frage nach dem Tier nehme ich mit.','Завтра я поеду на автобусе на консультацию. Возьму с собой вопрос о животном.','g26.1','Ich fahre morgen mit dem Bus zur Beratung.'],
[97,'lena','Ich habe die Koordinaten gestern genau geprüft. Jetzt brauche ich die unabhängige Bestätigung.','Я вчера тщательно проверила координаты. Теперь мне нужно независимое подтверждение.','g26.2','Ich habe die Koordinaten gestern genau geprüft.'],
[99,'eva','Nicht die Originale werden gelöscht, sondern nur die unnötige Arbeitskopie. Das muss im Bericht deutlich stehen.','Удаляются не оригиналы, а только ненужная рабочая копия. Это должно быть ясно указано в отчёте.','g27.1','Nicht die Originale werden gelöscht, sondern nur die unnötige Arbeitskopie.'],
[104,'mara','Nicht alle haben Hilfe bekommen. Das heißt nicht, dass niemand Hilfe bekommen hat.','Не все получили помощь. Это не значит, что помощь не получил никто.','g27.2','Nicht alle haben Hilfe bekommen.'],
[108,'mara','Es gibt keine sichere Nachricht über meine Tochter. Das leere Feld darf nicht zu einem Versprechen werden.','Нет надёжного сообщения о моей дочери. Пустая графа не должна становиться обещанием.','g28.1','Es gibt keine sichere Nachricht über meine Tochter.'],
[113,'lena','Es ist möglich, zuerst eine Pause zu machen. Eine Pause zu machen ist jetzt sogar nötig.','Можно сначала сделать перерыв. Сейчас сделать перерыв даже необходимо.','g28.2','Eine Pause zu machen ist jetzt sogar nötig.'],
[116,'lena','Ich lasse die zweite Gruppe den Zugang prüfen. Sie unterschreibt nicht nur unseren fertigen Satz.','Я поручу второй группе проверить доступ. Она не просто подпишет готовую нашу фразу.','g29.1','Ich lasse die zweite Gruppe den Zugang prüfen.'],
[119,'lena','Der Plan lässt sich noch ändern. Der Weg bleibt bis zur letzten Bestätigung offen markiert.','План ещё можно изменить. Путь останется помеченным как непроверенный до последнего подтверждения.','g29.2','Der Plan lässt sich noch ändern.'],
[123,'michail','Ich höre dich reden. Aber ich möchte auch sehen, was du wirklich tust.','Я слышу, как ты говоришь. Но хочу ещё и увидеть, что ты действительно делаешь.','g30.1','Ich höre dich reden.'],
[126,'lena','Bitte bleib einen Moment stehen. Ich möchte die zwei Wege getrennt zeigen.','Пожалуйста, постой на месте немного. Я хочу отдельно показать два пути.','g30.2','bleib einen Moment stehen'],
[129,'eva','Schau mal hier, Artjom. Die Bestätigung liegt bei beiden unabhängigen Stellen.','Взгляни-ка сюда, Артём. Подтверждение есть у обоих независимых органов.','g31.1','Schau mal hier'],
[131,'helper-man','Sie hören meine Frage nicht?','Вы не слышите мой вопрос?','g31.2','Sie hören meine Frage nicht?'],
[131,'artjom','Doch, ich höre sie. Ich lasse sie im Bericht stehen.','Нет же, слышу. Я оставлю его в отчёте.','g31.2','Doch, ich höre sie.'],
[137,'lena','Ich weiß, dass deine Entscheidung dir gehört. Das heißt nicht, dass ihre Folgen nur dich betreffen.','Я знаю, что решение принадлежит тебе. Это не значит, что последствия касаются только тебя.','g32.1','Ich weiß, dass deine Entscheidung dir gehört.'],
[140,'eva','Wir lesen beide Seiten, statt nur den letzten Satz zu prüfen. Sonst fehlt wieder die Hälfte.','Мы читаем обе страницы вместо того, чтобы проверить только последнюю фразу. Иначе снова будет не хватать половины.','g32.2','statt nur den letzten Satz zu prüfen'],
];
for(const[n,s,de,ru,key,span]of rows){b.append(n,[[s,de,ru,{['de.b1.'+key]:span}]]);if(n===104||n===108)b.append(n,[[s,de,ru,{['de.b1.'+key]:span}]],'b');}
sheet('b1',`
g23.1|Es ist nötig, die zweite Quelle zu prüfen.|Необходимо проверить второй источник.|zu prüfen|prüfen;geprüft|После es ist nötig нужна инфинитивная группа с zu.
g23.2|Sie geht, ohne den Brief zu öffnen.|Она уходит, не открыв письма.|ohne|damit;weil|Субъект общий; действие открытия не происходит. Выберите ввод инфинитивной группы.
g24.1|Sowohl der Name als auch das Datum sind bestätigt.|И имя, и дата подтверждены.|als auch|sondern;noch|Завершите парный союз, который включает оба элемента.
g24.2|Wir haben weder die Nummer noch die Adresse erhalten.|Мы не получили ни номера, ни адреса.|noch|oder;aber|Продолжите отрицание обоих элементов после weder.
g25.1|Das Blatt gehört der Frau. Ich gebe es ihr.|Лист принадлежит женщине. Я дам его ей.|es ihr|ihr es;sie ihm|Нейтральный порядок двух безударных местоимений: Akkusativ перед Dativ.
g25.2|Ich gebe ihr das Blatt.|Я даю ей лист.|ihr das Blatt|das ihr Blatt;das Blatt sie|Выберите сочетание местоимения Dativ и существительного Akkusativ.
g26.1|Ich fahre heute mit dem Bus zum Hotel.|Сегодня я еду на автобусе в отель.|heute mit dem Bus zum Hotel|heute mit dem zum Hotel Bus;heute zum Hotel mit den Bus|Постройте нейтральную последовательность: время, способ, направление. Предложные группы не разрываются.
g26.2|Ich habe die Liste gestern genau gelesen.|Я вчера внимательно прочёл список.|die Liste gestern genau gelesen|die Liste gelesen gestern genau;die Liste gestern gelesen genau|Сохраните рамку Perfekt: обстоятельства внутри, Partizip II в конце.
g27.1|Wir prüfen nicht den Namen, sondern die Nummer.|Мы проверяем не имя, а номер.|nicht den Namen|den Namen nicht;keinen den Namen|Отрицание относится именно к имени; затем назван заменяющий элемент с sondern.
g27.2|Nicht alle haben zugestimmt; drei Personen sagten Nein.|Не все согласились: трое сказали «нет».|Nicht alle|Niemand;Keiner|Нужно частичное отрицание группы, не утверждение об отсутствии любого согласия.
g28.1|Es gibt einen zweiten Eingang.|Есть второй вход.|Es|Er;Sie|Безличная конструкция существования требует формального es.
g28.2|Den Bericht zu lesen ist wichtig.|Прочесть отчёт важно.|Den Bericht zu lesen|Es den Bericht zu lesen;Den Bericht lesen zu|Инфинитивная группа вынесена в начало как подлежащее; отдельное начальное es исчезает.
g29.1|Wir lassen das Gerät unabhängig prüfen.|Мы поручим независимо проверить прибор.|prüfen|zu prüfen;geprüft|После lassen инфинитив без zu; здесь поручение выполнить проверку.
g29.2|Die Datei lässt sich noch öffnen.|Файл ещё можно открыть.|lässt sich|lässt sie;lässt es sich|Субъект в единственном числе, модель sich lassen + инфинитив означает возможность.
g30.1|Ich höre die Frau kommen.|Я слышу, как женщина идёт.|kommen|zu kommen;gekommen|После hören с объектом нужен инфинитив без zu.
g30.2|Bitte bleiben Sie hier stehen.|Пожалуйста, стойте здесь.|stehen|zu stehen;gestanden|Частотная модель stehen bleiben, без zu.
g31.1|Schau mal hier, wenn du einen Moment hast.|Взгляни-ка сюда, если у тебя есть минутка.|mal|nicht;kein|Смягчите короткую просьбу разговорной частицей; отрицание не требуется.
g31.2|Du kommst nicht? Doch, ich komme.|Ты не придёшь? Нет же, приду.|Doch|Nein;Kein|Опровергните отрицательный вопрос утвердительным ответом.
g32.1|Ich weiß, dass der Weg geprüft ist.|Я знаю, что путь проверен.|weiß, dass|weiß dass;weiß. dass|Придаточное с dass отделяется запятой от главной части.
g32.2|Er geht, ohne sich zu verabschieden.|Он уходит, не попрощавшись.|geht, ohne|geht ohne;geht: ohne|Инфинитивная группа с ohne отделяется обязательной запятой.
`);

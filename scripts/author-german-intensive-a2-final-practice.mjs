import{batch}from'./german-intensive-batch.mjs';const b=batch('a2');
b.drills(`
v27.13|Hinter den Bäumen ist ein kleiner Wasserfall.|За деревьями небольшой водопад.|Wasserfall|В учебном походе вода потоком падает с высокого уступа.|Fluss;See
v27.14|In der Wüste gibt es sehr wenig Wasser.|В пустыне очень мало воды.|Wüste|В учебном описании местность крайне сухая, с редкой растительностью.|Küste;Insel
v27.16|Ich höre vor der Wanderung den Wetterbericht.|Перед походом я слушаю прогноз погоды.|Wetterbericht|В учебном походе заранее узнают, будут ли дождь и ветер.|Zeitplan;Lebenslauf
v27.18|Heute ist der Himmel bewölkt.|Сегодня небо облачное.|bewölkt|В учебном прогнозе небо закрыто облаками, но воздух у земли прозрачен.|neblig;sonnig
v27.19|Wegen des Nebels sehen wir die Brücke kaum.|Из-за тумана мы едва видим мост.|Nebels|В учебной поездке видимость закрывают мелкие капли в воздухе у земли.|Donners;Sturms
v27.20|Morgen wird es neblig.|Завтра будет туманно.|neblig|В учебном прогнозе утром воздух у земли затянет туманом.|bewölkt;sonnig
v27.21|Der Sturm hat einen Baum umgeworfen.|Буря повалила дерево.|Sturm|В учебном прогнозе был разрушительный сильный ветер.|Nebel;Donner
v27.23|Nach dem Blitz hören wir den Donner.|После молнии мы слышим гром.|Blitz|В учебной грозе сначала видна яркая вспышка в небе.|Nebel;Sturm
v27.24|Der Donner war sehr laut.|Гром был очень громким.|Donner|В учебной грозе после вспышки слышен сильный раскат.|Blitz;Nebel
v27.25|Die Temperatur fällt auf fünf Grad.|Температура падает до пяти градусов.|Temperatur|В учебном прогнозе измеряют степень тепла воздуха.|Entfernung;Menge
v27.26|Heute sind es drei Grad unter null.|Сегодня три градуса ниже нуля.|unter|В учебном прогнозе отрицательная температура: −3 °C.|über;gegen
v28.01|Dieses Tier ist wild und lebt nicht bei Menschen.|Это животное дикое и не живёт у людей.|wild|В учебной природе животное не одомашнено.|hilfsbereit;einverstanden
v28.02|Hast du ein Haustier?|У тебя есть домашний питомец?|Haustier|В учебном разговоре спрашивают о животном, которое держат дома.|Insekt;Haustür
v28.03|Die Biene ist ein Insekt.|Пчела — насекомое.|Insekt|В учебной книге нужно общее название класса животных с шестью ногами.|Haustier;Vogel
v28.04|Ein Schmetterling sitzt auf der Blume.|На цветке сидит бабочка.|Schmetterling|В учебном саду насекомое с широкими узорчатыми крыльями сидит на цветке.|Spinne;Ameise
v28.05|Die Biene fliegt zur nächsten Blume.|Пчела летит к следующему цветку.|Biene|В учебном саду полосатое насекомое собирает нектар для мёда.|Ameise;Spinne
v28.06|Eine Ameise trägt etwas über den Weg.|Муравей несёт что-то через дорожку.|Ameise|В учебном саду маленькое бескрылое насекомое ползёт к муравейнику.|Biene;Schildkröte
v28.07|Die Spinne hat acht Beine.|У паука восемь ног.|Spinne|В учебной книге ищут животное с восемью ногами, плетущее паутину.|Biene;Ameise
v28.09|Ein Delfin springt neben dem Boot aus dem Wasser.|Дельфин выпрыгивает из воды рядом с лодкой.|Delfin|В учебном фильме морское млекопитающее с вытянутой мордой выпрыгивает рядом с судном.|Hai;Schildkröte
v28.10|Der Wal ist größer als unser Boot.|Кит больше нашей лодки.|Wal|В учебном фильме огромное морское млекопитающее выпускает фонтан воды над головой.|Hai;Schildkröte
v28.11|Der Hai ist ein Fisch, kein Säugetier.|Акула — рыба, а не млекопитающее.|Hai|В учебной книге выбирают крупную хищную рыбу, а не кита или дельфина.|Wal;Delfin
v28.12|Der Bär schläft im Winter lange.|Медведь зимой долго спит.|Bär|В учебной книге крупный бурый зверь проводит зиму в берлоге.|Wolf;Fuchs
v28.13|Der Wolf sieht einem großen Hund ähnlich.|Волк похож на большую собаку.|Wolf|В учебной книге дикий зверь живёт стаей и похож на собаку.|Bär;Kaninchen
v28.14|Der Fuchs hat einen langen roten Schwanz.|У лисы длинный рыжий хвост.|Fuchs|В учебной книге зверь с острой мордой и рыжим пушистым хвостом.|Wolf;Bär
v28.15|Das Kaninchen hat lange Ohren.|У кролика длинные уши.|Kaninchen|В учебной книге небольшой зверёк с длинными ушами и коротким хвостом.|Fuchs;Schildkröte
v28.16|Bitte die Tiere nicht füttern.|Пожалуйста, не кормите животных.|füttern|В учебном объявлении посетителям запрещают давать животным еду.|pflanzen;stricken
v28.17|Diese Pflanze braucht mehr Licht.|Этому растению нужно больше света.|Pflanze|В учебном саду цветок в горшке растёт плохо; нужно общее название живого организма с корнями и листьями.|Münze;Ameise
v28.19|Ein Blatt fällt vom Baum.|С дерева падает лист.|Blatt|В учебном саду с ветки падает тонкая зелёная часть растения, не вся ветка.|Ast;Gras
v28.22|Wir wollen die Umwelt schützen.|Мы хотим защищать окружающую среду.|Umwelt|В учебном проекте речь обо всей природной среде вокруг нас, не одном участке.|Werkstatt;Mülltonne
v28.26|Mit weniger Abfall schützen wir die Umwelt.|С меньшим количеством отходов мы защищаем окружающую среду.|schützen|В учебном проекте нужно выразить заботу о сохранении природной среды.|pflanzen;füttern
v28.28|Wir möchten Wasser und Strom sparen.|Мы хотим экономить воду и электричество.|sparen|В учебной квартире стараются расходовать меньше ресурсов.|pflanzen;füttern
v38.04|Am Feiertag bleibt das Büro geschlossen.|В праздничный нерабочий день офис закрыт.|Feiertag|В учебном календаре официальный праздник, когда учреждение не работает.|Geburtstag;Alltag
v38.05|Meine Geburtstagsparty ist am Samstag.|Моя вечеринка на день рождения в субботу.|Geburtstagsparty|В учебном приглашении отмечают именно день рождения, а не бракосочетание.|Hochzeit;Karneval
v38.06|Wir sind zu einer Hochzeit eingeladen.|Нас пригласили на свадьбу.|Hochzeit|В учебном приглашении празднуют вступление пары в брак.|Geburtstagsparty;Aufführung
v38.09|An Silvester feiern wir den letzten Abend des Jahres.|В канун Нового года мы празднуем последний вечер года.|Silvester|В учебном календаре речь о вечере 31 декабря.|Karneval;Ostern
v38.15|Ich schreibe ihr eine Glückwunschkarte.|Я пишу ей поздравительную открытку.|Glückwunschkarte|В учебном письме поздравляют с личным праздником, а не приглашают на мероприятие.|Einladungskarte;Bordkarte
v38.18|Das Geschenk war eine schöne Überraschung.|Подарок был приятным сюрпризом.|Überraschung|В учебной сцене подарка не ожидали, поэтому он приятно удивил.|Erklärung;Anweisung
v38.20|Die Einladungskarte nennt Ort und Uhrzeit.|На пригласительной открытке указаны место и время.|Einladungskarte|В учебном письме зовут на встречу и сообщают, куда и когда прийти.|Glückwunschkarte;Bankkarte
v38.25|Für diese Veranstaltung brauche ich eine Karte.|На это мероприятие мне нужен билет.|Veranstaltung|В учебном городе нужен общий термин для организованного публичного события.|Verpackung;Versicherung
x117.berichten|Ich berichte morgen über die Reise.|Завтра я расскажу о поездке.|berichte|В учебном разговоре человек изложит, что происходило во время поездки.|pflanze;füttere
v05.13|Wir besprechen den Plan gemeinsam.|Мы вместе обсуждаем план.|besprechen|В учебной группе участники обмениваются мнениями о плане, не просто называют его.|beschreiben;versprechen
v05.16|Ich möchte dieses Angebot nicht annehmen.|Я не хочу принимать это предложение.|annehmen|В учебном разговоре человек отказывается соглашаться на предложенные условия.|anbieten;vorschlagen
x121.aufmachen|Kannst du bitte das Fenster aufmachen?|Можешь, пожалуйста, открыть окно?|aufmachen|В учебной комнате душно, окно хотят открыть.|abschließen;zumachen
v05.19|Ich möchte mich für den Fehler entschuldigen.|Я хочу извиниться за ошибку.|entschuldigen|В учебном разговоре человек признаёт ошибку и просит прощения.|bedanken;verabreden
v05.22|Kannst du diesen Namen aussprechen?|Ты можешь произнести это имя?|aussprechen|В учебном разговоре нужно произнести имя вслух, не записать.|beschreiben;annehmen
v35.05|Während du liest, schreibe ich die Nummer auf.|Пока ты читаешь, я записываю номер.|Während|В учебной сцене два действия идут одновременно.|Bevor;Obwohl
v35.07|Bevor wir fahren, prüfen wir die Adresse.|Прежде чем поедем, проверим адрес.|Bevor|В учебном маршруте проверка должна произойти раньше отъезда.|Während;Obwohl
v35.08|Ich habe Brot. Außerdem bringe ich Obst mit.|У меня есть хлеб. Кроме того, я принесу фрукты.|Außerdem|В учебной покупке к уже названному добавляют ещё один пункт.|Trotzdem;Deswegen
v35.10|Wahrscheinlich kommt er morgen, aber sicher ist es nicht.|Вероятно, он придёт завтра, но точно это неизвестно.|Wahrscheinlich|В учебном разговоре оценивают событие как вероятное, сохраняя сомнение.|Bestimmt;Nie
v35.11|Er kommt bestimmt. Er hat es gerade bestätigt.|Он точно придёт. Он только что это подтвердил.|bestimmt|В учебном разговоре говорящий выражает уверенность после подтверждения, без сомнения.|vielleicht;wahrscheinlich
v35.16|Beeil dich, sonst verpassen wir den Bus.|Поторопись, иначе мы пропустим автобус.|sonst|В учебной поездке предупреждают о последствии, если не поторопиться.|außerdem;obwohl
v35.17|Ich habe überall gesucht, in jedem Zimmer.|Я искал повсюду, в каждой комнате.|überall|В учебной квартире проверили все места без исключения.|irgendwo;nirgendwo
v35.19|Ich finde den Schlüssel nirgendwo.|Я нигде не нахожу ключ.|nirgendwo|В учебной квартире ни в одном месте ключа нет.|überall;irgendwo
v35.21|Sogar Jan ist pünktlich, obwohl er sonst immer spät kommt.|Даже Ян вовремя, хотя обычно он всегда опаздывает.|Sogar|В учебной истории выделяют особенно неожиданный случай.|Leider;Deswegen
v35.22|Meiner Meinung nach brauchen wir eine Pause.|По моему мнению, нам нужен перерыв.|Meiner Meinung nach|В учебном разговоре человек обозначает собственную точку зрения, не факт.|Auf jeden Fall;Zum Beispiel
v35.23|Ich komme auf jeden Fall, egal wie das Wetter ist.|Я приду в любом случае, независимо от погоды.|auf jeden Fall|В учебной договорённости обещание не зависит ни от каких погодных условий.|zum Beispiel;vor Kurzem
v35.24|Zum Glück ist niemand verletzt.|К счастью, никто не ранен.|Zum Glück|В учебной истории отсутствие пострадавших оценивается как хорошее обстоятельство.|Leider;Plötzlich
v36.01|Die Nachbarin ist sehr hilfsbereit.|Соседка очень отзывчивая.|hilfsbereit|В учебном доме человек охотно помогает другим.|arbeitslos;bewölkt
v36.03|Das ist ein Notfall. Wir brauchen sofort Hilfe.|Это экстренный случай. Нам немедленно нужна помощь.|Notfall|В учебной истории из-за угрозы здоровью помощь нужна немедленно.|Vorschlag;Vergleich
v36.04|Vielleicht liegt deine Tasche im Fundbüro.|Возможно, твоя сумка в бюро находок.|Fundbüro|В учебном городе ищут учреждение, куда сдают найденные потерянные вещи.|Bürgeramt;Fitnessstudio
v36.05|Sie beschwert sich über den Lärm.|Она жалуется на шум.|über|В учебном разговоре называют причину недовольства. Дополните управление возвратного глагола.|für;mit
v41.02|Deine Idee ist sehr kreativ.|Твоя идея очень изобретательная.|kreativ|В учебном проекте нашли необычное творческое решение.|typisch;genau
v41.03|Es war mutig, die Wahrheit zu sagen.|Было смело сказать правду.|mutig|В учебной истории человек преодолел страх и решился на трудный поступок.|angenehm;einfach
v41.04|Diese Entscheidung war klug.|Это решение было разумным.|klug|В учебном плане учли последствия и выбрали обдуманный вариант.|kreativ;schrecklich
v41.05|Die Arbeit ist ausgezeichnet.|Работа превосходная.|ausgezeichnet|В учебном отзыве дают очень высокую положительную оценку результата.|typisch;unangenehm
v41.07|Der Unfall war schrecklich.|Авария была ужасной.|schrecklich|В учебной истории тяжёлое происшествие оценивают как ужасное, без сравнения качества работы.|angenehm;ausgezeichnet
v41.08|Ich bin furchtbar müde.|Я ужасно устал.|furchtbar|В учебном разговоре наречие усиливает очень сильную усталость; нужна негативно окрашенная степень.|ausgezeichnet;angenehm
v41.09|Das Gespräch war ruhig und angenehm.|Разговор был спокойным и приятным.|angenehm|В учебном разговоре общение не вызывало дискомфорта и понравилось обоим.|unangenehm;schrecklich
v41.10|Diese Frage ist mir unangenehm.|Мне неприятен этот вопрос.|unangenehm|В учебном разговоре человек испытывает неловкость и дискомфорт от вопроса.|angenehm;ausgezeichnet
v41.17|Bitte prüfe die Nummer sorgfältig.|Пожалуйста, тщательно проверь номер.|sorgfältig|В учебном журнале все знаки сверяют внимательно, без пропусков.|plötzlich;irgendwo
x130.nebenan|Die Nachbarin wartet nebenan.|Соседка ждёт в соседнем помещении.|nebenan|В учебном доме человек ждёт в комнате непосредственно рядом.|überall;nirgendwo
x139.das-gegenteil-e|Das ist genau das Gegenteil von meinem Vorschlag.|Это полная противоположность моему предложению.|Gegenteil|В учебном обсуждении новый вариант прямо противоположен прежней идее.|Detail;Angebot
`);

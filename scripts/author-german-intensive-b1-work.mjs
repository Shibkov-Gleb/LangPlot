import{batch}from'./german-intensive-batch.mjs';const b=batch('b1');
const rows=`
61|lena|Das Institut hat ein Seminar zur äußeren Abschaltung angeboten. Der Professor kennt unsere Messstellen.|Институт предложил семинар по внешнему отключению. Профессор знаком с нашими измерительными пунктами.
61|artjom|Eine Vorlesung reicht nicht als Qualifikation. Die Leute müssen den Ablauf praktisch zeigen können.|Лекции недостаточно для квалификации. Люди должны уметь показать порядок действий на практике.
61|lena|Das steht im Lehrplan. Das Zeugnis kommt erst nach der Prüfung, nicht nach einem Schulhalbjahr Warten.|Это есть в учебном плане. Свидетельство выдаётся только после проверки, а не после полугода ожидания.
62|lena|Forschung gibt uns eine Methode, keine Erlaubnis für jede Handlung. Das gilt auch für deine Fähigkeiten.|Исследование даёт нам метод, а не разрешение на любое действие. Это относится и к твоим способностям.
62|michail|Ich habe den Zugang nicht erfunden. Ich habe ihn benutzt.|Я не изобретал этот проход. Я им воспользовался.
62|artjom|Die Wissenschaft muss deine Ergebnisse prüfen können. Du kannst an der Prüfung teilnehmen, ohne allein zu entscheiden.|Наука должна иметь возможность проверить твои результаты. Ты можешь участвовать в проверке, не принимая решения один.
62|lena|Unsere Schulung geht auch im Fernunterricht weiter. Die anderen müssen keinen Kurs bei dir besuchen, um Fragen stellen zu dürfen.|Наше обучение продолжается и дистанционно. Другим не нужно проходить у тебя курс, чтобы иметь право задавать вопросы.
63|artjom|Ich wollte die Erklärung auswendig lernen. Dabei habe ich die Bedingung überlesen.|Я хотел выучить объяснение наизусть. При этом я пропустил условие.
63|lena|Dann konzentrieren wir uns auf diesen Schritt. Welche Prüfung ist wirklich erforderlich?|Тогда сосредоточимся на этом шаге. Какая проверка действительно необходима?
63|eva|Nicht jede Erfindung wird besser, wenn dieselbe Person immer schneller damit arbeitet.|Не каждое изобретение становится лучше от того, что один и тот же человек работает с ним всё быстрее.
64|lena|Die Teilnehmer bekommen keine Punktzahl. Wir sammeln Rückmeldungen zu unserer Erklärung.|Участники не получают баллов. Мы собираем отзывы о нашем объяснении.
64|artjom|Und wenn jemand ein Wort im Lexikon sucht?|А если кто-то ищет слово в словаре?
64|lena|Dann sehen wir, wo eine Korrektur nötig ist. Das ist keine Nachhilfe für die anderen, sondern eine Prüfung unserer Anleitung.|Тогда мы увидим, где нужно исправление. Это не дополнительные занятия для других, а проверка нашей инструкции.
65|worker|Soll ich diese Zeile durchstreichen? Das Symbol zeigt weiter, aber in der Grafik endet der Weg.|Мне зачеркнуть эту строку? Символ указывает дальше, но на схеме путь кончается.
65|lena|Lass sie sichtbar. Die Frist für die nächste Fassung ist morgen. Heute ändern wir nicht still deine Beobachtung.|Оставь её видимой. Срок следующей версии — завтра. Сегодня мы не будем молча менять твоё наблюдение.
66|lena|Ich fasse den Zweck zusammen. Danach kannst du überprüfen, ob wir dich richtig verstanden haben.|Я подведу итог цели. После этого ты сможешь проверить, правильно ли мы тебя поняли.
66|michail|Meine Hilfe lässt sich nicht auf eure Anleitung beschränken.|Мою помощь нельзя ограничить вашей инструкцией.
66|artjom|Aber ihre Folgen lassen sich auch nicht auf deinen guten Zweck beschränken.|Но и её последствия нельзя ограничить твоей доброй целью.
67|clerk|Die freie Stelle ist in einer Werkstatt. Das Bewerbungsschreiben habe ich fast fertig.|Вакансия в мастерской. Сопроводительное письмо почти готово.
67|lena|Der Meister dort kann dir die Aufgaben erklären. Für die Vertragsfragen kannst du auch die Gewerkschaft fragen.|Мастер там может объяснить тебе задачи. По вопросам договора можно обратиться и в профсоюз.
67|artjom|Meine Referenz bekommst du ohne Bedingung. Ich möchte deine Bewerbung nicht mit unserer offenen Arbeit verbinden.|Мою рекомендацию ты получишь без условий. Я не хочу связывать твою заявку с нашей незавершённой работой.
68|employer|Für diese Aushilfe ist Erfahrung mit Terminen eine Voraussetzung. Die Stelle ist zuerst befristet und in Teilzeit.|Для этой временной работы опыт ведения расписания — обязательное условие. Место сначала срочное, с частичной занятостью.
68|eva|Und später in Vollzeit oder unbefristet? Ich frage nicht nach einer schnellen Karriere, sondern nach einem verlässlichen Dienstplan.|А позже полный день или бессрочно? Я спрашиваю не о быстрой карьере, а о надёжном графике работы.
68|employer|Das kann ich heute nicht versprechen. Die genauen Stunden stehen aber vor der Unterschrift fest.|Сегодня я не могу этого обещать. Но точные часы будут известны до подписания.
69|eva|Du kannst mir eine Stelle anbieten. Ich kann über die Bedingungen verhandeln. Das ist noch keine Ablehnung.|Ты можешь предложить мне место. Я могу обсуждать условия. Это ещё не отказ.
69|robert|Und erst danach einen Vertrag unterschreiben. Ich lasse dir die Fassung hier.|И только после этого подписать договор. Я оставлю тебе этот вариант.
70|lena|Wer etwas entscheiden soll, braucht Bedenkzeit. Und für die Arbeit gibt es auch einen Betriebsrat, nicht nur deinen Tisch.|Тому, кто должен что-то решить, нужно время на обдумывание. И по рабочим вопросам есть совет работников, а не только твой стол.
70|artjom|Wir suchen jetzt den zweiten Kontakt für diese Menschen. Über deine Leitung stimmen wir nicht unter Zeitdruck ab.|Сейчас мы ищем для этих людей второй контакт. По вопросу твоего руководства мы не голосуем под давлением времени.
71|clerk|Ist es meine Pflicht, die nächste Schicht zu finden? Morgen ist mein freier Tag.|Я обязан найти следующую смену? Завтра у меня выходной.
71|artjom|Nein. Die Verantwortung dafür liegt bei mir. Dein Jahresurlaub bleibt ebenfalls geplant.|Нет. Ответственность за это на мне. Твой ежегодный отпуск тоже остаётся в плане.
71|lena|Eine Anforderung an den Dienstplan ist genug Personal. Wer streiken darf, steht nicht plötzlich ohne Zimmer da.|Одно из требований к графику — достаточно сотрудников. Тот, кто имеет право бастовать, не останется внезапно без комнаты.
71|clerk|Und die Beförderung? Ich will nicht, dass ein Nein gegen die Gehaltserhöhung zählt.|А повышение по должности? Я не хочу, чтобы отказ повлиял на прибавку к зарплате.
71|artjom|Dann halten wir die Kriterien schriftlich fest. Nicht nur mein gutes Versprechen heute.|Тогда зафиксируем критерии письменно. Не только моё доброе обещание сегодня.
72|worker|Ich bin für die Ausrüstung verantwortlich. Die Liste übergebe ich mit den Schlüsseln.|Я отвечаю за оборудование. Список передам вместе с ключами.
72|lena|Das neue Personal bekommt eine Fortbildung. Den Nachwuchs setzen wir nicht allein an eine laufende Anlage.|Новые сотрудники пройдут обучение. Молодых работников мы не поставим одних к работающей установке.
72|worker|Für meine Weiterbildung gehe ich in einen anderen Betrieb. Dort geht es um Produktion, hier vor allem um eine Dienstleistung.|Для дальнейшего обучения я перейду в другое предприятие. Там речь о производстве, здесь в основном об услуге.
72|artjom|Dann schreibe ich diese Erfahrung in die Referenz. Ohne daraus eine Pflicht zum Bleiben zu machen.|Тогда я укажу этот опыт в рекомендации. Не превращая его в обязанность остаться.
73|robert|Wenn der Betrieb kleiner wird, müssen wir vielleicht Menschen entlassen. Die Belegschaft muss es vor der Presse erfahren.|Если предприятие сократится, возможно, придётся увольнять людей. Коллектив должен узнать об этом раньше прессы.
73|eva|Wir müssen unseren Lebensunterhalt verdienen. Eine ehrliche Zahl hilft mehr als ein schöner Abschiedsbrief.|Нам нужно зарабатывать на жизнь. Честное число полезнее красивого прощального письма.
74|lena|Ich schicke die Tagesordnung als Dokument. Im Ordner liegt auch der Anhang mit den offenen Fragen.|Я отправлю повестку отдельным документом. В папке есть и приложение с открытыми вопросами.
74|robert|Für die Konferenz war eine andere Reihenfolge geplant.|Для конференции был запланирован другой порядок.
74|eva|Dann bekommt das Forum die neue. Meine Unterkunft muss nicht warten, bis eure Titelseite passt.|Тогда форум получит новый. Моё жильё не обязано ждать, пока вам понравится титульная страница.
75|lena|Die Freigaben prüfen wir parallel. Die Priorität bleibt der Weg für die Menschen drinnen.|Разрешения проверим параллельно. Приоритетом остаётся выход для людей внутри.
75|artjom|Ich organisiere die zweite Prüfung. Was können wir vor dem Abgabetermin erledigen?|Я организую вторую проверку. Что мы можем выполнить до срока сдачи?
75|lena|Voraussichtlich die äußere Trennung. Für die innere fehlt noch ein Ergebnis. Am Kopierer liegt nur der Entwurf, keine Freigabe.|Предположительно, внешнее отключение. Для внутреннего ещё не хватает результата. У копира лежит только черновик, не разрешение.
76|robert|Soll ich die Besprechung absagen, wenn noch eine Rückfrage offen ist?|Мне отменить совещание, если ещё остаётся уточняющий вопрос?
76|lena|Nein. Du kannst die Datei anhängen und den Entwurf als vorläufig markieren.|Нет. Ты можешь прикрепить файл и пометить проект как предварительный.
76|eva|Zusammenarbeiten heißt dann auch, eine offene Frage nicht als gemeinsame Zustimmung zu verkaufen.|Тогда работать вместе означает и не выдавать открытый вопрос за общее согласие.
77|eva|Die Galerie hat gefragt, ob ich Mitglied werden möchte. Ich habe noch nichts zur Mitgliedschaft gesagt.|Галерея спросила, хочу ли я стать участницей. Я ещё ничего не ответила о членстве.
77|lena|Und die Bilder bleiben deine Kunst, auch wenn sie nur auf diesem Tisch liegen.|И эти снимки остаются твоим искусством, даже если лежат только на этом столе.
78|lena|Im Orchester konnte ich die Flöte spielen, ohne allein vorn zu stehen. Hier klingt jeder Ton nach einem Auftritt.|В оркестре я могла играть на флейте, не стоя одна перед всеми. Здесь каждый звук кажется выступлением.
78|artjom|Dann ist es heute eine Probe. Dein Talent muss uns nichts beweisen.|Тогда сегодня это репетиция. Твоему таланту не нужно ничего нам доказывать.
79|clerk|Sie können einem Verein beitreten, ohne gleich selbst einen zu gründen. Die Stiftung bezahlt diesen Raum für offene Treffen.|Можно вступить в клуб, не создавая сразу собственный. Фонд оплачивает эту комнату для открытых встреч.
79|eva|Ich möchte mit einem Hobby anfangen, das nicht sofort eine Aufgabe wird.|Я хочу начать заниматься увлечением, которое не станет сразу заданием.
79|clerk|Sie dürfen sich für etwas begeistern und es später wieder aufgeben. Heute können Sie sich einfach amüsieren.|Вы можете чем-то увлечься, а позже отказаться от этого хобби. Сегодня можно просто хорошо провести время.
80|artjom|Ein populärer Plan ist noch keine freie Entscheidung. Du hast die Menschen überredet, bevor es eine zweite Möglichkeit gab.|Популярный план ещё не означает свободного решения. Ты уговорил людей, прежде чем появилась вторая возможность.
80|michail|Dann bring diese Möglichkeit. Ich möchte heute nicht nur hören, was mein Plan nicht ist.|Тогда предложи эту возможность. Я сегодня хочу услышать не только то, чем мой план не является.
`;
for(const row of rows.trim().split('\n')){const[n,s,de,ru]=row.split('|');b.append(+n,[[s,de,ru]]);}

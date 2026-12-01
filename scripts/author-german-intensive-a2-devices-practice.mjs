import{batch}from'./german-intensive-batch.mjs';const b=batch('a2');
b.reviseAdded(82,'Soll ich sie als Anhang senden?','Soll ich die Datei als Anhang senden?','Отправить файл вложением?');
b.drills(`
v39.07|Wie viel Porto kostet dieser Brief?|Сколько стоит пересылка этого письма?|Porto|В учебном почтовом отделении спрашивают стоимость отправки письма.|Rabatt;Pfand
v39.08|Die Lieferung kommt morgen.|Доставка прибудет завтра.|Lieferung|В учебной мастерской ожидают привезённую партию деталей.|Bewerbung;Anweisung
v39.10|Der Absender steht auf der Rückseite.|Отправитель указан на обороте.|Absender|В учебном письме ищут, кто его отправил, не кому оно адресовано.|Empfänger;Arbeitgeber
v39.17|Bitte zeigen Sie Ihren Ausweis.|Пожалуйста, покажите удостоверение.|Ausweis|В учебном учреждении просят документ для подтверждения личности.|Bericht;Fahrplan
v39.19|Meine Kontaktdaten haben sich geändert.|Мои контактные данные изменились.|Kontaktdaten|В учебном учреждении сообщают новые телефон и электронный адрес вместе.|Arbeitszeiten;Zutaten
v39.21|Für diesen Kurs ist eine Anmeldung nötig.|Для этого курса необходима регистрация.|Anmeldung|В учебном учреждении перед началом курса нужно записаться на него.|Abmeldung;Überweisung
v39.22|Bitte bestätigen Sie meine Abmeldung vom Kurs.|Пожалуйста, подтвердите мой отказ от записи на курс.|Abmeldung|В учебном учреждении участник больше не будет посещать курс и снимается с записи.|Anmeldung;Lieferung
v39.23|Ich brauche eine Bescheinigung über meine Ausbildung.|Мне нужна справка о профессиональном обучении.|Bescheinigung|В учебном учреждении просят официальный документ, удостоверяющий факт обучения.|Münze;Ausweisnummer
v39.25|Die Bestätigung ist per E-Mail gekommen.|Подтверждение пришло по электронной почте.|Bestätigung|В учебной поездке гостиница письменно подтвердила, что бронь принята.|Absender;Benutzername
v39.26|Ich schicke den Brief per Einschreiben.|Я отправляю письмо заказным отправлением.|per Einschreiben|В учебном почтовом отделении выбирают регистрируемое отправление, не обычное письмо.|mit Kohlensäure;in Teilzeit
v29.02|Mein Laptop passt in den Rucksack.|Мой ноутбук помещается в рюкзак.|Laptop|В учебной поездке берут переносной компьютер с клавиатурой, складывающийся как книга.|Lautsprecher;Ladegerät
v29.03|Das Tablet hat keine eigene Tastatur.|У планшета нет отдельной клавиатуры.|Tablet|В учебной сцене пользуются плоским переносным компьютером с сенсорным экраном.|Laptop;Lautsprecher
v29.07|Mit Kopfhörern höre nur ich die Musik.|В наушниках музыку слышу только я.|Kopfhörern|В учебной библиотеке слушают звук через устройства на ушах.|Lautsprechern;Ladegeräten
v29.08|Der Ton kommt aus dem Lautsprecher.|Звук идёт из динамика.|Lautsprecher|В учебной комнате звук слышен всем, из внешнего звукового устройства.|Kopfhörer;Briefkasten
v29.11|Die Batterie muss gewechselt werden.|Батарейку нужно заменить.|Batterie|В учебной мастерской меняют израсходованный сменный источник питания.|App;Datei
v29.13|Diese App funktioniert auch ohne Internet.|Это приложение работает и без интернета.|App|В учебной поездке используют установленную программу на телефоне.|Batterie;Bordkarte
v29.16|Mein Benutzername ist nicht mein richtiger Name.|Моё имя пользователя — не настоящее имя.|Benutzername|В учебном приложении человек выбрал псевдоним для входа.|Absender;Reisepass
v29.17|Ich habe nur ein Benutzerkonto.|У меня только одна учётная запись.|Benutzerkonto|В учебном приложении личный профиль связан с именем входа и настройками.|Konto;Ladegerät
v29.20|Bitte keine privaten Fotos hochladen.|Пожалуйста, не загружай личные фотографии в интернет.|hochladen|В учебном приложении действие отправляет файл с устройства на сервер.|herunterladen;löschen
v29.22|Ich muss die Datei noch speichern.|Мне ещё нужно сохранить файл.|speichern|В учебном редакторе изменения нужно записать в файл, чтобы они не пропали.|löschen;stornieren
v29.23|Diese alte Kopie kannst du löschen.|Эту старую копию можешь удалить.|löschen|В учебном приложении ненужный файл нужно убрать окончательно.|speichern;herunterladen
v29.26|Nach der Arbeit melde ich mich ab.|После работы я выхожу из аккаунта.|ab|В учебном приложении работа окончена, сеанс нужно завершить. Восстановите отделяемую приставку.|an;ein
v29.28|Ich sende die Datei als Anhang.|Я отправляю файл вложением.|Anhang|В учебном письме файл прикрепляют к сообщению, а не вставляют текстом в письмо.|Absender;Benutzername
v29.12|Das Kabel ist zu kurz für diesen Tisch.|Кабель слишком короткий для этого стола.|Kabel|В учебной комнате провод не достаёт от прибора до розетки.|Akku;Kopfhörer
v29.19|Kann ich den Stadtplan herunterladen?|Могу я скачать план города?|herunterladen|В учебной поездке карту сохраняют из интернета на собственное устройство.|hochladen;löschen
v29.21|Du musst das kleine Bild anklicken.|Тебе нужно нажать на маленькую картинку.|anklicken|В учебном приложении элемент выбирают щелчком мыши.|ausdrucken;auspacken
v29.25|Das WLAN ist heute sehr langsam.|Сеть Wi-Fi сегодня очень медленная.|WLAN|В учебной гостинице беспроводное подключение к сети плохо работает.|Kabel;Porto
g27.1|Das Heft liegt auf dem Stuhl.|Тетрадь лежит на стуле.|dem|В учебной комнате называют неподвижное местоположение после auf. Мужской род, Dativ.|den;der
v30.07|Das Jahr 2054 liegt im einundzwanzigsten Jahrhundert.|2054 год относится к двадцать первому веку.|Jahrhundert|В учебной хронологии нужен период в сто лет.|Semester;Schuljahr
v30.08|Um Mitternacht beginnt der neue Tag.|В полночь начинается новый день.|Mitternacht|В учебном расписании часы показывают 00:00.|Mittag;Abfahrt
g27.2|Ich lege das Heft auf den Stuhl.|Я кладу тетрадь на стул.|den|В учебной комнате действие перемещает предмет на новую поверхность. После auf нужен Akkusativ.|dem;der
v30.03|Wir ändern den Zeitplan für morgen.|Мы меняем график на завтра.|Zeitplan|В учебном проекте переносят время нескольких действий в общем расписании.|Wortschatz;Lautsprecher
v30.09|Ich lese täglich, auch am Wochenende.|Я читаю ежедневно, в том числе по выходным.|täglich|В учебной привычке действие происходит каждый день.|monatlich;wöchentlich
x83.nennen|Wie sollen wir diesen Ordner nennen?|Как нам назвать эту папку?|nennen|В учебном приложении новой папке нужно дать имя.|fallen;füllen
v30.18|Der Bericht ist noch nicht fertig.|Отчёт ещё не готов.|noch nicht|В учебном разговоре работа идёт и будет закончена позже, сейчас результата нет.|nicht mehr;nie wieder
v30.20|Plötzlich ging das Licht aus.|Внезапно погас свет.|Plötzlich|В учебной истории событие произошло неожиданно, без подготовки.|Täglich;Monatlich
v30.25|Wir müssen den Termin auf Freitag verschieben.|Нам нужно перенести встречу на пятницу.|verschieben|В учебном календаре встречу не отменяют, а назначают на другое время.|löschen;verdienen
v30.26|Diese Reise müssen wir im Voraus planen.|Эту поездку нужно запланировать заранее.|im Voraus|В учебной подготовке всё организуют до начала поездки.|vor Kurzem;noch nicht
v30.12|Ich übe regelmäßig, immer am Montag und Donnerstag.|Я тренируюсь регулярно, всегда по понедельникам и четвергам.|regelmäßig|В учебном расписании повторяющиеся занятия устойчиво распределены во времени.|plötzlich;endlich
v30.15|Vor Kurzem habe ich eine neue Stelle gefunden.|Недавно я нашёл новую работу.|Vor Kurzem|В учебной истории событие уже произошло, но совсем недавно.|Im Voraus;So bald wie möglich
v31.01|Diese Menge reicht für vier Personen.|Этого количества хватит на четверых.|Menge|В учебном рецепте речь об общем количестве еды.|Länge;Entfernung
v31.02|Die Summe aller Kosten steht unten.|Сумма всех расходов указана внизу.|Summe|В учебной смете сложили несколько денежных величин.|Hälfte;Länge
v31.03|Zehn Prozent von hundert sind zehn.|Десять процентов от ста — десять.|Prozent|В учебном расчёте десять частей из ста выражают соответствующей единицей доли.|Viertel;Jahrhundert
v31.05|Ein Viertel der Gruppe wartet draußen, drei Viertel sind schon drin.|Четверть группы ждёт снаружи, три четверти уже внутри.|Viertel|В учебном подсчёте одну часть из четырёх одинаковых частей нужно назвать одним словом.|Hälfte;Summe
v31.07|Mehrere Dateien fehlen, nicht nur eine.|Не хватает нескольких файлов, не только одного.|Mehrere|В учебном журнале пропало больше одного файла, точное число не названо.|Keine;Alle
v31.09|Einige Seiten sind leer, die anderen nicht.|Некоторые страницы пусты, другие нет.|Einige|В учебном журнале только часть страниц не заполнена.|Alle;Keine
v31.10|Manche Dateien sind lang, andere kurz.|Некоторые файлы длинные, другие короткие.|Manche|В учебном описании из всех файлов выделяют часть. Не утверждают, что одинаковы все или ни один.|Alle;Keine
v31.11|Danke, ich habe genug Wasser.|Спасибо, у меня достаточно воды.|genug|В учебной поездке воды хватает, больше добавлять не нужно.|kaum;plötzlich
v31.12|Für zwei Personen ist das zu viel Essen.|Для двоих это слишком много еды.|zu viel|В учебной кухне еды больше нужного. Essen здесь неисчисляемое существительное.|zu viele;zu vielen
v31.14|Dieses Gerät braucht am wenigsten Strom.|Это устройство потребляет меньше всего электричества.|am wenigsten|В учебном сравнении трёх устройств нужно назвать минимальный расход.|am meisten;doppelt so viel
v31.16|Die Fahrt dauert ungefähr eine Stunde.|Поездка занимает приблизительно час.|ungefähr|В учебном маршруте длительность оценивают неточно, без гарантии ровно шестидесяти минут.|mindestens;höchstens
v31.19|Ich kann die kleine Schrift kaum lesen.|Я едва могу прочитать мелкий шрифт.|kaum|В учебном журнале буквы почти неразличимы, чтение даётся с большим трудом.|genug;regelmäßig
v31.21|Die Länge des Tisches beträgt zwei Meter.|Длина стола составляет два метра.|Länge|В учебном измерении определяют размер от одного конца стола до другого.|Menge;Summe
v31.23|Hier dürfen höchstens vier Personen sitzen.|Здесь могут сидеть не более четырёх человек.|höchstens|В учебном объявлении установлена верхняя граница числа мест, а не нижняя.|mindestens;ungefähr
v31.15|Wir brauchen den ganzen Tag.|Нам нужен целый день.|ganzen|В учебном расписании работа займёт весь день без остатка, не часть.|halben;kurzen
v31.17|Der Weg ist etwa zwei Kilometer lang.|Длина пути около двух километров.|etwa|В учебном маршруте указано приблизительное расстояние без нижней или верхней границы.|mindestens;höchstens
v31.18|Der Akku ist fast leer, nur fünf Prozent sind übrig.|Аккумулятор почти разряжен, осталось лишь пять процентов.|fast|В учебном устройстве заряд близок к нулю, но ещё не равен ему.|ganz;regelmäßig
v31.20|Die Entfernung zwischen den Häusern ist groß.|Расстояние между домами большое.|Entfernung|В учебном плане измеряют промежуток между двумя местами.|Menge;Summe
v31.22|Heute brauchen wir doppelt so viel Wasser wie gestern.|Сегодня нам нужно вдвое больше воды, чем вчера.|doppelt so viel|В учебном рецепте объём увеличивают с одного литра до двух.|halb so viel;genauso viel
v32.04|Was ist gestern passiert?|Что вчера произошло?|passiert|В учебной истории спрашивают о случившемся событии.|hergestellt;gespeichert
v32.06|Wir entscheiden uns für den frühen Zug.|Мы выбираем ранний поезд.|für|В учебной поездке нужно восстановить управление глагола, выражающего выбор.|von;mit
v32.08|Wir haben einen Fehler im Plan entdeckt.|Мы обнаружили ошибку в плане.|entdeckt|В учебном журнале нашли ранее незамеченную ошибку.|hergestellt;erwartet
v32.10|Bitte folgen Sie den Schildern.|Пожалуйста, следуйте указателям.|folgen|В учебном здании путь нужно выбирать по знакам, не менять сами знаки.|verändern;enthalten
v32.12|Die Datei enthält keine privaten Namen.|Файл не содержит личных имён.|enthält|В учебном приложении описывают, что находится внутри файла.|erwartet;folgt
v32.13|Wir schaffen die Aufgabe bis morgen.|Мы справимся с заданием до завтра.|schaffen|В учебном проекте обещают суметь закончить работу в срок.|folgen;enthalten
v32.17|Bitte verändern Sie den ursprünglichen Text nicht.|Пожалуйста, не изменяйте исходный текст.|verändern|В учебном архиве оригинальную формулировку нужно оставить как есть.|bemerken;erwarten
v32.19|Wir hören mit der Arbeit auf.|Мы прекращаем работу.|auf|В учебной сцене рабочий день закончен. Дополните отделяемый глагол.|weiter;an
v32.21|Morgen machen wir mit der Arbeit weiter.|Завтра мы продолжим работу.|weiter|В учебном проекте уже начатое дело продолжится на следующий день.|auf;ab
x89.vorbereiten|Ich bereite das Gespräch für morgen vor.|Я готовлю разговор на завтра.|vor|В учебной сцене заранее продумывают предстоящий разговор. Восстановите отделяемую приставку.|an;ab
g29.2|Das Bild hängt an der Wand. Ich hänge es höher.|Картина висит на стене. Я вешаю её выше.|hänge|В учебной комнате во втором предложении человек перемещает предмет. Нужна форма для ich.|hängt;hängen
v32.14|Hast du den Unterschied bemerkt?|Ты заметил различие?|bemerkt|В учебном сравнении спрашивают, обратил ли человек внимание на разницу.|hergestellt;erwartet
v32.15|Diese Firma stellt Fahrräder her.|Эта фирма производит велосипеды.|her|В учебной компании речь об изготовлении продукции. Восстановите отделяемую приставку.|ab;auf
v32.20|Wir müssen herausfinden, wem das Heft gehört.|Нам нужно выяснить, кому принадлежит тетрадь.|herausfinden|В учебном журнале ответ пока неизвестен, его хотят установить проверкой.|herstellen;aufhören
`);

import{read,lemma}from'./german-intensive-data.mjs';import{addPractice}from'./german-intensive-authoring.mjs';
const root='content/editorial/de-a1-v4/',words=[...read(root+'vocabulary.json'),...read(root+'supplements.json')];
const rows=`
v31.14|Hier kann man warten.|Здесь можно подождать.|man|В учебной сцене правило относится к любому посетителю, не к конкретному мужчине.|Mann;Männer
v31.15|Doch, ich habe eine Karte.|Нет, у меня как раз есть карточка.|Doch|Вам сказали: Du hast keine Karte. Возразите: карточка есть.|Nein;Bitte
x:erklären|Kannst du mir die Frage erklären?|Ты можешь объяснить мне вопрос?|erklären|В учебной сцене слова слышны, но смысл непонятен. Нужно объяснение.|wiederholen;finden
x:sofort|Ich komme sofort.|Я сейчас же приду.|sofort|В учебной сцене помощь нужна немедленно. Вы не откладываете приход.|später;morgen
v31.23|Hier gibt es einen Stuhl.|Здесь есть стул.|gibt es|В учебном помещении обнаружился стул. Сообщите о наличии предмета.|ist;haben
v08.03|Ich möchte mich waschen.|Я хочу умыться.|mich waschen|В учебной сцене после дороги нужно умыться самому, не мыть вещи.|dich waschen;mich anziehen
v08.04|Kann ich hier duschen?|Можно мне здесь принять душ?|duschen|В учебной квартире вы хотите воспользоваться душем.|schlafen;frühstücken
v08.05|Ich muss mir die Zähne putzen.|Мне нужно почистить зубы.|die Zähne putzen|В учебной сцене пора в ванную: после еды нужна зубная щётка.|die Haare waschen;das Bett machen
v08.09|Wann können wir anfangen?|Когда мы можем начать?|anfangen|В учебной сцене работа ещё не начата. Уточните её начало.|aufhören;schlafen
v08.11|Ich möchte heute Deutsch lernen.|Я хочу сегодня учить немецкий.|lernen|В учебной сцене цель — осваивать язык, а не просто жить в городе.|wohnen;finden
v08.12|Wir möchten zu Mittag essen.|Мы хотим пообедать.|zu Mittag essen|В учебной сцене сейчас середина дня. Группа планирует обед.|frühstücken;ins Bett gehen
x:dusche|Ist die Dusche frei?|Душ свободен?|Dusche|В учебном жилье нужно узнать, занят ли душ.|Treppe;Küche
x:zurück|Ich komme um sechs zurück.|Я вернусь в шесть.|zurück|В учебной сцене человек уходит и обещает вернуться на прежнее место.|mit;an
v08.18|Ich möchte jetzt ins Bett gehen.|Я хочу сейчас пойти спать.|ins Bett gehen|В учебной сцене поздно, человек собирается лечь спать.|aufstehen;frühstücken
v07.03|Eine Stunde reicht.|Одного часа достаточно.|Stunde|В учебном примере на работу отведено 60 минут.|Minute;Woche
v07.04|Eine Minute reicht nicht.|Одной минуты недостаточно.|Minute|В учебном примере на чтение дали всего 60 секунд.|Stunde;Nacht
v07.05|Der Morgen ist frei.|Утро свободно.|Morgen|В учебном расписании занятий нет с утра до полудня, а после обеда они есть.|Nachmittag;Abend
v07.06|Der Nachmittag ist frei.|Вторая половина дня свободна.|Nachmittag|В учебном расписании после обеда и до вечера занятий нет.|Morgen;Abend
v07.08|Die Nacht ist lang.|Ночь длинная.|Nacht|В учебном описании говорится о тёмном времени между вечером и утром.|Minute;Stunde
v07.16|Ich bin immer pünktlich.|Я всегда прихожу вовремя.|immer|В учебном примере человек ни разу не опоздал.|manchmal;nie
v07.17|Ich lese oft.|Я часто читаю.|oft|В учебном примере человек читает почти каждый день, но не постоянно.|nie;selten
v07.18|Ich komme manchmal spät.|Я иногда опаздываю.|manchmal|В учебном примере опоздания случаются изредка, не при каждой встрече.|immer;nie
v07.19|Ich komme nie spät.|Я никогда не опаздываю.|nie|В учебном примере не было ни одного опоздания.|oft;immer
v07.22|Lena kommt bald.|Лена скоро придёт.|bald|В учебной сцене встреча вот-вот состоится, но Лены ещё нет.|gestern;nie
x:fehler|Ist hier ein Fehler?|Здесь ошибка?|Fehler|В учебной копии одно число не совпадает с оригиналом.|Schlüssel;Stock
x:gegen|Die Entscheidung ist gegen meinen Plan.|Решение противоречит моему плану.|gegen|В учебной сцене принятое решение идёт против плана говорящего.|mit;für
v06.02|Der Termin ist am Dienstag.|Встреча во вторник.|Dienstag|В учебном календаре встреча назначена на день после понедельника.|Montag;Mittwoch
v06.03|Am Mittwoch bin ich hier.|В среду я здесь.|Mittwoch|В учебном календаре нужен день между вторником и четвергом.|Donnerstag;Freitag
v06.04|Wir kommen am Donnerstag.|Мы придём в четверг.|Donnerstag|В учебном календаре встреча на день перед пятницей.|Dienstag;Mittwoch
v06.05|Der Kurs ist am Freitag.|Занятие в пятницу.|Freitag|В учебном календаре занятие в последний обычный рабочий день перед субботой.|Montag;Donnerstag
v06.06|Am Samstag ist kein Unterricht.|В субботу занятий нет.|Samstag|В учебном календаре это день между пятницей и воскресеньем.|Sonntag;Freitag
v06.15|Ist der Termin im August?|Встреча в августе?|August|В учебном календаре дата 12.08. Проверьте месяц.|September;Oktober
v06.17|Im Oktober komme ich zurück.|В октябре я вернусь.|Oktober|В учебном письме дата возвращения — 04.10.|August;November
v06.18|Im November ist es oft kalt.|В ноябре часто холодно.|November|В учебном календаре открыт одиннадцатый месяц года.|Oktober;Dezember
v06.20|Im Frühling sind die Blumen wieder da.|Весной цветы снова появляются.|Frühling|В учебном описании зима закончилась, но лето ещё не пришло.|Herbst;Winter
v06.21|Im Sommer ist es warm.|Летом тепло.|Sommer|В учебном описании говорится о времени года с июлем и августом.|Winter;Frühling
v06.22|Im Herbst ist das Licht anders.|Осенью свет другой.|Herbst|В учебном описании говорится о времени года с сентябрём и октябрём.|Frühling;Sommer
v06.23|Im Winter ist die Nacht lang.|Зимой ночь длинная.|Winter|В учебном описании говорится о холодном времени с декабрём и январём.|Sommer;Herbst
v06.24|Ein Tag reicht nicht.|Одного дня недостаточно.|Tag|В учебном примере на работу дали одни сутки.|Monat;Jahr
v06.33|Danke. Schönes Wochenende!|Спасибо. Хороших выходных!|Schönes Wochenende|В пятницу вы прощаетесь с коллегой до понедельника. Пожелайте хороших выходных.|Gute Nacht;Guten Morgen
x:dauern|Wie lange kann die Fahrt dauern?|Сколько может длиться поездка?|dauern|В учебной сцене вы хотите узнать длительность, а не цену поездки.|kosten;anfangen
x:eilig|Ist es eilig?|Это срочно?|eilig|В учебной сцене вы уточняете, можно ли подождать или нужно действовать без промедления.|spät;fertig
v11.01|Das Essen ist schon auf dem Tisch.|Еда уже на столе.|Essen|В учебной кухне блюда готовы, можно садиться есть.|Papier;Geld
v11.03|Die Butter ist für das Brot.|Масло для хлеба.|Butter|В учебной сцене на хлеб хотят намазать сливочное масло.|Milch;Zwiebel
v11.05|Ich möchte ein Ei zum Frühstück.|Я хочу яйцо на завтрак.|Ei|В учебном заказе нужно одно куриное яйцо, не мясо.|Hähnchen;Brot
v11.07|Das Hähnchen ist noch nicht fertig.|Курица ещё не готова.|Hähnchen|В учебной кухне готовят мясо курицы, а не рыбу.|Ei;Gemüse
v11.13|Ist die Karotte für die Suppe?|Морковь для супа?|Karotte|В учебном рецепте нужен длинный оранжевый овощ.|Zwiebel;Banane
v11.14|Die Zwiebel ist für die Suppe.|Луковица для супа.|Zwiebel|В учебном рецепте режут лук; от него слезятся глаза.|Karotte;Orange
v11.16|Wir brauchen noch Gemüse.|Нам ещё нужны овощи.|Gemüse|В учебном списке объединяют морковь, лук и картофель, а не фрукты.|Obst;Fleisch
v11.17|Das Obst ist für morgen.|Фрукты на завтра.|Obst|В учебном списке объединяют яблоки, бананы и апельсины.|Gemüse;Öl
v11.18|Ich nehme einen Apfel.|Я возьму яблоко.|Apfel|В учебной корзине вы выбираете яблоко, а не цитрус.|Kuchen;Teller
v11.19|Ist die Banane noch gut?|Банан ещё хороший?|Banane|В учебной кухне проверяют длинный жёлтый фрукт.|Orange;Karotte
v11.20|Die Orange ist für den Saft.|Апельсин для сока.|Orange|В учебном рецепте нужен сладкий оранжевый цитрус.|Zwiebel;Karotte
v11.21|Die Zitrone ist für den Tee.|Лимон для чая.|Zitrone|В учебном рецепте нужен кислый жёлтый цитрус.|Orange;Banane
v11.23|Ist schon Salz in der Suppe?|В супе уже есть соль?|Salz|В учебной кухне уточняют, посолили ли суп.|Zucker;Öl
v11.24|Ich möchte keinen Pfeffer.|Я не хочу перца.|Pfeffer|В учебном заказе человек отказывается от острой приправы.|Zucker;Kuchen
v11.25|Bitte ohne Zucker.|Пожалуйста, без сахара.|Zucker|В учебном заказе чай не нужно подслащивать.|Salz;Pfeffer
v11.26|Das Öl ist für das Gemüse.|Масло для овощей.|Öl|В учебной кухне овощи жарят на растительном масле, не на сливочном.|Obst;Ei
v11.27|Der Kuchen ist für alle.|Пирог для всех.|Kuchen|В учебной сцене выпечку разрезают на сладкие куски к чаю.|Käse;Pfeffer
v12.01|Ich möchte nur Wasser.|Я хочу только воду.|Wasser|В учебном заказе нужен самый простой напиток, без молока и вкусовых добавок.|Milch;Bier
v12.02|Ist das Milch für den Kaffee?|Это молоко для кофе?|Milch|В учебной кухне кофе хотят разбавить молоком.|Bier;Wasser
v12.03|Ich trinke Tee ohne Zucker.|Я пью чай без сахара.|Tee|В учебной сцене выбирают горячий напиток из чайных листьев.|Kaffee;Saft
v12.04|Der Kaffee ist für Lena.|Кофе для Лены.|Kaffee|Только учебный заказ: Лена выбрала напиток из обжаренных кофейных зёрен.|Tee;Saft
v12.05|Ich möchte ein Glas Saft.|Я хочу стакан сока.|Saft|В учебном заказе нужен напиток из фруктов, а не вода.|Wasser;Wein
v12.06|Das Bier ist nicht für mich.|Пиво не для меня.|Bier|В учебном заказе перепутали бокал пива и стакан воды.|Brot;Ei
v12.07|Ich möchte keinen Wein.|Я не хочу вина.|Wein|В учебной сцене человек отказывается от виноградного алкогольного напитка.|Tee;Kaffee
v12.08|Ist das Getränk kalt?|Напиток холодный?|Getränk|В учебной сцене уточняют температуру того, что будут пить, а не есть.|Essen;Hähnchen
x:holen|Ich möchte Wasser holen.|Я хочу сходить за водой.|holen|В учебной сцене воды здесь нет: нужно сходить за ней и принести.|trinken;essen
v12.15|Ich frage den Kellner.|Я спрошу официанта.|Kellner|В учебном кафе нужен сотрудник, который обслуживает столики.|Lehrer;Nachbar
v12.20|Der Kaffee ist schon kalt.|Кофе уже холодный.|kalt|В учебной сцене кофе долго стоял и больше не горячий.|warm;heiß
v13.03|Wir kaufen das Gemüse auf dem Markt.|Мы купим овощи на рынке.|Markt|В учебной сцене овощи покупают на открытой площади с торговыми рядами.|Bahnhof;Balkon
v13.04|Ist die Bäckerei schon offen?|Булочная уже открыта?|Bäckerei|В учебной сцене за свежим хлебом идут в магазин пекаря.|Apotheke;Bank
v13.06|Ich frage den Verkäufer nach dem Preis.|Я спрошу продавца о цене.|Verkäufer|В учебном магазине цену товара уточняют у сотрудника торговли.|Fahrer;Lehrer
v13.09|Ein Euro und zehn Cent, bitte.|Один евро и десять центов, пожалуйста.|Cent|В учебном чеке указано € 1,10. Назовите мелкие денежные единицы после целого евро.|Euro;Stunden
v13.10|Ist der Preis richtig?|Цена правильная?|Preis|В учебном чеке сумма за товар не совпадает с ценником.|Verkäufer;Markt
x:stelle|An dieser Stelle fehlt eine Zahl.|В этом месте не хватает числа.|Stelle|В учебной копии нужно указать конкретное место пропуска, не свободную работу.|Schule;Bäckerei
v13.20|Wie viel kann das kosten?|Сколько это может стоить?|kosten|В учебном магазине уточняют цену, а не длительность.|dauern;bleiben
v13.22|Die Bäckerei ist geschlossen.|Булочная закрыта.|geschlossen|В учебной сцене покупателей уже не пускают: рабочее время закончилось.|offen;frei
v14.01|Meine Kleidung ist noch nass.|Моя одежда ещё мокрая.|Kleidung|В учебной сцене после дождя мокрые все надетые вещи вместе.|Tasche;Schule
v14.02|Die Hose ist zu lang.|Брюки слишком длинные.|Hose|В учебной примерке штанины брюк длиннее, чем нужно.|Jacke;Bluse
v14.03|Sind das deine Jeans?|Это твои джинсы?|Jeans|В учебной сцене нашли синие брюки из джинсовой ткани.|Schuhe;Handschuhe
v14.04|Das Hemd ist sauber.|Рубашка чистая.|Hemd|В учебной сцене рубашку с воротником и пуговицами уже постирали.|T-Shirt;Kleid
v14.05|Ich möchte das T-Shirt kaufen.|Я хочу купить футболку.|T-Shirt|В учебном магазине выбрали футболку без воротника и пуговиц.|Hemd;Kleid
v14.06|Der Pullover ist warm.|Свитер тёплый.|Pullover|В учебном магазине нужен вязаный свитер, не куртка.|Mantel;Hut
v14.10|Ich nehme den Mantel mit.|Я возьму пальто с собой.|Mantel|В учебной сцене на холодную улицу берут длинное верхнее пальто.|Pullover;Hut
v14.13|Der Hut ist nicht meiner.|Шляпа не моя.|Hut|В учебной гардеробной нашли головной убор с полями.|Mantel;Schal
v14.15|Welche Farbe hat die Jacke?|Какого цвета куртка?|Farbe|В учебном описании нужно выбрать между красным и синим, не размер.|Größe;Hose
v14.20|Die Jacke ist grün.|Куртка зелёная.|grün|В учебном описании цвет куртки совпадает с травой.|rot;weiß
v14.23|Der Mantel ist grau.|Пальто серое.|grau|В учебном описании цвет пальто между чёрным и белым.|rosa;grün
v14.24|Das T-Shirt ist rosa.|Футболка розовая.|rosa|В учебном описании футболка светлого розового цвета, не красная.|rot;schwarz
v15.03|Wir warten im Park.|Мы ждём в парке.|Park|В учебном маршруте место встречи — зелёная городская зона с дорожками.|Bahnhof;Flughafen
v15.04|Wir fahren zum Bahnhof.|Мы едем на вокзал.|Bahnhof|В учебном маршруте нужно сесть на поезд.|Flughafen;Park
v15.05|Ist das die richtige Haltestelle?|Это нужная остановка?|Haltestelle|В учебном маршруте здесь должен останавливаться городской автобус.|Post;Bank
v15.06|Das Taxi fährt zum Flughafen.|Такси едет в аэропорт.|Flughafen|В учебном маршруте пассажир направляется на самолёт.|Bahnhof;Markt
v15.07|Das Geld ist noch bei der Bank.|Деньги ещё в банке.|Bank|В учебной ситуации речь о финансовом учреждении, не о скамейке.|Post;Apotheke
v15.08|Ist die Post heute offen?|Почта сегодня открыта?|Post|В учебном маршруте нужно отправить бумажное письмо.|Bank;Kirche
v15.13|Wir gehen zur Schule.|Мы идём в школу.|Schule|В учебном маршруте цель — место занятий, не храм и не библиотека.|Kirche;Post
v15.18|Die Kirche ist neben dem Museum.|Церковь рядом с музеем.|Kirche|В учебном плане нужно найти здание для богослужений.|Schule;Bank
v16.03|Die Straßenbahn kommt gleich.|Трамвай скоро приедет.|Straßenbahn|В учебном маршруте выбирают транспорт на рельсах по городским улицам.|U-Bahn;Fahrkarte
v16.04|Wir fahren mit der U-Bahn.|Мы едем на метро.|U-Bahn|В учебном маршруте выбирают подземную городскую железную дорогу.|Straßenbahn;Fahrkarte
x:bahn|Wir fahren mit der Bahn.|Мы едем по железной дороге.|Bahn|В учебном маршруте выбрана железная дорога, а не автотранспорт.|Straßenbahn;Fahrkarte
x:mensch|Er ist ein Mensch, kein Name auf Papier.|Он человек, а не имя на бумаге.|Mensch|В учебной сцене важно говорить о живом человеке, а не только о записи.|Fahrer;Nachbar
`.trim().split('\n');
for(const row of rows){const[k,de,ru,a,c,w]=row.split('|'),key=k.startsWith('x:')?words.find(x=>lemma(x.title)===k.slice(2))?.key:'de.a1.'+k;if(!key)throw Error(k);addPractice('a1',key,de,ru,a,'Уточните смысл ситуации: время, привычка, назначение предмета или цель действия. Используйте знакомое выражение.',{caption:c,wrong:w.split(';')});}

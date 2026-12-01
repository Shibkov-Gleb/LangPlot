import{read,lemma}from'./german-intensive-data.mjs';import{addPractice}from'./german-intensive-authoring.mjs';
const d='content/editorial/de-a1-v4/',words=[...read(d+'vocabulary.json'),...read(d+'supplements.json')];
const rows=`
v05.40|Ich brauche ein paar Kopien.|Мне нужно несколько копий.|ein paar|В учебной сцене нужны две-три копии, а не вся пачка.|alle;halb
v05.41|Ich brauche ein bisschen Wasser.|Мне нужно немного воды.|ein bisschen|Бумага чуть намокла. Говорящий просит лишь небольшое количество воды.|viele;alle
v04.03|Ist das die Schweiz?|Это Швейцария?|Schweiz|На учебной карте отмечен Цюрих. Подпись страны на русской стороне — «Швейцария».|Türkei;USA
v04.04|Lena zeigt Großbritannien.|Лена показывает Великобританию.|Großbritannien|В учебной сцене Лена ищет на карте Великобританию целиком, не только Англию.|England;Spanien
v04.05|Das ist England, nicht ganz Großbritannien.|Это Англия, а не вся Великобритания.|England|На учебной карте выделена лишь Англия.|China;Frankreich
v04.06|Die USA sind hier.|США здесь.|USA|На учебной карте выделены Соединённые Штаты.|Schweiz;Türkei
v04.07|Das Foto ist aus Frankreich.|Фотография из Франции.|Frankreich|В учебном альбоме снимок из Франции, а не из соседних стран.|Spanien;Italien
v04.08|Ist dieses Foto aus Spanien?|Эта фотография из Испании?|Spanien|В учебном альбоме русская подпись указывает на Испанию. Проверьте её.|Italien;China
v04.09|Emre zeigt ein Foto aus Italien.|Эмре показывает фотографию из Италии.|Italien|В учебном разговоре Эмре показывает итальянский снимок.|Russland;Frankreich
v04.11|Hier ist China auf dem Plan.|Китай здесь на карте.|China|На учебной карте нужно показать Китай.|Deutschland;Österreich
x:daneben|Die Türkei ist hier. Daneben ist noch Platz.|Турция здесь. Рядом ещё есть место.|Daneben|Точка уже отмечена. Следующую можно поставить непосредственно рядом.|Hier;Zurück
v04.16|Emre hört Spanisch.|Эмре слышит испанскую речь.|Spanisch|В учебном кафе за соседним столом говорят по-испански.|Französisch;Russisch
v04.17|Artjom spricht Russisch.|Артём говорит по-русски.|Russisch|Назовите родной язык Артёма.|Deutsch;Spanisch
v04.18|Ist Deutsch Ihre Sprache?|Немецкий — Ваш язык?|Sprache|В учебной встрече уточняют средство общения, а не место жительства.|Stadt;Straße
v04.19|Lindenfeld ist eine Stadt.|Линденфельд — город.|Stadt|Восстановите описание Линденфельда: это город, а не маленькое село.|Sprache;Straße
v04.20|Ist das ein Dorf?|Это деревня?|Dorf|В учебном примере изображено маленькое поселение, а не город.|Land;Formular
x:ausländisch|Hier sind viele ausländische Gäste.|Здесь много иностранных гостей.|ausländische|В учебном отеле большинство гостей приехало из других стран.|russische;deutsche
x:klar|Jetzt ist die Frage klar.|Теперь вопрос понятен.|klar|После повторного объяснения Артём понял, что его спрашивают.|schwierig;falsch
v18.04|Wann beginnt der Kurs?|Когда начинается курс?|Kurs|Нужно узнать начало серии учебных занятий.|Stock;Pass
v18.05|Heute ist kein Unterricht.|Сегодня занятий нет.|Unterricht|В учебной сцене школу закрыли, занятия отменены.|Lehrer;Student
v18.08|Ich schreibe in mein Heft.|Я пишу в своей тетради.|Heft|В учебной сцене записи делают в тетради, а не в печатной книге.|Buch;Formular
v18.09|Der Kugelschreiber schreibt nicht.|Шариковая ручка не пишет.|Kugelschreiber|В учебном кабинете закончились чернила в ручке.|Bleistift;Kurs
x:teil|Dieser Teil ist für mich.|Эта часть для меня.|Teil|Лист разделён: заполнять нужно только одну его часть.|Tag;Name
v18.13|Welches Wort verstehst du nicht?|Какое слово ты не понимаешь?|Wort|В учебном разговоре непонятна одна единица в предложении, не весь лист.|Papier;Heft
v18.14|Der Satz ist lang.|Предложение длинное.|Satz|В учебном тексте много слов между заглавной буквой и точкой.|Name;Bleistift
v18.16|Ist meine Antwort richtig?|Мой ответ правильный?|Antwort|В учебной сцене ученик уже ответил и просит проверить результат.|Frage;Straße
v18.17|Diese Übung ist nicht fertig.|Это упражнение не закончено.|Übung|В учебной сцене задание в тетради ещё нужно доделать.|Frage;Antwort
v18.23|Können Sie die Frage wiederholen?|Вы можете повторить вопрос?|wiederholen|Первые слова не были слышны. Попросите произнести тот же вопрос ещё раз.|schreiben;wohnen
x:gespräch|Das Gespräch ist noch nicht fertig.|Разговор ещё не закончен.|Gespräch|Собеседники ещё обсуждают вопрос; они не закончили разговор.|Formular;Papier
x:mitte|Der Stuhl steht in der Mitte.|Стул стоит посередине.|Mitte|В учебной комнате стул равно удалён от стен.|Küche;Straße
v09.05|Wo ist das Badezimmer?|Где ванная комната?|Badezimmer|В учебной квартире нужно найти помещение для душа и умывания.|Schlafzimmer;Wohnzimmer
v09.06|Im Schlafzimmer steht ein Bett.|В спальне стоит кровать.|Schlafzimmer|Опишите комнату для сна в учебном плане.|Badezimmer;Klassenzimmer
v09.07|Wir sitzen im Wohnzimmer.|Мы сидим в гостиной.|Wohnzimmer|В учебной квартире гости общаются на диване в общей комнате.|Schlafzimmer;Badezimmer
v09.08|Ist hier die Toilette?|Туалет здесь?|Toilette|Нужно уточнить дверь в уборную, а не в кухню.|Küche;Wohnung
v09.09|Im Flur sind drei Türen.|В коридоре три двери.|Flur|Опишите проход внутри квартиры, из которого входят в комнаты.|Garten;Stock
v09.12|Das Bild ist an der Wand.|Картина на стене.|Wand|В учебной комнате картину повесили на вертикальную поверхность.|Treppe;Miete
v09.14|Emre wohnt im ersten Stock.|Эмре живёт на втором этаже.|Stock|В немецкой нумерации первый этаж над наземным — erster … .|Garten;Aufzug
v09.16|Wir nehmen den Aufzug.|Мы поедем на лифте.|Aufzug|В учебной сцене тяжёлый чемодан не несут по лестнице: выбирают подъёмную кабину.|Balkon;Schlüssel
v09.17|Die Blumen sind im Garten.|Цветы в саду.|Garten|В учебной сцене растения растут на участке земли у дома.|Aufzug;Stock
v09.20|Wann muss ich die Miete zahlen?|Когда мне нужно платить за аренду?|Miete|В учебной сцене уточняют ежемесячную плату за жильё.|Treppe;Hausnummer
x:hoch|Die Miete ist hoch.|Арендная плата высокая.|hoch|В учебном объявлении жильё обходится дорого. Опишите размер платы.|klein;leer
x:vermieten|Sie möchte das Zimmer vermieten.|Она хочет сдать комнату.|vermieten|В учебной сцене хозяйка предлагает своё жильё другим за плату.|mieten;umziehen
x:vermieter|Ist das Ihr Vermieter?|Это Ваш арендодатель?|Vermieter|Уточните, тот ли это человек, который сдаёт говорящему комнату.|Nachbar;Schüler
x:umziehen|Emre möchte morgen umziehen.|Эмре хочет завтра переехать.|umziehen|В учебной сцене Эмре перевозит вещи в новое жильё.|vermieten;unterschreiben
v10.04|Wir sitzen auf dem Sofa.|Мы сидим на диване.|Sofa|В учебной гостиной сидят вдвоём на одном мягком месте.|Bett;Regal
v10.05|Der Sessel ist für eine Person.|Кресло рассчитано на одного человека.|Sessel|В учебной гостиной это мягкое отдельное сиденье со спинкой и подлокотниками.|Tisch;Schrank
v10.08|Das Heft liegt auf dem Schreibtisch.|Тетрадь лежит на письменном столе.|Schreibtisch|В учебной комнате тетрадь оставили на столе для работы и письма.|Sessel;Schrank
v10.10|Ist das Licht schon an?|Свет уже включён?|Licht|В учебной комнате темно; уточните, включили ли освещение.|Bild;Bett
x:reparieren|Kannst du den Stuhl reparieren?|Ты можешь починить стул?|reparieren|В учебной сцене у стула сломана ножка. Нужна починка.|schreiben;vermieten
v10.12|Ich sehe mein Gesicht im Spiegel.|Я вижу своё лицо в зеркале.|Spiegel|Назовите предмет, в котором отражается лицо.|Herd;Kühlschrank
v10.14|Die Suppe steht auf dem Herd.|Суп стоит на плите.|Herd|В учебной кухне суп нагревается на плите, а не хранится в холоде.|Kühlschrank;Spiegel
v10.15|Meine Hose ist in der Waschmaschine.|Мои брюки в стиральной машине.|Waschmaschine|В учебной сцене одежду стирают в машине.|Küche;Tasse
v10.16|Der Fernseher bleibt aus.|Телевизор остаётся выключенным.|Fernseher|В учебной сцене не хотят включать телепередачу.|Spiegel;Herd
v10.18|Ich trinke Wasser aus dem Glas.|Я пью воду из стакана.|Glas|В учебной сцене воду пьют из стеклянной ёмкости без ручки.|Heft;Bild
x:weiter|Wir lesen weiter.|Мы читаем дальше.|weiter|В учебной сцене чтение продолжают с того же места.|zurück;nicht
v10.21|Die Gabel liegt neben dem Teller.|Вилка лежит рядом с тарелкой.|Gabel|В учебной сервировке рядом с тарелкой лежит прибор с зубцами.|Flasche;Tasse
v10.22|Ich brauche einen Löffel für die Suppe.|Мне нужна ложка для супа.|Löffel|В учебной сцене суп едят жидким; нож не подойдёт.|Kugelschreiber;Schlüssel
v03.01|Hier ist nur eine Person.|Здесь только один человек.|Person|В учебном помещении находится один человек; его пол и возраст неизвестны.|Familie;Mutter
v03.03|Die Frau ist hier, der Mann noch nicht.|Женщина здесь, мужчина ещё нет.|Frau|В учебной сцене пришла взрослая женщина, а взрослый мужчина задерживается.|Mutter;Person
v03.04|Das Kind ist noch klein.|Ребёнок ещё маленький.|Kind|На учебной фотографии маленький ребёнок; не взрослый человек.|Baby;Buch
v03.07|Das ist die Mutter von Emre.|Это мама Эмре.|Mutter|Вспомните родительскую роль женщины на семейной фотографии Эмре.|Schwester;Tochter
v03.08|Artjoms Vater ist nicht in Lindenfeld.|Папа Артёма не в Линденфельде.|Vater|Восстановите рассказ о родителе Артёма, который остался в России.|Nachbar;Sohn
v03.09|Sind das deine Eltern?|Это твои родители?|Eltern|В учебном альбоме вместе изображены мама и папа собеседника.|Kinder;Großeltern
x:sollen|Ich soll Lena anrufen.|Мне велели позвонить Лене.|soll|В учебной ситуации сотрудница попросила передать информацию по телефону. Это чужая просьба.|will;kann
v03.11|Das ist die Tochter von Sofia.|Это дочь Софии.|Tochter|Только учебный пример: показана девочка вместе со своей матерью Софией.|Schwester;Mutter
v03.12|Ist das dein Bruder?|Это твой брат?|Bruder|В учебном альбоме — сын тех же родителей, что у собеседника.|Vater;Onkel
v03.14|Meine Großmutter ist hier.|Моя бабушка здесь.|Großmutter|Только учебный пример: пришла мама вашей мамы.|Schwester;Tante
v03.15|Das ist mein Großvater.|Это мой дедушка.|Großvater|Только учебный пример: показан папа вашего папы.|Onkel;Ehemann
v03.16|Meine Großeltern wohnen dort.|Мои бабушка и дедушка живут там.|Großeltern|В учебной сцене вы говорите о бабушке и дедушке вместе.|Eltern;Kinder
v03.17|Ist das deine Tante?|Это твоя тётя?|Tante|Только учебный пример: на фотографии сестра вашей мамы.|Tochter;Großmutter
v03.19|Das ist ihr Ehemann.|Это её муж.|Ehemann|В учебной семейной схеме мужчина состоит в браке с указанной женщиной.|Bruder;Sohn
v03.20|Ist das seine Ehefrau?|Это его жена?|Ehefrau|В учебной семейной схеме женщина состоит в браке с указанным мужчиной.|Schwester;Tochter
v03.23|Das Mädchen lernt Deutsch.|Девочка учит немецкий.|Mädchen|В учебной сцене учится ребёнок женского пола.|Kind;Buch
v22.01|Das Zimmer ist groß.|Комната большая.|groß|В учебном объявлении показана просторная комната, а не тесная.|klein;kurz
v22.03|Die Frau ist groß gewachsen.|Женщина высокого роста.|groß gewachsen|В учебном описании говорится именно о высоком росте взрослого человека.|klein gewachsen;alt
v22.05|Die Straße ist lang.|Улица длинная.|lang|В учебном плане улица тянется далеко, от одного края до другого.|kurz;klein
v22.06|Mein Name ist kurz.|Моё имя короткое.|kurz|Только учебный пример: имя состоит из трёх букв, а не из десяти.|lang;groß
v22.07|Das ist ein junger Mann.|Это молодой мужчина.|junger|В учебном описании мужчина ещё не старый.|alter;kleiner
v22.09|Das Bild ist schön.|Картина красивая.|schön|В учебной сцене говорящему нравится внешний вид картины.|schlecht;traurig
x:ruhig|Wir bleiben ruhig.|Мы сохраняем спокойствие.|ruhig|В учебной сцене друзья не паникуют и не повышают голос.|wütend;ängstlich
v22.14|Ich bin wütend, nicht traurig.|Я злюсь, а не грущу.|wütend|В учебной сцене человек сердится из-за обмана; это не печаль.|glücklich;nett
v25.03|Was machen wir jetzt?|Что мы сейчас делаем?|machen|Нужно обсудить следующее действие группы в целом, не место жительства.|wohnen;heißen
v25.11|Kann ich mit Sofia sprechen?|Можно мне поговорить с Софией?|sprechen|В учебном звонке вы просите разговора с сотрудницей.|sehen;wohnen
v25.12|Kannst du mir den Namen sagen?|Ты можешь сказать мне имя?|sagen|В учебной сцене нужно устно сообщить конкретное имя.|sehen;wohnen
x:einfach|Die Frage ist einfach.|Вопрос простой.|einfach|После объяснения учебный вопрос не вызывает затруднений.|schwierig;wütend
v25.13|Darf ich etwas fragen?|Можно задать вопрос?|fragen|В учебной сцене вы хотите сами получить информацию.|antworten;wohnen
v25.17|Was denkst du darüber?|Что ты об этом думаешь?|denkst|В учебном разговоре нужно мнение собеседника, а не его имя.|heißt;wohnst
v25.18|Was wollen wir jetzt machen?|Что мы теперь хотим делать?|wollen|В учебной сцене группа обсуждает своё желание, а не приказ.|müssen;dürfen
v25.21|Ich muss heute hier bleiben.|Я должен сегодня здесь остаться.|muss|Только учебный пример: остаться необходимо, свободного выбора сейчас нет.|möchte;kann
v25.22|Darf ich das Buch nehmen?|Мне можно взять книгу?|Darf|В учебной сцене вы спрашиваете разрешение взять чужую вещь.|Muss;Will
v25.23|Wir brauchen eine Kopie.|Нам нужна копия.|brauchen|В учебной сцене без второго экземпляра нельзя продолжить работу.|wohnen;heißen
v25.27|Ich kann meinen Schlüssel nicht finden.|Я не могу найти свой ключ.|finden|В учебной сцене ключ ищут, но пока не обнаружили.|benutzen;unterschreiben
v25.30|Darf ich dein Telefon benutzen?|Можно воспользоваться твоим телефоном?|benutzen|В учебной сцене собственного телефона нет. Попросите воспользоваться чужим.|finden;wohnen
`.trim().split('\n');
for(const row of rows){const[k,de,ru,answer,caption,w]=row.split('|'),key=k.startsWith('x:')?words.find(x=>lemma(x.title)===k.slice(2))?.key:'de.a1.'+k;if(!key)throw Error(k);addPractice('a1',key,de,ru,answer,'Вспомните роль человека, назначение предмета или смысл действия в этой ситуации.',{caption,wrong:w.split(';')});}

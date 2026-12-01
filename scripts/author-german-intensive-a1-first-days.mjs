import{read,write,lemma}from'./german-intensive-data.mjs';import{addDialogue,addPractice as save,addWords}from'./german-intensive-authoring.mjs';
const root='content/editorial/de-a1-v4/',extra=read(root+'supplements.json').filter(w=>w.key!=='de.a1.x5.zahlen');write(root+'supplements.json',extra);addWords('a1',5,[['die Zahl, -en','число; цифра в записи']]);
const supplements=read(root+'supplements.json');for(const w of supplements){if(lemma(w.title)==='plan')w.title='der Plan, Pläne';if(lemma(w.title)==='raum')w.title='der Raum, Räume';if(lemma(w.title)==='auskunft')w.title='die Auskunft, Auskünfte';}write(root+'supplements.json',supplements);
const words=[...read(root+'vocabulary.json'),...supplements],key=s=>s.startsWith('x:')?words.find(w=>lemma(w.title)===s.slice(2))?.key:'de.a1.'+s;
function p(k,de,ru,a,caption,wrong,hint='Прочитайте ситуацию и вспомните, какое знакомое выражение передаёт нужный смысл.'){const id=key(k);if(!id)throw Error('Missing lexical key '+k);save('a1',id,de,ru,a,hint,{caption,wrong});}
addDialogue('a1',5,[['sofia','Artjom ist der Vorname. Voronov ist der Familienname.','Артём — имя. Воронов — фамилия.'],['artjom','Mein Familienname ist Voronov. Der Vorname ist Artjom.','Моя фамилия — Воронов. Имя — Артём.'],['sofia','Die Hausnummer ist nicht die Postleitzahl.','Номер дома — не почтовый индекс.'],['artjom','Und meine Telefonnummer ist hier. Nicht die Nummer der Schule.','А мой номер телефона здесь. Не номер школы.']]);
// A separate receipt, not a replacement for the numbered school card (story evidence).
write(root+'documents.json',{'7':[{text:'Bitte das Formular ausfüllen. Nur für die Karte unterschreiben. Nicht für eine Reise.',translation:'Пожалуйста, заполните анкету. Подпишите только получение карточки. Не согласие на поездку.',caption:'Инструкция на бланке получения карточки'}]});
const rows=`
v01.04|Guten Abend, Herr Voronov.|Добрый вечер, господин Воронов.|Guten Abend|На часах 19:00. Поздоровайтесь с Артёмом.|Guten Morgen;Auf Wiedersehen
v01.05|Gute Nacht, Lena.|Спокойной ночи, Лена.|Gute Nacht|Лена собирается спать. Попрощайтесь до утра.|Guten Tag;Willkommen
v01.07|Tschüs, Lena. Bis morgen.|Пока, Лена. До завтра.|Tschüs|Закончите дружеский разговор с Леной, увидитесь завтра.|Hallo;Willkommen
v01.10|Vielen Dank, Lena.|Большое спасибо, Лена.|Vielen Dank|Лена помогла донести тяжёлую сумку. Сердечно поблагодарите её.|Guten Abend;Gute Nacht
v01.11|Bitte schön, Artjom.|Пожалуйста, Артём.|Bitte schön|Артём уже поблагодарил за помощь. Ответьте на его благодарность.|Entschuldigung;Willkommen
v01.17|Willkommen, Herr Voronov.|Добро пожаловать, господин Воронов.|Willkommen|Сотрудница встречает нового жильца у двери.|Auf Wiedersehen;Gute Nacht
v01.16|Okay, Lena. Bis morgen.|Хорошо, Лена. До завтра.|Okay|Согласитесь с предложенным временем встречи, затем попрощайтесь.|Nein;Entschuldigung
v01.18|Natürlich, bitte.|Конечно, пожалуйста.|Natürlich|Лена спрашивает, можно ли задать вопрос. Охотно разрешите.|Nein;Tschüs
v01.19|Lena, wie geht es dir?|Лена, как у тебя дела?|wie geht es dir|Переведите разговор с вещей на самочувствие Лены.|bis morgen;auf Wiedersehen
v01.20|Lena, mir geht es gut, danke.|Лена, у меня всё хорошо, спасибо.|mir geht es gut, danke|Лена спросила о вашем самочувствии. Сообщите, что всё в порядке.|gute Nacht;wie geht es dir
v01.21|Freut mich, Lena.|Приятно познакомиться, Лена.|Freut mich|Лена назвала своё имя. Ответьте на знакомство.|Gute Nacht;Entschuldigung
v01.22|Gut. Bis morgen, Lena.|Хорошо. До завтра, Лена.|Bis morgen|Следующая встреча назначена на следующий день. Попрощайтесь до неё.|Guten Morgen;Willkommen
x:gleich|Lena ist gleich wieder da.|Лена сейчас вернётся.|gleich|Лена только занесла хлеб внутрь; долго ждать не придётся.|noch;bis
x:noch|Lena ist noch hier.|Лена ещё здесь.|noch|Лена не ушла: она по-прежнему стоит у двери.|nein;bis
x:bis|Bis später, Lena.|До скорого, Лена.|Bis|Вы снова увидитесь позже в тот же день. Закончите прощание.|Vielen;Guten
x:plan|Ist das der Plan?|Это план?|Plan|Уточните, тот ли это лист со схемой школы.|Name;Tag
g17.1|Du bist morgen hier, Lena.|Ты завтра будешь здесь, Лена.|bist|Лена подтвердила завтрашнюю встречу. Артём обращается к ней на «ты».|bin;sind
g18.1|Bist du Lena?|Ты Лена?|Bist|У двери другая девушка. Вежливо уточните, Лена ли это.|Bin;Sind
v02.01|Ist der Name richtig?|Имя указано правильно?|Name|Сотрудница проверяет, верно ли записано Artjom Voronov.|Plan;Tag
v02.02|Artjom ist der Vorname.|Артём — имя.|Vorname|Выберите поле, куда следует вписать Artjom, без фамилии.|Familienname;Geburtsort
v02.03|Voronov ist der Familienname.|Воронов — фамилия.|Familienname|Выберите поле для Voronov, без имени.|Vorname;Geburtsort
v02.04|Die Adresse ist hier.|Адрес здесь.|Adresse|Покажите запись с городом, улицей и номером дома для доставки.|Telefonnummer;Unterschrift
v02.05|Hier steht die Straße.|Здесь указана улица.|Straße|София указывает на Schulstraße. Как называется это поле?|Hausnummer;Telefonnummer
v02.06|Hier steht die Hausnummer.|Здесь указан номер дома.|Hausnummer|Рядом с названием улицы написано 7: номер на входной двери.|Postleitzahl;Telefonnummer
v02.07|Die Postleitzahl ist nicht die Telefonnummer.|Почтовый индекс — не номер телефона.|Postleitzahl|В поле с пятью цифрами для почты ошибочно внесли номер для звонков.|Unterschrift;Straße
v02.08|Ist das Ihre Telefonnummer?|Это Ваш номер телефона?|Telefonnummer|София уточняет, куда звонить именно Артёму.|Postleitzahl;Hausnummer
x:einmal|Bitte noch einmal.|Пожалуйста, ещё раз.|einmal|Имя было плохо слышно. Попросите повторить.|bis;gleich
x:heißen|Wie heißen Sie, bitte?|Как Вас зовут, пожалуйста?|heißen|Нужно узнать имя человека при вежливом обращении на «Вы».|ist;bin
x:zahl|Hier steht eine Zahl.|Здесь написано число.|Zahl|На экране только «14»: это не улица и не имя.|Straße;Unterschrift
g19.1|Wie ist der Name?|Какое имя?|Wie|Спросите имя, а не указывайте на человека.|Sie;Ich
v02.09|Hat Artjom eine E-Mail-Adresse?|У Артёма есть адрес электронной почты?|E-Mail-Adresse|Уточните, можно ли отправить Артёму электронное письмо.|Hausnummer;Postleitzahl
v02.10|Ist das Alter richtig?|Возраст указан правильно?|Alter|В черновике написано 20, а Артёму 19. Проверьте эту графу.|Land;Formular
v02.11|Im Mai ist der Geburtstag.|День рождения в мае.|Geburtstag|Артём подтвердил месяц своего ежегодного праздника.|Geburtsort;Familienname
v02.12|Das Geburtsdatum steht hier.|Дата рождения указана здесь.|Geburtsdatum|Покажите полную запись: день, месяц и год появления на свет.|Land;Alter
v02.13|Moskau ist der Geburtsort.|Москва — место рождения.|Geburtsort|София спрашивает, в каком городе родился Артём.|Familienname;Vorname
v02.14|Russland ist ein Land.|Россия — страна.|Land|Нужно отличить государство от города Москвы.|Geburtsdatum;Formular
v02.15|Die Nationalität steht im Pass.|Национальность указана в паспорте.|Nationalität|Выберите название графы с ответом russisch, а не Moskau.|Hausnummer;Telefonnummer
v02.16|Ist das Ihr Formular?|Это Ваша анкета?|Formular|Перед вами лист с графами для личных данных.|Pass;Geburtsort
v02.17|Ist das Ihre Unterschrift?|Это Ваша подпись?|Unterschrift|Сотрудница проверяет собственноручное подтверждение внизу бланка.|Postleitzahl;Straße
v02.18|Ist Ihr Pass hier?|Ваш паспорт здесь?|Pass|Прежде чем уйти, проверьте документ, удостоверяющий личность.|Geburtsort;Name
v02.19|Anna ist verheiratet.|Анна замужем.|verheiratet|В учебном образце у Анны указан супруг. Выберите её семейное положение.|ledig;richtig
v02.20|Ich bin ledig.|Я не состою в браке.|ledig|В учебной анкете нужно указать, что брака нет.|verheiratet;richtig
x:ausfüllen|Bitte das Formular ausfüllen.|Пожалуйста, заполните анкету.|ausfüllen|На бланке пустые графы. Инструкция просит внести данные.|unterschreiben;heißen
x:unterschreiben|Hier bitte unterschreiben.|Здесь, пожалуйста, подпишите.|unterschreiben|Данные уже внесены. Осталось поставить подпись за получение карточки.|ausfüllen;heißen
x:beispiel|Das ist nur ein Beispiel.|Это только пример.|Beispiel|Анна — не Артём. Её заполненный бланк показывают как образец.|Land;Alter
g02.2|Hat Artjom eine Telefonnummer?|У Артёма есть номер телефона?|Hat|Спросите о наличии номера: Артём — один человек, он.|Ist;Haben
g01.1|Lena lernt Deutsch.|Лена учит немецкий.|lernt|В учебной ситуации подставьте форму для одного человека: Лены.|lerne;lernen
v28.01|Ich bin nicht Emre.|Я не Эмре.|Ich|Артёма перепутали с Эмре. Он говорит о себе.|Er;Wir
v28.02|Du bist Emre.|Ты Эмре.|Du|Артём обращается к Эмре на «ты».|Ich;Wir
v28.03|Emre ist hier. Er kocht gern.|Эмре здесь. Он любит готовить.|Er|Вторая фраза продолжает рассказ об Эмре, не о Лене.|Sie;Wir
v28.04|Lena ist hier. Sie kommt zum Essen.|Лена здесь. Она приходит поесть.|Sie|Вторая фраза продолжает рассказ о Лене.|Er;Wir
v28.05|Das Buch ist hier. Es ist für uns.|Книга здесь. Она для нас.|Es|Замените das Buch немецким местоимением, сохранив его род.|Er;Sie
v28.06|Emre und ich: Wir sind hier.|Эмре и я: мы здесь.|Wir|Артём говорит о себе вместе с Эмре.|Ihr;Er
v28.07|Lena und Emre, ihr seid hier.|Лена и Эмре, вы здесь.|ihr|Артём обращается сразу к двум друзьям на «вы».|wir;ich
v28.10|Das ist mein Name.|Это моё имя.|mein|Артём показывает собственное имя на карточке.|dein;unser
v28.11|Emre, ist das dein Buch?|Эмре, это твоя книга?|dein|Артём спрашивает Эмре о вещи, которая может принадлежать Эмре.|mein;unser
v28.12|Emre ist hier. Sein Buch ist neu.|Эмре здесь. Его книга новая.|Sein|Продолжите рассказ о книге Эмре, не Лены.|Mein;Unser
v28.14|Das ist unser Buch für den Kurs.|Это наша книга для курса.|unser|Лена говорит от лица всей группы об общей книге.|mein;sein
g16.2|Emre und Lena sind hier. Sie lernen Deutsch.|Эмре и Лена здесь. Они учат немецкий.|Sie|Во второй фразе говорится о двух друзьях вместе.|Er;Es
g15.1|Emre, ist das deine Karte?|Эмре, это твоя карточка?|deine|Артём спрашивает о карточке Эмре; существительное женского рода.|dein;meine
g15.2|Wir haben unseren Pass.|У нас есть наш паспорт.|unseren|В учебной фразе объект мужского рода после haben стоит в винительном падеже.|unser;unsere
v28.15|Ich habe dieses Formular.|У меня эта анкета.|dieses|Артём указывает именно на лежащий перед ним бланк, среднего рода.|dieser;diese
v28.16|Wer ist für die Karte zuständig?|Кто отвечает за карточку?|Wer|Вы хотите узнать человека, к которому обращаться.|Wann;Wohin
v28.17|Was ist hier richtig?|Что здесь правильно?|Was|Вы уточняете содержание записи, а не имя сотрудника.|Wer;Wohin
v28.18|Wo ist Sofia?|Где София?|Wo|Нужно узнать текущее местонахождение сотрудницы.|Wohin;Woher
v28.19|Wohin? Nicht woher.|Куда? Не откуда.|Wohin|В учебном разговоре собеседник объясняет, откуда приехал. Вам нужно узнать направление дальше.|Wo;Wann
v28.20|Woher ist das Formular?|Откуда эта анкета?|Woher|Нужно узнать источник документа, а не куда его отнесут.|Wohin;Wann
v28.21|Wann ist Sofia hier?|Когда София будет здесь?|Wann|Нужно узнать время встречи с Софией.|Wer;Wohin
v28.22|Warum ist der Name nicht richtig?|Почему имя указано неправильно?|Warum|Попросите объяснить причину ошибки, а не назвать дату.|Wann;Woher
v28.23|Wie heißt die Firma?|Как называется фирма?|Wie|Спросите название организации.|Wann;Wohin
v28.24|Welches Formular ist das?|Какая это анкета?|Welches|Нужно выбрать один бланк из нескольких; Formular среднего рода.|Welcher;Welche
v28.25|Ich bin nicht Sofia.|Я не София.|nicht|Артёма перепутали с сотрудницей. Отрицайте личность, не наличие вещи.|kein;keine
v28.26|Ich habe kein Formular.|У меня нет анкеты.|kein|В учебной ситуации человек сообщает об отсутствии бланка среднего рода.|nicht;keine
v28.27|Hier wartet jemand.|Здесь кто-то ждёт.|jemand|Человек ждёт за дверью, но вы ещё не знаете кто.|nichts;kein
g11.1|Der Name ist richtig.|Имя указано правильно.|Der|Выберите определённый артикль подлежащего Name, мужского рода.|Die;Das
g11.2|Das ist ein Pass.|Это паспорт.|ein|После sein называем предмет мужского рода в именительном падеже.|einen;eine
v28.28|Ist etwas in der Tasche?|В сумке что-нибудь есть?|etwas|Сумка закрыта. Вы спрашиваете, есть ли внутри хоть что-то.|jemand;nichts
v28.29|In der Tasche ist nichts.|В сумке ничего нет.|nichts|В учебной ситуации сумку открыли: она совершенно пуста.|etwas;jemand
`.trim().split('\n');
for(const row of rows){const[k,de,ru,a,c,w]=row.split('|');p(k,de,ru,a,c,w.split(';'));}

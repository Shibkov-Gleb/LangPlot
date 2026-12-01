import{read,write,lemma}from'./german-intensive-data.mjs';import{addWords}from'./german-intensive-authoring.mjs';
// Genuine lexical entries for the existing scenes. These allocations are not lessons by themselves:
// the compiler still requires narrative exposure and a separately authored bilingual exercise.
const rows=`
1|abwesend=отсутствующий;anwesend=присутствующий;die Abbildung=изображение; иллюстрация
2|das Abitur=выпускной экзамен, дающий право поступать в вуз;das Diplom=диплом; свидетельство о квалификации
3|abschreiben=списывать; переписывать;anerkennen=признавать действительным; признавать заслуги;die Lehre=профессиональное обучение; учение
4|lächeln=улыбаться;die Laune=настроение;peinlich=неловкий; вызывающий смущение
5|begeistert=восхищённый; воодушевлённый;enttäuschen=разочаровывать;optimistisch=оптимистичный
6|das Heimweh=тоска по дому;die Geduld=терпение
7|heiraten=вступать в брак;der Kuss=поцелуй
8|der Konflikt=конфликт;die Rücksicht=внимание к интересам и состоянию других
9|begegnen=встречать кого-либо;duzen=обращаться на «ты»
10|der Familienstand=семейное положение;der Angehörige=родственник; близкий человек
11|die Anrede=форма обращения;die Botschaft=посольство; сообщение по контексту
12|der Hof=двор;das Gebäude=здание
13|einrichten=обставлять; организовывать;anschaffen=приобретать для пользования;die Garderobe=гардероб; место для верхней одежды
14|bedienen=управлять прибором; обслуживать;die Bedienungsanleitung=инструкция по эксплуатации
15|der Hammer=молоток;die Zange=клещи; плоскогубцы
16|die Flüssigkeit=жидкость;feucht=влажный
17|der Mangel=недостаток; дефицит;das Nahrungsmittel=продукт питания
18|der Essig=уксус;die Frucht=плод; фрукт
19|abnehmen=худеть; уменьшаться;das Maß=мера; размер
20|die Pflaume=слива;die Aprikose=абрикос
21|die Creme=крем; густая кремовая масса;die Ernte=урожай
22|der Schmutz=грязь;der Fleck=пятно
23|die Gewohnheit=привычка;die Ausrede=отговорка
24|die Kanne=кувшин; чайник для подачи напитка;das Buffet=буфет; шведский стол
25|der Service=обслуживание;der Betrag=сумма денег
26|die Mehrwertsteuer=налог на добавленную стоимость;extra=отдельно; дополнительно
27|elegant=элегантный;der Knopf=пуговица; кнопка по контексту
28|locker=свободный; неплотно закреплённый;breit=широкий
29|gemütlich=уютный;auffallen=бросаться в глаза; привлекать внимание
30|die Ware=товар;der Katalog=каталог
31|fällig=подлежащий оплате или исполнению в установленный срок;der Gutschein=подарочный или скидочный купон
32|entgegenkommen=идти навстречу; уступать;die Forderung=требование
33|jährlich=ежегодный; ежегодно;pauschal=без детализации; общей суммой
34|sparsam=экономный;der Zuschlag=доплата; надбавка
35|die Mahnung=напоминание об оплате;die Bankleitzahl=банковский идентификационный код
36|einzahlen=вносить деньги на счёт;die Geldbörse=кошелёк
37|die Einbahnstraße=улица с односторонним движением;die Einfahrt=въезд
38|die Durchsage=объявление по громкой связи;die Ausfahrt=выезд
39|sachlich=деловой; основанный на фактах;der Fluchtweg=путь эвакуации
40|die Distanz=расстояние; дистанция;barrierefrei=доступный без физических препятствий
41|die Eisenbahn=железная дорога;die Umleitung=объезд; изменение маршрута
42|der Automat=автоматическое торговое или обслуживающее устройство;der Aushang=объявление, вывешенное для общего прочтения
43|überqueren=пересекать; переходить через;drüben=на другой стороне
44|das Kennzeichen=регистрационный номер; отличительный признак;die Kurve=поворот; изгиб
45|das Motorrad=мотоцикл;hupen=подавать звуковой сигнал
46|die Garage=гараж;das Kraftfahrzeug=механическое транспортное средство
47|die Region=регион;die Saison=сезон
48|der Zoll=таможня; таможенная пошлина;der Export=экспорт
49|der Hafen=порт;das Ufer=берег
50|die Hütte=хижина;die Rundfahrt=круговая экскурсионная поездка
51|die Cafeteria=кафетерий;der Dienst=служба; дежурство
52|die Halbpension=проживание с завтраком и одним другим приёмом пищи;die Broschüre=брошюра
53|der Reiseabbruch=досрочное прекращение поездки;vorübergehend=временный; на некоторое время
54|der Muskel=мышца;die Brust=грудь
55|schwitzen=потеть;spüren=ощущать
56|die Klinik=клиника;die Therapie=терапия; лечение
57|das Pflaster=пластырь;die Sprechstunde=приёмные часы врача
58|die Versichertenkarte=карточка застрахованного;die Infektion=инфекция
59|pflegen=ухаживать; заботиться;entspannend=расслабляющий
60|die Vertretung=представительство; замена отсутствующего;die Vertrauensperson=доверенное лицо
61|das Institut=институт; исследовательское учреждение;der Professor=профессор
62|die Wissenschaft=наука;erfinden=изобретать
63|erforderlich=необходимый;die Erfindung=изобретение
64|das Lexikon=энциклопедический словарь;die Nachhilfe=дополнительные занятия для помощи в учёбе
65|die Grafik=графическое изображение; диаграмма;das Symbol=символ
66|beschränken=ограничивать;die Anleitung=инструкция; руководство
67|die Gewerkschaft=профсоюз;der Meister=мастер; специалист высокой квалификации
68|die Aushilfe=временный помощник; работник на подмену;der Dienstplan=график дежурств или смен
69|verhandeln=вести переговоры;der Bescheid=официальный ответ; решение ведомства
70|die Bedenkzeit=время на обдумывание;der Betriebsrat=совет работников предприятия
71|streiken=бастовать;die Anforderung=требование к работе или результату
72|die Fortbildung=повышение квалификации;der Nachwuchs=новое поколение; молодые специалисты
73|entlassen=увольнять; отпускать после лечения;die Belegschaft=коллектив работников предприятия
74|die Konferenz=конференция;das Forum=форум; площадка обсуждения
75|parallel=параллельный; одновременно;voraussichtlich=предположительно; по предварительному расчёту
76|der Entwurf=черновой вариант; проект;die Rückfrage=уточняющий вопрос
77|die Galerie=галерея;die Kunst=искусство
78|das Orchester=оркестр;die Flöte=флейта
79|gründen=основывать;die Stiftung=фонд; учреждение, действующее за счёт выделенных средств
80|populär=популярный;überreden=уговаривать
81|die Fantasie=воображение;das Märchen=сказка
82|die Oper=опера;der Ausdruck=выражение; способ передачи мысли
83|historisch=исторический;die Unterstützung=поддержка
84|die Verlängerung=продление;der Streit=спор; ссора
85|das Vorbild=пример для подражания;die Leistung=достижение; выполненная работа
86|springen=прыгать;bewerten=оценивать
87|das Gebirge=горный массив;die Höhe=высота
88|steil=крутой; отвесный;hageln=идти о граде
89|das Eis=лёд;der Himmel=небо
90|künstlich=искусственный;das Kraftwerk=электростанция
91|die Industrie=промышленность;der Import=импорт
92|der Staub=пыль;heizen=отапливать
93|konsumieren=потреблять;der Ersatz=замена
94|der Zoo=зоопарк;der Flohmarkt=блошиный рынок
95|der Bauer=фермер;der Stall=хлев; стойло
96|die Erde=земля; почва;blühen=цвести
97|der Monitor=монитор;die Festplatte=жёсткий диск
98|das Programm=программа;elektrisch=электрический
99|die Störung=неисправность; нарушение работы;das Signal=сигнал
100|die Fehlermeldung=сообщение об ошибке;die Version=версия
101|die Kommunikation=общение; связь;das Netzwerk=сеть взаимодействующих людей или устройств
102|das Opfer=жертва;der Täter=человек, совершивший противоправное действие
103|der Nutzer=пользователь;der Zugriff=доступ к данным или системе
104|die Medien=средства массовой информации;die Übersicht=обзор; сводное представление
105|die Recherche=поиск и проверка сведений;der Verdacht=подозрение
106|die Reportage=репортаж;die Annonce=объявление в издании
107|die Mehrheit=большинство;die Minderheit=меньшинство
108|die Genehmigung=официальное разрешение;der Kandidat=кандидат
109|das Asyl=убежище;die Integration=интеграция; включение в общество
110|der Mut=смелость;das Gewissen=совесть
111|tolerant=терпимый к отличиям и иным взглядам;sozial=социальный; связанный с заботой о других
112|beliebt=пользующийся симпатией;bescheiden=скромный
113|übertreiben=преувеличивать;schimpfen=браниться; ругать
114|der Dialekt=диалект;die Aussprache=произношение
115|der Vorwurf=упрёк; обвинение;der Gegensatz=противоположность; контраст
116|der Gegenbeweis=доказательство обратного;belegen=подтверждать факт свидетельствами
117|die Macht=власть;die Vorlage=предложенный для рассмотрения документ; образец
118|die Zustimmung=согласие;die Vereinbarung=договорённость
119|die Ablehnung=отказ; отклонение предложения;der Standpunkt=точка зрения
120|der Grenzwert=предельно допустимое значение;die Wartezeit=время ожидания
121|schalten=переключать;die Skala=шкала
122|das Protokoll=протокол; запись хода события;die Stellungnahme=изложение собственной позиции по вопросу
123|der Sinn=смысл;die Rücksichtnahme=учёт интересов и состояния других
124|der Einwand=возражение;der Rücktritt=добровольный уход с должности
125|der Durchschnitt=среднее значение;die Statistik=статистика
126|eingreifen=вмешиваться;der Druck=давление
127|der Zusammenhang=связь между событиями;der Zufall=случайность
128|die Verzögerung=задержка;das Hindernis=препятствие
129|nachgeben=уступать;festhalten=удерживать; фиксировать в записи
130|der Ersatzschlüssel=запасной ключ;die Unterbrechung=прерывание; пауза
131|die Zusage=подтверждённое согласие; обещание участия;die Absage=отказ от участия; отмена
132|die Aufsicht=надзор; наблюдение;die Abstimmung=голосование; согласование действий
133|die Rufnummer=телефонный номер;die Meldestelle=пункт приёма сообщений или регистрации
134|der Ansprechpartner=человек, к которому обращаются по определённому вопросу;die Erreichbarkeit=возможность связаться с человеком
135|die Belastung=нагрузка;die Nebenwirkung=побочное действие
136|die Verpflichtung=обязанность; принятое на себя обязательство;der Nachweis=документальное подтверждение
137|der Sprecher=представитель, выступающий от имени других;die Vollmacht=полномочие действовать от чужого имени
138|der Vertreter=представитель;die Einverständniserklärung=заявление о согласии
139|der Widerstand=сопротивление;die Absicherung=обеспечение защиты или надёжности
140|das Wahlrecht=право голоса; право избирать;der Wahlzettel=бюллетень для голосования
141|die Gleichheit=равенство;die Berechtigung=право на определённое действие;der Anteil=доля;der Entschluss=принятое решение; решимость
142|die Verhandlung=переговоры; судебное разбирательство;vermitteln=посредничать; помогать достичь договорённости;notfalls=в случае необходимости;rechtlich=с правовой точки зрения
143|der Richter=судья;der Anwalt=адвокат;die Akte=дело; папка официальных документов;das Verfahren=процедура; производство по делу
144|empfangen=принимать сигнал или посетителя;begrüßen=приветствовать;beachten=принимать во внимание; соблюдать;erstellen=составлять; создавать документ
145|befreien=освобождать;fördern=поддерживать развитие;protestieren=протестовать;das Gremium=коллегиальный орган
146|die Übertragung=передача; трансляция;die Befugnis=предоставленное право действовать;die Leitung=руководство; линия связи;die Kontrollstelle=орган или пункт проверки
147|die Urkunde=официальное свидетельство;der Staatsanwalt=прокурор;der Fragebogen=опросный лист;beschließen=принимать решение
148|der Notausgang=аварийный выход;die Flucht=бегство;der Riegel=засов;die Schiene=рельс; направляющая
149|schießen=стрелять;der Schuss=выстрел;tödlich=смертельный;zulassen=допускать; разрешать
150|die Tat=поступок; преступное действие;der Schreck=испуг;der Eindruck=впечатление;der Auslöser=то, что запускает событие
151|die Benachrichtigung=уведомление;die Ankündigung=предварительное объявление;die Befragung=опрос;der Befund=зафиксированный результат обследования
152|die Abweichung=отклонение;der Maßstab=масштаб; критерий оценки;der Abgleich=сверка;klemmen=заедать; заклинивать
153|die Gegenprobe=независимая повторная проверка;die Kennzeichnung=маркировка;die Abdeckung=защитное покрытие;das Merkmal=признак
154|zulässig=допустимый по установленным правилам;die Bindung=связь; обязательная привязка;die Funktion=функция;die Datenbank=база данных
155|der Handgriff=приём работы руками;die Reserve=резерв;ausgleichen=уравновешивать; компенсировать;die Sicherung=предохранитель; защита
156|übertragen=передавать; переносить;abgleichen=сверять;weitergeben=передавать дальше;festlegen=устанавливать; закреплять решением
157|der Anker=якорь; закрепляющая опора;die Befestigung=крепление;die Steckverbindung=штекерное соединение;der Ausgangswert=исходное значение
158|der Irrtum=ошибочное представление;übersehen=не заметить;zurechtkommen=справляться с обстоятельствами;der Richtwert=ориентировочное значение
159|vorsorgen=заранее позаботиться о возможных трудностях;der Vorbehalt=оговорка; условие, ограничивающее согласие;schwach=слабый;die Vorsicht=осторожность
160|verbindlich=обязательный к исполнению;der Ausweg=выход из трудного положения;der Folgeschaden=последующий ущерб;die Wiederholung=повторение
161|die Freiwilligkeit=добровольность;die Gegenleistung=ответная услуга; встречное обязательство;die Bedenken=сомнения; опасения;vollständig=полный; целиком
162|das Verzeichnis=перечень; указатель;der Nachtrag=дополнение к уже составленной записи;glaubwürdig=заслуживающий доверия;die Auslassung=пропуск части текста
163|der Vorgang=процесс; рассматриваемое действие;entlasten=снимать нагрузку; опровергать обвинение;beanspruchen=требовать для себя; занимать ресурс;der Abbruch=досрочное прекращение
164|der Durchgang=проход;die Schwelle=порог;die Markierung=отметка;die Verbindungstür=дверь между помещениями
165|die Absprache=согласованная договорённость;der Rückweg=обратный путь;der Bestandteil=составная часть;der Vorrat=запас
166|die Maßnahme=мера; действие для достижения цели;die Abfolge=порядок следования;die Einheit=единица; целое;die Beteiligung=участие
167|die Anschrift=почтовый адрес;der Nachsendeauftrag=заявление о пересылке почты на новый адрес;dauerhaft=постоянный; надолго;der Wohnort=место жительства
168|der Abschied=прощание;verabschieden=прощаться; принимать документ по контексту;loslassen=отпускать;aufbrechen=отправляться в путь
169|die Überprüfung=проверка;die Ergänzung=дополнение;der Stand=текущее состояние;die Gültigkeit=срок или условие действия
170|die Fortsetzung=продолжение;der Ausblick=взгляд на дальнейшее; перспектива;dazugehören=принадлежать к группе; быть своим;ungewiss=неопределённый; неясный
`.trim().split('\n');
const all=['a1','a2','b1'].flatMap(l=>{const p='content/editorial/de-'+l+'-v4/';const rows=read(p+'vocabulary.json');try{rows.push(...read(p+'supplements.json'));}catch(e){if(e.code!=='ENOENT')throw e;}return rows;});
const allocations=[];
for(const row of rows){const[n,raw]=row.split('|');const pairs=raw.split(';').reduce((out,p)=>{if(p.includes('=')){const[title,...meaning]=p.split('=');out.push([title,meaning.join('=')]);}else out.at(-1)[1]+=';'+p;return out;},[]);
 for(const[title,meaning]of pairs){const k=lemma(title);if(all.some(w=>lemma(w.title)===k||w.title.replace(/\([^)]*\)/g,'').split(/[^\p{L}]+/u).some(t=>t.toLocaleLowerCase('de')===k)))continue;addWords('b1',Number(n),[[title,meaning]]);all.push({title});allocations.push({source:Number(n),title,meaning});}}
write('content/editorial/de-b1-v4/density-allocation.json',allocations);console.log('B1 genuinely additional entries:',allocations.length);
addWords('b1',3,[['der Alltag','повседневная жизнь']]);
addWords('b1',52,[['der Reiseveranstalter','организатор туристических поездок']]);
addWords('b1',101,[['virtuell','виртуальный; существующий в цифровом пространстве']]);

import{read,lemma}from'./german-intensive-data.mjs';import{addPractice}from'./german-intensive-authoring.mjs';
const root='content/editorial/de-a2-v4/',words=[...read(root+'vocabulary.json'),...read(root+'supplements.json')];
const rows=`
v06.02|Gibt es im Wohnheim freie Zimmer?|В общежитии есть свободные комнаты?|Wohnheim|В учебном поиске жилья спрашивают об общежитии, а не многоквартирном доме или отеле.|Hotel;Mehrfamilienhaus
v06.03|Wir wohnen in einer Wohngemeinschaft.|Мы живём в совместно снимаемой квартире.|Wohngemeinschaft|В учебном примере несколько жильцов снимают одну квартиру и делят кухню.|Unterkunft;Etage
v06.04|Das Mehrfamilienhaus ist neben der Schule.|Многоквартирный дом рядом со школой.|Mehrfamilienhaus|На учебном плане нужно назвать дом с несколькими отдельными квартирами, а не общежитие.|Wohnheim;Stockwerk
v06.05|In welchem Stockwerk ist dein Zimmer?|На каком этаже твоя комната?|Stockwerk|В учебном разговоре нужно узнать уровень здания, не номер квартиры или адрес.|Wohnheim;Mehrfamilienhaus
v06.06|Ist das die richtige Etage?|Это нужный этаж?|Etage|В учебном лифте нужно проверить этаж, а не комнату.|Wohnung;Unterkunft
v06.07|Wir warten im Erdgeschoss.|Мы ждём на наземном этаже.|Erdgeschoss|В учебном здании место встречи на уровне земли, не в подвале и не на крыше.|Keller;Dach
v06.09|Das Dach ist noch nass.|Крыша ещё мокрая.|Dach|В учебном описании дождь намочил верхнюю часть здания, закрывающую его сверху.|Fenster;Stockwerk
x:angebot|Ist das Angebot noch gültig?|Предложение ещё действует?|Angebot|В учебном поиске жилья нужно проверить, осталось ли в силе предложение, которое прислали раньше.|Dach;Stockwerk
v06.15|Ist die Terrasse für alle?|Терраса общая?|Terrasse|В учебном осмотре жилья спрашивают об открытой площадке у дома, а не жилой комнате.|Küche;Etage
v06.16|Kennst du die Umgebung?|Ты знаешь окрестности?|Umgebung|В учебном разговоре нужно узнать о местности вокруг дома в целом, а не об одной комнате.|Wohnung;Wohngemeinschaft
v06.18|Sind die Nebenkosten schon dabei?|Дополнительные расходы уже включены?|Nebenkosten|В учебном объявлении нужно выяснить, входят ли расходы на коммунальные услуги помимо основной аренды.|Zimmer;Schlüssel
x:einverstanden|Damit bin ich einverstanden.|Я с этим согласен.|einverstanden|В учебном разговоре человек явно соглашается с предложением, не просто оценивает его как интересное.|interessant;überrascht
x:teilen|Können wir die Kosten teilen?|Мы можем разделить расходы?|teilen|В учебном разговоре каждый хочет оплатить свою часть общих расходов.|ändern;vergessen
x:vergleichen|Wir möchten die beiden Zeiten vergleichen.|Мы хотим сравнить оба времени.|vergleichen|В учебном разборе две записи времени нужно сопоставить, а не изменить или забыть.|ändern;vergessen
g07.2|Wir versuchen, Artjom anzurufen.|Мы пытаемся позвонить Артёму.|anzurufen|В учебной сцене попытка звонка ещё не удалась. Дополните инфинитив с zu у отделяемого глагола.|anrufen;zu anrufen
v07.03|Die Jacke hängt im Kleiderschrank.|Куртка висит в платяном шкафу.|Kleiderschrank|В учебной комнате одежду повесили в специальный шкаф, не в маленький выдвижной ящик.|Kühlschrank;Keller
v07.04|Die Schublade bleibt zu.|Выдвижной ящик остаётся закрытым.|Schublade|В учебной комнате личные фотографии хранят в выдвижном ящике, не в комнате целиком.|Wohnung;Küche
v07.06|Der Vorhang bleibt offen.|Занавеска остаётся открытой.|Vorhang|В учебной комнате ткань перед окном не задвигают. Речь не о самом окне.|Schrank;Teppich
v07.09|Ist das Bettlaken frisch?|Простыня свежая?|Bettlaken|В учебной комнате проверяют ткань, которую стелют непосредственно на матрас, не одеяло или подушку.|Kissen;Bett
x:reparatur|Wie lange dauert die Reparatur?|Сколько длится ремонт?|Reparatur|В учебной мастерской уточняют длительность починки, не стоимость аренды.|Miete;Erlaubnis
v07.16|Die Spülmaschine ist schon voll.|Посудомоечная машина уже полна.|Spülmaschine|В учебной кухне посуду моет специальная машина, не стиральная.|Waschmaschine;Heizung
v07.17|Wo ist der Staubsauger?|Где пылесос?|Staubsauger|В учебной комнате нужен прибор для уборки сухой пыли с пола, не для глажения.|Wasserhahn;Kleiderschrank
g08.1|Du musst heute nicht abwaschen. Jan macht das.|Тебе сегодня не обязательно мыть посуду. Это сделает Ян.|musst|В учебной сцене работа уже поручена Яну. Второй человек освобождён от обязанности, но запрета нет.|darfst;kannst
`.trim().split('\n');
for(const row of rows){const[k,de,ru,a,c,w]=row.split('|'),key=k.startsWith('x:')?words.find(x=>lemma(x.title)===k.slice(2))?.key:'de.a2.'+k;if(!key)throw Error(k);addPractice('a2',key,de,ru,a,'Определите назначение места, предмета или действия. Для конструкции проверьте, выражает она возможность, необходимость или порядок слов.',{caption:c,wrong:w.split(';')});}

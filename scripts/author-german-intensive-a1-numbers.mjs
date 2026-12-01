import{read,lemma}from'./german-intensive-data.mjs';import{addPractice,addDialogue,addWords}from'./german-intensive-authoring.mjs';
const d='content/editorial/de-a1-v4/';
addWords('a1',15,[['die Vorwahl, -en','телефонный код города или страны']]);
addWords('a1',17,[['bar','наличными'],['zahlen','платить'],['überweisen','переводить деньги на счёт']]);
addDialogue('a1',15,[['lena','Hier ist die Vorwahl. Dann kommt die Telefonnummer.','Здесь телефонный код. Затем идёт номер телефона.'],['artjom','Die Vorwahl gehört nicht zur Hausnummer.','Телефонный код не относится к номеру дома.']]);
addDialogue('a1',17,[['artjom','Muss ich hier bar zahlen?','Мне нужно здесь платить наличными?'],['lena','Nein. Du kannst das Geld überweisen. Erst prüfen wir alles.','Нет. Можно перевести деньги на счёт. Сначала всё проверим.'],['artjom','Gut. Ich möchte nicht zweimal zahlen.','Хорошо. Я не хочу платить дважды.']]);
const words=[...read(d+'vocabulary.json'),...read(d+'supplements.json')],p=(k,de,ru,a,c,w)=>{let key=k.startsWith('x:')?words.find(x=>lemma(x.title)===k.slice(2))?.key:'de.a1.'+k;if(!key)throw Error(k);addPractice('a1',key,de,ru,a,'Сверьте смысл ситуации. Для числа сначала прочитайте цифры; в остальных репликах определите, что человек хочет уточнить.',{caption:c,wrong:w});};
p('x:bedeuten','Was bedeutet dieser Name?','Что означает это название?','bedeutet','Нужно узнать смысл названия, а не где оно написано.',['ist','steht']);
p('x:beide','Beide Karten sind hier.','Обе карточки здесь.','Beide','Старая и новая карточки лежат перед вами; вы говорите именно об этих двух.',['Keine','Eine']);
p('x:fehlen','Die Tasche fehlt.','Сумки не хватает.','fehlt','В учебной ситуации все вещи принесли, кроме сумки.',['ist','steht']);
const nums=['null','eins','zwei','drei','vier','fünf','sechs','sieben','acht','neun','zehn','elf','zwölf','dreizehn','vierzehn','fünfzehn','sechzehn','siebzehn','achtzehn','neunzehn','zwanzig','einundzwanzig','dreißig','vierzig','fünfzig','sechzig','siebzig','achtzig','neunzig','hundert','tausend'],values=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,30,40,50,60,70,80,90,100,1000];
for(const [i,a]of nums.entries()){
 const id='v05.'+String(i+1).padStart(2,'0'),form=i%3===0?'Hier steht '+a+'.':i%3===1?'Die Zahl ist '+a+'.':'Ist das '+a+'?',ru=i%3===0?'Здесь написано '+values[i]+'.':i%3===1?'Число — '+values[i]+'.':'Это '+values[i]+'?',limit=i<8?8:i<16?16:i<24?24:31,other=nums.slice(0,limit).filter(x=>x!==a),w=[other[(i+2)%other.length],other[(i+4)%other.length]];
 p(id,form,ru,a,'В учебной записи стоит «'+values[i]+'». Выберите, как это число произнести по-немецки.',w);
}
const rows=`
x:vorwahl|Ist das die Vorwahl?|Это телефонный код?|Vorwahl|Уточните первые цифры, которые выбирают страну или город для звонка.|Hausnummer;Postleitzahl
x:gehören|Wem gehört das Buch?|Кому принадлежит книга?|gehört|Вы хотите найти владельца книги.|steht;heißt
x:aussehen|Auf dem Foto sehe ich klein aus.|На фотографии я выгляжу маленьким.|sehe|В учебном разговоре вы описываете свой внешний вид на снимке, а не местонахождение.|bin;habe
x:lachen|Wir lachen nicht über dich.|Мы не смеёмся над тобой.|lachen|Друг волнуется из-за ошибки. Успокойте его: группа его не высмеивает.|wohnen;heißen
x:schon|Ist Emre schon hier?|Эмре уже здесь?|schon|Вы пришли раньше встречи и хотите узнать, успел ли прийти Эмре.|nicht;kein
x:mieten|Ich möchte ein Zimmer mieten.|Я хочу снять комнату.|mieten|В учебной ситуации нужен временный дом за плату, а не покупка жилья.|lernen;unterschreiben
x:bar|Ich zahle bar.|Я плачу наличными.|bar|В учебной ситуации вы отдаёте купюры, а не делаете банковский перевод.|hier;noch
x:zahlen|Wann muss ich zahlen?|Когда мне нужно платить?|zahlen|Уточните срок внесения денег, прежде чем что-либо отправлять.|wohnen;heißen
x:überweisen|Ich möchte das Geld überweisen.|Я хочу перевести деньги на счёт.|überweisen|Получатель дал банковские реквизиты. Вы выбираете способ оплаты.|unterschreiben;ausfüllen
v05.32|Ist das eine Million?|Это миллион?|eine Million|В учебном примере на экране 1 000 000, а не 1 000.|tausend;hundert
v05.33|Das ist die erste Gruppe.|Это первая группа.|erste|На учебной схеме группа отмечена № 1, не № 2 или № 3.|zweite;dritte
v05.34|Ist das die zweite Gruppe?|Это вторая группа?|zweite|На учебной карточке указано № 2. Проверьте, та ли это группа.|erste;dritte
v05.35|Ist das die dritte Gruppe?|Это третья группа?|dritte|На учебной схеме номер этой группы — 3.|erste;zweite
v05.36|Die Seite ist halb voll.|Страница наполовину заполнена.|halb|В учебной копии заполнено ровно 50 процентов страницы.|alle;viele
v05.37|Sind alle Namen hier?|Все имена здесь?|alle|Проверьте, не пропущен ли хоть один человек.|viele;keine
v05.38|Hier sind viele Leute.|Здесь много людей.|viele|В учебной ситуации комната полна людей, речь не о точном числе и не обо всех.|wenig;halb
x:gruppe|Ist das Ihre Gruppe?|Это Ваша группа?|Gruppe|Сотрудница уточняет, с какими учащимися вы занимаетесь.|Vorwahl;Unterschrift
x:leute|Die Leute sind schon hier.|Люди уже здесь.|Leute|Скажите, что пришли люди, а не их вещи.|Karten;Bücher
`.trim().split('\n');for(const row of rows){const[k,de,ru,a,c,w]=row.split('|');p(k,de,ru,a,c,w.split(';'));}

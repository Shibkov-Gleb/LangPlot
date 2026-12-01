import{batch}from'./german-intensive-batch.mjs';const b=batch('a2');
b.append(8,[['lena','Morgen sprechen wir noch einmal. Heute reicht diese Frage.','Завтра поговорим ещё раз. Сегодня достаточно этого вопроса.',{'de.a2.g04.1':'Morgen sprechen wir noch einmal.'}]]);
b.drills(`
g01.2|Wir haben den Schlüssel mitgebracht.|Мы принесли ключ.|haben|В учебном рассказе завершённое действие передано через Perfekt. Несколько людей принесли предмет, переходный глагол.|sind;hat
g03.1|Gestern konnte ich nicht kommen.|Вчера я не мог прийти.|konnte|В учебном рассказе человек говорит о своей возможности в прошлом, от первого лица.|kann;konnten
g04.1|Morgen sprechen wir mit Lena.|Завтра мы поговорим с Леной.|sprechen|В учебном плане речь о завтрашней встрече. Нужен Präsens для wir, время уточняется словом morgen.|spreche;spricht
`);

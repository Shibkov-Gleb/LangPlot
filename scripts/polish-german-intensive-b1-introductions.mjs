import{read,write}from'./german-intensive-data.mjs';import{batch}from'./german-intensive-batch.mjs';const b=batch('b1'),path='content/editorial/de-b1-v4/dialogue-additions.json',a=read(path);
const spans=[
[2,'Mein berufliches Ziel?','de.b1.v01.11','berufliches Ziel'],
[72,'Ich bin für die Ausrüstung','de.b1.v25.19','für die Ausrüstung verantwortlich'],
[96,'Du kannst dich trotzdem','de.b1.v32.24','dich trotzdem darum kümmern'],
[128,'Der Mann nähert sich','de.b1.v39.13','dreht er sich um'],
[137,'Ich wundere mich','de.b1.v41.32','wundere mich darüber'],
[137,'Du kannst auf einen Zugang','de.b1.v41.35','Erzählen, wovon du träumst'],
[137,'Du kannst auf einen Zugang','de.b1.v41.36','wovon du träumst'],
];for(const[n,start,key,span]of spans){const line=a[n].find(l=>l[1].startsWith(start));if(!line)throw Error('Missing '+n);line[3]={...line[3],[key]:span};}write(path,a);
b.append(79,[['clerk','Ein Hobby aufgeben ist keine Kündigung eines Arbeitsvertrags. Sie können später wiederkommen.','Отказаться от хобби — не то же самое, что расторгнуть трудовой договор. Можно прийти снова позже.']]);
b.append(103,[['mara','Der Zugriff auf die Originale bleibt geschützt. Unsere offene Fassung ist eine eigene Datei.','Доступ к оригиналам остаётся защищённым. Наша открытая версия — отдельный файл.']]);
b.append(111,[['artjom','Wir wollen die Prüfung erleichtern, nicht Sie schon hier verurteilen. Ihre eigene Aussage bleibt getrennt.','Мы хотим облегчить проверку, а не вынести вам приговор уже здесь. Ваше собственное свидетельство остаётся отдельно.']],'b');

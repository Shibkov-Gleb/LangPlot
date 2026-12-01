import{read,write}from'./german-intensive-data.mjs';const path='content/editorial/de-b1-v4/documents.json',d=read(path);
for(const[n,text,translation,marks]of[
[152,'Der wartende Mann hat eine eigene Nummer. Die Nummer gehört zu diesem Menschen, nicht zu jeder Person auf demselben Bild.','Ожидающий мужчина имеет собственный номер. Номер относится к этому человеку, не к каждому человеку на том же изображении.',{'de.b1.g13.1':'Der wartende Mann'}],
[153,'Die geprüfte Liste liegt neben der ursprünglichen Fassung. Eine Korrektur wird nicht als ursprünglicher Eintrag ausgegeben.','Проверенный список лежит рядом с первоначальной версией. Исправление не выдают за первоначальную запись.',{'de.b1.g13.2':'Die geprüfte Liste'}],
[164,'Die Markierung nennt den bestätigten Abschnitt. Wer das Modell prüft, muss dieselben Bedingungen erfüllen. Das Tempo bleibt langsam genug für eine unabhängige Rückmeldung.','Отметка называет подтверждённый участок. Тот, кто проверяет модель, должен выполнить те же условия. Темп остаётся достаточно медленным для независимого ответа.',{}],
]){if(!d[n].some(x=>x.text===text))d[n].push({caption:'Запись в папке сверки',text,translation,marks});}write(path,d);

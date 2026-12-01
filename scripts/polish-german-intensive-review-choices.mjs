import{read,write}from'./german-intensive-data.mjs';import{batch}from'./german-intensive-batch.mjs';import{sheet}from'./german-intensive-drill-sheet.mjs';
const edits={a1:{'x7.ausfuellen':['lernen','heißen'],'x27.vermieten':['wohnen','lernen'],'v13.20':['geht','kommt']},a2:{'v02.21':['besuchen','schreiben'],'v40.18':['Fahrkarte','Einladung']}};
for(const[l,rows]of Object.entries(edits)){const path='content/editorial/de-'+l+'-v4/review-overrides.json',r=read(path);for(const[k,wrong]of Object.entries(rows))if(r['de.'+l+'.'+k])r['de.'+l+'.'+k].wrong=wrong;write(path,r);}
for(const l of['a1','a2']){const path='content/editorial/de-'+l+'-v4/practice-overrides.json',r=read(path);if(l==='a1')r['de.a1.x7.ausfuellen'].wrong=['lernen','heißen'];write(path,r);}
batch('a1').reviews('g19.1|Wie ist deine Adresse?|Какой у тебя адрес?|Wie|Уточните адрес собеседника знакомым вопросом.|Ich;Du');
sheet('a2',`v37.05|Wir dürfen die Kiste nicht werfen.|Нам нельзя бросать ящик.|werfen|tragen;öffnen|В новой учебной ситуации назовите запрещённое бросание, а не перенос или открытие.`);
batch('a2').reviews(`
v37.03|Du musst hier drücken, nicht ziehen.|Здесь нужно нажать, а не потянуть.|drücken|Нужен нажим на кнопку, а не другое действие.|warten;lesen
v37.05|Kannst du den Ball werfen?|Можешь бросить мяч?|werfen|Речь о броске мяча.|tragen;öffnen
`);

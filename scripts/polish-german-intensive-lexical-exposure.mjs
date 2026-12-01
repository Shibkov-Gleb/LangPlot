import{read,write}from'./german-intensive-data.mjs';import{batch}from'./german-intensive-batch.mjs';
batch('a1').append(45,[['artjom','Zuerst dusche ich. Dann lerne ich Deutsch.','Сначала я принимаю душ. Потом учу немецкий.']]);
const p='content/editorial/de-b1-v4/dialogue-additions.json',a=read(p);
const one=a[96].find(l=>l[1].startsWith('Du kannst dich trotzdem darum kümmern.'));
if(one){one[1]='Du kannst dich trotzdem um die Pflanze kümmern. Wenn sie blüht, bekommen wir eine neue Beobachtung, keine Garantie für Menschen.';one[2]='Ты всё равно можешь заботиться о растении. Если оно зацветёт, у нас будет новое наблюдение, а не гарантия для людей.';one[3]={'de.b1.v32.24':'dich trotzdem um die Pflanze kümmern'};}
const two=a[137].find(l=>l[1].startsWith('Du kannst auf einen Zugang verzichten. Erzählen,'));
if(two){two[1]='Du kannst auf einen Zugang verzichten und trotzdem von einer anderen Zukunft träumen. Erzähl mir von deinen Plänen, nicht von einem geheimen Schlüssel.';two[2]='Ты можешь отказаться от доступа и всё равно мечтать о другом будущем. Расскажи мне о своих планах, не о тайном ключе.';two[3]={'de.b1.v41.35':'Erzähl mir von deinen Plänen','de.b1.v41.36':'von einer anderen Zukunft träumen'};}write(p,a);

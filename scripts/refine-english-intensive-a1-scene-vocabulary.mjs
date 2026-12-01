import{read,write}from'./english-intensive-data.mjs';
const p='content/editorial/en-a1-v3/',v=read(p+'vocabulary.json'),g=read(p+'groups.json');
function move(title,to){const x=v.find(x=>x.title===title);if(!x)throw Error(title);for(const a of g)a.words=a.words.filter(k=>k!==x.key);g[to-1].words.push(x.key);}
for(const t of['job','office','company','colleague','boss'])move(t,37);
move('work (n)',39);move('driver',39);move('cook (person)',47);
move('I would like to learn …',44);
for(const t of['manager','hourly','What do you do?','I work in an office.',"I'm looking for a job.",'I work from … to …'])move(t,39);
for(const t of['wear','Can I try it on?',"It's too small.",'I wear size forty.'])move(t,55);
for(const t of['pink','Do you have this in blue?'])move(t,56);
for(const t of['Happy birthday!','Would you like to come?',"Let's meet at six.",'Thank you for the invitation.'])move(t,72);
function add(n,title,meaning){let x=v.find(x=>x.origin==='scene-supplement'&&x.title===title);if(!x){x={key:'a1.scene.'+String(n)+'.'+String(v.filter(x=>x.origin==='scene-supplement'&&x.source===n).length+1).padStart(2,'0'),kind:'word',title,meaning,source:n,novel:true,origin:'scene-supplement'};v.push(x);}if(!g[n-1].words.includes(x.key))g[n-1].words.push(x.key);}
for(const[n,items]of[
 [66,[['safe','безопасный; в безопасности'],['roof','крыша'],['ladder','лестница (приставная)'],['step','шаг; ступенька'],['wait for','ждать кого-либо'],['stay still','не двигаться'],['blanket','одеяло'],['hurt','болеть; причинять боль']]],
 [67,[['clear the path','освободить проход'],['branch','ветка'],['board','доска'],['move aside','отойти в сторону'],['carefully','осторожно'],['fall','упасть; падать']]],
 [69,[['remember','помнить; вспомнить'],['forget','забыть'],['believe','верить'],['voice','голос'],['explain','объяснить'],['dead','мёртвый; умерший']]],
 [73,[['arrive','прибыть; приехать'],['settle in','обжиться на новом месте'],['safely','благополучно; безопасно'],['keep in touch','поддерживать связь'],['proud','гордый; испытывающий гордость'],['miss (a person)','скучать по человеку'],['regular','постоянный; регулярный'],['check in','связаться и узнать, как дела'],['take care','береги себя']]]
])for(const[t,m]of items)add(n,t,m);
for(const t of['work (n)','can (ability)','would like','like (v)','and','or','then']){const x=v.find(x=>x.title===t);x.novel=false;x.noveltyReason='Слово или конструкция уже отработаны ранее; повторение не засчитывается как новая единица.';}
const by=new Map(v.map(x=>[x.key,x]));for(const a of g){a.newVocabulary=a.words.filter(k=>by.get(k).novel);a.reviewVocabulary=a.words.filter(k=>!by.get(k).novel);}
write(p+'vocabulary.json',v);write(p+'groups.json',g);console.log('Moved work and clothing language to appropriate scenes; added language for rescue and departure.');

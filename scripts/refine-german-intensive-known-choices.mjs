import{read,write,surface}from'./german-intensive-data.mjs';
// These pools contain familiar alternatives, not new vocabulary used as a guessing test.
const pools={
 food:['Brot','Wasser','Milch','Fleisch','Reis','Käse','Salz','Zucker','Saft','Apfel','Banane','Kartoffeln','Gemüse','Obst','Suppe','Tee','Kaffee'],
 clothes:['Jacke','Hose','Hemd','Kleid','Rock','Pullover','Schuhe','Mantel','Tasche'],
 travel:['Bus','Zug','Auto','Fahrrad','Bahnhof','Fahrkarte','Hotel','Koffer','Reise','Straße','Haltestelle','Flughafen'],
 health:['Arzt','Kopf','Hand','Bein','Arm','Bauch','Medikament','Schmerzen','Termin','Hilfe'],
 work:['Arbeit','Beruf','Kollege','Chef','Geld','Zeit','Aufgabe','Computer','Telefon','Büro'],
 tech:['Datei','Computer','Telefon','Handy','Internet','Nachricht','Bild','Name','Nummer','Passwort'],
 animal:['Hund','Katze','Vogel','Fisch','Pferd','Baum','Blume','Wald'],
 noun:['Name','Brief','Tisch','Buch','Fenster','Schlüssel','Karte','Tür','Zeit','Frage','Antwort','Nummer','Zimmer','Kind'],
 verb:['lesen','schreiben','fragen','antworten','gehen','kommen','warten','suchen','lernen','arbeiten','kaufen','verkaufen','bezahlen','kochen','essen','trinken','öffnen','schließen','nehmen','bringen','zeigen','prüfen'],
 adjective:['alt','klein','neu','gut','langsam','schnell','falsch','richtig','teuer','kalt','warm','schwer','leicht','hell','dunkel','leise','laut','ruhig'],
 phrase:['Deutsch lernen','ein Buch lesen','Wasser trinken','Brot essen','den Brief lesen','die Tür öffnen','eine Frage schreiben'],
 reflexive:['waschen','erinnern','melden','freuen','ärgern','setzen','treffen'],
};
const tokens=s=>s.match(/[\p{L}]+/gu)?.map(s=>s.toLocaleLowerCase('de'))??[],prior=new Set(),priorNotes=[],reports=[];
for(const level of['a1','a2','b1']){
 const d='content/editorial/de-'+level+'-v4/',cur=read(d+'curriculum.json'),p=read(d+'practice-overrides.json'),rv=read(d+'review-overrides.json'),known=new Set(prior),notes=[...priorNotes];
 for(const number of[...new Set(cur.map(c=>c.number))]){
  const ps=cur.filter(c=>c.number===number).map(c=>read('content/lessons/'+c.slug+'.json'));
  for(const pkg of ps){notes.push(...pkg.lesson.notes);for(const s of pkg.scenes.filter(s=>s.layout==='line'||s.layout==='reading'))for(const t of tokens(s.text))known.add(t);}
  for(const pkg of ps){
   for(const scene of pkg.scenes.filter(s=>s.exercise)){
    const key=scene.exercise.skill;if(/\.g\d/.test(key))continue;
    const note=pkg.lesson.notes.find(n=>n.key===key),ex=p[key]??{text:scene.practice.solution.text,translation:scene.practice.solution.translation,answer:scene.choices.find(c=>c.id===scene.exercise.correct).label,caption:scene.caption,hint:scene.practice.hint,wrong:scene.choices.filter(c=>c.id!==scene.exercise.correct).map(c=>c.label)};
    const meaning=note.meaning,theme=/мяс|овощ|фрукт|молок|съед|блюд|еда|еду|пищ|хлеб|питани|соус|соль|солё|слад|сахар|круп|рис|напито|ягод|продукт|суп|кофе|чай|бутыл|ингредиент|посуда|банка|пакет|порци/.test(meaning)?'food':/одежд|обув|юбк|брюк|пальто|шарф|рукав|ткан|рубаш|куртк|украшен|ожерел|кольц/.test(meaning)?'clothes':/дорог|проезд|транспорт|билет|самолёт|вагон|рейс|вокзал|гостиниц|аэропорт|автобус|поездк|путешеств|дорожн|автомобил/.test(meaning)?'travel':/врач|здоров|болезн|медиц|боль|голов|лечен|травм|тел[оа]|палец|мышц/.test(meaning)?'health':/работ|професс|карьер|обязанност|должност|учеб|образован|обучен|экзамен|зарплат|заработ/.test(meaning)?'work':/компьют|файл|цифров|интернет|данны|страниц|экран|ссылк|пользовател|памят|парол|программ/.test(meaning)?'tech':/животн|шерст|перо|птиц|рыб|дерев|растен|листва|кор[ае]|корень/.test(meaning)?'animal':'noun';
    const answer=ex.answer,isNoun=/^[A-ZÄÖÜ]/u.test(answer),hasVerb=/(?:en|eln|ern)\b/.test(note.title.replace(/\([^)]*\)/g,''))&&!/^(der|die|das) /.test(note.title),isVerb=/^[a-zäöüß]+(?:en|eln|ern)$/u.test(answer)||hasVerb;
    const gender=/^(der|die|das) /.exec(note.title)?.[1],knownChoice=t=>tokens(t).every(w=>known.has(w)||notes.some(n=>n.kind==='word'&&tokens(surface(t,n.title)??'').includes(w)));
    let pool=isNoun?[...pools[theme],...pools.noun]:answer.includes(' ')?pools.phrase:isVerb?(/\b(?:mich|dich|sich|uns|euch)\b/.test(ex.text)?[...pools.reflexive,...pools.verb]:pools.verb):pools.adjective;
    if(isNoun&&gender){const matching=pool.filter(t=>notes.some(n=>n.title.startsWith(gender+' ')&&surface(t,n.title)));if(matching.filter(knownChoice).length>=2)pool=matching;}
    if(!isNoun&&!answer.includes(' ')&&!isVerb){const ending=/(e|en|er|es|em)$/.exec(answer)?.[0];if(ending&&!['hier','dort','immer','weiter','her','vorher'].includes(answer)){const shaped=pool.map(t=>t+ending);if(shaped.filter(knownChoice).length>=2)pool=shaped;}}
    let changed=false;
    ex.wrong=ex.wrong.map((choice,i,all)=>{
     const unfamiliar=tokens(choice).some(t=>!known.has(t)&&!notes.some(n=>n.kind==='word'&&tokens(surface(choice,n.title)??'').includes(t)));
     if(!unfamiliar)return choice;
     const candidate=pool.find(t=>knownChoice(t)&&t.toLowerCase()!==answer.toLowerCase()&&!all.some((x,j)=>j!==i&&x.toLowerCase()===t.toLowerCase()));
     if(!candidate)throw Error('No familiar option '+key+'/'+choice);
     reports.push({level,key,choice,replacement:candidate,solution:ex.text,caption:ex.caption});changed=true;all[i]=candidate;return candidate;
    });
    if(changed){p[key]=ex;if(rv[key])rv[key].wrong=[...ex.wrong];}
   }
  }
 }
 write(d+'practice-overrides.json',p);write(d+'review-overrides.json',rv);for(const t of known)prior.add(t);priorNotes.push(...notes);
}
write('.local/german-intensive-20261124/choice-replacements.json',reports);console.log(reports.length+' unfamiliar alternatives replaced; editorial report written.');

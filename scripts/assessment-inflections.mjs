const functions=new Set('i you he she it we they a an the this that these those my your his her its our their me him us them yes no not hello goodbye please sorry thanks what where when who why how very almost here there now then today tomorrow yesterday and or but because if than as of for to in on at by with from into out up down over under only more most some any all both each every other another one two three first last next much many little few'.split(' '));
const nounO=new Set('окно письмо молоко место число слово бюро метро пальто лицо тело ухо утро зеркало озеро село дело дерево небо мясо зерно масло вещество чувство правило средство лекарство'.split(' '));
const nounT=new Set('мать путь часть власть память кровать тетрадь сеть площадь дверь очередь помощь новость'.split(' '));
export function noteLanguage(note,language){
 if(note.kind==='grammar'){
  const title=note.title,keys=[];
  if(language==='en'){
   if(/Один и несколько|множествен|plural/i.test(title))keys.push('@f:en.plural');
   if(/Имя владельца|притяжательн.*падеж|possessive.*noun/i.test(title))keys.push('@f:en.possessive');
   if(/Present Simple/i.test(title))keys.push('@f:en.present');
   if(/Действие сейчас|Present Continuous/i.test(title))keys.push('@f:en.continuous');
   if(/Глагол be/i.test(title))keys.push('@f:en.be');
  }else{
   if(/Множественное число/i.test(title))keys.push('@f:es.plural');
   if(/Прилагательное.*род|согласование прилагательн/i.test(title))keys.push('@f:es.adjective');
   if(/Presente de indicativo.*правильн|presente.*регулярн/i.test(title))keys.push('@f:es.present');
   if(/^Ser:/i.test(title))keys.push('@f:es.ser');if(/^Estar:/i.test(title))keys.push('@f:es.estar');if(/^Tener:/i.test(title))keys.push('@f:es.tener');
  }
  return keys;
 }
 const title=note.title.replace(/\([^)]*\)/g,'').trim(),base=title.split(/[,/]/)[0].replace(/^(?:el|la|los|las|un|una)\s+/i,'').trim().toLowerCase();
 if(!/^[a-záéíóúüñ]+$/i.test(base)||functions.has(base))return[];
 const first=note.meaning.split(/[;,/]/)[0].trim().toLowerCase(),ru=first.match(/[а-яё]+/g)??[],verb=ru.some(w=>/(?:ть|ться)$/.test(w)&&!nounT.has(w)),adj=ru.some(w=>/(?:ый|ий|ой|ая|ое|ые|ую|яя|ее)$/.test(w)),adv=ru.length===1&&/(?:о|ски)$/.test(ru[0])&&!nounO.has(ru[0]);
 return[verb?'@verb:'+base:adj?'@adj:'+base:adv?'@adv:'+base:'@noun:'+base];
}
function englishPlural(base){if(/[^aeiou]y$/.test(base))return base.slice(0,-1)+'ies';return base+(/(?:s|sh|ch|x|z)$/.test(base)?'es':'s');}
export function expandedLanguage(known,language){
 const forms=new Set([...known].filter(t=>!t.startsWith('@'))),nouns=[...known].filter(t=>t.startsWith('@noun:')).map(t=>t.slice(6)),verbs=[...known].filter(t=>t.startsWith('@verb:')).map(t=>t.slice(6)),adjectives=[...known].filter(t=>t.startsWith('@adj:')).map(t=>t.slice(5));
 const has=k=>known.has('@f:'+language+'.'+k);
 if(language==='en'){
  if(has('plural'))for(const noun of nouns){forms.add(englishPlural(noun));forms.add(noun+'s');}
  if(has('possessive'))for(const noun of [...nouns,...'lev ilya jane owen mae nell ruth anna ada tom jo marta ben'.split(' ').filter(n=>forms.has(n))]){forms.add(noun+"'s");if(forms.has(englishPlural(noun)))forms.add(englishPlural(noun)+"'");}
  if(has('present'))for(const verb of verbs){forms.add(englishPlural(verb));forms.add(verb+'s');if(['go','do'].includes(verb))forms.add(verb+'es');if(verb==='have')forms.add('has');}
  if(has('continuous'))for(const verb of verbs){forms.add(verb+'ing');if(/[^e]e$/.test(verb))forms.add(verb.slice(0,-1)+'ing');if(/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(verb))forms.add(verb+verb.at(-1)+'ing');}
  if(has('be'))for(const form of['be','am','is','are'])forms.add(form);
 }else{
  if(has('plural'))for(const noun of nouns){forms.add(/[aeiouáéíóú]$/.test(noun)?noun+'s':/z$/.test(noun)?noun.slice(0,-1)+'ces':noun+'es');}
  if(has('adjective'))for(const word of adjectives){const female=/o$/.test(word)?word.slice(0,-1)+'a':word;forms.add(female);for(const w of[word,female])forms.add(/[aeiouáéíóú]$/.test(w)?w+'s':w+'es');}
  if(has('present'))for(const verb of verbs){if(!/(?:ar|er|ir)$/.test(verb))continue;const end=verb.slice(-2),stem=verb.slice(0,-2);for(const suffix of end==='ar'?['o','as','a','amos','áis','an']:end==='er'?['o','es','e','emos','éis','en']:['o','es','e','imos','ís','en'])forms.add(stem+suffix);}
  for(const[verb,variants]of Object.entries({ser:['soy','eres','es','somos','sois','son'],estar:['estoy','estás','está','estamos','estáis','están'],tener:['tengo','tienes','tiene','tenemos','tenéis','tienen']}))if(has(verb))for(const f of variants)forms.add(f);
 }
 return forms;
}

import assert from 'node:assert/strict';
import {read,write} from './german-intensive-data.mjs';
const fixes=[
 ['a2','u29-v4-dialogue-0','u29-v4-dialogue-0','g01.1','wer die Zahlen geschrieben hat'],
 ['a2','u88-x1','u88-x2','g01.1','haben also nicht erst von unserem Problem gehört'],
 ['b1','u68-line-1','u68-x0','g02.1','habe drei schöne Sätze gestrichen'],
 ['b1','u110-x1','u110-x4','g02.1','wollte die beiden Aufgaben gerade als eine fertige Karte behandeln'],
 ['b1','u120-x0','u120-x1','g02.1','haben sie jetzt an der Nachbildung bestätigt'],
 ['b1','u125-x8','u125-x4','g21.1','Wenn niemand dafür politisch unterschreiben muss'],
 ['b1','u133-x2','u133-line-2','g21.1','Wenn wir diese Verbindung zuerst schließen, verlieren sie den Ausgang']
];
for(const [level,from,to,rule,span]of fixes){
 const root='content/editorial/de-'+level+'-v4/',o=read(root+'scene-overrides.json'),a=read(root+'dialogue-additions.json'),u=read(root+'units.json'),key='de.'+level+'.'+rule;
 if(from.includes('v4-dialogue')){const row=Object.values(a).flat().find(l=>l[1].includes(span));assert(row);row[3]={...row[3],[key]:span};}
 else{assert(o[from]);const original=u.flatMap(u=>u.nodes).find(s=>s.id===to);assert(original?.text.includes(span));
  o[from].marks=o[from].marks.filter(m=>!m.note.startsWith('de.'+level+'.g'));
  o[to]={...o[to],source:original.text,marks:[...(o[to]?.marks??original.marks??[]).filter(m=>m.note!==key),{note:key,text:span}]};
 }
 write(root+'scene-overrides.json',o);write(root+'dialogue-additions.json',a);
}

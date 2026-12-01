import {read} from './german-intensive-data.mjs';
const level=process.argv[2]??'b1',from=+(process.argv[3]??1),to=+(process.argv[4]??from),dir='content/editorial/de-'+level+'-v4/',units=read(dir+'units.json'),words=[...read(dir+'vocabulary.json'),...read(dir+'supplements.json')],pending=read(dir+'pending.json');
for(let n=from;n<=to;n++){
 const u=units.find(u=>u.source===n&&u.route==='D');if(!u)continue;
 console.log('\nSOURCE '+n+' '+u.characters.map(c=>c.id).join(','));
 console.log(u.nodes.filter(s=>s.layout==='arrival'||/^u\d+-(line|x)[-\d]/.test(s.id)).map(s=>[s.speakerId,s.text].filter(Boolean).join(': ')).join('\n'));
 console.log('NEED '+words.filter(w=>w.source===n&&pending.some(p=>p.key===w.key&&p.reason==='Needs narrative introduction')).map(w=>w.key.replace('de.'+level+'.','')+' '+w.title).join('; '));
}

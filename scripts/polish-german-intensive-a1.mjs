import{read,write}from'./german-intensive-data.mjs';
const root='content/editorial/de-a1-v4/',edits=read(root+'scene-overrides.json'),lines=read(root+'dialogue-additions.json');
edits['u74-word2-saidb']={source:'Wir reisen heute nicht weiter.',speakerId:'artjom',translation:'Сегодня мы никуда дальше не едем.',reason:'На телефонном пути с Леной Эмре в этой сцене не присутствует.'};
lines['74b']=lines['74'].map(l=>[l[0]==='emre'?'artjom':l[0],...l.slice(1)]);
write(root+'scene-overrides.json',edits);write(root+'dialogue-additions.json',lines);

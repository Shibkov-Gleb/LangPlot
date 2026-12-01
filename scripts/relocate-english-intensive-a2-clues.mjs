import{read,write}from'./english-intensive-data.mjs';
const p='content/editorial/en-a2-v3/',groups=read(p+'groups.json'),bindings={
 'toy-key':[[12,'The old key.'],[12,'Mae’s dad made it safe'],[12,'The real one has a square head too.']],
 'two-portions':[[13,'Exactly. Now this package is Mae’s.'],[13,'Two people?'],[13,'We do not know.']],
 'ilya-signed':[[15,'And “transfer.”'],[15,'There was one bus in town'],[15,'No. I signed it.']],
 'three-names':[[16,'Dot Kerr.'],[16,'No. I was driving']],
 'jo-father':[[17,'Dad’s suit.'],[17,'He used my birthday']],
 'ada-bags':[[18,'Did Ben buy three sleeping bags?'],[18,'Yes. He always got cold first.'],[18,'Yes. My house keeps its own paper.']],
 'dot-photo':[[19,'I took her school picture.'],[19,'She wanted to leave town.']],
 'numbers-not-time':[[20,'Mae wrote 6–4–2'],[20,'Six forty-two?'],[20,'He gave her change:']],
 'ada-school':[[21,'Not for Ruth today.'],[21,'You might repeat my words later.']],
 'ruth-at-desk':[[23,'The boss had a bad fall.'],[23,'So did I.']],
 'call-water':[[26,'I was washing a cup'],[26,'Or a spoon in a glass.']],
 'borrowed-radio':[[27,'On Thursday.']],
 'two-marks':[[28,'Going in.'],[28,'Help their hand.']],
 'owen-speaking-for-dot':[[29,'Don’t answer for me.'],[29,'I kept answering for her.'],[29,'Mine. She put the note back']],
 'new-speaker-wire':[[31,'Copper, not sand.'],[31,'I can take out the dirty cloths'],[31,'I did, for Mae.'],[31,'But there were no children']],
 'nell-child-photo':[['33b','The photo is too pale'],['33b','Cold. I was six.']],
 'duplicated-sound':[[34,'Again. Same glass.'],[34,'For two different names?']],
 'two-family-tapes':[['34b','My brother made two tapes'],['34b','Mae asked for our tape'],['34b','Very polite.']],
 'nell-dog':[['36b','She died last spring.'],['36b','Would you like me to hold it'],['36b','Please. Then you can']],
 'jo-blanket':[['37b','Dad hated that orange one.'],['37b','No. I put it on his shoulders.'],['37b','He was going to Lower Shelter.']],
 'depot-code':[[39,'No. I gave her the depot code.'],[39,'Say I gave it to her.']],
 'dot-play-d':[[40,'Side B.'],[40,'She asked for that part.'],[40,'After “Here.”'],[40,'The bus voice could be from here.'],[40,'I think so.']],
 'dot-play-f':[['40b','That programme is from our school drama.'],['40b','I was holding the bell'],['40b','Yes. People laughed.']],
 'mae-found-d':[[44,'Stand back from the little window.'],[44,'Let me check.'],[45,'Lev, go first.'],[45,'Yes. Mae Rowe.']],
 'mae-found-f':[['44b','I’m looking for the latch.'],['44b','That’s all right. This part is mine.'],['45b','Yes. First, Mae Rowe.']],
 'mae-used-tape':[[47,'I put Dot’s voice on the bus.'],[47,'I wanted Ilya to look up.'],[47,'I have hurt people.']],
 'ruth-locked-mae':[[49,'No. I shut the lower door'],[49,'You heard me hit the door.'],[49,'Yes. Then the bank'],[49,'Both. Write both.']],
 'two-ruth-decisions':[[50,'Seventeen of them'],[50,'The library put them'],[50,'And that saved seventeen.'],[50,'I said the three below']],
 'ilya-bridge':[[51,'Back in half an hour.'],[51,'As far as the bridge.'],[51,'I went home.']],
 'jo-drawing':[[52,'I drew that when I was ten.'],[52,'It is where I did not know'],[52,'Yes. You can keep the picture']],
 'beyond-tape':[[54,'The microphone is not connected.'],[54,'I am ready. Pear.'],[54,'Pear.'],[54,'Did you hear her from there?'],[54,'No. I heard me.']],
 'owen-signal':[[55,'When I answer for a missing person'],[55,'If I say “small boat,”'],[55,'A small boat is something I can make.']],
 'anna-false-call':[[56,'I heard your mother.'],[56,'Mom is in Russia.'],[56,'I know where my sister is.']],
 'family-meaning':[[62,'This pair of marks'],[62,'About a voice'],[62,'Grandpa said'],[62,'He was my father.'],[62,'Both. Check the sky.']],
 'privacy-map':[[63,'The public turn, yes.'],[63,'Train a second guide.']],
 'rescue-preparation':[[72,'The front floor'],[72,'If someone is already'],[72,'Then we may be too late.']],
 'ruth-badge':[[75,'Two statements.'],[75,'Give me the badge.'],[75,'Here. It is lighter']],
 'mae-return-work':[[76,'Monday. My own desk'],[76,'Dispatcher. Not missing woman.']],
 'anna-reconnect':[[78,'I have already found'],[78,'Yes. Christmas'],[78,'He was ashamed.'],[78,'Not yet.'],[78,'Ask him. I can wait']],
 'three-statements':[[80,'My decision sent'],[80,'My father was the man'],[80,'I went into the room myself.']],
 'signature-correction':[[84,'It should say'],[84,'Then I cannot sign'],[84,'No. Write that too.'],[84,'I asked you to ask again'],[84,'Let us write a line']],
 'ilya-sold-shop':[[89,'I sold the shop.'],[89,'Can I call after'],[89,'Yes. Those calls']],
 'last-sound':[[90,'Did you hear a word?'],[90,'I heard something.'],[90,'Mom called me that']]
};
const out=read(p+'story-discoveries.json');
for(const[id,cues]of Object.entries(bindings)){out[id]={sources:cues.map(([source,anchor])=>{const number=Number(String(source).replace('b','')),group=groups.find(g=>g.sources.includes(number));const draft=read(p+'drafts/'+String(group.number).padStart(3,'0')+(String(source).endsWith('b')?'b':'')+'.json'),unit=draft.units.find(u=>u.source===String(source));for(const seg of unit.segments){const line=seg.lines.findIndex(l=>l[1].startsWith(anchor));if(line>=0)return{source:String(source),segment:seg.id,line};}throw Error('Missing exact clue '+id+': '+anchor);})};}
out['mae-found-d'].text='Мэй отвечает из нижней диспетчерской, предупреждает о стекле и поднимает защёлку ремнём. Она выводит Льва и Оуэна, затем сама подтверждает своё возвращение.';
out['mae-found-f'].text='Мэй получает ремень через маленькое окно и открывает боковую дверь изнутри. Нэлл, Ада и Лев выходят с ней; снаружи она сама называет своё имя.';
out['toy-key'].text='Отец Мэй сделал этот гладкий ключ безопасным для ребёнка; он ничего не открывает. По словам Нэлл, у рабочего ключа тоже квадратная головка. Один контур не делает детский ключ рабочим.';
write(p+'story-discoveries.json',out);console.log('Relocated authored clues through the witness decision.');

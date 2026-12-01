import{read,write}from'./german-intensive-data.mjs';
const path='content/editorial/de-a1-v4/practice-overrides.json',data=read(path);
const replacements={
'v02.02':['Familienname','Adresse'],'v02.03':['Vorname','Adresse'],'v02.04':['Vorname','Familienname'],'v02.07':['Telefonnummer','Familienname'],
'x5.die-zahl-en':['Straße','Name'],'v28.27':['niemand','Emre'],'x16.lachen':['lernen','heißen'],'x17.zahlen':['lernen','lesen'],'v05.38':['alle','keine'],'x18.die-leute-pl':['Karten','Namen'],'x22.klar':['schwierig','klein'],
'x21.daneben':['Hier','Dort'],'v18.04':['Buch','Heft'],'v18.23':['lesen','schreiben'],'x25.die-mitte':['Tür','Fenster'],
'v09.09':['Zimmer','Küche'],'v09.12':['Tür','Fenster'],'x27.hoch':['klein','alt'],'v10.10':['Bett','Schrank'],'x30.weiter':['nicht','langsam'],
'v03.07':['Vater','Kind'],'v03.09':['Kinder','Freunde'],'x31.sollen':['kann','möchte'],'v22.09':['alt','klein'],'x35.ruhig':['groß','klein'],
'v08.04':['lernen','arbeiten'],'v08.05':['den Tisch aufräumen','das Formular ausfüllen'],'v08.09':['arbeiten','warten'],'v08.12':['arbeiten','frühstücken'],
'v07.17':['immer','nie'],'v06.20':['Sommer','Herbst'],'v06.21':['Frühling','Herbst'],'x53.dauern':['lernen','arbeiten'],'x53.eilig':['früh','spät'],
'v11.03':['Wasser','Brot'],'v11.17':['Gemüse','Fleisch'],'v11.18':['Orange','Banane'],'x56.holen':['nehmen','bringen'],'v12.20':['heiß','gut'],
'v13.03':['Supermarkt','Geschäft'],'v13.04':['Markt','Supermarkt'],'v14.02':['Jacke','Rock'],'v14.03':['Hosen','Jacken'],'v14.06':['Hemd','Rock'],'v14.10':['Pullover','Hemd'],'v14.13':['Hose','Jacke'],
'v15.08':['Bahnhof','Supermarkt'],'v17.03':['Kellner','Lehrer'],'x76.laut':['schnell','langsam'],'v20.03':['Fußball','Tennis'],'v20.12':['Sport','Fußball'],'x80.erlauben':['fragen','antworten'],
'v23.02':['Wolke','Wind'],'v23.13':['Baum','Wald'],'v23.21':['Hund','Katze'],'v21.01':['Kopf','Hand'],'v21.02':['Körper','Hand'],'v21.05':['Auge','Hand'],'v21.06':['Ohr','Mund'],'v21.08':['Kopf','Ohr'],
'v21.19':['Schmerzen','Medikament'],'v21.21':['Arzt','Kopf'],'v24.02':['Internet','Nachricht'],'v30.19':['Guten Appetit','Guten Morgen'],'v19.01':['Name','Adresse'],'v19.04':['Adresse','Beruf'],'v19.14':['Handy','Telefon'],'g23.1':['und','oder'],
'g06.1':['bleibe','bleibst']
};
for(const[k,v]of Object.entries(replacements)){const key='de.a1.'+k;if(!data[key])throw Error(key);data[key].wrong=v;}
Object.assign(data['de.a1.v09.12'],{text:'Die Karte ist an der Wand.',translation:'Карта на стене.',caption:'В учебной комнате карту повесили на вертикальную поверхность.'});
Object.assign(data['de.a1.x35.ruhig'],{text:'Meine Hand bleibt ruhig.',translation:'Моя рука остаётся спокойной.',caption:'В учебной сцене рука не дрожит. Опишите её состояние; речь не о размере.'});
write(path,data);

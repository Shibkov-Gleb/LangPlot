import {editorialJson} from './spanish-editorial-client.mjs';
process.env.SPANISH_EDITORIAL_MODEL='deepseek-v4.1-flash';
process.env.SPANISH_EDITORIAL_DIAGNOSTIC='true';
const result=await editorialJson('Ты редактор диалогов испанского A1. Верни JSON: {"lines":[["pilar или nikita","реплика на испанском","перевод на русский"]],"phone":["первое сообщение Пилар Никите","ответ Никиты","реакция Пилар"]}. Напиши естественный разговор из 8 реплик при регистрации постояльца. В тексте ОБЯЗАТЕЛЬНО должны буквально встретиться слова nombre, apellido, edad, teléfono. Никиту зовут Nikita Orlov, ему 24 года. Пилар не знает, где его друг Денис. Не придумывай часы встречи или номера телефонов. В конце Пилар пишет первой и просит повторить фамилию письменно для формы; он отвечает Orlov, она благодарит. Это не звонок. Предложения короткие, без условного или будущего времени.',{},3000);
console.log(JSON.stringify(result,null,2));

import { demoLevels, DemoResult, type Language } from '@langplot/shared';
import { coursePath } from './course-paths';
type Line = {
  speaker: string;
  voice: string;
  text: string;
  translation: string;
  prompt: string;
  options: [string, string];
  correct: 0 | 1;
  hint: string;
};
type DemoStory = {
  title: string;
  intro: string;
  portrait: string;
  setting: string;
  ending: string;
  lines: [Line, Line];
};
export const demos: Record<Language, DemoStory> = {
  en: {
    title: 'Последняя перекличка',
    setting: '/assets/last-row/cabin.webp',
    portrait: '/assets/last-row/owen.webp',
    intro: 'Конечная. Вы с водителем одни в автобусе. Он поднимает с сиденья красную варежку.',
    lines: [
      {
        speaker: 'Оуэн',
        voice: 'efd9d44d4e5807cf26af973a',
        text: 'Last stop. Is this yours?',
        translation: 'Конечная. Это ваше?',
        prompt: 'Ваши варежки в сумке. Что ответите?',
        options: ['Yes. That’s mine.', 'No. Mine are in my bag.'],
        correct: 1,
        hint: 'Mine заменяет my gloves. «Мои лежат в сумке» — Mine are in my bag.',
      },
      {
        speaker: 'Оуэн',
        voice: 'e860871ec29253068885ad07',
        text: 'Dot Kerr?',
        translation: 'Дот Керр?',
        prompt:
          'Оуэн начинает перекличку. Сзади слышно «Here!» Как спросить, остался ли кто-то в автобусе?',
        options: ['Is someone still on the bus?', 'Is the bus still here?'],
        correct: 0,
        hint: 'Someone — «кто-то». Во втором вопросе вы уточняете, здесь ли ещё автобус.',
      },
    ],
    ending: 'Оуэн показывает на выключенную рацию. Кто тогда ответил с последнего ряда?',
  },
  es: {
    title: 'Золотой груз',
    setting: '/assets/spanish-v2/airport-v2.webp',
    portrait: '/assets/spanish-v2/portrait-person-b3b66a6d8.webp',
    intro:
      'Севилья. Вас должен встретить Денис, но у выхода ждёт незнакомка. На конверте в её руках ваше имя.',
    lines: [
      {
        speaker: 'Ана',
        voice: 'dd7a35bc0c54a60824a6bacf',
        text: 'Hola. Me llamo Ana.',
        translation: 'Привет. Меня зовут Ана.',
        prompt: 'Представьтесь Никитой в ответ.',
        options: ['Hola. Me llamo Nikita.', 'Hola. ¿Te llamas Nikita?'],
        correct: 0,
        hint: 'Me llamo — «меня зовут». А ¿Te llamas Nikita? означает «Тебя зовут Никита?»',
      },
      {
        speaker: 'Ана',
        voice: 'c7702d3833f429fc45eade9d',
        text: 'Mucho gusto, Nikita.',
        translation: 'Приятно познакомиться, Никита.',
        prompt: 'Ана протягивает руку. Как ответить ей тем же?',
        options: ['Hasta luego, Ana.', 'Mucho gusto, Ana.'],
        correct: 1,
        hint: 'Mucho gusto говорят при знакомстве. Hasta luego означает «до встречи».',
      },
    ],
    ending: 'На конверте рядом с вашим именем стоит подпись Дениса. Почему он не приехал сам?',
  },
  de: {
    title: 'Первый день',
    setting: '/assets/german/a1-v2/frankfurt-arrivals.webp',
    portrait: '/assets/german/a1-v2/mara-neutral.webp',
    intro:
      'Вы только что прилетели в Германию. У выхода из аэропорта незнакомка смотрит на старую карточку и зовёт вас по имени.',
    lines: [
      {
        speaker: 'Незнакомка',
        voice: '5b2faeff574a4086033f5823',
        text: 'Hallo. Artjom Voronov?',
        translation: 'Здравствуйте. Артём Воронов?',
        prompt: 'Как подтвердить, что вы Артём?',
        options: ['Ja, das ist Artjom.', 'Hallo. Ja, ich bin Artjom.'],
        correct: 1,
        hint: 'Ich bin Artjom — «я Артём». Das ist Artjom — «это Артём», так вы представляете другого человека.',
      },
      {
        speaker: 'Незнакомка',
        voice: 'fc1be37f894f9d1157b1e93c',
        text: 'Hier, bitte. Für Sie.',
        translation: 'Вот, пожалуйста. Это вам.',
        prompt: 'Поблагодарите незнакомку и уточните, что это за карточка.',
        options: ['Danke. Eine Karte?', 'Nein, danke.'],
        correct: 0,
        hint: 'Danke — «спасибо», eine Karte — «карточка». Слова Nein, danke означают вежливый отказ.',
      },
    ],
    ending:
      'Карточка выглядит так, будто ей много лет. Но ваше имя напечатано на ней без единой ошибки.',
  },
};
export function demoCourse(language: Language) {
  return coursePath(language, demoLevels[language]);
}
export function audioPath(language: Language, voice: string) {
  return (
    '/assets/voices/' +
    language +
    '-' +
    demoLevels[language].toLowerCase() +
    '-gemini/' +
    voice +
    '.mp3'
  );
}
export function demoKey(language: Language) {
  return 'langplot-sample-1-' + language;
}
export function readDemo(language: Language) {
  try {
    const result = DemoResult.safeParse({
      language,
      answers: JSON.parse(sessionStorage.getItem(demoKey(language)) || 'null'),
    });
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

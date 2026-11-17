import { readFileSync } from 'node:fs';
import {
  LanguageSupport,
  languageSupportIndex,
  GrammarAnnotations,
  grammarAnnotationsIndex,
} from '@langplot/shared';

const languageSupport = LanguageSupport.parse(
  JSON.parse(
    readFileSync(
      new URL('../../../content/courses/en-a2-language-support.json', import.meta.url),
      'utf8',
    ),
  ),
);
export const supportLesson = languageSupportIndex(languageSupport);
const storyLines = new Map(
  languageSupport.lines.map((line) => [line.packageId + '\0' + line.sceneId, line]),
);
export function translateStoryLine(packageId: string, sceneId: string, source: string) {
  const line = storyLines.get(packageId + '\0' + sceneId);
  return line?.source === source ? line.translation : undefined;
}
export const supportGrammar = grammarAnnotationsIndex(
  GrammarAnnotations.parse(
    JSON.parse(
      readFileSync(
        new URL('../../../content/courses/en-a2-grammar-marks.json', import.meta.url),
        'utf8',
      ),
    ),
  ),
);
const examples = new Map(
  languageSupport.vocabulary.map((word) => [word.title + '\0' + word.meaning, word.example]),
);
export const independentExample = (title: string, meaning: string) =>
  examples.get(title + '\0' + meaning);

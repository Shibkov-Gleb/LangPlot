import { readFileSync } from 'node:fs';
import { LanguageSupport, languageSupportIndex } from '@langplot/shared';

export const supportLesson = languageSupportIndex(
  LanguageSupport.parse(
    JSON.parse(
      readFileSync(
        new URL('../../../content/courses/en-a2-language-support.json', import.meta.url),
        'utf8',
      ),
    ),
  ),
);

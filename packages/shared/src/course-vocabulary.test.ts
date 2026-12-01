import { expect, it } from 'vitest';
import { courseVocabularyRange } from './course-vocabulary';

it('counts distinct meanings on each reachable route, excluding repeats and grammar', () => {
  const word = (title: string, meaning: string) => ({ kind: 'word', title, meaning });
  expect(courseVocabularyRange([
    { notes: [word('Bank', 'банк'), word(' bank ', 'банк'), { kind: 'grammar', title: 'Past', meaning: 'прошедшее' }] },
    { route: 'D', notes: [word('bank', 'берег'), word('ticket', 'билет')] },
    { route: 'F', notes: [word('ticket', 'билет')] },
  ])).toEqual({ min: 2, max: 3 });
});

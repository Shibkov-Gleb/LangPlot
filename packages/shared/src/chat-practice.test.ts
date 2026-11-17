import { describe, expect, it } from 'vitest';
import { PlayablePackage } from './content';
import { lessonChatPractice } from './chat-practice';
import first from '../../../content/lessons/last-row.json';
import later from '../../../content/lessons/blank-field.json';

describe('messenger lesson practice', () => {
  it('prioritizes the words practised in this lesson', () => {
    const practice = lessonChatPractice(PlayablePackage.parse(first));
    expect(practice.vocabulary.slice(0, 6).map((word) => word.word)).toEqual([
      'passenger',
      'timetable',
      'fare',
      'ticket office',
      'coach',
      'subway',
    ]);
    expect(practice.grammar.map((rule) => rule.skillId)).toEqual(['g04']);
  });
  it('uses the current grammar even when objectives include the old curriculum', () => {
    const practice = lessonChatPractice(PlayablePackage.parse(later));
    expect(practice.grammar.map((rule) => rule.skillId)).toEqual(['g23']);
    expect(practice.vocabulary.map((word) => word.word)).toContain('direction');
    expect(practice.vocabulary.map((word) => word.word)).not.toContain('passenger');
  });
});

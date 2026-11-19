import { describe, expect, it } from 'vitest';
import first from '../../../content/lessons/last-row.json';
import second from '../../../content/lessons/tea-at-the-door.json';
import fourth from '../../../content/lessons/episode-16.json';
import { PlayablePackage } from './content';
import { GameState } from './contracts';
import { initialState } from './engine';
import {
  exerciseContinueChoiceId,
  lessonActionChoice,
  lessonScene,
  lessonTransition,
} from './lesson-engine';

describe('single-attempt exercise feedback', () => {
  it.each([first, second, fourth])(
    'locks the first wrong answer and persists its explanation for schema $schemaVersion',
    (source) => {
      const content = PlayablePackage.parse(source);
      const task = content.scenes.find((s) => s.exercise && !s.exercise.review)!;
      const wrong = task.choices.find((c) => c.id !== task.exercise!.correct)!;
      const state = { ...initialState(content), sceneId: task.id };
      expect(lessonActionChoice(content, state, exerciseContinueChoiceId)).toBeUndefined();
      expect(() => lessonTransition(content, state, exerciseContinueChoiceId, [], false)).toThrow(
        'INVALID_CHOICE',
      );
      const answered = GameState.parse(
        JSON.parse(JSON.stringify(lessonTransition(content, state, wrong.id, [], false))),
      );
      expect(answered.sceneId).toBe(task.id);
      expect(answered.exerciseResult).toEqual({
        sceneId: task.id,
        selectedChoiceId: wrong.id,
        correctChoiceId: task.exercise!.correct,
      });
      expect(answered.feedback).toBe(task.exercise!.feedback);
      for (const choice of task.choices) {
        expect(lessonActionChoice(content, answered, choice.id)).toBeUndefined();
        expect(() => lessonTransition(content, answered, choice.id, [], false)).toThrow(
          'INVALID_CHOICE',
        );
      }
      const continued = lessonTransition(content, answered, exerciseContinueChoiceId, [], false);
      expect(continued.exerciseResult).toBeUndefined();
      expect(continued.feedback).toBeUndefined();
      expect(continued.sceneId).toBe(
        task.choices.find((c) => c.id === task.exercise!.correct)!.target,
      );
      expect(continued.choices).toEqual([wrong.id]);
      expect(state.choices).toEqual([]);
    },
  );
  it('continues a failed generated review into the remaining queue without changing its result', () => {
    const content = PlayablePackage.parse(fourth);
    if (content.schemaVersion !== 4) throw Error('Expected schema four');
    const template = content.lesson.reviewTemplates[0]!;
    const scene = lessonScene(content, 'review.' + template.skill)!;
    const state = { ...initialState(content), sceneId: scene.id, reviewQueue: [] };
    const answered = lessonTransition(content, state, 'option-2', [], false);
    expect(answered.exerciseResult?.correctChoiceId).toBe('option-1');
    const continued = lessonTransition(content, answered, exerciseContinueChoiceId, [], false);
    expect(continued.sceneId).toBe(content.lesson.phone);
    expect(continued.choices).toEqual(['option-2']);
    expect(continued.exerciseResult).toBeUndefined();
  });
});

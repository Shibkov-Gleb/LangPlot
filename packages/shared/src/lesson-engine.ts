// V8 compatibility: existing editions retain their original behavior.
import { initialState, transition } from './engine';
import type { PlayablePackage } from './content';
import type { GameState } from './contracts';
import type { LessonView } from './lesson-view';
import { lessonChatPractice } from './chat-practice';
import { supportedExercise } from './learning-sequence';

export const reviewDays = [1, 3, 7, 14, 30];
export const exerciseContinueChoiceId = 'continue-exercise';
export const decisionFlag = (content: PlayablePackage) =>
  content.schemaVersion === 2 ? content.lesson.ticketFlag : content.lesson.decisionFlag;
export function lessonPhoneMode(content:PlayablePackage,state:GameState):'live'|'history'{
 if((content.schemaVersion!==5&&(content.schemaVersion !== 6 && (content.schemaVersion !== 7 && content.schemaVersion !== 8))))return 'live';
 return content.lesson.phoneVariants.find(v=>(state.flags[v.when.flag]??false)===v.when.equals)?.mode??content.lesson.phoneMode;
}
export function lessonPhoneHistory(content:PlayablePackage,state:GameState){
 if((content.schemaVersion!==5&&(content.schemaVersion !== 6 && (content.schemaVersion !== 7 && content.schemaVersion !== 8))))return undefined;
 return content.lesson.phoneVariants.find(v=>(state.flags[v.when.flag]??false)===v.when.equals)?.history??content.lesson.phoneHistory;
}
export function lessonContact(content: PlayablePackage, state: GameState) {
  if (content.schemaVersion === 2) return undefined;
  const variant =
    (content.schemaVersion === 4 || content.schemaVersion === 5 || (content.schemaVersion === 6 || (content.schemaVersion === 7 || content.schemaVersion === 8)))
      ? content.lesson.phoneVariants.find(
          (v) => (state.flags[v.when.flag] ?? false) === v.when.equals,
        )
      : undefined;
  return variant
    ? {
        id: variant.contact,
        name: content.characters.find((c) => c.id === variant.contact)!.name,
        role: variant.role,
        context: variant.context,
        openings: variant.openings,
        reply: variant.reply,
      }
    : {
        id: content.lesson.contact,
        name: content.characters.find((c) => c.id === content.lesson.contact)!.name,
        role: content.lesson.contactRole,
        context: content.lesson.phoneContext,
        openings: content.lesson.openings,
        reply: content.lesson.reply,
      };
}
export function lessonScene(
  content: PlayablePackage,
  sceneId: string,
): PlayablePackage['scenes'][number] | undefined {
  const scene = content.scenes.find((s) => s.id === sceneId);
  if (scene || (content.schemaVersion !== 4 && content.schemaVersion !== 5 && (content.schemaVersion !== 6 && (content.schemaVersion !== 7 && content.schemaVersion !== 8)))) return scene;
  const template = content.lesson.reviewTemplates.find((t) => 'review.' + t.skill === sceneId);
  if (!template) return undefined;
  const choices=[template.answer, ...template.wrong].map((label, i) => ({
    id: 'option-' + (i + 1),label,target: i === 0 ? content.lesson.gate : sceneId,setFlags: {},
  }));
  if(content.schemaVersion===8){const rotation=[...template.skill].reduce((sum,c)=>sum+c.charCodeAt(0),0)%choices.length;for(let i=0;i<rotation;i++)choices.push(choices.shift()!);}
  return {
    id: sceneId,
    text: template.prompt,
    caption: template.caption,
    phase: 'practice' as const,
    layout: 'task' as const,
    resourceId: content.scenes[0]!.resourceId,
    speakerId:
      content.manifest.language === 'en'
        ? content.manifest.level === 'A1'
          ? 'ilya'
          : 'lev'
        : content.manifest.id.startsWith('langplot.de.a1.de-a1-v2-')
          ? 'artjom'
          : undefined,
    terminal: false,
    objectiveIds: [],
    marks: [],
    introduces: [],
    ...(content.schemaVersion===8?{practice:template.practice??{hint:'Вспомните значение в ситуации урока. Выберите форму, подходящую всему предложению.',solution:{text:template.prompt.replace('____',template.answer),translation:content.lesson.notes.find(n=>n.key===template.skill)?.meaning??'Восстановите смысл знакомой ситуации.',explanation:template.feedback}}}:{}),
    exercise: {
      skill: template.skill,
      correct: 'option-1',
      feedback: template.feedback,
      review: true,
      mode: 'recall',
      requires: [],
    },
    choices,
  };
}
export function reviewSkills(content: PlayablePackage) {
  return (content.schemaVersion === 4 || content.schemaVersion === 5 || (content.schemaVersion === 6 || (content.schemaVersion === 7 || content.schemaVersion === 8)))
    ? content.lesson.reviewTemplates.map((t) => t.skill)
    : content.scenes.flatMap((s) => (s.exercise?.review ? [s.exercise.skill] : []));
}
export function lessonActionChoice(content: PlayablePackage, state: GameState, choiceId: string) {
  const scene = lessonScene(content, state.sceneId);
  if (!state.exerciseResult) return scene?.choices.find((choice) => choice.id === choiceId);
  if (
    !scene?.exercise ||
    state.exerciseResult.sceneId !== scene.id ||
    choiceId !== exerciseContinueChoiceId
  )
    return undefined;
  const correct = scene.choices.find((choice) => choice.id === scene.exercise!.correct);
  return correct ? { ...correct, id: exerciseContinueChoiceId, label: 'Продолжить' } : undefined;
}
function resolveBranches(content: PlayablePackage, state: GameState) {
  let next = state;
  const visited = new Set<string>();
  while (content.scenes.find((s) => s.id === next.sceneId)?.layout === 'branch') {
    if (visited.has(next.sceneId)) throw new Error('BRANCH_LOOP');
    visited.add(next.sceneId);
    const scene = content.scenes.find((s) => s.id === next.sceneId)!;
    const choices = scene.choices.filter(
      (c) => !c.condition || (next.flags[c.condition.flag] ?? false) === c.condition.equals,
    );
    if (choices.length !== 1) throw new Error('AMBIGUOUS_BRANCH');
    next = transition(content, next, choices[0]!.id);
  }
  return next;
}
// A conditional first scene must be resolved before it reaches the player.
// Otherwise a resumed alternate timeline would expose the other arrival or
// leave the UI on a non-interactive branch node.
export function initialLessonState(content: PlayablePackage, flags: Record<string, boolean> = {}) {
  return resolveBranches(content, {
    ...initialState(content),
    flags: { ...((content.schemaVersion === 4 || content.schemaVersion === 5 || (content.schemaVersion === 6 || (content.schemaVersion === 7 || content.schemaVersion === 8))) ? content.lesson.initialFlags : {}), ...flags },
  });
}
export function lessonTransition(
  content: PlayablePackage,
  state: GameState,
  choiceId: string,
  dueSkills: string[],
  hasExchange: boolean,
) {
  const scene = lessonScene(content, state.sceneId);
  const choice = lessonActionChoice(content, state, choiceId);
  if (
    !scene ||
    !choice ||
    scene.layout === 'gate' ||
    scene.layout === 'branch' ||
    (scene.layout === 'phone' && !hasExchange && lessonPhoneMode(content,state)!=='history')
  )
    throw new Error('INVALID_CHOICE');
  const playable = content.scenes.some(s => s === scene)
    ? content
    : { ...content, scenes: [...content.scenes, scene] } as PlayablePackage;
  const continuing = !!state.exerciseResult;
  let next = resolveBranches(
    content,
    transition(playable, state, continuing ? scene.exercise!.correct : choiceId),
  );
  if (scene.exercise && !continuing && (choiceId !== scene.exercise.correct||content.schemaVersion===8||('practice'in scene&&scene.practice))) {
    return {
      ...state,
      choices: [...state.choices, choiceId],
      feedback: scene.exercise.feedback,
      exerciseResult: {
        sceneId: scene.id,
        selectedChoiceId: choiceId,
        correctChoiceId: scene.exercise.correct,
      },
    };
  }
  // Continuing acknowledges the explanation; it is not another learner answer.
  if (continuing) next = { ...next, choices: state.choices };
  if (next.sceneId === content.lesson.gate) {
    const queue =
      state.reviewQueue ??
      dueSkills
        .flatMap((skill) => {
          if ((content.schemaVersion === 4 || content.schemaVersion === 5 || (content.schemaVersion === 6 || (content.schemaVersion === 7 || content.schemaVersion === 8))))
            return content.lesson.reviewTemplates.some((t) => t.skill === skill)
              ? ['review.' + skill]
              : [];
          const review = content.scenes.find(
            (s) => s.exercise?.review && s.exercise.skill === skill,
          );
          return review ? [review.id] : [];
        })
        .slice(0, 2);
    const [first, ...rest] = queue;
    const destination =
      first ??
      (state.flags['review.only']
        ? content.scenes.find((s) => s.terminal)!.id
        : content.lesson.phone);
    return {
      ...next,
      sceneId: destination,
      visited: [...new Set([...next.visited, destination])],
      reviewQueue: rest,
    };
  }
  return state.reviewQueue ? { ...next, reviewQueue: state.reviewQueue } : next;
}
export function phoneOpening(content: PlayablePackage, state: GameState) {
  if (!state.visited.includes(content.lesson.phone)) return undefined;
  const chosen = state.flags[decisionFlag(content)];
  if (content.schemaVersion !== 2) return lessonContact(content, state)!.openings[chosen ? 0 : 1];
  return chosen ? content.lesson.keptOpening : content.lesson.givenOpening;
}
export function sceneSetting(content:PlayablePackage,state:GameState,scene:PlayablePackage['scenes'][number]){
 const variants=(content.schemaVersion === 7 || content.schemaVersion === 8)&&'settingVariants'in scene&&scene.settingVariants?scene.settingVariants:(content.schemaVersion===4||content.schemaVersion===5||content.schemaVersion===6||(content.schemaVersion === 7 || content.schemaVersion === 8))?content.lesson.settingVariants:[];
 return variants.find(v=>(state.flags[v.when.flag]??false)===v.when.equals);
}
export function lessonView(content: PlayablePackage, state: GameState): LessonView {
  const contact = lessonContact(content, state);
  const scene = lessonScene(content, state.sceneId);
  if (!scene) throw new Error('SCENE_NOT_FOUND');
  const phoneAvailable=phoneOpening(content,state)!==undefined;
  const independent='practice'in scene&&!!scene.practice;
  const exposePhone=(!independent&&content.schemaVersion!==8)||phoneAvailable;
  const resource = (id: string | undefined) => content.resources.find((r) => r.id === id)?.path;
  const setting = sceneSetting(content,state,scene);
  const peers = content.scenes.filter(
    (s) => s.phase === scene.phase && s.layout === scene.layout && !s.exercise?.review,
  );
  return {
    title: content.manifest.title,
    interaction:(content.schemaVersion === 7 || content.schemaVersion === 8)?content.lesson.interaction:undefined,
    postReview: state.flags['review.only'] ?? false,
    phase: scene.phase,
    layout: scene.layout,
    text:
      state.flags['review.only'] && scene.terminal
        ? 'Сверка журнала завершена. Записи расследования сохранены.'
        : (scene.layout === 'arrival'||(content.schemaVersion === 7 || content.schemaVersion === 8)&&scene.id.match(/^u\d+-arrival$/)) && setting
          ? setting.arrivalText
          : scene.text,
    speaker: content.characters.find((c) => c.id === scene.speakerId)?.name,
    backdrop: '/' + resource(setting?.resourceId ?? scene.resourceId),
    ambience: content.lesson.ambienceId ? '/' + resource(content.lesson.ambienceId) : undefined,
    cue: scene.cueId ? '/' + resource(scene.cueId) : undefined,
    speech: scene.voiceId ? '/' + resource(scene.voiceId) : undefined,
    dimLights: scene.dimLights,
    portrait: scene.portraitId ? '/' + resource(scene.portraitId) : undefined,
    notes: content.lesson.notes.filter((n) => scene.marks.some((m) => m.note === n.key)),
    marks: scene.marks,
    choices: scene.choices
      .filter(
        (c) => !c.condition || (state.flags[c.condition.flag] ?? false) === c.condition.equals,
      )
      .map((c) => ({ id: c.id, label: c.label, ...('translation' in c && typeof c.translation==='string'?{translation:c.translation}:{}) })),
    step: Math.max(1, peers.findIndex((s) => s.id === scene.id) + 1),
    steps: peers.length,
    taskNumber: scene.exercise?.number,
    taskTotal: scene.exercise?.total,
    artifact: scene.artifact,
    phoneAvailable,
    phoneMode:exposePhone?lessonPhoneMode(content,state):undefined,
    phoneHistory:exposePhone?lessonPhoneHistory(content,state):undefined,
    phonePractice: scene.layout === 'phone' ? lessonChatPractice(content, state) : undefined,
    caption: scene.caption,
    learningSupport: (content.schemaVersion === 6 || (content.schemaVersion === 7 || content.schemaVersion === 8)) && 'support' in scene && scene.support && scene.exercise
      ? { ...scene.support, mode: supportedExercise(content, state) ? 'supported' : 'recall' } : undefined,
    practiceHint:'practice'in scene&&scene.exercise?scene.practice?.hint:undefined,
    answerExplanation:state.exerciseResult&&'practice'in scene&&scene.practice?{...scene.practice.solution,correct:state.exerciseResult.selectedChoiceId===state.exerciseResult.correctChoiceId}:undefined,
    phoneSupport: exposePhone&&(content.schemaVersion === 6 || (content.schemaVersion === 7 || content.schemaVersion === 8)) && content.lesson.phoneSupport
      ? { ...content.lesson.phoneSupport, openingTranslation: ((content.schemaVersion === 7 || content.schemaVersion === 8)?content.lesson.phoneOpeningTranslations?.find(l=>l.text===phoneOpening(content,state))?.translation:undefined)??content.lesson.phoneSupport.openingTranslation[state.flags[decisionFlag(content)] ? 0 : 1] } : undefined,
    ...(content.schemaVersion !== 2
      ? {
          presentation: {
            ...content.lesson.presentation,
            ...((content.schemaVersion === 7 || content.schemaVersion === 8)&&'location'in scene&&scene.location?{location:scene.location}:{}),
            ...((content.schemaVersion === 7 || content.schemaVersion === 8)&&'time'in scene&&scene.time?{time:scene.time}:{}),
            ...(setting ? { location: setting.location } : {}),
          },
          contact: contact
            ? {
                name: contact.name,
                role: contact.role,
                context:!exposePhone?'':
                  content.manifest.language !== 'en' && (content.schemaVersion !== 6 && (content.schemaVersion !== 7 && content.schemaVersion !== 8))
                    ? 'Вспомните сцену и документ этой главы. Ответьте собеседнику, затем уточните одну деталь или скажите, что пока неизвестно.'
                    : contact.context,
              }
            : undefined,
        }
      : {}),
  };
}

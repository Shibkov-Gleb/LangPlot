// V8 compatibility: existing editions retain their original behavior.
import type { ContentPackage, PlayablePackage } from './content';
import type { GameState } from './contracts';

/** Only complete examples on the visited path establish an introduction. */
export function introducedSkills(content: PlayablePackage, state: GameState) {
  if ((content.schemaVersion !== 6 && (content.schemaVersion !== 7 && content.schemaVersion !== 8))) return new Set<string>();
  const skills = new Set(content.lesson.assumedSkills);
  for (const scene of content.scenes) {
    if (scene.id !== state.sceneId && state.visited.includes(scene.id) &&
        (scene.layout === 'line' || scene.layout === 'reading')) {
      for (const skill of scene.introduces) skills.add(skill);
    }
  }
  return skills;
}

export function supportedExercise(content: PlayablePackage, state: GameState) {
  if(content.schemaVersion===8)return false;
  if (content.schemaVersion !== 6 && content.schemaVersion !== 7) return false;
  const scene = content.scenes.find(s => s.id === state.sceneId);
  if(scene&&'practice'in scene&&scene.practice)return false;
  if (!scene?.exercise || scene.exercise.review) return false;
  const known = introducedSkills(content, state);
  return scene.exercise.mode === 'supported' || scene.exercise.requires.some(k => !known.has(k));
}

/** A forward must-analysis. Wrong-answer self loops cannot introduce knowledge. */
export function validateLearningSequence(content: ContentPackage): string[] {
  if ((content.schemaVersion !== 6 && (content.schemaVersion !== 7 && content.schemaVersion !== 8)) || !content.entrySceneId) return [];
  const errors: string[] = [];
  const scenes = new Map(content.scenes.map(s => [s.id, s]));
  const reachable = new Set<string>();
  const predecessors = new Map<string, Set<string>>();
  function visit(id: string) {
    if (reachable.has(id)) return;
    reachable.add(id);
    const scene = scenes.get(id);
    if (!scene) return;
    for (const edge of scene.choices.filter(c => !scene.exercise || c.id === scene.exercise.correct)) {
      if (edge.target === id) continue;
      const incoming = predecessors.get(edge.target) ?? new Set<string>();
      incoming.add(id); predecessors.set(edge.target, incoming); visit(edge.target);
    }
  }
  visit(content.entrySceneId);
  const universe = new Set([...content.lesson.assumedSkills, ...content.scenes.flatMap(s => s.introduces)]);
  const incoming = new Map([...reachable].map(id => [id, new Set(id === content.entrySceneId ? content.lesson.assumedSkills : universe)]));
  const outgoing = new Map([...reachable].map(id => [id, new Set(universe)]));
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of reachable) {
      const scene = scenes.get(id)!;
      const parents = [...(predecessors.get(id) ?? [])].map(p => outgoing.get(p)!);
      const before = id === content.entrySceneId ? new Set(content.lesson.assumedSkills) :
        new Set([...universe].filter(k => parents.length > 0 && parents.every(p => p.has(k))));
      const after = new Set([...before, ...(['line', 'reading'].includes(scene.layout) ? scene.introduces : [])]);
      if ([...after].sort().join('|') !== [...outgoing.get(id)!].sort().join('|')) changed = true;
      incoming.set(id, before); outgoing.set(id, after);
    }
  }
  for (const scene of content.scenes) {
    if (scene.introduces.length && !['line', 'reading'].includes(scene.layout))
      errors.push(scene.id + ': знакомство должно предшествовать заданию в полной реплике или пояснении.');
    if (!scene.exercise || scene.exercise.review || !reachable.has(scene.id)) continue;
    if(content.schemaVersion===8||('practice'in scene&&scene.practice)){
      const practice='practice'in scene?scene.practice:undefined;
      if(!practice)errors.push(scene.id+': нет самостоятельного задания с подсказкой и разбором.');
      if(scene.support)errors.push(scene.id+': готовый образец запрещён в самостоятельной практике.');
      if(scene.exercise.mode!=='recall')errors.push(scene.id+': самостоятельная практика не должна показывать образец.');
      if(practice&&practice.hint.includes(practice.solution.text))errors.push(scene.id+': подсказка раскрывает решение.');
      if(scene.choices.some(c=>Object.keys(c.setFlags).length||c.journalEntry))errors.push(scene.id+': учебный ответ не должен изменять сюжет.');
    }else if (!scene.support) errors.push(scene.id + ': нет образца и пояснения для поддержки.');
    if (scene.exercise.mode === 'recall') {
      if (!scene.exercise.requires.includes(scene.exercise.skill)) errors.push(scene.id + ': проверяемый навык отсутствует в prerequisites.');
      for (const key of scene.exercise.requires) if (!incoming.get(scene.id)?.has(key))
        errors.push(scene.id + ': ' + key + ' ещё не введён на каждом пути к заданию.');
    }
  }
  return errors;
}

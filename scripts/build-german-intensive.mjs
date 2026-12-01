import fs from 'node:fs';
import assert from 'node:assert/strict';
import { read, write, hash, norm, forms, surface,maskAnswer } from './german-intensive-data.mjs';
import { transfer } from './german-intensive-transfer.mjs';
const clone = structuredClone,
  optional = (p, f) => (fs.existsSync(p) ? read(p) : f),
  levels = process.argv
    .find((a) => a.startsWith('--level='))
    ?.slice(8)
    .split(',') ?? ['a1', 'a2', 'b1'],
  through = Number(process.argv.find((a) => a.startsWith('--through='))?.slice(10) ?? Infinity),
  phoneRegistry = read('content/courses/phone-flows.json');
for (const level of levels) {
  const dir = 'content/editorial/de-' + level + '-v4/',
    edition = read(dir + 'edition.json'),
    groups = read(dir + 'groups.json'),
    units = read(dir + 'units.json'),
    source = read('content/editorial/de-' + level + '-v2/source.json'),
    words = [...read(dir + 'vocabulary.json'), ...optional(dir + 'supplements.json', [])],
    wordByKey = new Map(words.map((w) => [w.key, w])),
    notesByKey = new Map(read(dir + 'notes.json').map((n) => [n.key, n])),
    guide = read(dir + 'study-guide.json'),
    additions = optional(dir + 'dialogue-additions.json', {}),
    documents = optional(dir + 'documents.json', {}),
    sceneEdits = optional(dir + 'scene-overrides.json', {}),
    meaningScopes=optional(dir+'meaning-scopes.json',{}),
    omissions = new Set(optional(dir + 'omissions.json', []).map(row=>row.scene)),
    overrides = optional(dir + 'practice-overrides.json', {}),
    reviewOverrides = optional(dir + 'review-overrides.json', {}),
    phoneOverrides = optional(dir + 'phones.json', {}),
    models = new Map(read(dir + 'practice-candidates.json').map((r) => [r.key, r.models])),
    catalog = {
      ...read('content/courses/de-' + level + '-v3-catalog.json'),
      edition: edition.id,
      sections: [],
    },
    study = { ...clone(guide), lessons: {} },
    support = {
      schemaVersion: 1,
      language: 'de',
      level: level.toUpperCase(),
      lines: [],
      vocabulary: [],
    },
    atlas = {
      ...read('content/courses/de-' + level + '-v3-story.json'),
      chapters: [],
      discoveries: [],
    },
    relocations = new Map(),
    curriculum = [],
    metrics = [],
    pending = [],
    audio = [],
    built = [],
    allActors = new Map(units.flatMap((u) => u.characters.map((c) => [c.id, c]))),
    bank = {D:[],F:[]},reviewPending=[],reviewTimeline=[],receptivePending=[],unusedNotes=[];
  const oldCurriculum = read('content/editorial/de-' + level + '-v3/curriculum.json');
  for(const article of guide.grammar){const note=notesByKey.get(article.key);if(note)note.title=article.title;}
  for(const scene of omissions)assert(!read('content/courses/de-'+level+'-v3-story.json').discoveries.some(d=>d.sources.some(s=>s.sceneId===scene)),'Cannot omit a journal source: '+scene);
  for (const group of groups.slice(0, through))
    for (const route of units.some((u) => u.source === group.sources[0] && u.route === 'F')
      ? ['D', 'F']
      : ['D']) {
      const slug =
          'de-' +
          level +
          '-v4-' +
          String(group.number).padStart(3, '0') +
          (route === 'F' ? 'b' : ''),
        packageId = 'langplot.de.' + level + '.' + slug,
        us = group.sources.map(
          (n) =>
            units.find((u) => u.source === n && u.route === route) ??
            units.find((u) => u.source === n && u.route === 'D'),
        ),
        first = us[0],
        last = us.at(-1),
        scenes = [],
        resources = new Map(),
        characters = new Map(),
        notes = new Map(),
        trs = new Map(),
        owners = new Map(),
        grammarKeys = new Set(),
        contexts = new Map(),
        newWords = group.newVocabulary;
      const sourceLastPackage=read('content/lessons/'+last.slug+'.json'),sourcePhone=sourceLastPackage.scenes.find(s=>s.id===sourceLastPackage.lesson.phone),sourceAfterPhone=sourcePhone?.choices[0]?.target,
        postPhoneEntry=last.nodes.some(s=>s.id===sourceAfterPhone)?sourceAfterPhone:undefined,
        sourceTerminalIds=new Set(sourceLastPackage.scenes.filter(s=>s.terminal).map(s=>s.id));
      const beforePending = pending.length;
      // Grammar revisits are supported by completed earlier chapters, not invented first exposure.
      // New vocabulary never receives this exemption: it must be introduced in this chapter.
      const priorGrammar=new Set(units.filter(u=>u.source<group.sources[0]).flatMap(u=>u.nodes.flatMap(s=>(s.marks??[]).map(m=>m.note))).filter(k=>notesByKey.get(k)?.kind==='grammar'));
      for (const key of group.words) {
        const w = wordByKey.get(key);
        notes.set(key, { key, kind: 'word', title: w.title, meaning: w.meaning });
      }
      for (const u of us) {
        const owner = 'r' + u.source + '-',
          rid = (id) => (id ? owner + id : undefined),
          background = rid(
            u.nodes.find((s) => s.resourceId)?.resourceId ??
              u.resources.find((r) => r.mediaType === 'image')?.id,
          );
        for (const r of u.resources) resources.set(rid(r.id), { ...clone(r), id: rid(r.id) });
        for (const c of u.characters) characters.set(c.id, { ...clone(c), knownFacts: [] });
        const body = source.blocks.find(
            (b) => b.number === u.source && !!b.alternate === (u.route === 'F') && !b.conditional,
          ),
          entry = u.nodes.find((s) => s.id === u.entry);
        assert(entry, slug + ' entry ' + u.entry);
        u.newEntry = entry.layout === 'arrival' ? entry.id : 'u' + u.source + '-v4-arrival';
        if (entry.layout !== 'arrival') {
          const stage = body.stage.filter((s) => !/^После\s+[АБAB]/.test(s)).at(-1);
          assert(stage, 'Missing stage ' + u.source);
          scenes.push({
            id: u.newEntry,
            layout: scenes.length ? 'reading' : 'arrival',
            phase: 'arrival',
            text: stage,
            resourceId: background,
            marks: [],
            introduces: [],
            learningOnly: false,
            choices: [{ id: 'next', label: 'Далее', target: u.entry, setFlags: {} }],
          });
        }
        for (const original of u.nodes) {
          if(omissions.has(original.id)){assert(original.choices.length===1&&!original.choices[0].condition&&!Object.keys(original.choices[0].setFlags??{}).length,'Unsafe omission '+original.id);continue;}
          const s = clone(original);
          for(const c of s.choices){const seen=new Set();while(omissions.has(c.target)){assert(!seen.has(c.target),'Omission loop');seen.add(c.target);const removed=u.nodes.find(n=>n.id===c.target);assert(removed,'Missing omitted target');c.target=removed.choices[0].target;}}
          const candidateEdit=sceneEdits[s.id+(u.route==='F'?'b':'')]??sceneEdits[s.id],edit=candidateEdit?.route&&candidateEdit.route!==u.route?undefined:candidateEdit;
          if(edit){assert.equal(edit.source,original.text,'Stale scene edit '+s.id);if(edit.text)s.text=edit.text;if(edit.caption)s.caption=edit.caption;}
          if (s.layout === 'arrival' && u !== first) s.layout = 'reading';
          s.resourceId = rid(s.resourceId) ?? background;
          s.portraitId = rid(s.portraitId);
          s.voiceId = rid(s.voiceId);
          if(edit?.speakerId){s.speakerId=edit.speakerId;s.portraitId=rid(u.nodes.find(n=>n.speakerId===edit.speakerId&&n.portraitId)?.portraitId);delete s.voiceId;}
          s.cueId = rid(s.cueId);
          if (s.settingVariants)
            s.settingVariants = s.settingVariants.map((v) => ({
              ...v,
              resourceId: rid(v.resourceId),
            }));
          delete s.support;
          s.introduces = [];
          s.marks = (edit?.marks??s.marks??[]).filter(m=>s.text.includes(m.text)&&(!meaningScopes[m.note]||meaningScopes[m.note].some(x=>x.scene===s.id&&x.source===s.text&&x.text===m.text)));
          for(const[key,spans]of Object.entries(meaningScopes))for(const span of spans.filter(x=>x.scene===s.id)){assert.equal(span.source,s.text,'Stale semantic mark '+s.id);if(!s.marks.some(m=>m.note===key))s.marks.push({note:key,text:span.text});}
          for (const m of s.marks) {
            const n = notesByKey.get(m.note);
            if (n) {
              notes.set(m.note, clone(n));
              s.introduces.push(m.note);
              if (n.kind === 'grammar') grammarKeys.add(n.key);
            }
          }
          scenes.push(s);
          owners.set(s.id, u);
          if (edit?.translation??u.translations[s.id]) trs.set(s.id, edit?.translation??u.translations[s.id]);
        }
        const lines =
            additions[String(u.source) + (u.route === 'F' ? 'b' : '')] ??
            additions[String(u.source)] ??
            [],
          target = scenes.find((s) => s.id === 'u' + u.source + '-decision');
        u.extraIds=[];
        if (lines.length) {
          assert(target, 'No dialogue join ' + u.source);
          const ids = lines.map((_, i) => 'u' + u.source + '-v4-dialogue-' + i);
          u.extraIds.push(...ids);
          for (const [i, l] of lines.entries()) {
            assert(allActors.has(l[0]), 'Unknown actor ' + l[0]);
            characters.set(l[0], { ...clone(allActors.get(l[0])), knownFacts: [] });
            const face = u.nodes.find((s) => s.speakerId === l[0] && s.portraitId)?.portraitId;
            const authoredMarks=Object.entries(l[3]??{}).map(([note,text])=>{assert(l[1].includes(text),'Invalid authored mark '+note);const w=wordByKey.get(note),n=notesByKey.get(note)??(w?{key:note,kind:'word',title:w.title,meaning:w.meaning}:undefined);assert(n,'Unknown authored note '+note);notes.set(note,clone(n));if(n.kind==='grammar')grammarKeys.add(note);return {note,text};});
            scenes.push({
              id: ids[i],
              layout: 'line',
              phase: 'dialogue',
              speakerId: l[0],
              text: l[1],
              ...(l[4]?{caption:l[4]}:{}),
              resourceId: background,
              ...(face ? { portraitId: rid(face) } : {}),
              marks: authoredMarks,
              introduces: authoredMarks.map(m=>m.note),
              learningOnly: false,
              choices: [
                { id: 'next', label: 'Далее', target: ids[i + 1] ?? target.id, setFlags: {} },
              ],
            });
            trs.set(ids[i], l[2]);
            owners.set(ids[i], u);
          }
        }
        const docs = documents[String(u.source) + (u.route === 'F' ? 'b' : '')] ?? documents[String(u.source)] ?? [];
        if (docs.length) {
          assert(target, 'No document join ' + u.source);
          const ids = docs.map((_, i) => 'u' + u.source + '-v4-document-' + i);
          u.extraIds.push(...ids);
          for (const [i, doc] of docs.entries()) {
            const docMarks=Object.entries(doc.marks??{}).map(([note,text])=>{assert(doc.text.includes(text),'Invalid document mark '+note);const n=notesByKey.get(note);assert(n,'Unknown document note '+note);notes.set(note,clone(n));if(n.kind==='grammar')grammarKeys.add(note);return{note,text};});
            scenes.push({id:ids[i],layout:'reading',phase:'dialogue',text:doc.text,caption:doc.caption,resourceId:background,marks:docMarks,introduces:docMarks.map(m=>m.note),learningOnly:false,choices:[{id:'next',label:'Далее',target:ids[i+1]??target.id,setFlags:{}}]});
            trs.set(ids[i],doc.translation);owners.set(ids[i],u);
          }
        }
        for(const[i,id]of u.extraIds.entries())scenes.find(s=>s.id===id).choices[0].target=u.extraIds[i+1]??'unresolved-outro';
      }
      const ids = new Set(scenes.map((s) => s.id));
      for (const u of us) {
        const next = us[us.indexOf(u) + 1],
          exit = next?.newEntry ?? 'gate';
        for (const s of scenes.filter((s) => owners.get(s.id) === u))
          for (const c of s.choices) {
            if(u===last&&postPhoneEntry&&sourceTerminalIds.has(c.target)){c.target='end';continue;}
            if (!ids.has(c.target)||c.target===next?.entry||c.target===next?.newEntry) c.target = u.extraIds.includes(s.id)?exit:(u.extraIds[0]??exit);
          }
      }
      const lastDecision = scenes.find((s) => s.id === 'u' + last.source + '-decision');
      if (!lastDecision) {
        pending.push({ slug, reason: 'No common practice join', source: last.source });
        continue;
      }
      // All counted units must have appeared in a full sentence, not a word list or an answer option.
      for (const key of group.words) {
        const w = wordByKey.get(key),
          matches = scenes
            .filter(
              (s) => s.layout === 'line' || (s.layout === 'reading' && !/[а-яё]/i.test(s.text)),
            )
            .filter((s) => s.marks.some((m) => m.note === key) || (!meaningScopes[key]&&surface(s.text, w.title)));
        for (const s of matches) {
          const text = s.marks.find((m) => m.note === key)?.text ?? surface(s.text, w.title);
          if (text && !s.marks.some((m) => m.note === key)) s.marks.push({ text, note: key });
          if (!s.introduces.includes(key)) s.introduces.push(key);
        }
        if (matches.length) contexts.set(key, matches);
        else if (w.novel)
          pending.push({ slug, key, title: w.title, reason: 'Needs narrative introduction' });
      }
      // Old conveyor editions also stored whole sample sentences and unshown repetitions
      // as vocabulary. Keep the new theory tied to what this chapter actually contains.
      for(const[key,note]of notes)if(note.kind==='word'&&!newWords.includes(key)&&!contexts.has(key)&&!scenes.some(s=>s.introduces.includes(key))){unusedNotes.push({slug,key,title:note.title,reason:'Unshown repetition or sentence model; retained in source/archive, not presented as vocabulary of this lesson.'});notes.delete(key);}
      const tasks = [],
        review = [];
      for (const key of [...newWords, ...[...grammarKeys].filter(k=>!priorGrammar.has(k))]) {
        const note = notes.get(key);
        if (!note) {
          pending.push({ slug, key, reason: 'Missing note' });
          continue;
        }
        let exercise = overrides[key];
        const examples =
          contexts.get(key) ??
          scenes.filter((s) => s.layout === 'line' && s.marks.some((m) => m.note === key));
        if (!exercise) {
          const candidates = [
            ...(models.get(key) ?? []),
            ...examples
              .filter((s) => trs.has(s.id))
              .map((s) => ({
                text: s.text,
                translation: trs.get(s.id),
                answer: s.marks.find((m) => m.note === key)?.text ?? surface(s.text, note.title),
              })),
          ];
          for (const c of candidates) {
            if (
              !c.answer ||
              !c.text.includes(c.answer) ||
              c.text.includes('____') ||
              /\s\/\s/.test(c.text)
            )
              continue;
            const changed = transfer(c.text, c.translation, {
              answer: c.answer,
              source: group.sources[0],
              level,
              seed: group.number,
            });
            if (changed) {
              exercise = { ...changed, wrong:c.wrong };
              break;
            }
          }
        }
        if (!exercise) {
          pending.push({
            slug,
            key,
            title: note.title,
            reason: 'Needs independent bilingual practice',
          });
          continue;
        }
        const model = examples[0];
        if (model) note.example = model.text.slice(0, 300);
        const wrong =
          exercise.wrong ??
          group.words
            .filter((k) => k !== key)
            .map((k) => forms(wordByKey.get(k).title)[0])
            .filter(
              (t) => t && t.toLocaleLowerCase('de') !== exercise.answer.toLocaleLowerCase('de'),
            )
            .slice(0, 2);
        if (wrong.length !== 2) {
          pending.push({ slug, key, reason: 'Needs reviewed distractors' });
          continue;
        }
        const prompt = maskAnswer(exercise.text,exercise.answer);
        if(!prompt){pending.push({slug,key,reason:'Answer must fill a complete word or phrase',text:exercise.text,answer:exercise.answer});continue;}
        const
          practice = {
            hint:
              exercise.hint ??
              (note.kind === 'grammar'
                ? 'Определите, о ком говорится, когда происходит действие и как связаны части предложения. Вспомните правило, показанное в диалоге.'
                : 'Подумайте о значении в этой ситуации: ' + note.meaning),
            solution: {
              text: exercise.text,
              translation: exercise.translation,
              explanation:
                note.kind === 'word'
                  ? 'Здесь выражение «' +
                    exercise.answer +
                    '» передаёт смысл: ' +
                    note.meaning +
                    '.'
                  : note.meaning,
            },
          },
          id = 'practice-' + key.replaceAll('.', '-'),
          task = {
            id,
            layout: 'task',
            phase: 'practice',
            text: prompt,
            caption:
              exercise.caption ?? 'Учебная ситуация по теме сцены. Восстановите смысл реплики.',
            resourceId: lastDecision.resourceId,
            marks: [],
            introduces: [],
            learningOnly: true,
            objectiveIds: [key],
            practice,
            exercise: {
              skill: key,
              correct: 'answer',
              feedback: 'Сопоставьте ответ с разбором.',
              review: false,
              mode: 'recall',
              requires: [key],
            },
            choices: [exercise.answer, ...wrong].map((label, i) => ({
              id: i ? 'other-' + i : 'answer',
              label,
              target: i ? id : '',
              setFlags: {},
            })),
          };
        const rotation = parseInt(hash(key).slice(0, 2), 16) % 3;
        for (let i = 0; i < rotation; i++) task.choices.push(task.choices.shift());
        tasks.push(task);
        let second=reviewOverrides[key];
        if(!second){const e=examples.find(s=>s.text!==exercise.text&&trs.has(s.id)&&maskAnswer(s.text,exercise.answer));if(e)second={text:e.text,translation:trs.get(e.id),answer:exercise.answer,wrong,caption:'Реконструкция записи журнала. Восстановите смысл фразы из сцены.'};}
        if(!second)second=transfer(exercise.text,exercise.translation,{answer:exercise.answer,source:group.sources[0],level,seed:group.number+1});
        if(!second){reviewPending.push({slug,key,title:note.title,text:exercise.text,reason:'Needs second bilingual context'});second=exercise;}
        const secondPrompt=maskAnswer(second.text,second.answer),secondPractice={hint:practice.hint,solution:{text:second.text,translation:second.translation,explanation:note.kind==='word'?'Здесь «'+second.answer+'» передаёт смысл: '+note.meaning+'.':note.meaning}};
        assert(secondPrompt,'Invalid review slot '+key);
        review.push({
          skill: key,
          prompt:secondPrompt,
          answer: second.answer,
          wrong:second.wrong??wrong,
          feedback: practice.solution.explanation.slice(0, 550),
          caption: second.caption??exercise.caption??'Сверка журнала · новая учебная ситуация',
          practice:secondPractice,
        });
      }
      // Errors from a receptive word in chat need a contextual return too.
      for(const note of notes.values()){
        if(review.some(t=>t.skill===note.key))continue;
        const examples=(contexts.get(note.key)??scenes.filter(s=>s.marks.some(m=>m.note===note.key))).filter(s=>trs.has(s.id));
        const model=examples.find(s=>{const span=s.marks.find(m=>m.note===note.key)?.text;return span&&maskAnswer(s.text,span);});
        if(!model){receptivePending.push({slug,key:note.key,title:note.title,reason:'Needs receptive review context'});continue;}
        const answer=model.marks.find(m=>m.note===note.key).text;
        const wrong=review.filter(t=>t.skill!==note.key&&t.answer.toLocaleLowerCase('de')!==answer.toLocaleLowerCase('de')).map(t=>t.answer).filter((t,i,a)=>a.indexOf(t)===i).slice(0,2);
        assert.equal(wrong.length,2,'Missing contextual distractors '+note.key);
        review.push({skill:note.key,prompt:maskAnswer(model.text,answer),answer,wrong,feedback:note.meaning.slice(0,550),caption:'Языковая реконструкция по материалам пройденного эпизода.',practice:{hint:'Вспомните значение и форму в знакомой ситуации. Полная запись появится после ответа.',solution:{text:model.text,translation:trs.get(model.id),explanation:note.meaning}}});
      }
      if (pending.length > beforePending) continue;
      if (tasks.length) {
        for (const s of scenes)
          for (const c of s.choices) if (c.target === 'gate') c.target = tasks[0].id;
        for (const [i, t] of tasks.entries())
          t.choices.find((c) => c.id === 'answer').target = tasks[i + 1]?.id ?? 'gate';
        scenes.push(...tasks);
      }
      const l = clone(last.lesson);
      l.notes = [...notes.values()];
      l.carryFlags = [...new Set(us.flatMap((u) => u.lesson.carryFlags ?? []))];
      l.exportFlags = [...new Set(us.flatMap((u) => u.lesson.exportFlags ?? []))];
      l.initialFlags = { ...first.lesson.initialFlags };
      delete l.initialFlags['story.route-f'];
      if(units.some(u=>u.source===group.sources[0]&&u.route==='F'))l.initialFlags['story.route-f']=route==='F';
      l.reviewTemplates = review;
      l.assumedSkills = [...priorGrammar];
      l.grammarGuides = [...grammarKeys].map((k) => clone(guide.grammar.find((g) => g.key === k)));
      l.phoneFlow = undefined;
      const oldEnd =
          oldCurriculum.find((c) => c.sources.at(-1) === last.source && c.route === route) ??
          oldCurriculum.find((c) => c.sources.at(-1) === last.source && c.route === 'D'),
        oldPackage = oldEnd ? read('content/lessons/' + oldEnd.slug + '.json') : undefined,
        flow = oldPackage
          ? phoneRegistry[oldPackage.manifest.id + '@' + oldPackage.manifest.version]
          : undefined,
        phone =
          phoneOverrides[String(last.source) + (route === 'F' ? 'b' : '')] ??
          phoneOverrides[String(last.source)];
      if (phone) {
        l.phoneVariants=last.lesson.phoneVariants?.filter(v=>v.mode==='history');
        if(phone.role)l.contactRole=phone.role;
        l.contact = phone.contact;
        l.openings = [phone.opening[0], phone.opening[0]];
        l.phoneContext = phone.goal;
        l.reply = phone.answers[0][2];
        l.phoneOpeningTranslations = [{ text: phone.opening[0], translation: phone.opening[1] }];
        l.phoneSupport = {
          mode: 'guided',
          openingTranslation: [phone.opening[1], phone.opening[1]],
          replies: phone.answers.map((a) => ({ text: a[0], translation: a[1] })),
          patterns: phone.answers.map((a) => a[0]),
        };
        l.phoneFlow = {
          id: slug + '-phone',
          version: '1.0.0',
          goal: phone.goal,
          entry: 'start',
          nodes: [
            {
              id: 'start',
              replies: phone.answers.map((a, i) => ({
                id: 'answer-' + i,
                intent: 'answer-' + i,
                text: a[0],
                translation: a[1],
                response: [{ text: a[2], translation: a[3] }],
                next: 'done',
                completes: true,
                evidenceAny: [],
              })),
            },
            {
              id: 'done',
              replies: [
                {
                  id: 'bye',
                  intent: 'bye',
                  text: 'Danke. Bis bald.',
                  translation: 'Спасибо. До скорого.',
                  response: [{ text: 'Bis bald.', translation: 'До скорого.' }],
                  next: 'done',
                  completes: true,
                  evidenceAny: [],
                },
              ],
            },
          ],
        };
      } else if (oldPackage && flow) {
        l.phoneFlow = clone(flow);
        l.phoneFlow.id = slug + '-phone';
        l.contact = oldPackage.lesson.contact;
        l.openings = clone(oldPackage.lesson.openings);
        l.phoneContext = oldPackage.lesson.phoneContext;
        l.reply = oldPackage.lesson.reply;
        l.phoneSupport = clone(oldPackage.lesson.phoneSupport);
        l.phoneVariants = clone(oldPackage.lesson.phoneVariants);
        l.phoneMode = oldPackage.lesson.phoneMode;
        l.phoneHistory = clone(oldPackage.lesson.phoneHistory);
      } else if (l.phoneMode !== 'history') {
        pending.push({ slug, source: last.source, reason: 'Needs reviewed phone flow' });
        continue;
      }
      // Keep the familiar, finite A1 greeting exchange, without repeating Lena's
      // opening after the player has already returned the greeting.
      if(level==='a1'&&group.number===1&&l.phoneFlow){
        for(const node of l.phoneFlow.nodes)for(const answer of node.replies)for(const line of answer.response)
          if(line.text==='Guten Morgen, Artjom.'){
            line.text='Danke, Artjom.';line.translation='Спасибо, Артём.';
          }
        l.reply='Danke, Artjom.';l.phoneFlow.version='1.0.1';
      }
      assert(characters.has(l.contact), 'Missing phone actor');
      l.ambienceId = l.ambienceId ? 'r' + last.source + '-' + l.ambienceId : undefined;
      l.settingVariants = [];
      l.gate = 'gate';
      l.phone = 'phone';
      for (const v of l.phoneVariants ?? [])
        if (!characters.has(v.contact))
          characters.set(v.contact, { ...clone(allActors.get(v.contact)), knownFacts: [] });
      const background = lastDecision.resourceId;
      scenes.push(
        {
          id: 'gate',
          layout: 'gate',
          phase: 'phone',
          text: 'Сверка журнала',
          resourceId: background,
          marks: [],
          introduces: [],
          choices: [{ id: 'next', label: 'Далее', target: 'phone', setFlags: {} }],
        },
        {
          id: 'phone',
          layout: 'phone',
          phase: 'phone',
          text: l.phoneContext,
          resourceId: background,
          marks: [],
          introduces: [],
          choices: [{ id: 'finish', label: 'Завершить урок', target: postPhoneEntry??'end', setFlags: {} }],
        },
        {
          id: 'end',
          layout: 'end',
          phase: 'end',
          text: 'Урок завершён. Материалы и переписка сохранены.',
          resourceId: background,
          marks: [],
          introduces: [],
          terminal: true,
          choices: [],
        },
      );
      for (const s of scenes) {
        s.marks = s.marks.filter((m) => notes.has(m.note) && s.text.includes(m.text));
        s.introduces = s.introduces.filter((k) => notes.has(k));
        if (s.voiceId) {
          const r = resources.get(s.voiceId),
            old = owners.get(s.id)?.nodes.find((x) => x.id === s.id);
          if (
            !old ||
            old.text !== s.text ||
            old.speakerId !== s.speakerId ||
            !r ||
            !fs.existsSync('apps/web/public/' + r.path)
          )
            delete s.voiceId;
        }
        if (s.layout === 'line' && !s.voiceId)
          audio.push({
            slug,
            sceneId: s.id,
            speaker: s.speakerId,
            text: s.text,
            reason: 'Новая или изменённая реплика; озвучка отложена пользователем.',
          });
      }
      const byId = new Map(scenes.map((s) => [s.id, s])),
        reachable = new Set();
      function visit(id) {
        if (reachable.has(id)) return;
        const s = byId.get(id);
        assert(s, 'Missing target ' + slug + '/' + id);
        reachable.add(id);
        s.choices.forEach((c) => visit(c.target));
      }
      visit(first.newEntry);
      const final = scenes.filter((s) => reachable.has(s.id)),
        used = new Set(
          final
            .flatMap((s) => [
              s.resourceId,
              s.portraitId,
              s.voiceId,
              s.cueId,
              ...(s.settingVariants ?? []).map((v) => v.resourceId),
            ])
            .filter(Boolean),
        );
      if (l.ambienceId) used.add(l.ambienceId);
      const spoken = final
          .filter((s) => s.layout === 'line')
          .reduce((n, s) => n + s.text.split(/\s+/).length, 0),
        estimate =
          spoken / { a1: 80, a2: 95, b1: 115 }[level] +
          tasks.length * 0.25 +
          newWords.length * 0.15 +
          grammarKeys.size * 0.7 +
          2,
        upper = Math.max(15, Math.ceil(estimate / 5) * 5);
      l.presentation = { ...l.presentation, duration: upper - 5 + '–' + upper + ' минут' };
      const p = {
        schemaVersion: 8,
        manifest: {
          ...clone(first.manifest),
          id: packageId,
          version: edition.version,
          title: group.title,
          description: source.title + ' · урок ' + group.number,
        },
        entrySceneId: first.newEntry,
        characters: [...characters.values()],
        resources: [...resources.values()].filter((r) => used.has(r.id)),
        learningObjectives: [...notes.values()].map((n) => ({ id: n.key, description: n.title })),
        scenes: final,
        lesson: l,
      };
      if (edition.published)
        assert.deepEqual(
          read('content/lessons/' + slug + '.json'),
          JSON.parse(JSON.stringify(p)),
          'Immutable ' + slug,
        );
      write('content/lessons/' + slug + '.json', p);
      built.push({ number: group.number, route, slug });
      if (route === 'D') {
        if (catalog.sections.at(-1)?.title !== group.section)
          catalog.sections.push({ title: group.section, lessons: [] });
        catalog.sections.at(-1).lessons.push({ number: group.number, slug });
      } else
        catalog.sections.at(-1).lessons.at(-1).routes = [
          { route: 'D', slug: slug.slice(0, -1) },
          { route: 'F', slug },
        ];
      const extraTopics=level==='b1'&&group.sources.at(-1)>=141?['Права, полномочия и независимая проверка','Записи дела, связь и порядок технических действий']:level==='a2'&&group.sources.at(-1)>=121?['Результаты работы, дальнейшие планы и отношения']:level==='a1'&&group.sources.at(-1)>=101?['Договорённости, документы и планы']:[];
      const topics = [...new Set([...us.flatMap((u) => guide.lessons[u.slug]?.vocabulary ?? []),...extraTopics])];
      study.lessons[slug] = { grammarKeys: [...grammarKeys], vocabulary: topics };
      curriculum.push({
        number: group.number,
        slug,
        route,
        sources: group.sources,
        newVocabulary: newWords,
        reviewVocabulary: group.reviewVocabulary,
        allSkills: tasks.map((t) => t.exercise.skill),
      });
      bank[route].push(...review);
      if(route==='D'&&!units.some(u=>u.source===group.sources[0]&&u.route==='F'))bank.F.push(...review);
      reviewTimeline.push({number:group.number,slug,route,shared:!units.some(u=>u.source===group.sources[0]&&u.route==='F'),templates:review});
      for (const s of final)
        if (trs.has(s.id))
          support.lines.push({
            packageId,
            sceneId: s.id,
            source: s.text,
            translation: trs.get(s.id),
          });
      for (const n of notes.values())
        if (n.kind === 'word' && n.example)
          support.vocabulary.push({ title: n.title, meaning: n.meaning, example: n.example });
      for (const u of us)
        for (const s of u.nodes) {
          const current = byId.get(s.id);
          if (current && reachable.has(s.id))
            relocations.set(u.manifest.id + '\0' + s.id, {
              packageId,
              sceneId: s.id,
              text: current.text,
            });
        }
      atlas.chapters.push({
        packageId,
        goal: group.title,
        recap: final.find((s) => s.layout === 'arrival')?.text ?? '',
        sources: [
          { packageId, sceneId: 'end', text: byId.get('end').text },
          { packageId, sceneId: first.newEntry, text: byId.get(first.newEntry).text },
        ],
      });
      metrics.push({
        slug,
        newVocabulary: newWords.length,
        spokenWords: spoken,
        tasks: tasks.length,
        estimatedMinutes: Number(estimate.toFixed(1)),
        missingVoices: final.filter((s) => s.layout === 'line' && !s.voiceId).length,
      });
    }
  for (const d of read('content/courses/de-' + level + '-v3-story.json').discoveries) {
    const refs = d.sources.map((s) => relocations.get(s.packageId + '\0' + s.sceneId));
    if (refs.every(Boolean) && d.sources.every((s, i) => s.text === refs[i].text))
      atlas.discoveries.push({ ...clone(d), sources: refs });
  }
  support.vocabulary = [
    ...new Map(support.vocabulary.map((v) => [v.title + '\0' + v.meaning, v])).values(),
  ];
  for (const [suffix, data] of Object.entries({
    catalog,
    'study-guide': study,
    'language-support': support,
    story: atlas,
    'review-timeline':reviewTimeline,
    review: {
      D: [...new Map(bank.D.map((t) => [t.skill, t])).values()],
      F: [...new Map(bank.F.map((t) => [t.skill, t])).values()],
    },
  }))
    write('content/courses/de-' + level + '-v4-' + suffix + '.json', data);
  write(dir + 'curriculum.json', curriculum);
  write(dir + 'metrics.json', metrics);
  write(dir + 'missing-audio.json', audio);
  write(dir + 'pending.json', pending);
  write(dir+'review-pending.json',reviewPending);
  write(dir+'receptive-review-pending.json',receptivePending);
  write(dir+'unused-source-notes.json',unusedNotes);
  console.log(level, built.length, 'built variants;', pending.length, 'editorial items remain');
}

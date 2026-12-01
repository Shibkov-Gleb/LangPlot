import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  unlinkSync,
} from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pcmWave } from '@langplot/agents';
import { projectRoot } from './voiceover.js';

type Line = {
  key: string;
  text: string;
  speaker: string;
  voice: string;
  direction: string;
  language?: string;
};
type Job = { name: string; keys: string[]; processed: boolean; model?:string; recipes?:Record<string,Line>; ignoredKeys?:string[] };
const sameRecipe=(a:Line|undefined,b:Line)=>!!a&&['key','text','speaker','voice','direction','language'].every(k=>a[k as keyof Line]===b[k as keyof Line]);
export function speechBatchState(lines: Line[], model: string) {
  const fingerprint = createHash('sha256')
    .update(
      JSON.stringify({
        model,
        lines,
        ...(model.startsWith('gemini-3.8-') ? { protocol: 'verbatim-native-v2' } : {}),
      }),
    )
    .digest('hex')
    .slice(0, 24);
  const directory = path.join(projectRoot, '.local/tts');
  return {
    fingerprint,
    directory,
    statePath: path.join(directory, 'batch-' + fingerprint + '.json'),
  };
}
export async function generateSpeechBatch(
  lines: Line[],
  pending: Line[],
  model: string,
  key: string,
  language: string,
  saveClip: (line: Line, bytes: Uint8Array, delivery?: { tempo: number }) => Promise<void>,
  signal: AbortSignal,
  resumeFingerprint?: string,
  requestedBatchSize=500,
) {
  if (
    ![
      'gemini-3.1-flash-tts-preview',
      'gemini-2.5-pro-preview-tts',
      'gemini-3.8-flash-tts',
      'gemini-3.8-flash-lite-tts',
    ].includes(model)
  )
    throw Error('TTS_BATCH_MODEL_UNSUPPORTED');
  const current = speechBatchState(lines, model);
  if(resumeFingerprint&&!/^[a-f0-9]{24}$/.test(resumeFingerprint))throw Error('BATCH_INVALID_RESUME');
  const fingerprint=resumeFingerprint??current.fingerprint,directory=current.directory,statePath=resumeFingerprint?path.join(directory,'batch-'+resumeFingerprint+'.json'):current.statePath;
  if(resumeFingerprint&&!existsSync(statePath))throw Error('BATCH_RESUME_NOT_FOUND');
  mkdirSync(directory, { recursive: true });
  const state: { jobs: Job[] } = existsSync(statePath)
    ? JSON.parse(readFileSync(statePath, 'utf8'))
    : { jobs: [] };
  const persist = () => {
    writeFileSync(statePath + '.tmp', JSON.stringify(state));
    renameSync(statePath + '.tmp', statePath);
  };
  const request = async (endpoint: string, body?: unknown, attempts=2,timeoutMs?:number) => {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/' + endpoint,
          {
            method: body ? 'POST' : 'GET',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': key,
              'Accept-Encoding': 'gzip',
              'User-Agent': 'LangPlot TTS (gzip)',
            },
            body: body ? JSON.stringify(body) : undefined,
            signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs??(body ? 60000 : 300000))]),
          },
        );
        if (!response.ok) {
          if(response.status===400){const detail=await response.json();if(/location is not supported/i.test(detail.error?.message??''))throw Error('TTS_LOCATION_UNSUPPORTED');throw Error('BATCH_HTTP_400');}
          if(response.status===401||response.status===403)throw Error('TTS_ACCESS_DENIED');
          if (response.status === 429) {
            const detail = await response.json();
            console.log(
              'Batch quota ' +
                JSON.stringify({
                  violations: detail.error?.details
                    ?.flatMap(
                      (d: {
                        violations?: {
                          quotaId?: string;
                          quotaMetric?: string;
                          quotaValue?: string;
                          quotaDimensions?: { model?: string };
                        }[];
                      }) => d.violations ?? [],
                    )
                    .map(
                      (v: {
                        quotaId?: string;
                        quotaMetric?: string;
                        quotaValue?: string;
                        quotaDimensions?: { model?: string };
                      }) => ({
                        id: v.quotaId,
                        metric: v.quotaMetric,
                        limit: v.quotaValue,
                        model: v.quotaDimensions?.model,
                      }),
                    ),
                  retry: detail.error?.details?.find((d: { '@type'?: string }) =>
                    d['@type']?.endsWith('RetryInfo'),
                  )?.retryDelay,
                }),
            );
          }
          throw Error('BATCH_HTTP_' + response.status);
        }
        return await response.json();
      } catch (error) {
        if(error instanceof Error&&['TTS_LOCATION_UNSUPPORTED','TTS_ACCESS_DENIED','BATCH_HTTP_400'].includes(error.message))throw error;
        if (signal.aborted || attempt >= attempts) throw error;
        await delay(10000 * (attempt + 1), undefined, { signal });
      }
    }
  };
  const covered = new Set(state.jobs.filter((j) => !j.processed).flatMap((j) => j.keys));
  const queue = pending.filter((line) => !covered.has(line.key));
  if(!Number.isInteger(requestedBatchSize)||requestedBatchSize<1||requestedBatchSize>500)throw Error('BATCH_INVALID_SIZE');
  const batchSize = requestedBatchSize;
  let offset = 0;
  const submit = async () => {
    const group = queue.slice(offset, offset + batchSize);
    const result = await request('models/' + model + ':batchGenerateContent', {
      batch: {
        display_name: 'LangPlot ' + language + ' voices ' + fingerprint + ' ' + offset,
        input_config: {
          requests: {
            requests: group.map((line) => ({
              metadata: { key: line.key },
              request: {
                contents: [
                  {
                    parts: [
                      {
                        text: model.startsWith('gemini-3.8-')
                          ? line.text
                          : [
                              'Perform one line for a language-learning visual novel.',
                              line.direction,
                              'Speak in ' +
                                (line.language ?? language) +
                                '. Natural measured pace. Read only the exact line below. No introduction, narration, music or sound effects.',
                              'Line:\n' + line.text,
                            ].join('\n'),
                      },
                    ],
                  },
                ],
                generationConfig: {
                  responseModalities: ['AUDIO'],
                  speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: line.voice } } },
                },
              },
            })),
          },
        },
      },
    });
    if (!/^batches\/[a-z0-9]+$/.test(result.name)) throw Error('BATCH_INVALID_RESPONSE');
    state.jobs.push({ name: result.name, keys: group.map((line) => line.key), processed: false,model,recipes:Object.fromEntries(group.map(line=>[line.key,{...line}])) });
    persist();
    console.log('Submitted batch ' + state.jobs.length + ' (' + group.length + ' lines)');
    offset += group.length;
  };
  const lookup = new Map(lines.map((line) => [line.key, line]));
  while (offset < queue.length || state.jobs.some((job) => !job.processed)) {
    // A slow status endpoint must not starve other finished jobs or new work.
    const probes=new Map(await Promise.all(state.jobs.filter(j=>!j.processed).map(async job=>{
      const cached=path.join(directory,'result-'+job.name.slice('batches/'.length)+'.json');
      if(existsSync(cached))return[job.name,{done:true}]as const;
      // metadata is an Any and can include the entire inline audio output.
      // Poll only the operation envelope; otherwise large finished jobs time out.
      try{return[job.name,await request(job.name+'?fields=name,done,error',undefined,0,30000)]as const;}
      catch(error){if(signal.aborted||error instanceof Error&&['TTS_LOCATION_UNSUPPORTED','TTS_ACCESS_DENIED','BATCH_HTTP_400'].includes(error.message))throw error;console.log('Status unavailable; retained '+job.name);return[job.name,undefined]as const;}
    })));
    for (const job of state.jobs.filter((j) => !j.processed)) {
      const probe=probes.get(job.name);if(!probe)continue;
      const probedStatus=probe.metadata?.state;
      if(['BATCH_STATE_FAILED','BATCH_STATE_CANCELLED','BATCH_STATE_EXPIRED'].includes(probedStatus))throw Error('Batch stopped: '+probedStatus);
      if(!probe.done)continue;
      const cachedResult = path.join(
        directory,
        'result-' + job.name.slice('batches/'.length) + '.json',
      );
      const result = existsSync(cachedResult)
        ? JSON.parse(readFileSync(cachedResult, 'utf8'))
        : await request(job.name+'?fields=name,done,error,response');
      if(result.error)throw Error('BATCH_OPERATION_FAILED_'+String(result.error.code??'unknown'));
      const status = result.metadata?.state;
      if (['BATCH_STATE_FAILED', 'BATCH_STATE_CANCELLED', 'BATCH_STATE_EXPIRED'].includes(status))
        throw Error('Batch stopped: ' + status);
      if (!result.done) continue;
      const destination = result.response;
      const rows = destination?.inlinedResponses?.inlinedResponses;
      if (!Array.isArray(rows)) throw Error('BATCH_MISSING_INLINE_RESULTS');
      let cursor = 0;
      const encode = async () => {
        while (cursor < rows.length) {
          const row = rows[cursor++];
          if(job.ignoredKeys?.includes(row.metadata?.key))continue;
          const line = lookup.get(row.metadata?.key);
          // A deliberate resume can harvest surviving keys after editorial changes.
          // Retired text is never attached to a different current utterance.
          if (!line) {if(resumeFingerprint)continue;throw Error('BATCH_UNKNOWN_LINE');}
          if(job.model&&job.model!==model||job.recipes&&!sameRecipe(job.recipes[line.key],line)||!job.recipes&&fingerprint!==current.fingerprint)throw Error('BATCH_RECIPE_CHANGED');
          const candidate = row.response?.candidates?.[0];
          const audio = candidate?.content?.parts?.find(
            (p: { inlineData?: unknown }) => p.inlineData,
          )?.inlineData;
          if (row.error || candidate?.finishReason !== 'STOP' || !audio?.data) {
            console.log(
              'Retry individually ' +
                line.key +
                ' (' +
                (row.error?.code ?? candidate?.finishReason ?? 'empty') +
                ')',
            );
            continue;
          }
          const rate = /rate=(\d+)/.exec(audio.mimeType);
          const bytes = Buffer.from(audio.data, 'base64');
          let waveBytes = bytes;
          if (audio.mimeType !== 'audio/wav') {
            if (!rate) throw Error('BATCH_INVALID_AUDIO');
            waveBytes = pcmWave(bytes, Number(rate[1]));
          }
          await saveClip(line, waveBytes, {
            tempo: model.startsWith('gemini-3.8-')
              ? line.direction.includes('85 to 100')
                ? 0.76
                : line.direction.includes('100 to 115')
                  ? 0.86
                  : line.direction.includes('120 to 135')
                    ? 0.96
                    : line.direction.includes('95 to 110')
                ? 0.82
                : line.direction.includes('115 to 130')
                  ? 0.94
                  : 1
              : 1,
          });
        }
      };
      await Promise.all(Array.from({ length: 6 }, encode));
      job.processed = true;
      persist();
      if (existsSync(cachedResult)) unlinkSync(cachedResult);
      console.log('Imported batch ' + job.name);
    }
    if (offset < queue.length && state.jobs.filter((job) => !job.processed).length < 4) {
      try {
        await submit();
      } catch (error) {
        if (!(error instanceof Error) || error.message !== 'BATCH_HTTP_429') throw error;
        console.log('Waiting for shared batch capacity');
      }
    }
    console.log(
      'Batches complete ' + state.jobs.filter((j) => j.processed).length + '/' + state.jobs.length,
    );
    if (offset < queue.length || state.jobs.some((job) => !job.processed))
      await delay(30000, undefined, { signal });
  }
}

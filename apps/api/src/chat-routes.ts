import { Prisma, type ChatExchange } from '@prisma/client';
import {
  ChatInput, freeChatLimit,
  ChatResponse,
  ChatResult,
  ContentPackage,
  GameState,
  MessagesResponse,
  OkResponse,
  phoneOpening,
  lessonPhoneMode,
  ConversationMemory,
  matchPhoneReply,advancePhone,phoneIntentReply,phoneReplies,phoneProgress,
} from '@langplot/shared';
import {
  createCharacterChat,
  DeepSeekChatProvider,
  LocalChatProvider,
  YandexChatProvider,
} from '@langplot/agents';
import { app } from './app.js';
import { db } from './db.js';
import { config } from './config.js';
import { ApiError } from './errors.js';
import { ownedPlay, assertMutablePlay } from './play-service.js';
import { courseAccess,livePackage,requireLessonPlayer } from './guest-lesson.js';
import { characterContext } from './chat-context.js';
import { storyMemory } from './chat-memory.js';
import { chatLearningProfile } from './chat-learning-profile.js';
import{phoneSession,phoneView}from'./phone-service.js';
import{archivedPackageIds}from'./course-catalog.js';

const controllers = new Map<string, { attempt: number; controller: AbortController }>();
const key = process.env.DEEPSEEK_API_KEY || process.env.DEEPSEEK_API;
const chain = createCharacterChat(
  config.CHAT_PROVIDER === 'yandex'
    ? new YandexChatProvider(
        process.env.YANDEX_API_KEY!,
        config.YANDEX_FOLDER_ID!,
        config.YANDEX_MODEL,
      )
    : config.CHAT_PROVIDER === 'deepseek' && key
      ? new DeepSeekChatProvider(key, config.DEEPSEEK_MODEL)
      : new LocalChatProvider(),
);
export function exchangeDto(message: ChatExchange) {
  const result = ChatResult.safeParse(message.result);
  return {
    id: message.id,
    requestId: message.requestId,
    text: message.text,
    reply: message.reply,
    replies:
      result.success && result.data.messages
        ? result.data.messages
        : message.reply
          ? [message.reply]
          : [],
    translations: result.success ? result.data.translations ?? [] : [],
    suggestedReplies: result.success ? result.data.suggestedReplies ?? [] : [],
    status: message.status,
    errorCode: message.errorCode,
    source:message.source as 'script'|'llm'|'legacy',
    ...(message.input&&typeof message.input==='object'&&!Array.isArray(message.input)?{replyId:(message.input as Record<string,unknown>).replyId,phoneRevision:(message.input as Record<string,unknown>).phoneRevision}:{}),
    createdAt: message.createdAt.toISOString(),
  };
}
const json = (value: unknown) => value as Prisma.InputJsonValue;
export async function recoverChats() {
  await db.chatExchange.updateMany({
    where: { status: 'pending' },
    data: { status: 'failed', errorCode: 'INTERRUPTED' },
  });
}
function quotaKey(packageId:string){
  const lesson=livePackage(packageId);
  return lesson?[lesson.course.language,lesson.course.level,lesson.number].join('/'):null;
}
async function remaining(tx:Prisma.TransactionClient,userId:string,key:string){
  const used=await tx.chatExchange.count({where:{freeLesson:key,status:{in:['completed','pending']},playthrough:{userId}}});
  return Math.max(0,freeChatLimit-used);
}
const modelAvailable=config.CHAT_PROVIDER!=='none'&&(config.CHAT_PROVIDER!=='deepseek'||!!key);
const external=['deepseek','yandex'].includes(config.CHAT_PROVIDER);
export function registerChatRoutes() {
  app.post('/api/plays/:id/chat-consent',requireLessonPlayer, async(req,res)=>{
    await ownedPlay(String(req.params.id),req.user!.id,req.user!.role);
    if(req.body?.granted!==true && req.body?.granted!==false)throw new ApiError(400,'INVALID_CHOICE','Укажите выбор.');
    await db.user.update({where:{id:req.user!.id},data:{chatConsentAt:req.body.granted?new Date():null}});
    res.json({ok:true});
  });
  app.get('/api/plays/:id/messages', requireLessonPlayer, async (req, res) => {
    const play = await ownedPlay(String(req.params.id), req.user!.id, req.user!.role);
    const content = ContentPackage.parse(play.contentVersion.data);
    const opening =
      content.schemaVersion !== 1 ? phoneOpening(content, GameState.parse(play.state)) : undefined;
    if (content.schemaVersion !== 1 && !opening)
      throw new ApiError(409, 'PHONE_LOCKED', 'Переписка откроется в конце урока.');
    const messages = await db.chatExchange.findMany({
      where: { playthroughId: play.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
    });
    const phone=content.schemaVersion!==1&&!archivedPackageIds.has(content.manifest.id)?await phoneView(play.id,content,GameState.parse(play.state)):undefined;
    const budgetKey=await courseAccess(req)==='full'?null:quotaKey(play.contentVersion.packageId);
    res.json(MessagesResponse.parse({ remaining:budgetKey?await remaining(db,play.userId,budgetKey):null,canWrite:modelAvailable,consentRequired:external&&!req.user!.chatConsentAt,opening, messages: messages.reverse().map(exchangeDto),phone }));
  });
  app.post('/api/plays/:id/messages', requireLessonPlayer, async (req, res) => {
    const input = ChatInput.parse(req.body);
    const play = await ownedPlay(String(req.params.id), req.user!.id, req.user!.role);
    assertMutablePlay(play);
    const bound = ContentPackage.parse(play.contentVersion.data);
    if(bound.schemaVersion!==1&&lessonPhoneMode(bound,GameState.parse(play.state))==='history')
      throw new ApiError(409,'CHAT_READ_ONLY','Это сохранённая запись. Новые сообщения в неё не отправляются.');
    const identity = { playthroughId: play.id, requestId: input.requestId };
    const freeLesson=await courseAccess(req)==='full'?null:quotaKey(play.contentVersion.packageId);
    const claimed = await db.$transaction(async (tx) => {
      // Serialize reservations across replays and concurrent claim of the guest account.
      if(freeLesson)await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${play.userId} FOR UPDATE`;
      const [row] = await tx.$queryRaw<
        { state: Prisma.JsonValue; userId: string }[]
      >`SELECT state, "userId" FROM "Playthrough" WHERE id = ${play.id} AND "historyOnly" = FALSE FOR UPDATE`;
      if (!row || row.userId !== req.user!.id)
        throw new ApiError(404, 'PLAY_NOT_FOUND', 'Прохождение не найдено.');
      const state = GameState.parse(row.state);
      const existing = await tx.chatExchange.findUnique({
        where: { playthroughId_requestId: identity },
      });
      if (existing && existing.text !== input.text)
        throw new ApiError(409, 'IDEMPOTENCY_CONFLICT', 'Идентификатор сообщения уже использован.');
      if(existing?.input&&JSON.stringify(ChatInput.parse(existing.input))!==JSON.stringify(input))throw new ApiError(409,'IDEMPOTENCY_CONFLICT','Параметры сообщения уже сохранены.');
      if (existing?.status === 'completed' || existing?.status === 'pending')
        return { exchange: existing, state, run: false };
      if (bound.schemaVersion !== 1) {
        if (!phoneOpening(bound, state))
          throw new ApiError(409, 'PHONE_LOCKED', 'Переписка откроется в конце урока.');
        if (state.sceneId !== bound.lesson.phone)
          throw new ApiError(409, 'LESSON_FINISHED', 'Эта переписка завершена.');
      }
      if (await tx.chatExchange.findFirst({ where: { playthroughId: play.id, status: 'pending' } }))
        throw new ApiError(409, 'CHAT_BUSY', 'Собеседник ещё отвечает на предыдущее сообщение.');
      const phone=bound.schemaVersion!==1?await phoneSession(tx,play.id,bound,state):undefined;
      if(phone&&input.phoneRevision!==undefined&&input.phoneRevision!==phone.session.revision)throw new ApiError(409,'PHONE_CHANGED','Разговор уже продолжился. Обновите сообщения.');
      const scripted=phone?matchPhoneReply(phone.session,input.text,state.flags,input.replyId):undefined;
      if(input.replyId&&!scripted)throw new ApiError(409,'PHONE_REPLY_CHANGED','Этот готовый ответ изменён или уже недоступен.');
      if(phone&&scripted){
        const next=advancePhone(phone.session,scripted),result={reply:scripted.response.map(r=>r.text).join('\n\n'),messages:scripted.response.map(r=>r.text),translations:scripted.response.map(r=>r.translation),suggestedReplies:[],intent:'message',observations:[],suggestedFlags:{}};
        const exchange=existing
          ?await tx.chatExchange.update({where:{id:existing.id},data:{text:input.text,input:json(input),source:'script',status:'completed',reply:result.reply,result:json(result),errorCode:null,attempt:{increment:1}}})
          :await tx.chatExchange.create({data:{...identity,text:input.text,input:json(input),source:'script',status:'completed',reply:result.reply,result:json(result)}});
        await tx.phoneProgress.update({where:{id:phone.row.id},data:{state:json(next)}});
        const old=await tx.conversationMemory.findUnique({where:{playthroughId_contactId:{playthroughId:play.id,contactId:phone.contactId}}});
        const memory=ConversationMemory.safeParse(old?.state),stateMemory={version:1,facts:[...(memory.success?memory.data.facts:[]).slice(-31),{key:'report:'+exchange.id,value:input.text.slice(0,400),kind:'reported',sourceTurnId:exchange.id,quote:input.text.slice(0,500)}],answeredQuestions:memory.success?memory.data.answeredQuestions:[],closed:scripted.intent==='goodbye'};
        await tx.conversationMemory.upsert({where:{playthroughId_contactId:{playthroughId:play.id,contactId:phone.contactId}},create:{playthroughId:play.id,contactId:phone.contactId,state:json(stateMemory),lastExchangeId:exchange.id},update:{state:json(stateMemory),lastExchangeId:exchange.id}});
        return{exchange,state,run:false};
      }
      if(external&&!req.user!.chatConsentAt)throw new ApiError(403,'CHAT_CONSENT','Подтвердите согласие для свободной переписки или выберите готовый ответ.');
      if(freeLesson && !await remaining(tx,play.userId,freeLesson))throw new ApiError(429,'FREE_CHAT_LIMIT','Свободные сообщения закончились. Выберите готовый ответ.');
      if (config.CHAT_PROVIDER === 'none' || (config.CHAT_PROVIDER === 'deepseek' && !key))
        throw new ApiError(503, 'MODEL_NOT_CONFIGURED', 'Модель переписки не настроена. Можно выбрать готовый ответ.');
      const exchange = existing
        ? await tx.chatExchange.update({
            where: { id: existing.id },
            data: { freeLesson,status: 'pending', errorCode: null, attempt: { increment: 1 } },
          })
        : await tx.chatExchange.create({ data: { ...identity,freeLesson, text: input.text,input:json(input),source:'llm' } });
      return { exchange, state, run: true };
    });
    const exchange = claimed.exchange;
    if (!claimed.run) {
      res
        .status(exchange.status === 'pending' ? 202 : 200)
        .json(ChatResponse.parse({ exchange: exchangeDto(exchange),phone:bound.schemaVersion!==1?await phoneView(play.id,bound,claimed.state):undefined }));
      return;
    }
    const attempt = exchange.attempt;
    const controller = new AbortController();
    controllers.set(exchange.id, { attempt, controller });
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(['deepseek', 'yandex'].includes(config.CHAT_PROVIDER) ? 55000 : 8000),
    ]);
    const onClose = () => {
      if (!res.writableEnded) controller.abort();
    };
    res.on('close', onClose);
    // Pending exchanges are polled by the messenger. Do not hold the HTTP
    // connection through memory extraction, generation and review.
    if (['deepseek', 'yandex'].includes(config.CHAT_PROVIDER))
      res.status(202).json(ChatResponse.parse({exchange:exchangeDto(exchange)}));
    try {
      const character = characterContext(bound, claimed.state);
      const flow=bound.schemaVersion!==1?await db.$transaction(tx=>phoneSession(tx,play.id,bound,claimed.state)):undefined;
      const contactId = character.character?.id ?? 'contact';
      const savedMemory = await db.conversationMemory.findUnique({where:{playthroughId_contactId:{playthroughId:play.id,contactId}}});
      const memory = ConversationMemory.safeParse(savedMemory?.state);
      const history = await db.chatExchange.findMany({
        where: { playthroughId: play.id, status: 'completed' },
        orderBy: { updatedAt: 'desc' },
        take: savedMemory ? 10 : 500,
      });
      let result = await chain.invoke(
        {
          ...characterContext(
            bound,
            claimed.state,
            await storyMemory(
              play.userId,
              bound.manifest.id,
              claimed.state,
              play.createdAt,
              input.text +
                ' ' +
                history
                  .slice(0, 2)
                  .map((m) => m.text)
                  .join(' '),
            ),
          ),
          memoryHistory: [...history].reverse().map(m=>({id:m.id,text:m.text,reply:m.reply!})),
          memory: memory.success ? memory.data : undefined,
          turnId: exchange.id,
          learningProfile: bound.schemaVersion === 1 ? undefined : await chatLearningProfile(bound,claimed.state,play.userId),
          phone:flow?{goal:phoneProgress(flow.session,claimed.state.flags).goal,completed:flow.session.completed,step:flow.session.stepId,replies:phoneReplies(flow.session,claimed.state.flags).map(r=>({intent:r.intent,text:r.text}))}:undefined,
          history: history.reverse().slice(-10).map((m) => ({ text: m.text, reply: m.reply! })),
          text: input.text,
          retry: attempt > 1,
        },
        { signal, callbacks: [] },
      );
      signal.throwIfAborted();
      if (Object.keys(result.suggestedFlags).length) throw Error('UNAUTHORIZED_STATE_CHANGE');
      const allowedSkills = new Set(bound.learningObjectives.map((o) => o.id));
      if (result.observations.some((o) => !allowedSkills.has(o.skillId)))
        throw Error('UNKNOWN_SKILL');
      await db.$transaction(async (tx) => {
        // A guest may have saved the run to an account while the model was answering.
        const [current] = await tx.$queryRaw<
          { userId: string }[]
        >`SELECT "userId" FROM "Playthrough" WHERE id = ${play.id} FOR UPDATE`;
        if (!current) return;
        signal.throwIfAborted();
        const changed = await tx.chatExchange.updateMany({
          where: { id: exchange.id, status: 'pending', attempt },
          data: { status: 'completed', reply: result.reply, result: json(result), errorCode: null },
        });
        if (!changed.count) return;
        if(flow){
          const saved=await tx.phoneProgress.findUniqueOrThrow({where:{id:flow.row.id}}),currentPhone=(await import('@langplot/shared')).PhoneSession.parse(saved.state);
          if(currentPhone.revision===flow.session.revision){
            const reply=phoneIntentReply(currentPhone,result.phoneIntent,input.text,claimed.state.flags);
            if(reply){result={...result,reply:reply.response.map(r=>r.text).join('\n\n'),messages:reply.response.map(r=>r.text),translations:reply.response.map(r=>r.translation)};await tx.chatExchange.update({where:{id:exchange.id},data:{reply:result.reply,result:json(result)}});await tx.phoneProgress.update({where:{id:saved.id},data:{state:json(advancePhone(currentPhone,reply))}});}
          }
        }
        if (result.memory) await tx.conversationMemory.upsert({
          where:{playthroughId_contactId:{playthroughId:play.id,contactId}},
          create:{playthroughId:play.id,contactId,state:json(result.memory),lastExchangeId:exchange.id},
          update:{state:json(result.memory),lastExchangeId:exchange.id},
        });
        if (bound.schemaVersion === 1 || result.observations.length)
          await tx.learningAttempt.create({
            data: {
              userId: current.userId,
              language: play.language,
              sourceId: exchange.id,
              observations: json(result.observations),
            },
          });
        for (const observation of result.observations) {
          const skill = {
            userId: current.userId,
            language: play.language,
            skillId: observation.skillId,
          };
          await tx.skillState.upsert({
            where: { userId_language_skillId: skill },
            create: { ...skill, attempts: 1, successes: observation.outcome === 'success' ? 1 : 0 },
            update: {
              attempts: { increment: 1 },
              successes: { increment: observation.outcome === 'success' ? 1 : 0 },
            },
          });
        }
      });
    } catch (error) {
      const reason =
        error instanceof Error &&
        ['INVALID_MODEL_RESPONSE', 'MODEL_RATE_LIMITED', 'PROVIDER_UNAVAILABLE'].includes(
          error.message,
        )
          ? error.message
          : error instanceof Error
            ? error.name
            : 'UNKNOWN';
      console.warn('CHARACTER_CHAT_FAILURE', { provider: config.CHAT_PROVIDER, reason });
      const code = signal.aborted
        ? controller.signal.aborted
          ? 'CANCELLED'
          : 'TIMEOUT'
        : error instanceof Error && error.message === 'MODEL_RATE_LIMITED'
          ? 'RATE_LIMITED'
          : 'PROVIDER_UNAVAILABLE';
      await db.chatExchange.updateMany({
        where: { id: exchange.id, status: 'pending', attempt },
        data: { status: code === 'CANCELLED' ? 'cancelled' : 'failed', errorCode: code },
      });
    } finally {
      if (controllers.get(exchange.id)?.attempt === attempt) controllers.delete(exchange.id);
      res.off('close', onClose);
    }
    // Remote providers already returned 202. The run may have been removed
    // while the model was working; do not write a second HTTP response.
    if(res.destroyed||res.headersSent)return;
    const saved = await db.chatExchange.findUnique({ where: { id: exchange.id } });
    if(!saved)throw new ApiError(404,'PLAY_NOT_FOUND','Прохождение уже удалено.');
    res.json(ChatResponse.parse({ exchange: exchangeDto(saved),phone:bound.schemaVersion!==1?await phoneView(play.id,bound,claimed.state):undefined }));
  });
  app.post('/api/plays/:id/messages/:requestId/cancel', requireLessonPlayer, async (req, res) => {
    const play = await ownedPlay(String(req.params.id), req.user!.id, req.user!.role);
    assertMutablePlay(play);
    const exchange = await db.chatExchange.findUnique({
      where: {
        playthroughId_requestId: {
          playthroughId: play.id,
          requestId: String(req.params.requestId),
        },
      },
    });
    if (!exchange) throw new ApiError(404, 'MESSAGE_NOT_FOUND', 'Сообщение не найдено.');
    const cancelled = await db.chatExchange.updateMany({
      where: { id: exchange.id, status: 'pending', attempt: exchange.attempt },
      data: { status: 'cancelled', errorCode: 'CANCELLED' },
    });
    if (cancelled.count && controllers.get(exchange.id)?.attempt === exchange.attempt)
      controllers.get(exchange.id)?.controller.abort();
    res.json(OkResponse.parse({ ok: true }));
  });
}

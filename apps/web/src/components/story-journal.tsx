'use client';
import { useState } from 'react';
import { BookOpen, ChevronDown, MapPin, MessageCircle, Search, Users } from 'lucide-react';
import { StoryResponse, type StoryResponse as Story } from '@langplot/shared';
import { useStudyResource } from '@/lib/use-study-resource';
import { StoryTabs } from './story-tabs';
const kindNames = {
  observation: 'Наблюдение',
  testimony: 'Слова персонажей',
  question: 'Открытый вопрос',
};
function Discoveries({ rows }: { rows: Story['discoveries'] }) {
  return (
    <ul className="story-facts">
      {rows.map((row) => (
        <li key={row.id} data-kind={row.kind}>
          <span>
            {kindNames[row.kind]} <small>· Урок {row.chapter}</small>
          </span>
          <p>{row.text}</p>
          <small>{row.chapterTitle}</small>
        </li>
      ))}
    </ul>
  );
}
export function StoryJournal({
  endpoint,
  language = 'en',
}: {
  endpoint: string;
  language?: string;
}) {
  const { data: story, error, reload } = useStudyResource(endpoint, StoryResponse);
  const [tab, setTab] = useState('now');
  const [background, setBackground] = useState(false);
  const [selected, setSelected] = useState('lev');
  const [search, setSearch] = useState('');
  if (error)
    return (
      <div className="study-state">
        <p role="alert">{error}</p>
        <button className="button secondary" onClick={reload}>
          Повторить
        </button>
      </div>
    );
  if (!story)
    return (
      <p className="story-loading" role="status">
        Собираем записи о вашей истории…
      </p>
    );
  const characters = story.characters.filter((c) =>
    (c.name + ' ' + c.role).toLowerCase().includes(search.toLowerCase()),
  );
  const character = characters.find((c) => c.id === selected) ?? characters[0];
  return (
    <section className="story-journal" aria-label="Сюжет Последней переклички">
      <header className="story-heading">
        <div>
          <span className="study-kicker">Ваш сюжетный журнал</span>
          <h2>{story.title}</h2>
          <p>
            {story.scope === 'play'
              ? 'События к этому моменту выбранного прохождения.'
              : 'Контекст самой дальней главы этого пути. Внутри повторного урока — его собственная история.'}
          </p>
        </div>
        <button
          className="button secondary"
          onClick={() => setBackground(!background)}
          aria-expanded={background}
        >
          <BookOpen size={16} />
          {background ? 'Скрыть предысторию' : 'Как всё началось'}
          <ChevronDown size={15} />
        </button>
      </header>
      {background && (
        <section className="story-background" aria-label="Предыстория">
          <h3>До первого рейса</h3>
          {story.prologue.map((page) => (
            <article key={page.id}>
              <img
                src={page.image}
                alt={page.imageAlt}
                loading="lazy"
                style={{ objectPosition: page.imagePosition }}
              />
              <div>
                <span>{page.eyebrow}</span>
                <h4>{page.title}</h4>
                {page.paragraphs.map((text) => (
                  <p key={text}>{text}</p>
                ))}
              </div>
            </article>
          ))}
        </section>
      )}
      <StoryTabs
        label="Разделы сюжетного журнала"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'now', label: 'Сейчас' },
          { id: 'events', label: 'Хроника' },
          { id: 'people', label: 'Персонажи' },
        ]}
      />
      <div
        className="story-tab-content"
        role="tabpanel"
        aria-label={tab === 'now' ? 'Сейчас' : tab === 'events' ? 'Хроника' : 'Персонажи'}
        tabIndex={0}
      >
        {tab === 'now' ? (
          <>
            <article className="story-current">
              <span>
                <MapPin size={15} />
                {story.current?.location ?? 'Пермь → Олдер-Свитч'}
                {story.route && <b>{story.route === 'D' ? 'Путь с Оуэном' : 'Путь с Нэлл'}</b>}
              </span>
              <h3>
                {story.current
                  ? 'Урок ' + story.current.number + ' · ' + story.current.title
                  : 'Перед началом истории'}
              </h3>
              <p>{story.current?.context ?? story.introduction}</p>
              {story.current && (
                <div className="story-purpose">
                  <strong>{story.current.finished ? 'Задача этой главы' : 'Зачем вы здесь'}</strong>
                  <p>{story.current.goal}</p>
                </div>
              )}
            </article>
            {story.discoveries.length ? (
              <section>
                <h3>Что уже известно</h3>
                <p className="story-caption">
                  Последние записи. Наблюдение и рассказ человека отмечены отдельно: они могут
                  дополнять или уточнять друг друга.
                </p>
                <Discoveries rows={story.discoveries.slice(-6).reverse()} />
              </section>
            ) : (
              <p className="story-caption">
                События появятся здесь после знакомства с первым рейсом. Пока можно прочитать
                предысторию и познакомиться с героями.
              </p>
            )}
            {story.questions.length > 0 && (
              <section>
                <h3>Открытые вопросы</h3>
                <Discoveries rows={story.questions} />
              </section>
            )}
          </>
        ) : tab === 'events' ? (
          <>
            <h3>Что произошло</h3>
            <p className="story-caption">
              От новых событий к ранним. В каждой главе сохранены только увиденные реплики и ваше
              решение.
            </p>
            {story.chapters.length ? (
              <ol className="story-chronicle">
                {[...story.chapters].reverse().map((chapter) => (
                  <li key={chapter.slug}>
                    <details>
                      <summary>
                        <span>
                          Урок {chapter.number}
                          {chapter.route &&
                            (language !== 'en'
                              ? chapter.route === 'D'
                                ? ' · Основной маршрут'
                                : ' · Альтернативный маршрут'
                              : chapter.route === 'D'
                                ? ' · Депо с Оуэном'
                                : ' · Семьи с Нэлл')}
                          <strong>{chapter.title}</strong>
                        </span>
                        <span className="story-chapter-status">
                          {chapter.finished ? 'Пройден' : 'В процессе'}
                          <ChevronDown size={17} />
                        </span>
                      </summary>
                      <div className="story-chapter-copy">
                        <p>
                          {chapter.recap ??
                            chapter.setup ??
                            'Продолжите разговор, чтобы дополнить запись.'}
                        </p>
                        {!!chapter.decisions.length && (
                          <div className="story-decisions">
                            <strong>Ваше решение</strong>
                            {chapter.decisions.map((choice) => (
                              <p key={choice} lang={language}>
                                {choice}
                              </p>
                            ))}
                          </div>
                        )}
                        {!!chapter.evidence.length && (
                          <details className="story-evidence">
                            <summary>
                              Перечитать разговор <MessageCircle size={14} />
                            </summary>
                            {chapter.evidence.map((line) => (
                              <blockquote key={line.sceneId}>
                                <strong>{line.speaker ?? 'Наблюдение'}</strong>
                                <p lang={line.translation ? 'ru' : language}>
                                  {line.translation ?? line.text}
                                </p>
                                {line.translation && <small lang={language}>{line.text}</small>}
                              </blockquote>
                            ))}
                          </details>
                        )}
                      </div>
                    </details>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="story-empty">
                <BookOpen size={28} />
                <p>
                  Первый рейс ещё впереди. Хроника будет дополняться по мере знакомства с историей.
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <h3>Люди этой истории</h3>
            <p className="story-caption">
              Карточки знакомых героев дополняются по мере развития истории.
            </p>
            <label className="story-search">
              <Search size={17} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Найти персонажа"
                aria-label="Найти персонажа"
              />
            </label>
            <div className="story-people">
              <nav aria-label="Выбрать персонажа">
                {characters.map((c) => (
                  <button
                    key={c.id}
                    aria-pressed={character?.id === c.id}
                    onClick={() => setSelected(c.id)}
                  >
                    <Users size={15} />
                    <span>
                      {c.name}
                      <small>{c.role}</small>
                    </span>
                  </button>
                ))}
              </nav>
              {character ? (
                <article className="story-person" data-character={character.id} key={character.id}>
                  <header>
                    {character.portrait && <img src={character.portrait} alt={character.name} />}
                    <div>
                      <span>{character.role}</span>
                      <h4>{character.name}</h4>
                      <p>{character.description}</p>
                    </div>
                  </header>
                  {character.facts.length > 0 && (
                    <>
                      <h5>Что Лев узнал</h5>
                      <Discoveries rows={[...character.facts].reverse()} />
                    </>
                  )}
                  {!!character.recent.length && (
                    <details className="story-evidence">
                      <summary>
                        Последние слова персонажа <MessageCircle size={14} />
                      </summary>
                      {character.recent.map((line) => (
                        <blockquote key={line.chapter + line.sceneId}>
                          <strong>
                            Урок {line.chapter} · {line.chapterTitle}
                          </strong>
                          <p lang={line.translation ? 'ru' : language}>
                            {line.translation ?? line.text}
                          </p>
                        </blockquote>
                      ))}
                    </details>
                  )}
                </article>
              ) : (
                <p>Персонаж не найден.</p>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

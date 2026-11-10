import Image from 'next/image';
import Link from 'next/link';
import { SceneCTA } from '@/components/scene-cta';
import {
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  Headphones,
  MessagesSquare,
  GitBranch,
  Sparkles,
  BookOpen,
  Globe2,
  Check,
} from 'lucide-react';
import { Brand } from '@/components/brand';
import { RevealController } from '@/components/reveal';

const faqs = [
  [
    'Что такое LangPlot?',
    'Мы создаём браузерную игру для изучения языков в формате визуальной новеллы. Диалоги, выборы и переписка станут частью одной истории — вместе с лексикой и грамматикой.',
  ],
  [
    'Можно ли уже начать учиться?',
    'Да. Откройте английский A2 и начните «Последнюю перекличку». После урока в кабинете появятся его слова и грамматика.',
  ],
  [
    'Какие языки и уровни планируются?',
    'Начинаем с английского и немецкого для русскоязычной аудитории. Каждый язык — отдельный мир, а уровни от A1 до C2 — его будущие части. Сейчас открыт английский A2. Остальные уровни английского и все уровни немецкого в разработке.',
  ],
  [
    'Как будет работать персонализация?',
    'В кабинете сохраняются результаты практики. В пройденных уроках можно вернуться к словам, правилам и заданиям на повторение.',
  ],
  [
    'Нужно ли что-то устанавливать?',
    'Игра открывается прямо в браузере. Создайте аккаунт, чтобы сохранять прохождение.',
  ],
];
export default function HomePage() {
  return (
    <>
      <RevealController />
      <header className="landing-nav wrap">
        <Brand />
        <nav aria-label="Основная навигация">
          <a href="#how">Как это работает</a>
          <a href="#worlds">Языковые миры</a>
          <a href="#faq">Вопросы</a>
        </nav>
        <Link href="/login" className="nav-login">
          Войти <ArrowUpRight size={17} />
        </Link>
      </header>
      <main id="main">
        <section className="hero">
          <div className="hero-art">
            <Image
              src="/assets/last-row/arrival.webp"
              alt="Автобус у освещённой остановки в горах Олдер-Свитч"
              fill
              preload
              sizes="100vw"
              quality={90}
            />
          </div>
          <div className="hero-shade" />
          <div className="hero-content wrap">
            <div className="eyebrow">
              <span className="live-dot" /> Английский · A2
            </div>
            <h1>
              Последняя
              <br />
              <span>перекличка.</span>
            </h1>
            <p>
              Вечерний рейс окончен. Оуэн называет имя — и с последнего ряда пустого автобуса кто-то
              отвечает.
            </p>
            <SceneCTA />
          </div>
          <div className="hero-caption">
            <span className="tiny-line" /> У КАЖДОГО ЯЗЫКА СВОЯ ИСТОРИЯ
          </div>
          <a href="#how" className="scroll-link wrap">
            Листайте, чтобы познакомиться <ArrowDown size={17} />
          </a>
        </section>
        <section id="how" className="story-benefits wrap">
          <h2>Что ждёт в первом уроке</h2>
          <div className="story-cards">
            {[
              [
                'ticket',
                'Кому достанется билет?',
                'Оставьте билет у себя или отдайте Оуэну. От решения зависит, что спросит Мэй.',
                '/assets/last-row/ticket.webp',
              ],
              [
                'mae',
                'Сообщение от Мэй',
                'Ответьте Мэй по-английски во встроенном телефоне. История переписки сохранится в журнале.',
                '/assets/first-act/mae.webp',
              ],
              [
                'study',
                'Слова из поездки',
                'После урока откроются слова о транспорте и разбор Present Simple и Present Continuous с примерами из диалога.',
                '/assets/last-row/cabin.webp',
              ],
            ].map(([key, title, description, image]) => (
              <article key={key}>
                <div className="story-frame">
                  <Image src={image!} alt="" fill sizes="(max-width:700px) 100vw, 33vw" />
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="worlds" className="section worlds-section">
          <div className="wrap">
            <div className="section-heading" data-reveal>
              <div>
                <div className="eyebrow muted">02 / ВЫБЕРИТЕ СВОЙ МИР</div>
                <h2>
                  Новый язык.
                  <br />
                  <span className="soft">Другая вселенная.</span>
                </h2>
              </div>
              <p>
                От первых слов до тонких смыслов.
                <br />
                Каждый уровень — новая часть пути.
                <br />
                <span className="small muted-text">
                  Первый курс — «Последняя перекличка», английский A2.
                </span>
              </p>
            </div>
            <div className="world-grid">
              {[
                {
                  code: 'EN',
                  name: 'Английский',
                  sub: 'Последняя перекличка',
                  image: '/assets/last-row/arrival.webp',
                  lang: 'en',
                },
                {
                  code: 'DE',
                  name: 'Немецкий',
                  sub: 'Готовим первые истории',
                  image: '/images/german-world.webp',
                  lang: 'de',
                },
              ].map((world) => {
                const available = world.lang === 'en';
                const card = (
                  <>
                    <Image src={world.image} alt="" fill sizes="(max-width: 768px) 100vw, 50vw" />
                    <div className="world-overlay" />
                    <div className="world-top">
                      <span className="world-code">{world.code}</span>
                      <span className="tag">
                        {world.lang === 'en' ? 'A2 · Доступен' : 'В разработке'}
                      </span>
                    </div>
                    <div className="world-bottom">
                      <div>
                        <span className="world-levels">
                          {world.lang === 'en'
                            ? 'A1 и B1–C2 в разработке'
                            : 'Все уровни A1–C2 в разработке'}
                        </span>
                        <h3>{world.name}</h3>
                        <p>{world.sub}</p>
                      </div>
                      {available && (
                        <span className="round-arrow">
                          <ArrowUpRight size={24} />
                        </span>
                      )}
                    </div>
                  </>
                );
                return available ? (
                  <Link
                    href="/courses/en/a2"
                    className="world-card world-live"
                    key={world.code}
                    data-reveal
                  >
                    {card}
                  </Link>
                ) : (
                  <article className="world-card in-development" key={world.code} data-reveal>
                    {card}
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        <section className="section wrap learning-section" data-reveal>
          <div className="learning-visual">
            <span className="orbit orbit-one" />
            <span className="orbit orbit-two" />
            <div className="learning-core">
              <BookOpen size={37} />
            </div>
            <span className="orbit-label label-one">
              <Headphones size={16} /> Понимаю на слух
            </span>
            <span className="orbit-label label-two">
              <MessagesSquare size={16} /> Выражаю мысли
            </span>
            <span className="orbit-label label-three">
              <Sparkles size={16} /> Закрепляю новое
            </span>
            <span className="orbit-dot" />
          </div>
          <div>
            <div className="eyebrow muted">03 / УЧЁБА, КОТОРАЯ РЯДОМ</div>
            <h2>
              Продолжение истории.
              <br />
              <span className="soft">Продолжение вас.</span>
            </h2>
            <p className="section-intro">
              Мы строим обучение, которое замечает ваш прогресс. Слова и конструкции появляются в
              нужный момент — чтобы вы могли применить их, а не только узнать.
            </p>
            <div className="learning-note">
              <BookOpen size={21} />
              <p>
                Важное останется под рукой.
                <br />
                <span>Лексика, правила и заметки — в личной коллекции материалов.</span>
              </p>
            </div>
          </div>
        </section>
        <section id="faq" className="section wrap faq-section">
          <div data-reveal>
            <div className="eyebrow muted">ЕЩЁ НЕМНОГО О ПРОЕКТЕ</div>
            <h2>
              Перед первой
              <br />
              <span className="soft">главой.</span>
            </h2>
            <p className="muted-text">Всё начинается с любопытства.</p>
          </div>
          <div className="faq-list" data-reveal>
            {faqs.map(([question, answer]) => (
              <details key={question}>
                <summary>
                  {question}
                  <span>+</span>
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="wrap closing" data-reveal>
          <Globe2 size={30} />
          <div className="eyebrow">ВАША ИСТОРИЯ НАЧИНАЕТСЯ ЗДЕСЬ</div>
          <h2>
            А что, если следующая глава
            <br />
            будет на другом языке?
          </h2>
          <Link className="button primary" href="/login">
            Открыть свои миры <ArrowUpRight size={20} />
          </Link>
          <p>Начните с английского A2.</p>
        </section>
      </main>
      <footer className="wrap footer">
        <Brand />
        <span>Языки. Истории. Вы.</span>
        <span>© {new Date().getFullYear()} LangPlot</span>
        <a href="#main" aria-label="В начало страницы">
          <ArrowUpRight size={20} />
        </a>
      </footer>
    </>
  );
}

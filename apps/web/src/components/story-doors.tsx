'use client';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { demoLevels, languageNames } from '@langplot/shared';
import { courseCover } from '@/lib/course-presentation';
import { demos } from '@/lib/demos';
import { step } from '@/lib/acquisition';
import { useLandingStatus } from './landing-account-link';

export function StoryDoors() {
  const member = useLandingStatus() === 'member';
  return (
    <section className="story-entry" aria-labelledby="entry-heading">
      <div className="wrap">
        <h1 id="entry-heading">
          Учите языки <span>через истории</span>
        </h1>
        <p className="story-lead">
          Выберите язык и ответьте герою. <strong>Без регистрации и карты.</strong>
        </p>
        <div className="story-doors">
          {(['en', 'es', 'de'] as const).map((language) => (
            <Link
              key={language}
              className={'story-door door-' + language}
              href={'/demo/' + language}
              onClick={() => step({ step: 'choose', language })}
              aria-label={
                'Сыграть демосцену · ' + languageNames[language] + ' ' + demoLevels[language]
              }
            >
              <div className="door-art">
                <Image
                  fill
                  preload
                  sizes="(max-width: 680px) 185px, (max-width: 940px) 600px, 828px"
                  src={courseCover(language, demoLevels[language])}
                  alt=""
                />
              </div>
              <div className="door-name">
                <span>{languageNames[language]}</span>
                <small>
                  {demos[language].title} · {demoLevels[language]}
                </small>
              </div>
              <span className="door-arrow">
                <ArrowUpRight aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
        <div className="door-trial">
          {member ? (
            <Link href="/dashboard">
              Продолжить свой курс <ArrowUpRight size={15} />
            </Link>
          ) : (
            <>
              <Sparkles size={16} /> <span>Все курсы A1–B1 бесплатно 7 дней после регистрации</span>
              <Link href="/login?mode=register&next=/courses">
                Создать аккаунт <ArrowUpRight size={15} />
              </Link>
            </>
          )}
        </div>
      </div>
      <div id="consent-slot" />
    </section>
  );
}

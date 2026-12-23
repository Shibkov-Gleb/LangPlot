'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { CatalogResponse, Language, languageNames } from '@langplot/shared';
import { courseCover } from '@/lib/course-presentation';
import { useStudyResource } from '@/lib/use-study-resource';
import { LanguageFlag } from './language-flag';
import { step } from '@/lib/acquisition';

export function LandingWorlds() {
  const { data: catalog, error, reload } = useStudyResource('/catalog', CatalogResponse);

  return (
    <>
      {error && (
        <p className="error-box" role="alert">
          Не удалось проверить доступные уровни. <button onClick={reload}>Повторить</button>
        </p>
      )}
      <div className="world-grid">
        {Language.options.map((language) => {
          const world = catalog?.worlds.find((entry) => entry.language === language);
          const available = world?.levels.filter((entry) => entry.status === 'available') ?? [];
          const titles = available.map((entry) => entry.course?.title).filter(Boolean);
          const levels = available.map((entry) => entry.level).join(' · ');
          return (
            <Link
              href={'/courses?language=' + language}
              onClick={() => step({ step: 'choose', language })}
              key={language}
              className={'world-card ' + (world && !levels ? 'in-development' : 'world-live')}
              data-reveal
            >
              <Image
                src={courseCover(language, language === 'en' ? 'A2' : 'A1')}
                alt=""
                fill
                sizes="(max-width: 520px) 100vw, (max-width: 1100px) 50vw, 33vw"
              />
              <div className="world-overlay" />
              <div className="world-top">
                <span className="world-code">
                  <LanguageFlag language={language} /> {language.toUpperCase()}
                </span>
                {world && <span className="tag">{levels || 'В разработке'}</span>}
              </div>
              <div className="world-bottom">
                <div>
                  <h3>{languageNames[language]}</h3>
                  {!!titles.length && <p>{titles.join(' · ')}</p>}
                </div>
                <span className="round-arrow" aria-hidden="true">
                  <ArrowUpRight size={24} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}

import { VisitTracker } from '@/components/visit';
import { PreferencesController } from '@/components/preferences-controller';
import type { Metadata } from 'next';
import '@fontsource-variable/manrope';
import './globals.css';
import './workspace.css';
import './course.css';
import './player.css';
import './last-row.css';
import './studio.css';
import './accounts.css';
import './my-courses.css';
import './story.css';
import './billing.css';
import './learner.css';
import './commerce.css';
import './cookies.css';
import './first-reply.css';
import '../components/public-library.css';

export const metadata: Metadata = {
  title: { default: 'LangPlot — у каждого языка своя история', template: '%s · LangPlot' },
  description:
    'Изучайте английский, немецкий и испанский внутри интерактивных историй. Сюжетные курсы A1–B1 с озвучкой, практикой и перепиской с персонажами.',
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" data-scroll-behavior="smooth">
      <body>
        <PreferencesController />
        <a className="skip-link" href="#main">
          К содержимому
        </a>
        {children}
        <VisitTracker />
      </body>
    </html>
  );
}

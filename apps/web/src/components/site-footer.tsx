import Link from 'next/link';
import { legalLinks } from '@langplot/shared';
import { Brand } from './brand';
import { CookieSettingsButton } from './visit';
import { commerce } from '@/lib/commerce';

export function SiteFooter() {
  return (
    <footer className="commerce-footer wrap">
      <div className="commerce-footer-top">
        <Brand />
        <nav aria-label="Информация для покупателя">
          <Link href="/subscription">Подписка и стоимость</Link>
          <Link href="/purchase">Оплата и возврат</Link>
          <Link href="/purchase#contacts">Контакты и реквизиты</Link>
          <a href={legalLinks.terms}>Публичная оферта</a>
          <a href={legalLinks.privacy}>Персональные данные</a>
          <CookieSettingsButton />
        </nav>
      </div>
      <div className="commerce-footer-details">
        <p>
          {commerce.seller} · ИНН {commerce.inn}
          <br />
          {commerce.status}
        </p>
        <a href={`mailto:${commerce.email}`}>{commerce.email}</a>
        <span>© {new Date().getFullYear()} LangPlot</span>
      </div>
    </footer>
  );
}

import Link from 'next/link';
import { ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { Brand } from '@/components/brand';
import { LandingAccountLink } from '@/components/landing-account-link';
import { SiteFooter } from '@/components/site-footer';
import { commerce } from '@/lib/commerce';
export default function PublicSubscription() {
  return (
    <>
      <main id="main" className="billing-public">
        <header>
          <Brand />
          <LandingAccountLink />
        </header>
        <div className="billing-page">
          <div className="billing-hero">
            <div>
              <span className="eyebrow">Подписка LangPlot</span>
              <h1>
                Один доступ.
                <br />
                Много историй.
              </h1>
              <p>
                Попробуйте опубликованные языковые курсы семь дней бесплатно. Продолжайте, когда
                будете готовы.
              </p>
            </div>
            <img src="/assets/brand/parrot.svg" alt="" width="100" height="94" />
          </div>
          <div className="billing-grid">
            <section className="billing-plan">
              <span className="billing-pill">Для новых аккаунтов</span>
              <h2>
                Семь дней бесплатно.
                <br />
                Карта не нужна.
              </h2>
              <div className="billing-price">
                {commerce.price} ₽ <span>/ {commerce.periodDays} суток после пробного периода</span>
              </div>
              <p className="billing-fine">
                7 последовательных суток с регистрации, затем отдельная покупка 30 суток (720
                часов). Это не календарный месяц.
              </p>
              <ul className="billing-features">
                {[
                  'Все опубликованные курсы и уровни',
                  'Диалоги, аудирование и переписка',
                  'Материалы, практика и сохранение прогресса',
                ].map((text) => (
                  <li key={text}>
                    <Check size={17} />
                    {text}
                  </li>
                ))}
              </ul>
              <Link
                className="button primary"
                href="/login?mode=register&next=%2Fdashboard%2Fsubscription"
              >
                Попробовать 7 дней <ArrowRight size={17} />
              </Link>
              <p className="billing-fine" style={{ marginTop: 18 }}>
                После пробного срока доступ закроется до оплаты. Без отдельного подтверждения заказа
                списаний и задолженности нет.
              </p>
            </section>
            <aside className="billing-manage">
              <section className="panel">
                <ShieldCheck size={24} />
                <h2>Решение остаётся за вами</h2>
                <p>
                  Можно оплатить один период или явно выбрать автопродление каждые 30 суток.
                  Привязка способа оплаты сама по себе не разрешает регулярные списания.
                </p>
                <p>
                  Продление отключается в профиле. При немедленном отказе доступ закрывается, а
                  предоплата за оставшееся время возвращается пропорционально.
                </p>
                <Link href="/purchase">
                  Как оформить доступ, отменить подписку и вернуть деньги
                </Link>
                <p>
                  Возврат — до 10 календарных дней. Комиссии банка и платёжного сервиса не
                  вычитаются.
                </p>
                <Link href="/purchase#contacts">Контакты и реквизиты исполнителя</Link>
              </section>
              <section className="panel">
                <h2>Уже есть аккаунт?</h2>
                <Link className="button secondary" href="/dashboard/subscription">
                  Моя подписка
                </Link>
                <p>
                  Бесплатный доступ прежних аккаунтов сохраняется до отдельно объявленного перехода.
                </p>
              </section>
            </aside>
          </div>
          <div className="billing-mode" style={{ marginTop: 24 }}>
            Пока действует тестовая форма: Robokassa не подключена, реальные деньги не списываются.
          </div>
          <nav className="billing-legal" aria-label="Условия подписки">
            <Link href="/">На главную</Link>
            <Link href="/purchase#service">Что входит в услугу</Link>
            <a href="/legal#terms">Пользовательское соглашение и оферта</a>
            <a href="/legal#privacy">Политика обработки персональных данных</a>
          </nav>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

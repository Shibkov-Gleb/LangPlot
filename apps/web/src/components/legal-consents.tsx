'use client';
import { legalLinks } from '@langplot/shared';

function Doc({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
export function AccountConsents() {
  return (
    <div className="legal-choices">
      <label>
        <input type="checkbox" name="termsAccepted" required />
        <span>
          Принимаю <Doc href={legalLinks.terms}>условия использования</Doc> и ознакомился с{' '}
          <Doc href={legalLinks.privacy}>политикой обработки персональных данных</Doc>.
        </span>
      </label>
      <label>
        <input type="checkbox" name="personalDataConsent" required />
        <span>
          Даю{' '}
          <Doc href={legalLinks.accountData}>
            отдельное согласие на обработку данных и поручение хостингу
          </Doc>{' '}
          для работы аккаунта.
        </span>
      </label>
    </div>
  );
}
export function MarketingChoices({
  value,
  onChange,
}: {
  value?: { marketingDataConsent: boolean; advertisingConsent: boolean };
  onChange?: (value: { marketingDataConsent: boolean; advertisingConsent: boolean }) => void;
}) {
  return (
    <fieldset className="legal-choices marketing-choices">
      <legend>Рекламные письма — по желанию</legend>
      <label>
        <input
          type="checkbox"
          name="marketingDataConsent"
          checked={value?.marketingDataConsent}
          onChange={(e) => onChange?.({ ...value!, marketingDataConsent: e.target.checked })}
        />
        <span>
          Разрешаю{' '}
          <Doc href={legalLinks.marketingData}>
            обработку моей почты для рекламной рассылки LangPlot
          </Doc>
          .
        </span>
      </label>
      <label>
        <input
          type="checkbox"
          name="advertisingConsent"
          checked={value?.advertisingConsent}
          onChange={(e) => onChange?.({ ...value!, advertisingConsent: e.target.checked })}
        />
        <span>
          Хочу <Doc href={legalLinks.advertising}>получать рекламные письма LangPlot</Doc>.
        </span>
      </label>
      <small>
        Для рассылки нужны оба разрешения. Отказ не влияет на регистрацию и доступ к урокам.
        Отписаться можно в настройках или письме.
      </small>
    </fieldset>
  );
}

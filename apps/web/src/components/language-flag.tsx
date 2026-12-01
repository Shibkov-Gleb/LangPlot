export function LanguageFlag({ language }: { language: 'en' | 'de' | 'es' }) {
  if (language === 'es')
    return (
      <svg className="language-flag" viewBox="0 0 60 40" role="img" aria-label="Флаг Испании">
        <rect width="60" height="40" fill="#aa182c" />
        <rect y="10" width="60" height="20" fill="#f8c946" />
      </svg>
    );
  return language === 'en' ? (
    <svg className="language-flag" viewBox="0 0 60 40" role="img" aria-label="Флаг Великобритании">
      <rect width="60" height="40" fill="#163b78" />
      <path d="M0 0 60 40M60 0 0 40" stroke="white" strokeWidth="9" />
      <path d="M0 0 60 40M60 0 0 40" stroke="#d63b4a" strokeWidth="3.5" />
      <path d="M30 0V40M0 20H60" stroke="white" strokeWidth="13" />
      <path d="M30 0V40M0 20H60" stroke="#d63b4a" strokeWidth="7" />
    </svg>
  ) : (
    <svg className="language-flag" viewBox="0 0 60 40" role="img" aria-label="Флаг Германии">
      <rect width="60" height="40" fill="#f7ca50" />
      <rect width="60" height="27" fill="#d63b4a" />
      <rect width="60" height="13.5" fill="#1b2025" />
    </svg>
  );
}

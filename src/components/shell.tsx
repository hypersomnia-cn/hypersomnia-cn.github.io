'use client';
import { useTranslations } from 'next-intl';
import { LocaleLink, useLanguage } from './language';
import { Button } from './ui/button';
import Link from 'next/link';
export function Header() {
  const { lang, setLang, translationMissing, otherCollection } = useLanguage();
  const t = useTranslations('site');
  const content = useTranslations('content');
  return (
    <header className="site-header">
      <LocaleLink href="/" className="brand">
        {t('name')}
      </LocaleLink>
      <nav className="header-nav" aria-label={t('navigation')}>
        <LocaleLink href="/scales/">{t('scales')}</LocaleLink>
        <LocaleLink href="/blog/">{content('blog')}</LocaleLink>
        <LocaleLink href="/wiki/">{content('wiki')}</LocaleLink>
      </nav>
      <div className="language-control">
        <div className="header-actions">
          <div className="social-links">
            <a
              className="button button-ghost github-link"
              href="https://github.com/hypersomnia-cn/content"
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('contentRepository')}
              title={t('contentRepository')}
            >
              <svg
                viewBox="0 0 24 24"
                width="24"
                height="24"
                fill="currentColor"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M12 .297a12 12 0 0 0-3.793 23.385c.6.111.82-.261.82-.577v-2.234c-3.338.726-4.043-1.416-4.043-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.09-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.835 2.807 1.305 3.492.998.108-.776.418-1.305.762-1.605-2.665-.303-5.467-1.334-5.467-5.931 0-1.31.469-2.381 1.236-3.221-.124-.303-.536-1.524.117-3.176 0 0 1.008-.323 3.301 1.23a11.52 11.52 0 0 1 6.006 0c2.291-1.553 3.297-1.23 3.297-1.23.655 1.652.243 2.873.119 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.625-5.479 5.922.43.372.823 1.102.823 2.222v3.292c0 .319.216.694.825.576A12.001 12.001 0 0 0 12 .297Z" />
              </svg>
            </a>
          </div>
          <Button
            variant="outline"
            className="language-button"
            onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
            aria-label={t('switchLanguage')}
            disabled={translationMissing}
          >
            {t('otherLanguage')}
          </Button>
        </div>
        {translationMissing && (
          <p className="translation-notice">
            {content('missingTranslation')}
            {otherCollection && (
              <>
                {' '}
                ·{' '}
                <Link href={otherCollection} prefetch={false}>
                  {content('otherCollection')}
                </Link>
              </>
            )}
          </p>
        )}
      </div>
    </header>
  );
}
export function Footer() {
  const t = useTranslations('site');
  return (
    <footer className="site-footer">
      <p>{t('referenceStatement')}</p>
      <h2>{t('relatedLinks')}</h2>
      <a href="https://www.hypersomniafoundation.org/" target="_blank" rel="noreferrer">
        {t('sourceOrganization')}
      </a>
    </footer>
  );
}

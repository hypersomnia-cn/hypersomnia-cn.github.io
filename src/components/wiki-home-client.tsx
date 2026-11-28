'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Activity, BookOpen, FlaskConical, Pill, Search, Stethoscope, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

export type WikiArticleSection = {
  headingTitle?: string;
  headingId?: string;
  text: string;
};

export type WikiArticleSummary = {
  key: string;
  id: string;
  title: string;
  englishTitle?: string;
  abbreviation?: string;
  description: string;
  tags: string[];
  aliases: string[];
  updated: string;
  route: string;
  sections: WikiArticleSection[];
};

type CategoryId = 'disorders' | 'symptoms' | 'assessment' | 'medications' | 'research';

type CategoryDefinition = {
  id: CategoryId;
  icon: typeof BookOpen;
  titleKey:
    | 'categoryDisordersTitle'
    | 'categorySymptomsTitle'
    | 'categoryAssessmentTitle'
    | 'categoryMedicationsTitle'
    | 'categoryResearchTitle';
  descKey:
    | 'categoryDisordersDesc'
    | 'categorySymptomsDesc'
    | 'categoryAssessmentDesc'
    | 'categoryMedicationsDesc'
    | 'categoryResearchDesc';
  matches: (article: WikiArticleSummary) => boolean;
};

type SearchMatch = {
  article: WikiArticleSummary;
  score: number;
  snippet?: string;
  headingTitle?: string;
  headingId?: string;
};

const CATEGORIES: CategoryDefinition[] = [
  {
    id: 'disorders',
    icon: BookOpen,
    titleKey: 'categoryDisordersTitle',
    descKey: 'categoryDisordersDesc',
    matches: (article) =>
      article.tags.some((tag) =>
        [
          '中枢性睡眠增多障碍',
          '鉴别诊断',
          'Central Hypersomnolence',
          'Differential Diagnosis',
        ].includes(tag),
      ),
  },
  {
    id: 'symptoms',
    icon: Activity,
    titleKey: 'categorySymptomsTitle',
    descKey: 'categorySymptomsDesc',
    matches: (article) => article.tags.some((tag) => ['症状', 'Symptoms'].includes(tag)),
  },
  {
    id: 'assessment',
    icon: Stethoscope,
    titleKey: 'categoryAssessmentTitle',
    descKey: 'categoryAssessmentDesc',
    matches: (article) =>
      article.tags.some((tag) => ['检查与评估', 'Tests & Diagnosis'].includes(tag)),
  },
  {
    id: 'medications',
    icon: Pill,
    titleKey: 'categoryMedicationsTitle',
    descKey: 'categoryMedicationsDesc',
    matches: (article) => article.tags.some((tag) => ['药物', 'Medications'].includes(tag)),
  },
  {
    id: 'research',
    icon: FlaskConical,
    titleKey: 'categoryResearchTitle',
    descKey: 'categoryResearchDesc',
    matches: (article) =>
      article.tags.some((tag) => ['发病机制', 'Mechanisms'].includes(tag)) ||
      article.id === 'alixorexton' ||
      article.id === 'oveporexton',
  },
];

function buildSnippet(text: string, terms: string[]): string | undefined {
  if (!text) return undefined;
  const lower = text.toLocaleLowerCase('en');
  let bestIndex = -1;
  for (const term of terms) {
    const idx = lower.indexOf(term);
    if (idx >= 0 && (bestIndex < 0 || idx < bestIndex)) {
      bestIndex = idx;
    }
  }
  if (bestIndex < 0) return undefined;

  const radius = 48;
  const start = Math.max(0, bestIndex - radius);
  const end = Math.min(text.length, bestIndex + radius + 36);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${text.slice(start, end).trim()}${suffix}`;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightedText({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return <>{text}</>;
  const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);
  return (
    <>
      {parts.map((part, index) =>
        terms.some((term) => part.toLocaleLowerCase('en') === term) ? (
          <mark key={index} className="wiki-search-highlight">
            {part}
          </mark>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}

function scoreArticle(article: WikiArticleSummary, terms: string[]): SearchMatch | null {
  const titleLower = article.title.toLocaleLowerCase('en');
  const englishLower = (article.englishTitle ?? '').toLocaleLowerCase('en');
  const abbrLower = (article.abbreviation ?? '').toLocaleLowerCase('en');
  const descLower = article.description.toLocaleLowerCase('en');
  const aliasesLower = article.aliases.map((alias) => alias.toLocaleLowerCase('en'));
  const tagsLower = article.tags.map((tag) => tag.toLocaleLowerCase('en'));
  const sectionsTextLower = article.sections.map((section) => ({
    section,
    headingLower: (section.headingTitle ?? '').toLocaleLowerCase('en'),
    textLower: section.text.toLocaleLowerCase('en'),
  }));

  const fullText = [
    titleLower,
    englishLower,
    abbrLower,
    descLower,
    ...aliasesLower,
    ...tagsLower,
    ...sectionsTextLower.flatMap((entry) => [entry.headingLower, entry.textLower]),
  ].join('\n');

  if (!terms.every((term) => fullText.includes(term))) {
    return null;
  }

  let score = 0;
  for (const term of terms) {
    if (titleLower === term || abbrLower === term || aliasesLower.includes(term)) {
      score += 120;
    } else if (titleLower.includes(term) || abbrLower.includes(term)) {
      score += 60;
    } else if (englishLower.includes(term) || aliasesLower.some((a) => a.includes(term))) {
      score += 45;
    } else if (descLower.includes(term) || tagsLower.some((tag) => tag.includes(term))) {
      score += 25;
    }

    for (const entry of sectionsTextLower) {
      if (entry.headingLower.includes(term)) score += 20;
      if (entry.textLower.includes(term)) score += 10;
    }
  }

  const matchedSection =
    sectionsTextLower.find((entry) => terms.some((term) => entry.textLower.includes(term))) ??
    sectionsTextLower.find((entry) => terms.some((term) => entry.headingLower.includes(term)));

  const snippet = matchedSection ? buildSnippet(matchedSection.section.text, terms) : undefined;

  return {
    article,
    score,
    snippet,
    headingTitle: matchedSection?.section.headingTitle,
    headingId: matchedSection?.section.headingId,
  };
}

export function WikiHomeClient({
  articles,
  description,
  emptyLabel,
  updatedLabel,
  wikiTitle,
}: {
  articles: WikiArticleSummary[];
  description: string;
  emptyLabel: string;
  updatedLabel: string;
  wikiTitle: string;
}) {
  const t = useTranslations('wikiHome');
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const populatedCategories = useMemo(
    () =>
      CATEGORIES.map((category) => ({
        ...category,
        items: articles.filter(category.matches),
      })).filter((category) => category.items.length > 0),
    [articles],
  );

  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const article of articles) {
      for (const tag of article.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [articles]);

  const searchTerms = useMemo(
    () => query.trim().toLocaleLowerCase('en').split(/\s+/).filter(Boolean),
    [query],
  );

  const filteredMatches = useMemo<SearchMatch[]>(() => {
    const categoryDef = activeCategory
      ? CATEGORIES.find((category) => category.id === activeCategory)
      : null;

    const scoped = articles.filter((article) => {
      if (categoryDef && !categoryDef.matches(article)) return false;
      if (activeTag && !article.tags.includes(activeTag)) return false;
      return true;
    });

    if (!searchTerms.length) {
      return scoped.map((article) => ({ article, score: 0 }));
    }

    return scoped
      .map((article) => scoreArticle(article, searchTerms))
      .filter((match): match is SearchMatch => match !== null)
      .sort((a, b) => b.score - a.score);
  }, [articles, activeCategory, activeTag, searchTerms]);

  const isSearching = searchTerms.length > 0;
  const hasActiveFilters = Boolean(isSearching || activeCategory || activeTag);

  function resetFilters() {
    setQuery('');
    setActiveCategory(null);
    setActiveTag(null);
  }

  function handleCategoryClick(categoryId: CategoryId) {
    setActiveTag(null);
    setActiveCategory((current) => (current === categoryId ? null : categoryId));
  }

  return (
    <>
      <section className="wiki-hero">
        <div className="wiki-hero-top">
          <span className="eyebrow">
            <BookOpen size={15} aria-hidden="true" />
            <span>{t('eyebrow')}</span>
          </span>
          {articles.length > 0 && (
            <span className="wiki-count-badge">
              {t('articleCount', { count: articles.length })}
            </span>
          )}
        </div>
        <h1>{wikiTitle}</h1>
        <p className="wiki-hero-desc">{description}</p>

        {articles.length > 0 && (
          <div className="wiki-search-wrapper">
            <label htmlFor="wiki-search-input" className="sr-only">
              {t('searchLabel')}
            </label>
            <Search size={18} className="wiki-search-icon" aria-hidden="true" />
            <input
              ref={searchInputRef}
              id="wiki-search-input"
              type="search"
              className="wiki-search-input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  if (query) {
                    setQuery('');
                  } else {
                    searchInputRef.current?.blur();
                  }
                }
              }}
              placeholder={t('searchPlaceholder')}
              autoComplete="off"
            />
            {query ? (
              <button
                type="button"
                className="wiki-search-clear"
                onClick={() => {
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label={t('clearSearch')}
              >
                <X size={16} aria-hidden="true" />
              </button>
            ) : (
              <kbd className="wiki-shortcut-kbd" aria-hidden="true">
                {t('shortcutHint')}
              </kbd>
            )}
          </div>
        )}
      </section>

      {articles.length === 0 ? (
        <p className="wiki-empty">{emptyLabel}</p>
      ) : (
        <>
          {populatedCategories.length > 1 && !isSearching && (
            <section className="wiki-categories" aria-labelledby="wiki-categories-heading">
              <h2 id="wiki-categories-heading" className="wiki-section-heading">
                {t('categoriesHeading')}
              </h2>
              <div className="wiki-category-grid">
                {populatedCategories.map((category) => {
                  const Icon = category.icon;
                  const isActive = activeCategory === category.id;
                  const previewItems = category.items
                    .slice(0, 3)
                    .map((item) => item.abbreviation || item.title)
                    .join(' · ');

                  return (
                    <button
                      key={category.id}
                      type="button"
                      className={isActive ? 'wiki-category-card is-active' : 'wiki-category-card'}
                      aria-pressed={isActive}
                      onClick={() => handleCategoryClick(category.id)}
                    >
                      <div className="wiki-category-head">
                        <span className="wiki-category-icon" aria-hidden="true">
                          <Icon size={18} />
                        </span>
                        <span className="wiki-category-count">
                          {t('categoryCount', { count: category.items.length })}
                        </span>
                      </div>
                      <h3>{t(category.titleKey)}</h3>
                      <p className="wiki-category-desc">{t(category.descKey)}</p>
                      <p className="wiki-category-preview">{previewItems}</p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section className="wiki-directory" aria-labelledby="wiki-directory-heading">
            <div className="wiki-directory-header">
              <div className="wiki-directory-title-row">
                <h2 id="wiki-directory-heading" className="wiki-section-heading">
                  {hasActiveFilters ? t('filteredHeading') : t('directoryHeading')}
                </h2>
                <span className="wiki-result-count" aria-live="polite">
                  {t('resultCount', {
                    shown: filteredMatches.length,
                    total: articles.length,
                  })}
                </span>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="button button-outline wiki-reset-button"
                  onClick={resetFilters}
                >
                  {t('resetFilters')}
                </button>
              )}
            </div>

            {tagCounts.length > 1 && (
              <div className="wiki-tag-bar" role="group" aria-label={t('allTags')}>
                <button
                  type="button"
                  className={
                    activeTag === null && activeCategory === null
                      ? 'wiki-tag-chip is-active'
                      : 'wiki-tag-chip'
                  }
                  onClick={() => {
                    setActiveTag(null);
                    setActiveCategory(null);
                  }}
                >
                  {t('allTags')} ({articles.length})
                </button>
                {tagCounts.map(([tag, count]) => {
                  const isTagActive = activeTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={isTagActive ? 'wiki-tag-chip is-active' : 'wiki-tag-chip'}
                      aria-pressed={isTagActive}
                      onClick={() => {
                        setActiveCategory(null);
                        setActiveTag((current) => (current === tag ? null : tag));
                      }}
                    >
                      {tag} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {filteredMatches.length === 0 ? (
              <div className="wiki-no-results">
                <h3>{t('noResultsTitle')}</h3>
                <p>{t('noResultsDescription')}</p>
                <button type="button" className="button button-primary" onClick={resetFilters}>
                  {t('showAllArticles')}
                </button>
              </div>
            ) : (
              <ul className="wiki-article-grid">
                {filteredMatches.map(({ article, snippet, headingTitle, headingId }) => (
                  <li key={article.key} className="scale-card wiki-article-card">
                    <div className="wiki-article-card-body">
                      <h3>
                        <Link href={article.route} prefetch={false} className="card-link">
                          {article.title}
                        </Link>
                      </h3>
                      {article.englishTitle && (
                        <p className="wiki-article-subtitle">
                          {article.englishTitle}
                          {article.abbreviation ? ` (${article.abbreviation})` : ''}
                        </p>
                      )}
                      {article.description && (
                        <p className="wiki-article-desc">
                          {isSearching ? (
                            <HighlightedText text={article.description} terms={searchTerms} />
                          ) : (
                            article.description
                          )}
                        </p>
                      )}
                      {isSearching && snippet && (
                        <div className="wiki-match-box">
                          <div className="wiki-match-meta">
                            <span>{t('bodyMatchLabel')}</span>
                            {headingTitle && headingId && (
                              <Link
                                href={`${article.route}#${headingId}`}
                                prefetch={false}
                                className="wiki-match-section"
                              >
                                {headingTitle}
                              </Link>
                            )}
                          </div>
                          <p className="wiki-match-snippet">
                            <HighlightedText text={snippet} terms={searchTerms} />
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="wiki-article-footer">
                      {article.tags.length > 0 && (
                        <ul className="content-tags wiki-article-tags">
                          {article.tags.map((tag) => (
                            <li key={tag}>{tag}</li>
                          ))}
                        </ul>
                      )}
                      {article.updated && (
                        <p className="wiki-article-updated">
                          {updatedLabel} <time dateTime={article.updated}>{article.updated}</time>
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}

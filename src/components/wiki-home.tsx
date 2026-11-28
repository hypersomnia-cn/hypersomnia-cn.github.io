import { messages } from '@/i18n/messages';
import { contentDocuments, type ContentDocument } from '@/lib/markdown';
import { markdownText } from '@/lib/markdown-parser';
import type { Language } from '@/lib/schema';
import { Backlinks } from './content-pages';
import {
  WikiHomeClient,
  type WikiArticleSection,
  type WikiArticleSummary,
} from './wiki-home-client';

function extractSearchSections(document: ContentDocument): WikiArticleSection[] {
  const sections: WikiArticleSection[] = [];
  let currentHeadingTitle: string | undefined;
  let currentHeadingId: string | undefined;
  let buffer: string[] = [];

  const flush = () => {
    const text = buffer.join(' ').replace(/\s+/g, ' ').trim();
    if (text || currentHeadingTitle) {
      sections.push({
        headingTitle: currentHeadingTitle,
        headingId: currentHeadingId,
        text,
      });
    }
    buffer = [];
  };

  for (const node of document.tree.children) {
    if (node.type === 'footnoteDefinition' || node.type === 'definition') continue;

    if (node.type === 'heading') {
      const headingId =
        typeof node.data?.hProperties?.id === 'string' ? node.data.hProperties.id : undefined;
      if (document.referenceHeading && headingId === document.referenceHeading.id) {
        break;
      }
      flush();
      currentHeadingTitle = markdownText(node).replace(/\s+/g, ' ').trim();
      currentHeadingId = headingId;
      continue;
    }

    const chunk = markdownText(node).replace(/\s+/g, ' ').trim();
    if (chunk) buffer.push(chunk);
  }

  flush();
  return sections;
}

export function WikiHome({ locale }: { locale: Language }) {
  const documents = contentDocuments('wiki', locale);
  const { site, content } = messages[locale];

  const articles: WikiArticleSummary[] = documents.map((document) => {
    const { metadata, target } = document;
    return {
      key: target.key,
      id: metadata.id,
      title: metadata.title,
      englishTitle: metadata.english_title,
      abbreviation: metadata.abbreviation,
      description: metadata.description ?? '',
      tags: metadata.tags,
      aliases: metadata.aliases,
      updated: metadata.updated ?? '',
      route: target.route,
      sections: extractSearchSections(document),
    };
  });

  return (
    <main id="main" className="home-main wiki-home">
      <WikiHomeClient
        articles={articles}
        description={site.wikiDescription}
        emptyLabel={content.empty}
        updatedLabel={content.updated}
        wikiTitle={content.wiki}
      />
      <Backlinks pageKey={`page:wiki:${locale}`} locale={locale} />
    </main>
  );
}

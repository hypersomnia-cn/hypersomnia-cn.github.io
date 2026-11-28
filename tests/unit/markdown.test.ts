import { fixtureScale, fixtureArticleBody } from '../fixtures/content';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { plainMarkdown } from '../../src/lib/markdown-parser';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  buildContentIndex,
  contentDocuments,
  contentPageMetadata,
  resolveReference,
  translationFor,
} from '../../src/lib/markdown';
import { renderDocument } from '../../src/lib/markdown-render';

let root: string;
function fixtureIndex() {
  const scales = [fixtureScale].map((scale) => ({
    ...scale,
    descriptionMarkdown: { zh: 'Test description', en: 'Test description' },
  }));
  return buildContentIndex(root, scales);
}
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'ih-markdown-'));
});
afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});
function write(
  id: string,
  body = '',
  extra: Record<string, unknown> = {},
  kind = 'wiki',
  filename = `${id}.md`,
) {
  const directory = path.join(root, 'content', kind);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(
    path.join(directory, filename),
    `---\n${stringify({ id, title: id, language: 'zh-CN', status: 'published', description: 'Test description', updated: '2026-10-13', ...extra })}---\n${body}`,
  );
}

describe('Markdown content engine', () => {
  it('uses the same reference resolver for YAML descriptions and indexes every displaying page', () => {
    write('alpha');
    const scales = [fixtureScale].map((scale) => ({
      ...scale,
      descriptionMarkdown: {
        zh: scale.id === 'fixture' ? '用于评估[[wiki:alpha|相关症状]]。' : 'Test description',
        en: 'Test description',
      },
    }));
    const index = buildContentIndex(root, scales);
    const fragment = index.fragments.get('page:scales:zh/fixture')!;
    const html = renderToStaticMarkup(renderDocument(fragment, true));
    expect(html).toContain('/wiki/alpha/');
    expect(html).toContain('相关症状</a>');
    expect(html).not.toContain('<p');
    expect(index.backlinks.get('wiki:alpha:zh')?.map((page) => page.key)).toEqual([
      'page:scales:zh',
      'scales:fixture:zh',
    ]);
    expect(plainMarkdown('用于评估[[特发性睡眠增多]]相关症状。')).toBe(
      '用于评估特发性睡眠增多相关症状。',
    );
    expect(plainMarkdown('See [[wiki:alpha|Alpha]].')).toBe('See Alpha.');
    const broken = scales.map((scale) => ({
      ...scale,
      descriptionMarkdown: { zh: '[[wiki:missing]]', en: 'Test description' },
    }));
    expect(() => buildContentIndex(root, broken)).toThrow(
      /description.zh.*Missing or unpublished target/s,
    );
  });
  it('merges fixture references and preserves repeated citation return links', () => {
    const sample = fixtureArticleBody;
    write('fixture-article', sample);
    const document = fixtureIndex().documents[0];
    const html = renderToStaticMarkup(renderDocument(document));
    expect(document.target.headings.some((heading) => heading.title === '测试章节')).toBe(true);
    expect(html).toContain('id="heading-测试章节"');
    expect(html).toContain('<table>');
    expect(html.match(/>参考文献<\/h2>/g)).toHaveLength(1);
    const references = [...sample.matchAll(/^\[\^([^\]]+)\]:/gm)].map((match) => match[1]);
    expect(html.match(/id="source-fn-[^"]+"/g)).toHaveLength(references.length);
    for (const reference of references) expect(html).toContain(`id="source-fn-${reference}"`);
    const calls = [...html.matchAll(/id="(source-fnref-[^"]+)"/g)].map((match) => match[1]);
    expect(calls.length).toBe(3);
    for (const call of calls) expect(html).toContain(`href="#${call}"`);
    expect(html).not.toContain('<h1');
  });

  it('resolves cyclic wiki/blog links, aliases, file links and scale targets in two passes', () => {
    write('alpha', '[[另一个#症状|查看症状]]\n\n[同一页](../blog/beta.md)\n\n[[scales:fixture]]');
    write(
      'beta',
      '## 症状\n\n[[wiki:alpha]]\n\n[^one]: [量表](/zh/scales/fixture/)\n\n引用[^one]',
      { aliases: ['另一个'], published: '2026-10-12' },
      'blog',
    );
    const index = fixtureIndex();
    const alpha = index.documents.find((item) => item.metadata.id === 'alpha')!;
    const html = renderToStaticMarkup(renderDocument(alpha));
    expect(html).toContain('/blog/beta/#heading-症状');
    expect(index.outgoing.get(alpha.target.key)?.size).toBe(2);
    expect(index.backlinks.get('blog:beta:zh')?.map((page) => page.identity)).toEqual([
      'wiki:alpha',
    ]);
    expect(index.backlinks.get('scales:fixture:zh')).toHaveLength(2);
    expect(index.backlinks.get('wiki:alpha:zh')).toHaveLength(1);
  });

  it('maps translated IDs with different slugs and annotates a foreign language fallback', () => {
    write('alpha', '[[wiki:english-only]]', { slug: 'alpha-zh' });
    write(
      'alpha',
      'English',
      { title: 'Alpha', language: 'en', slug: 'alpha-en' },
      'wiki',
      'alpha-en.md',
    );
    write('english-only', '## Details', { language: 'en' });
    const index = fixtureIndex();
    const zh = index.documents.find((item) => item.metadata.slug === 'alpha-zh')!;
    expect(translationFor(index, zh.target, 'en')?.route).toBe('/en/wiki/alpha-en/');
    expect(renderToStaticMarkup(renderDocument(zh))).toContain('hrefLang="en"');
    expect(renderToStaticMarkup(renderDocument(zh))).toContain('(English)');
    const english = index.documents.find((item) => item.metadata.id === 'english-only')!;
    expect(
      contentPageMetadata(english.target, 'description', index).alternates?.languages,
    ).not.toHaveProperty('zh-CN');
  });

  it('resolves named Markdown link definitions and records them as backlinks', () => {
    write('alpha', '[Beta][other]\n\n> [other]: ./beta.md');
    write('beta');
    const index = fixtureIndex();
    expect(index.backlinks.get('wiki:beta:zh')).toHaveLength(1);
    expect(renderToStaticMarkup(renderDocument(index.documents[0]))).toContain('/wiki/beta/');
  });

  it('validates repeated headings and rejects an ambiguous title anchor', () => {
    write('alpha', '## 重复\n\n## 重复');
    const index = fixtureIndex();
    const document = index.documents[0];
    expect(document.target.headings.map((heading) => heading.id)).toEqual([
      'heading-重复',
      'heading-重复-1',
    ]);
    expect(resolveReference(index, document, '#heading-重复-1', 'link').href).toContain(
      '#heading-重复-1',
    );
    expect(() => resolveReference(index, document, '#重复', 'link')).toThrow('ambiguous anchor');
  });

  it.each([
    ['missing target', '[[wiki:missing]]', {}, /Missing or unpublished target/],
    ['missing anchor', '[Section](#missing)', {}, /Missing or ambiguous anchor/],
    ['missing source', 'Text[^missing]', {}, /Undefined footnote/],
    ['duplicate source', 'Text[^one]\n\n[^one]: First\n\n[^one]: Second', {}, /Duplicate footnote/],
    ['invalid date', '', { updated: '2026-02-30' }, /real calendar date/],
    ['date order', '', { published: '2026-10-14' }, /updated precedes published/],
    ['unknown metadata', '', { typo: true }, /Unrecognized key/],
    ['conflicting H1', '# Wrong title', {}, /Body H1/],
    ['extra H1', '# alpha\n\n# alpha', {}, /Body H1/],
    ['unsafe URL', '[Bad](javascript:alert)', {}, /Unsupported URL protocol/],
  ])('rejects %s with a file and line diagnostic', (_, body, metadata, error) => {
    write('alpha', body, metadata);
    expect(() => fixtureIndex()).toThrow(error);
    expect(() => fixtureIndex()).toThrow(/alpha\.md:\d+:\d+:/);
  });

  it('rejects duplicate identities, routes, and ambiguous aliases', () => {
    write('alpha');
    write('alpha', '', {}, 'wiki', 'duplicate.md');
    expect(() => fixtureIndex()).toThrow('Duplicate ID');
    fs.unlinkSync(path.join(root, 'content/wiki/duplicate.md'));
    write('beta', '', { slug: 'alpha' });
    expect(() => fixtureIndex()).toThrow('Duplicate route');
    write('beta', '', { aliases: ['shared'] });
    write('alpha', '[[shared]]', { aliases: ['shared'] });
    expect(() => fixtureIndex()).toThrow('Ambiguous reference');
  });

  it('does not publish drafts and prevents published references to drafts', () => {
    write('alpha', '', { status: 'draft', description: undefined, updated: undefined });
    const index = fixtureIndex();
    expect(index.pages.some((page) => page.identity === 'wiki:alpha')).toBe(false);
    write('beta', '[[wiki:alpha]]');
    expect(() => fixtureIndex()).toThrow('Missing or unpublished');
  });

  it('requires blog publication dates and sorts by date, then ID', () => {
    write('alpha', '', {}, 'blog');
    expect(() => fixtureIndex()).toThrow('Required for published blog');
    write('alpha', '', { published: '2026-10-12' }, 'blog');
    write('beta', '', { published: '2026-10-13' }, 'blog');
    write('charlie', '', { published: '2026-10-13' }, 'blog');
    expect(contentDocuments('blog', 'zh', fixtureIndex()).map((item) => item.metadata.id)).toEqual([
      'beta',
      'charlie',
      'alpha',
    ]);
  });

  it('warns on unused sources, ignores literal syntax in code and escaped text, and drops raw HTML', () => {
    write(
      'alpha',
      '\\[^literal]\n\n`[^code] [[missing]]`\n\n<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[^unused]: Not used',
    );
    const index = fixtureIndex();
    expect(index.warnings).toHaveLength(1);
    const html = renderToStaticMarkup(renderDocument(index.documents[0]));
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).toContain('[[missing]]');
  });

  it('does not include unused source links in the public citation graph', () => {
    write('alpha', 'Content\n\n[^unused]: [[wiki:beta]]');
    write('beta');
    const index = fixtureIndex();
    expect(index.warnings).toHaveLength(1);
    expect(index.backlinks.get('wiki:beta:zh')).toBeUndefined();
  });

  it('renders GitHub-style alert blockquotes with localized labels while preserving regular blockquotes', () => {
    write(
      'alpha',
      '> [!CAUTION]\n> **严禁**随意使用。\n\n> [!NOTE]\n>\n> 普通说明。\n\n> 普通引用。',
    );
    write('alpha-en', '> [!CAUTION]\n> Do not misuse.', { language: 'en' }, 'wiki', 'alpha.en.md');
    const index = fixtureIndex();
    const zhDoc = index.documents.find((doc) => doc.metadata.id === 'alpha')!;
    const enDoc = index.documents.find((doc) => doc.metadata.id === 'alpha-en')!;

    const zhHtml = renderToStaticMarkup(renderDocument(zhDoc));
    expect(zhHtml).toContain('class="markdown-alert markdown-alert-caution"');
    expect(zhHtml).toContain('data-alert="caution"');
    expect(zhHtml).toContain('<span>警示</span>');
    expect(zhHtml).toContain('<strong>严禁</strong>随意使用。');
    expect(zhHtml).not.toContain('[!CAUTION]');
    expect(zhHtml).toContain('class="markdown-alert markdown-alert-note"');
    expect(zhHtml).toContain('<span>说明</span>');
    expect(zhHtml).toContain('<blockquote>');
    expect(zhHtml).toContain('普通引用。');

    const enHtml = renderToStaticMarkup(renderDocument(enDoc));
    expect(enHtml).toContain('data-alert="caution"');
    expect(enHtml).toContain('<span>Caution</span>');
  });
});

import { unified } from 'unified';
import remarkRehype from 'remark-rehype';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeReact from 'rehype-react';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import type { ReactNode, ComponentProps } from 'react';
import type { Root, Element, ElementContent } from 'hast';
import { Info, Lightbulb, MessageSquareWarning, OctagonAlert, TriangleAlert } from 'lucide-react';
import { visit } from 'unist-util-visit';
import { publicPath } from '../i18n/paths';
import { messages } from '../i18n/messages';
import type { MarkdownSource } from './markdown';

function ArticleLink({ href, ...props }: ComponentProps<'a'>) {
  return (
    <a
      {...props}
      href={href?.startsWith('/') && !href.startsWith('//') ? publicPath(href) : href}
    />
  );
}
function ArticleImage({ src, ...props }: ComponentProps<'img'>) {
  return (
    <img
      {...props}
      alt={props.alt ?? ''}
      src={
        typeof src === 'string' && src.startsWith('/') && !src.startsWith('//')
          ? publicPath(src)
          : src
      }
      loading="lazy"
    />
  );
}
function ArticleTable(props: ComponentProps<'table'>) {
  return (
    <div className="markdown-table">
      <table {...props} />
    </div>
  );
}

const ALERT_TYPES = ['note', 'tip', 'important', 'warning', 'caution'] as const;
type AlertType = (typeof ALERT_TYPES)[number];
const ALERT_MARKER = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\r?\n|$)/i;
const ALERT_ICONS = {
  note: Info,
  tip: Lightbulb,
  important: MessageSquareWarning,
  warning: TriangleAlert,
  caution: OctagonAlert,
} satisfies Record<AlertType, typeof Info>;

function ArticleDiv({
  'data-alert': alertType,
  alerts,
  children,
  ...props
}: ComponentProps<'div'> & {
  'data-alert'?: string;
  alerts: Record<AlertType, string>;
}) {
  if (!alertType || !ALERT_TYPES.includes(alertType as AlertType)) {
    return <div {...props}>{children}</div>;
  }
  const type = alertType as AlertType;
  const Icon = ALERT_ICONS[type];
  return (
    <div {...props} className={`markdown-alert markdown-alert-${type}`} data-alert={type}>
      <p className="markdown-alert-title">
        <Icon size={16} aria-hidden="true" />
        <span>{alerts[type]}</span>
      </p>
      {children}
    </div>
  );
}

function transformAlertBlockquotes(tree: Root) {
  visit(tree, 'element', (node) => {
    if (node.tagName !== 'blockquote') return;
    const firstParagraphIndex = node.children.findIndex(
      (child): child is Element => child.type === 'element' && child.tagName === 'p',
    );
    if (firstParagraphIndex < 0) return;
    const firstParagraph = node.children[firstParagraphIndex] as Element;
    const firstChild = firstParagraph.children[0];
    if (firstChild?.type !== 'text') return;

    const match = firstChild.value.match(ALERT_MARKER);
    if (!match) return;

    const alertType = match[1].toLowerCase() as AlertType;
    firstChild.value = firstChild.value.slice(match[0].length);
    if (!firstChild.value) {
      firstParagraph.children.shift();
    }
    if (!firstParagraph.children.length) {
      node.children.splice(firstParagraphIndex, 1);
    }

    node.tagName = 'div';
    node.properties = { ...node.properties, dataAlert: alertType };
  });
}

export function renderDocument(document: MarkdownSource, inline = false): ReactNode {
  const copy = structuredClone(document.tree);
  const t = messages[document.target.locale].content;
  const processor = unified()
    .use(remarkRehype, {
      clobberPrefix: 'source-',
      footnoteLabel: t.references,
      footnoteLabelProperties: { className: [] },
      footnoteBackLabel: t.backReference,
    })
    .use(() => (tree: Root) => {
      const section = tree.children.find(
        (node): node is Element =>
          node.type === 'element' &&
          node.tagName === 'section' &&
          Boolean(node.properties.dataFootnotes),
      );
      if (section && document.referenceHeading) {
        const at = tree.children.findIndex(
          (node) => node.type === 'element' && node.properties.id === document.referenceHeading!.id,
        );
        if (at >= 0) {
          const intro = tree.children.splice(at, tree.children.indexOf(section) - at);
          const title = intro.shift();
          if (title?.type === 'element') {
            title.properties.id = 'footnote-label';
            section.children.splice(
              0,
              1,
              title,
              ...intro.filter((node): node is ElementContent => node.type !== 'doctype'),
            );
            const anchor: Element = {
              type: 'element',
              tagName: 'span',
              properties: { id: document.referenceHeading.id },
              children: [],
            };
            section.children.unshift(anchor);
          }
        }
      }
      visit(tree, 'element', (node) => {
        if (
          node.tagName === 'img' &&
          typeof node.properties.src === 'string' &&
          !/^(?:https?:|\/\/|\/)/i.test(node.properties.src)
        ) {
          throw new Error(
            `${document.file}: local images must use a public-root path such as /images/example.png`,
          );
        }
      });
      if (!inline) transformAlertBlockquotes(tree);
      if (inline)
        tree.children = tree.children.flatMap((node) =>
          node.type === 'element' && node.tagName === 'p' ? node.children : [node],
        );
    })
    .use(rehypeSanitize, {
      ...defaultSchema,
      clobberPrefix: '',
      attributes: {
        ...defaultSchema.attributes,
        '*': [...(defaultSchema.attributes?.['*'] ?? []), 'id'],
        a: [...(defaultSchema.attributes?.a ?? []), 'hrefLang'],
        div: [...(defaultSchema.attributes?.div ?? []), 'dataAlert'],
      },
    })
    .use(rehypeReact, {
      Fragment,
      jsx,
      jsxs,
      components: {
        a: ArticleLink,
        img: ArticleImage,
        table: ArticleTable,
        div: (props: ComponentProps<'div'> & { 'data-alert'?: string }) => (
          <ArticleDiv {...props} alerts={t.alerts} />
        ),
      },
    });
  // The AST contains generated prefixed IDs only; raw HTML is never parsed.
  const file = processor.runSync(copy);
  return processor.stringify(file) as ReactNode;
}

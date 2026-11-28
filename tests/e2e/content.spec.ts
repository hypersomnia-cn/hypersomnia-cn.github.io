import { test, expect } from '@playwright/test';
import fs from 'node:fs';

const article = './wiki/fixture-article/';
const referenceCount = 2;
test.use({ baseURL: `http://127.0.0.1:4174${process.env.NEXT_PUBLIC_BASE_PATH || ''}/` });
test('YAML Wiki references render on home and scale pages and create backlinks', async ({
  page,
}) => {
  await page.goto('./scales/');
  await page
    .locator('.card-fixture .card-description')
    .getByRole('link', { name: '测试文章', exact: true })
    .click();
  await expect(page).toHaveURL(/\/wiki\/fixture-article\/$/);
  await expect(page.locator('.content-backlinks a[href$="/scales/"]')).toHaveCount(1);
  const scaleLink = page.locator('.content-backlinks a[href$="/scales/fixture/"]');
  await expect(scaleLink).toHaveCount(1);
  await scaleLink.click();
  await expect(page.locator('meta[name=description]')).not.toHaveAttribute('content', /\[\[/);
  await page
    .locator('.scale-description')
    .getByRole('link', { name: '测试文章', exact: true })
    .click();
  await expect(page).toHaveURL(/\/wiki\/fixture-article\/$/);
});
test('wiki navigation, missing translation, sources and narrow-screen tables', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./scales/');
  await page.getByRole('link', { name: 'WIKI', exact: true }).click();
  await page.getByRole('link', { name: '测试文章', exact: true }).click();
  await expect(page).toHaveURL(/\/wiki\/fixture-article\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('测试文章');
  await expect(page.getByRole('button', { name: 'Switch to English' })).toBeDisabled();
  await expect(page.getByText('本文暂无英文版本', { exact: false })).toBeVisible();
  const toc = page.getByRole('navigation', { name: '文章目录' });
  const tocBox = await toc.boundingBox();
  const bodyBox = await page.locator('.markdown-body').boundingBox();
  expect(tocBox && bodyBox).toBeTruthy();
  if ((page.viewportSize()?.width ?? 0) >= 1024) {
    expect(tocBox!.x).toBeGreaterThanOrEqual(bodyBox!.x + bodyBox!.width);
  } else {
    expect(tocBox!.y).toBeLessThan(bodyBox!.y);
  }
  const sectionLink = toc.getByRole('link', { name: '测试章节', exact: true });
  await sectionLink.click();
  await expect(page).toHaveURL(/#heading-/);
  await expect(sectionLink).toHaveAttribute('aria-current', 'location');
  await page.locator('[data-footnote-ref]').first().focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#source-fn-first$/);
  await page.locator('#source-fn-first [data-footnote-backref]').first().click();
  await expect(page).toHaveURL(/#source-fnref-first$/);
  await expect(page.locator('[data-footnotes] li')).toHaveCount(referenceCount);
  await expect(page.locator('[data-footnotes] ol')).toHaveCSS('list-style-type', 'decimal');
  await expect(page.getByRole('heading', { name: '参考文献', exact: true })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole('link', { name: '查看英文栏目' }).click();
  await expect(page).toHaveURL(/\/en\/wiki\/$/);
  await expect(page.getByRole('link', { name: 'English fixture', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Blog', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blog');
  expect(errors).toEqual([]);
});

test('capture the wiki article for visual review', async ({ page }, testInfo) => {
  await page.goto(article);
  await page.screenshot({ path: testInfo.outputPath('wiki.png'), fullPage: true });
  await page.screenshot({ path: testInfo.outputPath('wiki-top.png') });
  await page.locator('.markdown-table').scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('wiki-table.png') });
});

test('unpublished and absent language routes remain actual 404s', async ({ page }) => {
  for (const route of [
    './en/wiki/fixture-article/',
    './wiki/unpublished/',
    './en/wiki/__empty__/',
    './blog/__empty__/',
    './blog/missing/',
  ]) {
    expect((await page.goto(route))?.status()).toBe(404);
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
  }
});

test.describe('Markdown without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('static article contains readable content, TOC, sources and truthful SEO', async ({
    page,
  }) => {
    expect((await page.goto(article))?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.locator('.markdown-table table')).toBeVisible();
    await expect(page.locator('[data-footnotes] li')).toHaveCount(referenceCount);
    await expect(page.locator('link[rel=alternate][hreflang=en]')).toHaveCount(0);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      /\/wiki\/fixture-article\/$/,
    );
    await page
      .getByRole('navigation', { name: '文章目录' })
      .getByRole('link', { name: '测试章节' })
      .click();
    await expect(page).toHaveURL(/#heading-/);
    await page.locator('[data-footnote-ref]').first().click();
    await expect(page).toHaveURL(/#source-fn-first$/);
    await page.locator('#source-fn-first [data-footnote-backref]').first().click();
    await expect(page).toHaveURL(/#source-fnref-first$/);
    await expect(page.getByRole('button', { name: 'Switch to English' })).toBeDisabled();
  });
});

test.describe('published content smoke checks', () => {
  test.use({
    baseURL: `http://127.0.0.1:${process.env.PORT || '4173'}${process.env.NEXT_PUBLIC_BASE_PATH || ''}/`,
  });
  test('every published article renders its metadata and body', async ({ page }) => {
    const documents: { route: string; title: string; description: string }[] = JSON.parse(
      fs.readFileSync('.local/e2e-published.json', 'utf8'),
    );
    test.setTimeout(Math.max(30000, documents.length * 5000));
    for (const document of documents) {
      const response = await page.goto(`.${document.route}`);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(document.title);
      await expect(page.locator('meta[name=description]')).toHaveAttribute(
        'content',
        document.description,
      );
      await expect(page.locator('.markdown-body')).toBeVisible();
    }
  });
});

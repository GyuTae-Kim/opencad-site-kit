import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { defineSite } from './site-metadata.mjs';
import { validateDate } from './content-dates.mjs';

/**
 * 앱 설정 확인(node:test): 한 설정이 검색·공유·앱 설명과 날짜를 모두 채우고, 내용 수정일이 지나간 UTC 시각인지.
 * pages(도구 쪽 — defineSite의 pages나 site.pages)를 주면 쪽마다 자기 설명·대표 주소·날짜와 사이트맵 줄, 기록한 날짜도 본다.
 */
export function registerSeoTests({ metadata, history, pages = [] }) {
  const site = defineSite({ metadata, history, pages });
  test('one configuration supplies search, sharing and application descriptions and date', () => {
    const dom = new JSDOM(`<head>${site.renderMetadata()}</head>`);
    const doc = dom.window.document;
    for (const selector of ['meta[name=description]', 'meta[property="og:description"]', 'meta[name="twitter:description"]']) assert.equal(doc.querySelector(selector).content, metadata.description);
    const app = JSON.parse(doc.querySelector('script').textContent)['@graph'][0];
    assert.equal(app.description, metadata.description); assert.equal(app.dateModified, history.lastmod);
    assert.ok(site.sitemapXml().includes(`<lastmod>${history.lastmod}</lastmod>`));
    dom.window.close();
  });
  test('the recorded content date is a past UTC time', () => {
    assert.equal(validateDate(history.lastmod), history.lastmod);
  });
  if (!site.pages.length) return;
  test('each tool page supplies its own search, sharing and application descriptions, address and date', () => {
    const sitemap = site.sitemapXml();
    for (const page of site.pages) {
      assert.ok(page.history, `${page.path}: no content date recorded — run npm run update:content-dates -- --at <UTC>`);
      const dom = new JSDOM(`<head>${site.renderMetadata('ko', page)}</head>`);
      const doc = dom.window.document;
      for (const selector of ['meta[name=description]', 'meta[property="og:description"]', 'meta[name="twitter:description"]']) assert.equal(doc.querySelector(selector).content, page.metadata.description, `${page.path} ${selector}`);
      assert.equal(doc.querySelector('link[rel=canonical]').href, page.url, `${page.path}: canonical`);
      const app = JSON.parse(doc.querySelector('script').textContent)['@graph'][0];
      assert.equal(app.description, page.metadata.description); assert.equal(app.url, page.url); assert.equal(app.dateModified, page.history.lastmod);
      assert.ok(sitemap.includes(`<loc>${page.url}</loc><lastmod>${page.history.lastmod}</lastmod>`), `${page.path}: sitemap`);
      dom.window.close();
    }
  });
  test('the recorded tool page content dates are past UTC times', () => {
    for (const page of site.pages) assert.equal(validateDate(page.history?.lastmod), page.history.lastmod, page.path);
  });
}

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { languages } from '../i18n/core.mjs';
import { assertContentDate } from './content-dates.mjs';
import { appFingerprint, pageFingerprint } from './app-fingerprint.mjs';
import { resolvePages } from './pages.mjs';

/** 한 쪽(file)의 검색 정보: 공통 태그가 하나씩 앞쪽 8KB 안에 있고, 대표 주소·구조화 자료의 설명·주소·날짜가 metadata·history와 맞는다 */
function checkPage(file, metadata, history) {
  const raw = readFileSync(file);
  const dom = new JSDOM(raw.toString(), { url: metadata.url });
  const doc = dom.window.document;
  assert.equal(doc.title, metadata.title);
  assert.equal(doc.querySelector('title').getAttribute('translate'), 'no', 'App-localized title must be protected from browser translation');
  const tags = [
    ['meta[name="description"]', metadata.description], ['meta[name="author"]', metadata.author.name],
    ['meta[name="robots"]', 'index, follow, max-image-preview:large'],
    ['meta[property="og:type"]', 'website'], ['meta[property="og:site_name"]', metadata.siteName],
    ['meta[property="og:locale"]', metadata.locale], ['meta[property="og:title"]', metadata.title],
    ['meta[property="og:description"]', metadata.description], ['meta[property="og:url"]', metadata.url],
    ['meta[property="og:image"]', metadata.image.url], ['meta[property="og:image:secure_url"]', metadata.image.url],
    ['meta[property="og:image:type"]', metadata.image.type], ['meta[property="og:image:width"]', String(metadata.image.width)],
    ['meta[property="og:image:height"]', String(metadata.image.height)], ['meta[property="og:image:alt"]', metadata.image.alt],
    ['meta[name="twitter:card"]', 'summary_large_image'], ['meta[name="twitter:title"]', metadata.title],
    ['meta[name="twitter:description"]', metadata.description], ['meta[name="twitter:image"]', metadata.image.url],
    ['meta[name="twitter:image:alt"]', metadata.image.alt],
  ];
  const prefix = new JSDOM(raw.subarray(0, 8192).toString());
  for (const [selector, value] of tags) {
    assert.equal(doc.querySelectorAll(selector).length, 1, selector);
    assert.equal(doc.querySelector(selector).content, value, selector);
    assert.equal(prefix.window.document.querySelector(selector)?.content, value, 'Early ' + selector);
  }
  assert.equal(doc.querySelectorAll('link[rel=canonical]').length, 1);
  assert.equal(doc.querySelector('link[rel=canonical]').href, metadata.url);
  assert.equal(doc.querySelectorAll('script[type="application/ld+json"]').length, 1);
  const app = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)['@graph'].find(node => node['@type'] === 'WebApplication');
  assert.equal(app.dateModified, history.lastmod);
  assert.equal(app.description, metadata.description);
  assert.equal(app.url, metadata.url);
  dom.window.close(); prefix.window.close();
}

/**
 * 빌드 결과(root, 기본 dist)의 검색 정보를 확인한다: 공통 태그가 하나씩 앞쪽 8KB 안에 있고, 대표 주소·구조화 자료의 날짜·사이트맵이
 * 설정(metadata·history)과 맞고, 앱 내용 지문이 기록과 같은지(바뀌었으면 update:content-dates를 하라고 던진다). 통과 글을 돌려준다.
 * pages(도구 쪽 — defineSite의 pages나 site.pages)를 주면 쪽마다 <path>index.html을 그 쪽 설정·기록(history.pages[path])으로 같게 보고,
 * 사이트맵에 그 쪽 주소와 날짜가 있는지 본다.
 */
export function checkSeo({ metadata, history, root = 'dist', pages = [] }) {
  assertContentDate(metadata.url, history, appFingerprint(metadata.url, root));
  const tools = resolvePages(metadata, history, pages);
  for (const page of tools) {
    if (!page.history) throw new Error(`${page.url}: no content date recorded. Run npm run update:content-dates -- --at <actual-content-update-UTC>, then rebuild.`);
    assertContentDate(page.url, page.history, pageFingerprint(metadata.url, page.path, root));
  }
  checkPage(join(root, 'index.html'), metadata, history);
  for (const page of tools) checkPage(join(root, page.html), page.metadata, page.history);
  const xml = new JSDOM(readFileSync(join(root, 'sitemap.xml'), 'utf8'), { contentType: 'text/xml' });
  const urls = [...xml.window.document.querySelectorAll('url')];
  assert.equal(urls.length, languages.length * (1 + tools.length));
  assert.equal(xml.window.document.querySelector('loc').textContent, metadata.url);
  assert.equal(xml.window.document.querySelector('lastmod').textContent, history.lastmod);
  for (const page of tools) {
    const entry = urls.find(url => url.querySelector('loc')?.textContent === page.url);
    assert.ok(entry, `sitemap: ${page.url}`);
    assert.equal(entry.querySelector('lastmod')?.textContent, page.history.lastmod, `sitemap lastmod: ${page.url}`);
  }
  xml.window.close();
  return 'SEO check passed: unique common metadata, early sharing tags, structured date, sitemap date, and unchanged application fingerprint'
    + (tools.length ? `, and the same for ${tools.length} tool page${tools.length === 1 ? '' : 's'} (${tools.map(page => page.path).join(', ')}).` : '.');
}

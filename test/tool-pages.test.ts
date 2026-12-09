/**
 * 앱 안 도구 쪽(defineSite의 pages — README "도구 쪽"): 합성 앱에 도구 쪽(convert/) 하나를 두고
 * 빌드(언어 쪽·검색 정보·사이트맵·오프라인), 확인 도구(check-i18n·check-seo·test-seo), 쪽마다의 내용 수정일, 명령(--site), 개발 서버를 본다.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build, createServer } from 'vite';
import { checkI18n } from '../i18n/check-i18n.mjs';
import { pageLanguageRewrite, siteLocalization } from '../i18n/localization-plugin.mjs';
import { serviceWorker, templateSource } from '../pwa/sw-plugin.mjs';
import { pageFingerprint } from '../seo/app-fingerprint.mjs';
import { checkSeo } from '../seo/check-seo.mjs';
import { defineSite, resolvePages, type ContentHistory, type PageOptions, type Site } from '../seo/site-metadata.mjs';
import { siteInputs, siteMetadata } from '../seo/site-plugin.mjs';
import { updateContentDates } from '../seo/update-content-dates.mjs';
import { buildFixtureApp, catalogFor, createFixtureApp, indexHtml, kitRoot, manifest, metadata, readTree, removeFixtureApp } from './fixture';

// jsdom(앱이 이미 가진 것 — 도구의 확인 도구가 쓴다)에는 형 선언이 없어 require로 가져온다
const { JSDOM } = createRequire(import.meta.url)('jsdom') as { JSDOM: new (html: string, options?: { url?: string; contentType?: string }) => { window: Window } };

const APP = 'https://gyutae-kim.github.io/opencad-step/';
const TOOL = APP + 'convert/';
const LANGUAGES = ['en', 'ja', 'zh-CN', 'de'] as const;

/** 도구 쪽의 사전 글(합성 앱 사전에 더한다) */
const toolWords: Record<string, Record<(typeof LANGUAGES)[number], string>> = {
  '시험 변환 | OpenCAD 시험 뷰어': { en: 'Test Converter | OpenCAD Test Viewer', ja: 'テスト変換 | OpenCAD テストビューア', 'zh-CN': '测试转换 | OpenCAD 测试查看器', de: 'Testkonverter | OpenCAD Testbetrachter' },
  '시험용 변환 쪽입니다. 파일은 브라우저에서 처리합니다.': { en: 'A synthetic converter page. Files stay in the browser.', ja: 'テスト用の変換ページです。ファイルはブラウザーで処理します。', 'zh-CN': '测试用转换页面。文件在浏览器中处理。', de: 'Eine synthetische Konverterseite. Dateien bleiben im Browser.' },
  '시험 변환': { en: 'Test Converter', ja: 'テスト変換', 'zh-CN': '测试转换', de: 'Testkonverter' },
  '시험 변환 화면': { en: 'Test converter screen', ja: 'テスト変換画面', 'zh-CN': '测试转换画面', de: 'Testkonverter-Bildschirm' },
  '이 쪽은 합성 시험 도구 쪽입니다.': { en: 'This page is a synthetic tool page.', ja: 'このページは合成テストのツールページです。', 'zh-CN': '此页面是合成测试工具页面。', de: 'Diese Seite ist eine synthetische Werkzeugseite.' },
};

const pageMetadata = {
  title: '시험 변환 | OpenCAD 시험 뷰어',
  description: '시험용 변환 쪽입니다. 파일은 브라우저에서 처리합니다.',
  image: { ...metadata.image, alt: '시험 변환 화면' },
};
const PAGES: PageOptions[] = [{ path: 'convert/', name: '시험 변환', metadata: pageMetadata }];

const toolHtml = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <!-- site-metadata -->
    <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
    <link rel="manifest" href="../manifest.webmanifest" />
    <link rel="apple-touch-icon" href="../apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-title" content="시험 뷰어" />
  </head>
  <body>
    <main class="intro">
      <h1>시험 변환</h1>
      <p>이 쪽은 합성 시험 도구 쪽입니다.</p>
      <p><a href="https://gyutae-kim.github.io/opencad-step/">OpenCAD 시험 뷰어</a> · <a href="https://gyutae-kim.github.io/opencad-step/convert/">시험 변환</a></p>
      <p class="back"><a href="../">OpenCAD 시험 뷰어</a></p>
    </main>
    <script type="module" src="./convert.js"></script>
  </body>
</html>
`;

const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const cli = (dir: string, ...args: string[]) => spawnSync(process.execPath, [join(kitRoot, 'bin/opencad-site.mjs'), ...args], { cwd: dir, encoding: 'utf8' });

/** 합성 앱에 도구 쪽(convert/index.html·convert.js), 더한 사전, 사이트 설정 모듈(tools/site.mjs — 명령의 --site)을 넣는다 */
function createToolApp(name: string): string {
  const dir = createFixtureApp(name);
  const write = (path: string, content: string) => { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), content); };
  write('convert/index.html', toolHtml);
  // 첫 쪽과 함께 쓰는 번역기는 나뉜 덩어리(modulepreload)로 — 도구 쪽 지문이 부르는 덩어리를 따라가는지 본다
  write('convert/convert.js', "import { translate } from '../site/i18n-core.mjs';\ndocument.title = translate(document.title, 'de');\n");
  for (const language of LANGUAGES) write(`site/locales/${language}.json`, JSON.stringify({ ...catalogFor(language), ...Object.fromEntries(Object.entries(toolWords).map(([key, value]) => [key, value[language]])) }, null, 2) + '\n');
  write('site/pages/convert.json', JSON.stringify(pageMetadata, null, 2) + '\n');
  write('tools/site.mjs', [
    "import metadata from '../site/metadata.json' with { type: 'json' };",
    "import history from '../site/content-history.json' with { type: 'json' };",
    "import convert from '../site/pages/convert.json' with { type: 'json' };",
    "import '../site/i18n.mjs';",
    "import { defineSite } from 'opencad-site-kit/seo/site-metadata';",
    "export const site = defineSite({ metadata, history, manifest: { source: new URL('../public/manifest.webmanifest', import.meta.url) },",
    "  pages: [{ path: 'convert/', name: '시험 변환', metadata: convert }] });",
  ].join('\n') + '\n');
  return dir;
}

describe('an app with a tool page (manifest link in the HTML)', () => {
  let dir: string;
  let dist: string;
  let site: Site;
  const historyFile = () => join(dir, 'site/content-history.json');
  const plugins = () => {
    site = defineSite({ metadata, history: json(historyFile()) as ContentHistory, manifest: { source: join(dir, 'public/manifest.webmanifest') }, pages: PAGES });
    return [siteLocalization(site), siteMetadata(site), serviceWorker({ source: templateSource(join(dir, 'tools/sw-template.js')) })];
  };
  beforeAll(async () => {
    dir = createToolApp('tool-page');
    await import(join(dir, 'site/i18n.mjs'));
    dist = await buildFixtureApp(dir, plugins());
  });
  afterAll(() => removeFixtureApp(dir));

  it('builds the tool page and its four language pages next to the app pages (the plugin adds the page to the build input)', () => {
    const files = [...readTree(dist).keys()];
    for (const file of ['index.html', 'en/index.html', 'convert/index.html', ...LANGUAGES.map(code => `convert/${code}/index.html`), 'sitemap.xml', 'sw.js']) expect(files, file).toContain(file);
    expect(files.some(file => /^assets\/convert-[\w-]+\.js$/.test(file))).toBe(true);
    expect(files.filter(file => file.startsWith('convert/'))).toEqual(['convert/de/index.html', 'convert/en/index.html', 'convert/index.html', 'convert/ja/index.html', 'convert/zh-CN/index.html']);
    expect(siteInputs(site, dir)).toEqual({ index: join(dir, 'index.html'), convert: join(dir, 'convert/index.html') });
  });

  it('writes the tool page\'s own search information, inheriting the rest from the app', () => {
    const doc = new JSDOM(readFileSync(join(dist, 'convert/index.html'), 'utf8'), { url: TOOL }).window.document;
    expect(doc.title).toBe('시험 변환 | OpenCAD 시험 뷰어');
    expect(doc.querySelector('link[rel=canonical]')!.getAttribute('href')).toBe(TOOL);
    expect(doc.querySelector('link[rel=sitemap]')!.getAttribute('href')).toBe(APP + 'sitemap.xml');
    expect(doc.querySelector('meta[property="og:image:alt"]')!.getAttribute('content')).toBe('시험 변환 화면');
    expect(doc.querySelector('meta[property="og:site_name"]')!.getAttribute('content')).toBe('OpenCAD 시험 뷰어');
    expect(doc.querySelector('link[hreflang="ja"]')!.getAttribute('href')).toBe(TOOL + 'ja/');
    expect(doc.querySelector('link[hreflang="x-default"]')!.getAttribute('href')).toBe(TOOL);
    const graph = JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!)['@graph'];
    expect(graph[0]).toMatchObject({ '@id': TOOL + '#app', url: TOOL, description: pageMetadata.description, name: 'OpenCAD 시험 뷰어' });
    // 내용 수정일을 기록하기 전에는 날짜를 지어내지 않는다
    expect(graph[0].dateModified).toBeUndefined();
    expect(graph[1].itemListElement.map((item: { name: string; item: string }) => [item.name, item.item])).toEqual([['OpenCAD', 'https://gyutae-kim.github.io/opencad'], ['OpenCAD 시험 뷰어', APP], ['시험 변환', TOOL]]);
    expect(doc.querySelector('base')).toBeNull();
    expect(doc.querySelector('link[rel=manifest]')!.getAttribute('href')).toBe('../manifest.webmanifest');
  });

  it('localizes each language page of the tool page under its folder', () => {
    const html = readFileSync(join(dist, 'convert/en/index.html'), 'utf8');
    expect(html).toContain('<html lang="en"');
    expect(html).toContain('<head>\n    <base href="../">');
    expect(html).toContain('<title translate="no">Test Converter | OpenCAD Test Viewer</title>');
    expect(html).toContain(`<link rel="canonical" href="${TOOL}en/">`);
    expect(html).toContain('<h1>Test Converter</h1>');
    expect(html).toContain(`<a href="${APP}en/">OpenCAD Test Viewer</a> · <a href="${TOOL}en/">Test Converter</a>`);
    expect(html).toContain(`<a href="${TOOL}de/" lang="de" hreflang="de">Deutsch</a>`);
    expect(html).toContain('href="../en/manifest.webmanifest"');
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="Test Viewer"');
    // <base href="../">(도구 폴더) 아래에서 앱 뿌리의 assets/를 부른다
    const doc = new JSDOM(html, { url: TOOL + 'en/' }).window.document;
    const script = doc.querySelector('script[type=module][src]') as HTMLScriptElement;
    expect(new URL(script.src).pathname).toMatch(/^\/opencad-step\/assets\/convert-[\w-]+\.js$/);
    expect(new URL((doc.querySelector('link[rel=manifest]') as HTMLLinkElement).href).pathname).toBe('/opencad-step/en/manifest.webmanifest');
  });

  it('sends a relative link of the tool page (../ — the app) to the app in that language, not out of the app', () => {
    // 언어 쪽: 앱 뿌리의 그 언어 주소로 / 한국어 쪽: 상대 주소 그대로(그 쪽 폴더에서 앱 뿌리)
    const en = new JSDOM(readFileSync(join(dist, 'convert/en/index.html'), 'utf8'), { url: TOOL + 'en/' }).window.document;
    expect((en.querySelector('.back a') as HTMLAnchorElement).getAttribute('href')).toBe(`${APP}en/`);
    const ko = new JSDOM(readFileSync(join(dist, 'convert/index.html'), 'utf8'), { url: TOOL }).window.document;
    expect((ko.querySelector('.back a') as HTMLAnchorElement).getAttribute('href')).toBe('../');
    expect((ko.querySelector('.back a') as HTMLAnchorElement).href).toBe(APP);
  });

  it('lists the tool page in five languages with alternates in the sitemap, and precaches it for offline use', () => {
    const xml = new JSDOM(readFileSync(join(dist, 'sitemap.xml'), 'utf8'), { contentType: 'text/xml' }).window.document;
    const urls = [...xml.querySelectorAll('url')];
    expect(urls.map(url => url.querySelector('loc')!.textContent)).toEqual([
      APP, APP + 'en/', APP + 'ja/', APP + 'zh-CN/', APP + 'de/', TOOL, TOOL + 'en/', TOOL + 'ja/', TOOL + 'zh-CN/', TOOL + 'de/']);
    const converter = urls[8]!;
    expect([...converter.getElementsByTagName('xhtml:link')].map(link => [link.getAttribute('hreflang'), link.getAttribute('href')])).toEqual([
      ['ko', TOOL], ['en', TOOL + 'en/'], ['ja', TOOL + 'ja/'], ['zh-CN', TOOL + 'zh-CN/'], ['de', TOOL + 'de/'], ['x-default', TOOL]]);
    expect(converter.querySelector('lastmod')).toBeNull();
    const precache: string[] = JSON.parse(readFileSync(join(dist, 'sw.js'), 'utf8').match(/const PRECACHE = (\[.*\]);/)![1]!);
    for (const url of ['./', 'en/', 'convert/', 'convert/en/', 'convert/ja/', 'convert/zh-CN/', 'convert/de/']) expect(precache).toContain(url);
  });

  it('passes the i18n check for the tool page and fails it when a tool language page keeps Korean or loses its manifest', () => {
    expect(checkI18n({ root: dist, pages: site.pages })).toMatch(/^i18n check passed: .* offline pages, 1 tool page \(convert\/\) and 22 catalog messages\.$/);
    expect(checkI18n({ root: dist, pages: PAGES })).toMatch(/1 tool page/);
    const page = join(dist, 'convert/ja/index.html');
    const original = readFileSync(page, 'utf8');
    try {
      writeFileSync(page, original.replace('</main>', '<p>번역 안 된 글</p></main>'));
      expect(() => checkI18n({ root: dist, pages: PAGES })).toThrow(/ja convert\/: untranslated static introduction/);
      writeFileSync(page, original.replace('href="../ja/manifest.webmanifest"', 'href="../manifest.webmanifest"'));
      expect(() => checkI18n({ root: dist, pages: PAGES })).toThrow(/ja convert\/: manifest link must be the app's ja manifest/);
      writeFileSync(page, original.replace(`<link rel="canonical" href="${TOOL}ja/">`, `<link rel="canonical" href="${APP}ja/">`));
      expect(() => checkI18n({ root: dist, pages: PAGES })).toThrow(/ja convert\/: canonical/);
    } finally { writeFileSync(page, original); }
  });

  it('records a content date for each page and raises only the page that changed', async () => {
    expect(() => checkSeo({ metadata, history: json(historyFile()), root: dist, pages: PAGES })).toThrow(/content changed/);
    expect(updateContentDates({ pageUrl: metadata.url, at: '2026-02-01T00:00:00Z', historyFile: historyFile(), root: dist, pages: site.pages }))
      .toBe('Application content date: 2026-02-01T00:00:00Z. Page convert/ content date: 2026-02-01T00:00:00Z. Rebuild before publishing.');
    const recorded = json(historyFile());
    expect(Object.keys(recorded)).toEqual(['lastmod', 'fingerprint', 'pages']);
    expect(recorded.pages['convert/']).toEqual({ lastmod: '2026-02-01T00:00:00Z', fingerprint: pageFingerprint(metadata.url, 'convert/', dist) });
    dist = await buildFixtureApp(dir, plugins());
    expect(checkSeo({ metadata, history: json(historyFile()), root: dist, pages: PAGES })).toBe('SEO check passed: unique common metadata, early sharing tags, structured date, sitemap date, and unchanged application fingerprint, and the same for 1 tool page (convert/).');
    expect(readFileSync(join(dist, 'sitemap.xml'), 'utf8')).toContain(`<loc>${TOOL}de/</loc><lastmod>2026-02-01T00:00:00Z</lastmod>`);
    expect(readFileSync(join(dist, 'convert/index.html'), 'utf8')).toContain('"dateModified":"2026-02-01T00:00:00Z"');
    expect(updateContentDates({ pageUrl: metadata.url, at: '2026-03-01T00:00:00Z', historyFile: historyFile(), root: dist, pages: site.pages })).toBe('Content unchanged; lastmod retained.');

    // 도구 쪽 글만 바꾸면 그 쪽 날짜만 오른다
    writeFileSync(join(dir, 'convert/index.html'), toolHtml.replace('<p>이 쪽은 합성 시험 도구 쪽입니다.</p>', '<p>이 쪽은 합성 시험 도구 쪽입니다.</p>\n      <p>시험 변환</p>'));
    dist = await buildFixtureApp(dir, plugins());
    expect(() => checkSeo({ metadata, history: json(historyFile()), root: dist, pages: PAGES })).toThrow(new RegExp(`${TOOL.replace(/[./]/g, '\\$&')}: content changed`));
    expect(updateContentDates({ pageUrl: metadata.url, at: '2026-04-01T00:00:00Z', historyFile: historyFile(), root: dist, pages: site.pages })).toBe('Page convert/ content date: 2026-04-01T00:00:00Z. Rebuild before publishing.');
    expect(json(historyFile())).toMatchObject({ lastmod: '2026-02-01T00:00:00Z', pages: { 'convert/': { lastmod: '2026-04-01T00:00:00Z' } } });
    dist = await buildFixtureApp(dir, plugins());
    expect(checkSeo({ metadata, history: json(historyFile()), root: dist, pages: PAGES })).toMatch(/^SEO check passed/);
    expect(checkI18n({ root: dist, pages: PAGES })).toMatch(/^i18n check passed/);
  });

  it('runs the checks and the date update for the tool page from the command line with --site', () => {
    for (const args of [['check-seo'], ['check-i18n'], ['test-seo']]) {
      const run = cli(dir, ...args, '--site', 'tools/site.mjs');
      expect(run.status, `${args.join(' ')}\n${run.stdout}\n${run.stderr}`).toBe(0);
    }
    expect(cli(dir, 'check-seo', '--site', 'tools/site.mjs').stdout).toMatch(/1 tool page \(convert\/\)/);
    expect(cli(dir, 'check-i18n', '--site', 'tools/site.mjs').stdout).toMatch(/1 tool page \(convert\/\)/);
    const tests = cli(dir, 'test-seo', '--site', 'tools/site.mjs');
    expect(tests.stdout).toMatch(/each tool page supplies its own/);
    expect(cli(dir, 'update-content-dates', '--at', '2026-05-01T00:00:00Z', '--site', 'tools/site.mjs').stdout).toMatch(/Content unchanged/);
    // 쪽의 기록이 없으면(update:content-dates 전) 날짜를 기록하라고 실패한다
    const history = json(historyFile());
    try {
      writeFileSync(historyFile(), JSON.stringify({ lastmod: history.lastmod, fingerprint: history.fingerprint }, null, 2) + '\n');
      const run = cli(dir, 'check-seo', '--site', 'tools/site.mjs');
      expect(run.status).not.toBe(0);
      expect(run.stderr).toMatch(/convert\/: no content date recorded/);
      expect(cli(dir, 'test-seo', '--site', 'tools/site.mjs').status).not.toBe(0);
    } finally { writeFileSync(historyFile(), JSON.stringify(history, null, 2) + '\n'); }
    const missing = cli(dir, 'check-seo', '--site', 'site/metadata.json');
    expect(missing.status).not.toBe(0);
  });

  it('fails the build when the app sets its own input without the tool page', async () => {
    const plugins = [siteLocalization(site), siteMetadata(site)];
    await expect(build({ root: dir, base: './', configFile: false, logLevel: 'silent', plugins,
      build: { outDir: join(dir, 'dist-missing'), emptyOutDir: true, rollupOptions: { input: join(dir, 'index.html') } } })).rejects.toThrow(/convert\/index\.html was not built/);
  });

  it('serves the tool page and its language addresses from the development server', async () => {
    const server = await createServer({ root: dir, configFile: false, logLevel: 'silent', plugins: [siteLocalization(site), siteMetadata(site)],
      server: { host: '127.0.0.1', port: 0, watch: null, hmr: false }, optimizeDeps: { noDiscovery: true, include: [] } });
    await server.listen();
    try {
      const base = server.resolvedUrls!.local[0]!;
      const get = async (path: string) => { const response = await fetch(new URL(path, base)); expect(response.status, path).toBe(200); return response.text(); };
      const de = await get('convert/de/');
      expect(de).toContain('<html lang="de"');
      expect(de).toContain('<title translate="no">Testkonverter | OpenCAD Testbetrachter</title>');
      expect(de).toContain('<base href="../">');
      expect(de).toContain('<h1>Testkonverter</h1>');
      expect(de).toContain('href="../de/manifest.webmanifest"');
      expect(await get('convert/ja/index.html?x=1')).toContain('<title translate="no">テスト変換 | OpenCAD テストビューア</title>');
      const ko = await get('convert/');
      expect(ko).toContain('<title translate="no">시험 변환 | OpenCAD 시험 뷰어</title>');
      expect(ko).not.toContain('<base href');
      expect(await get('en/')).toContain('<title translate="no">OpenCAD Test Viewer | Synthetic App</title>');
      expect(await get('sitemap.xml')).toContain(`<loc>${TOOL}zh-CN/</loc>`);
    } finally { await server.close(); }
  });
});

describe('an app with a tool page whose manifest link lives in the metadata', () => {
  let dir: string;
  let dist: string;
  beforeAll(async () => {
    dir = createToolApp('tool-page-metadata');
    await import(join(dir, 'site/i18n.mjs'));
    const { share_target: _s, file_handlers: _f, ...plain } = manifest;
    writeFileSync(join(dir, 'site/manifest.webmanifest'), JSON.stringify(plain));
    writeFileSync(join(dir, 'public/manifest.webmanifest'), '{}');
    const strip = (html: string) => html.replace(/ {4}<link rel="manifest" href="[^"]*" \/>\n/, '').replace(/ {4}<meta name="apple-mobile-web-app-title" content="시험 뷰어" \/>\n/, '');
    writeFileSync(join(dir, 'index.html'), strip(indexHtml));
    writeFileSync(join(dir, 'convert/index.html'), strip(toolHtml));
    const site = defineSite({ metadata, history: json(join(dir, 'site/content-history.json')), pages: PAGES, manifest: { source: join(dir, 'site/manifest.webmanifest'), emitDefault: true, links: 'metadata' } });
    dist = await buildFixtureApp(dir, [siteLocalization(site), siteMetadata(site, { nojekyll: false })]);
  });
  afterAll(() => removeFixtureApp(dir));

  it('links each tool language page to the app manifest of its language from the metadata', () => {
    expect(readFileSync(join(dist, 'convert/index.html'), 'utf8')).toContain('<link rel="manifest" href="../manifest.webmanifest">');
    const de = readFileSync(join(dist, 'convert/de/index.html'), 'utf8');
    expect(de).toContain('<link rel="manifest" href="../de/manifest.webmanifest">');
    expect(de).toContain('<meta name="apple-mobile-web-app-title" content="Testbetrachter">');
    expect(checkI18n({ root: dist, pages: PAGES })).toMatch(/1 tool page \(convert\/\)/);
  });
});

describe('tool page settings', () => {
  const history = { lastmod: '2026-01-01T00:00:00Z', fingerprint: 'x', pages: { 'convert/': { lastmod: '2026-01-02T00:00:00Z', fingerprint: 'y' } } };

  it('derives the address, the entry HTML and the content record, and inherits the app metadata key by key', () => {
    const [page] = resolvePages(metadata, history, [{ path: 'convert/', metadata: { title: 'A', image: { ...metadata.image, alt: 'B' }, breadcrumbs: [{ item: TOOL }] } }]);
    expect(page).toMatchObject({ path: 'convert/', url: TOOL, html: 'convert/index.html', name: 'A', history: history.pages['convert/'] });
    expect(page!.metadata).toMatchObject({ title: 'A', description: metadata.description, siteName: metadata.siteName, url: TOOL, author: metadata.author, breadcrumbs: [{ item: TOOL }] });
    expect(page!.metadata.image.alt).toBe('B');
    // 다듬은 쪽을 다시 넣어도 같다(명령이 site.pages를 넘긴다)
    expect(resolvePages(metadata, history, [page!])).toEqual([page]);
    expect(resolvePages(metadata, null, [{ path: 'a/b/' }])[0]).toMatchObject({ url: APP + 'a/b/', html: 'a/b/index.html', name: metadata.title, history: null });
  });

  it('resolves pages in the browser too: opencad-site-kit/seo/pages imports no node module', async () => {
    expect(readFileSync(join(kitRoot, 'seo/pages.mjs'), 'utf8')).not.toMatch(/from ['"]node:/);
    const browser = await import('opencad-site-kit/seo/pages');
    expect(browser.resolvePages(metadata, history, PAGES)).toEqual(resolvePages(metadata, history, PAGES));
  });

  it('rejects page paths that are not relative folders, that collide with language pages, or are listed twice', () => {
    for (const path of ['/convert/', 'convert', 'en/', 'tools/de/', '../x/', './x/', 'a//', '', 'x?y/'])
      expect(() => resolvePages(metadata, null, [{ path }]), path).toThrow(/page path/);
    expect(() => resolvePages(metadata, null, [{ path: 'a/' }, { path: 'a/' }])).toThrow(/listed twice/);
    expect(() => resolvePages(metadata, null, [{ path: 'a/', metadata: { url: APP } }])).toThrow(/metadata\.url/);
    expect(() => resolvePages(metadata, null, 'a/' as never)).toThrow(/list/);
  });

  it('names the build inputs after the page paths without overwriting the app page', () => {
    expect(siteInputs({ pages: resolvePages(metadata, null, [{ path: 'index/' }, { path: 'a/b/' }, { path: 'a-b/' }]) }, '/r')).toEqual({
      index: '/r/index.html', 'index-page': '/r/index/index.html', 'a-b': '/r/a/b/index.html', 'a-b-page': '/r/a-b/index.html' });
  });

  it('keeps an app without pages as it was: no pages, a plain sitemap and no added input', () => {
    const site = defineSite({ metadata, history });
    expect(site.pages).toEqual([]);
    expect(site.sitemapXml().match(/<url>/g)).toHaveLength(5);
    expect((siteMetadata(site) as unknown as { config(config: object): unknown }).config({})).toBeUndefined();
    expect((siteLocalization(site) as { configureServer?: unknown }).configureServer).toBeUndefined();
  });

  it('sends tool language addresses on the development server to the tool HTML, keeping a base prefix and the query', () => {
    const rewrite = pageLanguageRewrite({ pages: resolvePages(metadata, null, [{ path: 'convert/' }, { path: 'a/b/' }]) });
    const route = (url: string) => { const req = { url }; let called = false; rewrite(req as never, {} as never, () => { called = true; }); expect(called).toBe(true); return req.url; };
    expect(route('/convert/en/')).toBe('/convert/index.html');
    expect(route('/convert/zh-CN/index.html?x=1#y')).toBe('/convert/index.html?x=1#y');
    expect(route('/opencad-step/a/b/de/')).toBe('/opencad-step/a/b/index.html');
    for (const url of ['/convert/', '/convert/fr/', '/convert/en', '/en/', '/xconvert/en/', '/convert/en/x']) expect(route(url), url).toBe(url);
  });
});

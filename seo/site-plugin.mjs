import { relative, resolve, sep } from 'node:path';
import { languages } from '../i18n/core.mjs';
import { manifestJson, manifestPath } from '../pwa/manifest.mjs';
import { sitePage } from './pages.mjs';

/**
 * 빌드 입력(Vite build.rollupOptions.input): 앱의 index.html과 도구 쪽마다 <path>index.html(root 기준 절대 경로).
 * 이름은 첫 쪽 'index', 도구 쪽은 경로('dwg-version-converter', a/b/는 'a-b' — 입구 덩어리 assets/<이름>-<지문>.js, 겹치면 뒤에 -page). 앱이 입력을 따로 정할 때 쓴다.
 */
export function siteInputs(site, root = process.cwd()) {
  const input = { index: resolve(root, 'index.html') };
  for (const page of site.pages ?? []) {
    let name = page.path.slice(0, -1).replace(/\//g, '-');
    while (name in input) name += '-page';
    input[name] = resolve(root, page.html);
  }
  return input;
}

/** Vite 문맥(ctx.filename, 없으면 ctx.path)에서 이 HTML의 도구 쪽 — 앱의 첫 쪽이면 null */
export function pageOfHtml(site, ctx, root) {
  if (!site.pages?.length || !ctx) return null;
  const file = ctx.filename ? relative(root, ctx.filename).split(sep).join('/') : String(ctx.path ?? '').replace(/^\//, '');
  return sitePage(site, file);
}

/**
 * Vite 플러그인: 같은 설정(site)으로 개발·배포 HTML의 검색 정보, 사이트맵, 언어별 앱 정보를 만든다.
 * - index.html의 <!-- site-metadata --> 한 자리에 한국어 검색 정보를 넣는다(언어 페이지는 siteLocalization이 다시 쓴다)
 * - 빌드: sitemap.xml, .nojekyll(nojekyll: false면 빼기), 언어별 manifest.webmanifest(site.manifest가 있을 때 — emitDefault면 한국어도)
 * - 개발 서버: 같은 사이트맵·앱 정보를 그때그때 만들어 준다
 * - 도구 쪽(site.pages): 그 쪽 HTML(<path>index.html)의 자리에는 그 쪽 검색 정보를 넣고, 사이트맵에 쪽마다 다섯 언어 주소를 더한다.
 *   앱이 빌드 입력(build.rollupOptions.input)을 정하지 않았으면 첫 쪽과 도구 쪽 HTML을 입력으로 넣는다(정했으면 siteInputs로 더한다)
 */
export function siteMetadata(site, { nojekyll = true } = {}) {
  const sitemapPath = new URL(site.metadata.url).pathname + 'sitemap.xml';
  const manifestLanguages = () => site.manifest ? languages.filter(({ code }) => code !== 'ko' || site.manifest.emitDefault) : [];
  const pages = site.pages ?? [];
  let root = process.cwd();
  return {
    name: 'opencad-site-metadata',
    config(config) {
      if (!pages.length || config.build?.rollupOptions?.input !== undefined) return;
      return { build: { rollupOptions: { input: siteInputs(site, config.root ? resolve(config.root) : process.cwd()) } } };
    },
    configResolved(config) { root = config.root; },
    transformIndexHtml: { order: 'pre', handler(html, ctx) {
      if (html.split('<!-- site-metadata -->').length !== 2) throw new Error('Expected one shared metadata marker.');
      const page = pageOfHtml(site, ctx, root);
      return html.replace('<!-- site-metadata -->', '<!-- localized-metadata:start -->' + (page ? site.renderMetadata('ko', page) : site.renderMetadata()) + '<!-- localized-metadata:end -->');
    } },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0];
        const manifest = site.manifest ? path.match(/(?:^|\/)(?:(en|ja|zh-CN|de)\/)?manifest\.webmanifest$/) : null;
        if (manifest && (manifest[1] || site.manifest.emitDefault)) {
          res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          return res.end(manifestJson(site.webManifest(manifest[1] ?? 'ko')));
        }
        if (path !== '/sitemap.xml' && path !== sitemapPath) return next();
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.end(site.sitemapXml());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: site.sitemapXml() });
      if (nojekyll) this.emitFile({ type: 'asset', fileName: '.nojekyll', source: '' });
      for (const { code } of manifestLanguages()) this.emitFile({ type: 'asset', fileName: manifestPath(code), source: manifestJson(site.webManifest(code)) });
    },
    writeBundle(_options, bundle) {
      const missing = pages.filter(page => !bundle[page.html]);
      if (missing.length) throw new Error(`siteMetadata: tool page ${missing.map(page => page.html).join(', ')} was not built. Add it to build.rollupOptions.input (siteInputs(site) lists every page).`);
    },
  };
}

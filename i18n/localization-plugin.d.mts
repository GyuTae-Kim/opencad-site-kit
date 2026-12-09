import type { Connect, Plugin } from 'vite';
import type { Site, SitePage } from '../seo/site-metadata.mjs';
export { localizeManifest } from '../pwa/manifest.mjs';
export function siteLocalization(site: Site): Plugin;
/** 빌드한 HTML을 language 쪽으로 옮긴다. page를 주면 그 도구 쪽(<path>index.html)의 것 */
export function localizeHtml(html: string, language: string, site: Site, page?: SitePage | null): string;
/** 개발 서버 미들웨어: 도구 쪽 언어 주소(<path><언어>/)를 그 쪽 HTML로 보낸다(처음 주소는 그대로) */
export function pageLanguageRewrite(site: Pick<Site, 'pages'>): Connect.NextHandleFunction;

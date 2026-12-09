import type { PageOptions, SitePage } from '../seo/pages.mjs';
/**
 * 빌드한 다섯 언어 페이지(root, 기본 'dist')·사전·홈 화면 앱 정보 확인. 어긋나면 던지고, 통과하면 통과 글을 돌려준다(앱 사전을 먼저 등록한다).
 * pages(도구 쪽 — defineSite의 pages나 site.pages)를 주면 쪽마다 다섯 언어 쪽도 본다
 */
export function checkI18n(options?: { root?: string; pages?: readonly (PageOptions | SitePage)[] }): string;

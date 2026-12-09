import type { ContentHistory, PageOptions, SiteMetadata, SitePage } from './site-metadata.mjs';
/** 앱 설정 확인(node:test). pages(도구 쪽)를 주면 쪽마다 자기 검색 정보·날짜·사이트맵 줄도 본다 */
export function registerSeoTests(options: { metadata: SiteMetadata; history: ContentHistory; pages?: readonly (PageOptions | SitePage)[] }): void;

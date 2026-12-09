import type { SiteRoutes } from '../i18n/core.mjs';
import type { WebManifest } from '../pwa/manifest.mjs';
import type { PageOptions, SitePage } from './pages.mjs';
export type { PageOptions, SitePage } from './pages.mjs';
export { resolvePages, sitePage } from './pages.mjs';

export interface SiteMetadata {
  url: string; title: string; description: string; siteName: string; locale?: string;
  author: { name: string; url: string; [key: string]: unknown };
  image: { url: string; type: string; width: number; height: number; alt: string };
  application?: Record<string, unknown>;
  breadcrumbs: { item: string; [key: string]: unknown }[];
  [key: string]: unknown;
}
/** 내용 수정일 기록 하나 */
export interface ContentRecord { lastmod: string; fingerprint: string; }
/** site/content-history.json: 앱 첫 쪽의 기록과, 도구 쪽이 있으면 쪽 경로마다의 기록(pages) */
export interface ContentHistory extends ContentRecord { pages?: Record<string, ContentRecord>; }
export interface ManifestOptions {
  /** 한국어 원본 앱 정보 파일(URL 또는 경로) */
  source: string | URL;
  /** 원본에 더할 것(예: 여는 확장자로 만든 share_target·file_handlers) */
  extend?: (manifest: WebManifest) => WebManifest;
  /** 한국어 manifest.webmanifest도 빌드가 쓴다(원본이 public/ 밖일 때). 기본 false */
  emitDefault?: boolean;
  /** 앱 정보 링크·홈 화면 이름이 있는 곳: 'html'(index.html, 기본) 또는 'metadata'(검색 정보 자리) */
  links?: 'html' | 'metadata';
}
export interface Site {
  readonly metadata: SiteMetadata;
  readonly history: ContentHistory;
  readonly manifest: Required<Pick<ManifestOptions, 'emitDefault' | 'links'>> & ManifestOptions | null;
  /** 앱 안 도구 쪽(없으면 빈 목록) */
  readonly pages: readonly SitePage[];
  webManifest(language?: string): WebManifest;
  /** 그 언어 쪽의 머리 정보. page를 주면 그 도구 쪽의 것 */
  renderMetadata(language?: string, page?: SitePage | null): string;
  sitemapXml(): string;
}
export function defineSite(options: { metadata: SiteMetadata; history: ContentHistory; manifest?: ManifestOptions | null; routes?: SiteRoutes; untranslated?: string[]; pages?: readonly (PageOptions | SitePage)[] }): Site;
export function renderMetadata(site: Site, language?: string, page?: SitePage | null): string;
export function sitemapXml(site: Site): string;

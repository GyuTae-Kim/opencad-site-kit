import type { ContentHistory, ContentRecord, Site, SiteMetadata } from './site-metadata.mjs';

/** 앱 안 도구 쪽 하나(defineSite의 pages) */
export interface PageOptions {
  /** 앱 뿌리 기준 경로, "/"로 끝난다(예: 'dwg-version-converter/'). 입구 HTML은 <path>index.html, 언어 쪽은 <path><언어>/ */
  path: string;
  /** 이 쪽의 사이트 정보. 준 열쇠만 앱의 것을 바꾼다(한 단계 — image·application 같은 묶음은 통째로). url은 앱 주소 + path로 정해진다 */
  metadata?: Partial<SiteMetadata>;
  /** 이동 경로(BreadcrumbList) 끝 항목의 이름(metadata.breadcrumbs를 주지 않을 때). 기본은 metadata.title */
  name?: string;
}
/** defineSite가 다듬은 도구 쪽(site.pages의 하나) */
export interface SitePage {
  readonly path: string;
  /** 한국어 쪽 주소(앱 주소 + path) */
  readonly url: string;
  /** 앱 뿌리 기준 입구 HTML(<path>index.html) — 빌드 결과에서도 같은 경로 */
  readonly html: string;
  readonly name: string;
  /** 앱 것을 이어받은 이 쪽의 사이트 정보(한국어) */
  readonly metadata: SiteMetadata;
  /** history.pages[path](없으면 null — update:content-dates 전) */
  readonly history: ContentRecord | null;
}
/** 도구 쪽 설정을 다듬는다(경로 확인, 주소·입구 HTML·이어받은 사이트 정보·내용 수정일 기록). 다듬은 쪽을 다시 넣어도 같다. 브라우저에서도 쓴다 */
export function resolvePages(metadata: SiteMetadata, history: ContentHistory | null | undefined, pages?: readonly (PageOptions | SitePage)[]): SitePage[];
/** 빌드할 HTML 파일(앱 뿌리 기준, / 구분)의 도구 쪽, 아니면 null */
export function sitePage(site: Pick<Site, 'pages'>, file: string): SitePage | null;

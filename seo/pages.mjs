/**
 * 앱 안 도구 쪽(defineSite의 pages — README "도구 쪽") 설정 다듬기. 브라우저에서도 쓴다(node 모듈을 가져오지 않는다):
 * 도구 쪽 화면이 언어를 바꿀 때 metadataForLanguage(언어, page.metadata)로 그 쪽의 사이트 정보를 옮긴다.
 */
import { languages } from '../i18n/core.mjs';

const LANGUAGE_CODES = new Set(languages.map(({ code }) => code));

/**
 * 앱 안 도구 쪽 설정을 다듬는다: 경로를 확인하고 주소(앱 주소 + 경로)·입구 HTML·사이트 정보(앱 것을 이어받아 쪽이 준 열쇠만 바꾼다)·
 * 내용 수정일 기록(history.pages[path] — 없으면 쪽의 history, 그것도 없으면 null)을 붙인다. 이동 경로(breadcrumbs)를 주지 않으면 앱의 것 끝에 이 쪽(name, 없으면 제목)을 더한다.
 * 다듬은 쪽을 다시 넣어도 같은 결과다(명령이 site.pages를 그대로 넘긴다).
 */
export function resolvePages(metadata, history, pages = []) {
  if (!Array.isArray(pages)) throw new Error('defineSite: pages must be a list.');
  const seen = new Set();
  return pages.map((page) => {
    const path = page?.path;
    if (typeof path !== 'string' || !/^(?:[A-Za-z0-9_~-][A-Za-z0-9._~-]*\/)+$/.test(path) || path.split('/').some(segment => LANGUAGE_CODES.has(segment)))
      throw new Error(`defineSite: a page path is relative to the app root, ends with "/" and has no language segment (e.g. "dwg-version-converter/"): ${path}`);
    if (seen.has(path)) throw new Error(`defineSite: page ${path} is listed twice.`);
    seen.add(path);
    const url = new URL(path, metadata.url).href;
    const own = page.metadata ?? {};
    if (own.url !== undefined && own.url !== url) throw new Error(`defineSite: the metadata.url of page ${path} must be ${url} (or left out).`);
    const name = page.name ?? own.title ?? metadata.title;
    const breadcrumbs = own.breadcrumbs ?? [...metadata.breadcrumbs, { '@type': 'ListItem', position: metadata.breadcrumbs.length + 1, name, item: url }];
    return Object.freeze({ path, url, html: path + 'index.html', name, metadata: { ...metadata, ...own, url, breadcrumbs }, history: history?.pages?.[path] ?? page.history ?? null });
  });
}

/** 빌드할 HTML 파일(앱 뿌리 기준, / 구분)의 도구 쪽 — 앱의 첫 쪽이나 설정에 없는 HTML이면 null */
export function sitePage(site, file) {
  return (site.pages ?? []).find(page => page.html === file) ?? null;
}

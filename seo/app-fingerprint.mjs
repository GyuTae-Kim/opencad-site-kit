import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { contentFingerprint, digest } from './content-dates.mjs';

/**
 * 빌드한 앱(root, 기본 dist)의 내용 지문: 첫 쪽(index.html)의 내용 지문과 assets의 스크립트·스타일 지문.
 * pageUrl은 앱 주소(site/metadata.json의 url) — 그 경로 밖의 그림을 가리키면 던진다.
 */
export function appFingerprint(pageUrl, root = 'dist') {
  const base = new URL(pageUrl).pathname;
  const document = contentFingerprint(readFileSync(join(root, 'index.html'), 'utf8'), path => {
    if (!path.startsWith(base)) throw new Error('Unexpected application asset: ' + path);
    return readFileSync(join(root, path.slice(base.length)));
  }, pageUrl);
  // Include executable assets: changing a CAD command changes this application
  // even when its static introduction is unchanged. Source maps are not content.
  const assets = readdirSync(join(root, 'assets')).filter(file => /\.(?:js|mjs|css)$/.test(file)).sort()
    .map(file => [file, digest(readFileSync(join(root, 'assets', file)))]);
  return digest(JSON.stringify({ document, assets }));
}

/**
 * 앱 안 도구 쪽(root/<path>index.html)의 내용 지문: 그 쪽의 내용 지문과 그 쪽 HTML이 부르는 스크립트·스타일(입구 script·modulepreload·stylesheet)의 지문.
 * 덩어리 이름에 내용 지문이 들어 있어, 입구 덩어리가 (동적으로도) 부르는 덩어리가 바뀌면 입구 덩어리도 바뀐다 — 그 쪽이 쓰는 코드가 바뀌면 이 쪽 날짜가 오른다.
 * appUrl은 앱 주소(site/metadata.json의 url), path는 앱 뿌리 기준 쪽 경로('dwg-version-converter/'). 앱 경로 밖의 그림·스크립트를 가리키면 던진다.
 */
export function pageFingerprint(appUrl, path, root = 'dist') {
  const base = new URL(appUrl).pathname;
  const pageUrl = new URL(path, appUrl).href;
  const read = (pathname) => {
    if (!pathname.startsWith(base)) throw new Error('Unexpected application asset: ' + pathname);
    return readFileSync(join(root, pathname.slice(base.length)));
  };
  const html = readFileSync(join(root, path, 'index.html'), 'utf8');
  const document = contentFingerprint(html, read, pageUrl);
  const dom = new JSDOM(html, { url: pageUrl });
  try {
    const doc = dom.window.document;
    const files = new Set([...doc.querySelectorAll('script[src], link[rel="modulepreload"][href], link[rel="stylesheet"][href]')]
      .map(el => new URL(el.getAttribute('src') ?? el.getAttribute('href'), doc.baseURI))
      .filter(url => url.origin === new URL(appUrl).origin && /\.(?:m?js|css)$/.test(url.pathname)).map(url => url.pathname));
    const assets = [...files].sort().map(pathname => [pathname.slice(base.length), digest(read(pathname))]);
    return digest(JSON.stringify({ document, assets }));
  } finally { dom.window.close(); }
}

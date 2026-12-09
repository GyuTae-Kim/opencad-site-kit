/**
 * 도구 쪽(defineSite의 pages)을 쓰지 않는 앱의 빌드 결과가 이 도구의 판 사이에 바뀌지 않는지 본다.
 * 지문(__snapshots__/unchanged-output.test.ts.snap)은 도구 쪽을 더하기 전 main(5db7e64)에서 만들었다.
 * - 합성 앱 두 가지(앱 정보 링크가 index.html에 있는 앱, 검색 정보 자리에 넣는 앱)를 빌드해 파일 목록과 파일마다의 내용 지문을 견준다
 * - 자산 이름의 내용 지문(assets/index-AbC123_x.js)은 compare-dist처럼 '#'로 맞춘다
 * - 번들한 스크립트(assets/*.js·소스 맵)는 이 도구의 번역기 코드를 담으므로 내용 대신 있는지만 보고, sw.js의 판 이름(파일 내용 지문)은 지운다
 * 일부러 앱 출력을 바꾸는 변경이면 `npx vitest run test/unchanged-output.test.ts -u`로 지문을 다시 쓰고, 판 설명에 앱마다 무엇이 바뀌는지 적는다(README "판 올리기").
 */
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { siteLocalization } from '../i18n/localization-plugin.mjs';
import { serviceWorker, templateSource } from '../pwa/sw-plugin.mjs';
import { normalizeAssetNames } from '../seo/compare-dist.mjs';
import { defineSite } from '../seo/site-metadata.mjs';
import { siteMetadata } from '../seo/site-plugin.mjs';
import { buildFixtureApp, createFixtureApp, indexHtml, manifest, metadata, readTree, removeFixtureApp } from './fixture';

const history = { lastmod: '2026-01-01T00:00:00Z', fingerprint: 'unset' };
const dirs: string[] = [];
afterAll(() => { for (const dir of dirs) removeFixtureApp(dir); });

/** dist의 파일(자산 이름을 맞춘 것) → 내용 지문 앞 16자리. 번들한 스크립트는 '(bundle)', sw.js는 판 이름을 지운 뒤 */
function outputDigests(dist: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [file, bytes] of [...readTree(dist)].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const name = normalizeAssetNames(file);
    if (/^assets\/.+\.(?:m?js|map)$/.test(file)) { out[name] = '(bundle)'; continue; }
    let text = /\.(?:html|js|json|webmanifest|xml|svg|txt)$|^\.nojekyll$/.test(file) ? normalizeAssetNames(bytes.toString()) : null;
    if (text !== null && file === 'sw.js') text = text.replace(/const VERSION = "[0-9a-f]+";/, 'const VERSION = "#";');
    out[name] = createHash('sha256').update(text ?? bytes).digest('hex').slice(0, 16);
  }
  return out;
}

describe('apps without tool pages build the same output', () => {
  it('manifest and its link in public/ and index.html', async () => {
    const dir = createFixtureApp('unchanged-html'); dirs.push(dir);
    await import(join(dir, 'site/i18n.mjs'));
    const site = defineSite({ metadata, history, manifest: { source: join(dir, 'public/manifest.webmanifest') } });
    const dist = await buildFixtureApp(dir, [siteLocalization(site), siteMetadata(site), serviceWorker({ source: templateSource(join(dir, 'tools/sw-template.js')) })]);
    expect(outputDigests(dist)).toMatchSnapshot();
  });

  it('manifest built from a source outside public/ and linked from the metadata', async () => {
    const dir = createFixtureApp('unchanged-metadata'); dirs.push(dir);
    await import(join(dir, 'site/i18n.mjs'));
    const { share_target: _s, file_handlers: _f, ...plain } = manifest;
    writeFileSync(join(dir, 'site/manifest.webmanifest'), JSON.stringify(plain));
    writeFileSync(join(dir, 'public/manifest.webmanifest'), '{}');
    writeFileSync(join(dir, 'index.html'), indexHtml.replace('    <link rel="manifest" href="./manifest.webmanifest" />\n', '').replace('    <meta name="apple-mobile-web-app-title" content="시험 뷰어" />\n', ''));
    const site = defineSite({ metadata, history, manifest: {
      source: join(dir, 'site/manifest.webmanifest'), emitDefault: true, links: 'metadata',
      extend: (m) => ({ ...m, share_target: manifest.share_target, file_handlers: manifest.file_handlers }),
    } });
    const dist = await buildFixtureApp(dir, [siteLocalization(site), siteMetadata(site, { nojekyll: false }), serviceWorker({ source: templateSource(join(dir, 'tools/sw-template.js')), version: { length: 12, separator: '\0', terminator: '' } })]);
    expect(outputDigests(dist)).toMatchSnapshot();
  });
});

/**
 * share/embed-source.ts(공유용 HTML이 품는 <opencad-viewer> 요소 원문)를 embed/opencad-embed.js에서 다시 만든다.
 * 요소 파일을 고치면 `npm run embed:source`. test/share-html.test.ts가 두 파일이 같은지 본다
 */
import { readFileSync, writeFileSync } from 'node:fs';

const source = readFileSync(new URL('../embed/opencad-embed.js', import.meta.url), 'utf8');
const banner = '// 만든 파일 — `npm run embed:source`(scripts/embed-source.mjs). embed/opencad-embed.js를 고치면 다시 만든다\n';
writeFileSync(new URL('../share/embed-source.ts', import.meta.url), `${banner}export const EMBED_SOURCE = ${JSON.stringify(source)};\n`);

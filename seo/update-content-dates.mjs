import { readFileSync, writeFileSync } from 'node:fs';
import { updatedHistory } from './content-dates.mjs';
import { appFingerprint, pageFingerprint } from './app-fingerprint.mjs';

/**
 * 빌드한 앱의 내용 지문이 기록(historyFile, 기본 site/content-history.json)과 다르면 at(실제 내용 수정 UTC 시각)으로 날짜를 올려 쓴다.
 * 같으면 날짜를 그대로 둔다. 알림 글을 돌려준다.
 * pages(도구 쪽 — site.pages나 경로 목록)를 주면 쪽마다 지문을 따로 견주어 기록의 pages[경로]에 쓴다(바뀐 쪽만 날짜가 오른다).
 * 도구 쪽이 없으면 기록은 예전 꼴({ lastmod, fingerprint }) 그대로다.
 */
export function updateContentDates({ pageUrl, at, historyFile = 'site/content-history.json', root = 'dist', pages = [] }) {
  if (!at) throw new Error('Provide the actual content update time: --at YYYY-MM-DDTHH:mm:ssZ');
  const history = JSON.parse(readFileSync(historyFile, 'utf8'));
  const { pages: pageHistory = {}, ...app } = history;
  const paths = pages.map(page => typeof page === 'string' ? page : page.path);
  const records = { '/': app };
  const fingerprints = { '/': appFingerprint(pageUrl, root) };
  for (const path of paths) {
    if (pageHistory[path]) records[path] = pageHistory[path];
    fingerprints[path] = pageFingerprint(pageUrl, path, root);
  }
  const next = updatedHistory(records, fingerprints, at);
  const written = paths.length ? { ...next['/'], pages: Object.fromEntries(paths.map(path => [path, next[path]])) } : next['/'];
  writeFileSync(historyFile, JSON.stringify(written, null, 2) + '\n');
  const changed = Object.keys(fingerprints).filter(key => next[key] !== records[key]);
  if (!changed.length) return 'Content unchanged; lastmod retained.';
  return changed.map(key => key === '/' ? `Application content date: ${next[key].lastmod}.` : `Page ${key} content date: ${next[key].lastmod}.`).join(' ') + ' Rebuild before publishing.';
}

/**
 * 내용이 바뀌었으면 at으로 내용 수정일을 올려 historyFile(기본 'site/content-history.json')에 쓴다. 알림 글을 돌려준다.
 * pages(도구 쪽 — site.pages나 앱 뿌리 기준 경로)를 주면 쪽마다 따로 견주어 기록의 pages[경로]에 쓴다
 */
export function updateContentDates(options: { pageUrl: string; at: string | undefined; historyFile?: string | URL; root?: string; pages?: readonly (string | { path: string })[] }): string;

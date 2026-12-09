/** 빌드한 앱(root, 기본 'dist')의 내용 지문. pageUrl은 앱 주소(site/metadata.json의 url) */
export function appFingerprint(pageUrl: string, root?: string): string;
/** 앱 안 도구 쪽(root/<path>index.html)의 내용 지문: 그 쪽 내용과 그 쪽 HTML이 부르는 스크립트·스타일의 지문 */
export function pageFingerprint(appUrl: string, path: string, root?: string): string;

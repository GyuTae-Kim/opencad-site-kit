/**
 * 시작 주소 `?open=<파일 주소>` 공용 규칙(브라우저·node, 의존 없음).
 *
 * 앱은 지금까지 같은 사이트의 파일만 받았다. 이 규칙은 다른 사이트의 공개 파일(GitHub·포럼 첨부 등)도 받되,
 * 앱이 받기 전에 확인 창으로 그 사이트 이름을 보이고 사용자가 고른 뒤에만 받게 한다(`crossOrigin`).
 * - 같은 사이트: 지금처럼 http·https 모두(개발 서버 `http://localhost`).
 * - 다른 사이트: https만(섞인 내용·가로채기를 막는다), 주소 안 사용자 이름·암호는 받지 않는다.
 * - GitHub 파일 쪽 주소(`github.com/<소유자>/<저장소>/blob/<브랜치>/<경로>`)는 원본 파일 주소(`raw.githubusercontent.com`)로 바꾼다 —
 *   파일 쪽은 HTML이고 다른 사이트에서 읽기(CORS)를 막는다.
 * 받기는 앱이 한다: 다른 사이트는 `openUrlInit(target)`(쿠키·보낸 쪽 주소를 보내지 않음)으로 받고, 넘겨진(redirect) 끝 주소는 `openUrlFinalAllowed`로 다시 본다.
 */

/** 받아들인 파일 주소 */
export interface OpenUrlTarget {
  ok: true;
  /** 받을 절대 주소(조각 `#…` 뺌, GitHub 파일 쪽은 원본 파일 주소) */
  url: string;
  /** 이 쪽과 다른 사이트 — 받기 전에 확인 창으로 `host`를 보이고 고른 뒤에만 받는다 */
  crossOrigin: boolean;
  /** 확인 창에 보일 사이트 이름(`URL.host` — 국제화 도메인은 `xn--` 꼴 그대로라 닮은 글자로 속이지 못한다) */
  host: string;
}

/**
 * 받지 않은 까닭.
 * - `empty`: 값이 비었다
 * - `invalid`: 주소로 읽히지 않는다
 * - `scheme`: http·https가 아니다(`file:`·`data:`·`javascript:` 등)
 * - `insecure`: 다른 사이트의 http 주소
 * - `credentials`: 주소 안에 사용자 이름·암호가 있다
 */
export type OpenUrlRefusal = 'empty' | 'invalid' | 'scheme' | 'insecure' | 'credentials';

export type OpenUrlResult = OpenUrlTarget | { ok: false; reason: OpenUrlRefusal };

const GITHUB_FILE = /^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/;

/** GitHub 파일 쪽·`/raw/` 주소면 원본 파일 주소(raw.githubusercontent.com), 아니면 그대로 */
export function githubRawUrl(url: URL): URL {
  if (url.protocol !== 'https:' || (url.hostname !== 'github.com' && url.hostname !== 'www.github.com')) return url;
  const m = GITHUB_FILE.exec(url.pathname);
  if (!m) return url;
  return new URL(`https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`);
}

/**
 * `?open=` 값(앞뒤 빈칸은 뗀다)을 이 쪽 주소에서 풀어 받을 주소를 정한다.
 * 상대 주소는 이 쪽 기준(같은 사이트). `null`·`undefined`는 `empty`.
 */
export function resolveOpenUrl(raw: string | null | undefined, pageHref: string): OpenUrlResult {
  const value = raw?.trim() ?? '';
  if (!value) return { ok: false, reason: 'empty' };
  let page: URL;
  let url: URL;
  try {
    page = new URL(pageHref);
    url = new URL(value, page);
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, reason: 'scheme' };
  if (url.username || url.password) return { ok: false, reason: 'credentials' };
  url.hash = '';
  if (url.origin === page.origin) return { ok: true, url: url.href, crossOrigin: false, host: url.host };
  if (url.protocol !== 'https:') return { ok: false, reason: 'insecure' };
  const file = githubRawUrl(url);
  return { ok: true, url: file.href, crossOrigin: file.origin !== page.origin, host: file.host };
}

/**
 * 받기 설정. 같은 사이트는 빈 설정(지금과 같음), 다른 사이트는 CORS로, 쿠키를 보내지 않고(`credentials: 'omit'`),
 * 보낸 쪽 주소(어느 앱·어느 파일을 보던 중인지)를 알리지 않는다(`referrerPolicy: 'no-referrer'`).
 */
export function openUrlInit(target: Pick<OpenUrlTarget, 'crossOrigin'>): RequestInit {
  return target.crossOrigin ? { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' } : {};
}

/**
 * 넘겨진(redirect) 끝 주소(`Response.url`)를 받아도 되는지. 같은 사이트에서 시작했으면 끝도 같은 사이트만
 * (확인 창 없이 다른 사이트로 새지 않게), 다른 사이트에서 시작했으면 https면 된다(GitHub 릴리스 파일처럼 파일 서버로 넘기는 곳이 흔하다).
 * 빈 끝 주소(`Response.url`이 없는 환경)는 받는다.
 */
export function openUrlFinalAllowed(finalUrl: string, target: Pick<OpenUrlTarget, 'crossOrigin'>, pageHref: string): boolean {
  if (!finalUrl) return true;
  let final: URL;
  let page: URL;
  try {
    final = new URL(finalUrl);
    page = new URL(pageHref);
  } catch {
    return false;
  }
  if (final.username || final.password) return false;
  if (!target.crossOrigin) return final.origin === page.origin;
  return final.protocol === 'https:' || final.origin === page.origin;
}

/**
 * 그 파일을 이 앱으로 여는 공유 링크: 앱 쪽 주소(언어 주소 그대로 — `…/opencad-step/en/`)의 다른 인자·조각을 빼고 `?open=<파일 주소>`.
 * 같은 사이트 파일은 쪽 기준 상대 주소가 아니라 절대 주소로 넣는다(링크를 어디에 붙여도 같은 파일).
 */
export function openUrlLink(appHref: string, fileUrl: string): string {
  const link = new URL(appHref);
  link.search = '';
  link.hash = '';
  link.searchParams.set('open', new URL(fileUrl, link).href);
  return link.href;
}

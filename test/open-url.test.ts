/**
 * 시작 주소 `?open=` 공용 규칙(share/open-url — README "파일 주소로 열기"): 같은 사이트·다른 사이트 https·GitHub 파일 쪽 바꾸기·
 * 받지 않는 주소, 받기 설정, 넘겨진 끝 주소, 공유 링크.
 */
import { describe, expect, it } from 'vitest';
import { githubRawUrl, openUrlFinalAllowed, openUrlInit, openUrlLink, resolveOpenUrl } from '../share/open-url';

const PAGE = 'https://gyutae-kim.github.io/opencad-step/en/?sample#view';

describe('resolveOpenUrl', () => {
  it('같은 사이트는 지금처럼 받고(상대 주소는 쪽 기준), 조각은 뗀다', () => {
    expect(resolveOpenUrl('files/a.step#x', PAGE)).toEqual({ ok: true, url: 'https://gyutae-kim.github.io/opencad-step/en/files/a.step', crossOrigin: false, host: 'gyutae-kim.github.io' });
    expect(resolveOpenUrl('  /opencad-step/a.stp  ', PAGE)).toMatchObject({ ok: true, url: 'https://gyutae-kim.github.io/opencad-step/a.stp', crossOrigin: false });
    // 개발 서버(http)는 같은 사이트 http도
    expect(resolveOpenUrl('/a.dxf', 'http://localhost:5173/')).toMatchObject({ ok: true, url: 'http://localhost:5173/a.dxf', crossOrigin: false, host: 'localhost:5173' });
  });

  it('다른 사이트 https는 확인할 것(crossOrigin)으로 받고 사이트 이름을 준다', () => {
    expect(resolveOpenUrl('https://example.com/parts/bracket.step?v=2#top', PAGE)).toEqual({
      ok: true,
      url: 'https://example.com/parts/bracket.step?v=2',
      crossOrigin: true,
      host: 'example.com',
    });
    expect(resolveOpenUrl('https://files.example.com:8443/a.skp', PAGE)).toMatchObject({ ok: true, crossOrigin: true, host: 'files.example.com:8443' });
    // 국제화 도메인은 xn-- 꼴로(닮은 글자로 다른 사이트인 척 못 한다)
    expect(resolveOpenUrl('https://exаmple.com/a.step', PAGE)).toMatchObject({ ok: true, host: 'xn--exmple-4nf.com' });
  });

  it('GitHub 파일 쪽(blob·raw)은 원본 파일 주소로 바꾼다 — 경로의 퍼센트 꼴은 그대로, 쿼리는 뗀다', () => {
    expect(resolveOpenUrl('https://github.com/acme/parts/blob/main/cad/a%20b.step?plain=1', PAGE)).toEqual({
      ok: true,
      url: 'https://raw.githubusercontent.com/acme/parts/main/cad/a%20b.step',
      crossOrigin: true,
      host: 'raw.githubusercontent.com',
    });
    expect(resolveOpenUrl('https://github.com/acme/parts/raw/v1.2/a.dwg', PAGE)).toMatchObject({ url: 'https://raw.githubusercontent.com/acme/parts/v1.2/a.dwg' });
    // 파일 쪽이 아닌 GitHub 주소·원본 파일 주소는 그대로
    expect(resolveOpenUrl('https://github.com/acme/parts', PAGE)).toMatchObject({ url: 'https://github.com/acme/parts', host: 'github.com' });
    expect(resolveOpenUrl('https://raw.githubusercontent.com/acme/parts/main/a.step', PAGE)).toMatchObject({ url: 'https://raw.githubusercontent.com/acme/parts/main/a.step' });
  });

  it('받지 않는 주소와 까닭', () => {
    expect(resolveOpenUrl('', PAGE)).toEqual({ ok: false, reason: 'empty' });
    expect(resolveOpenUrl('   ', PAGE)).toEqual({ ok: false, reason: 'empty' });
    expect(resolveOpenUrl(null, PAGE)).toEqual({ ok: false, reason: 'empty' });
    expect(resolveOpenUrl(undefined, PAGE)).toEqual({ ok: false, reason: 'empty' });
    expect(resolveOpenUrl('https://exa mple.com/a', PAGE)).toEqual({ ok: false, reason: 'invalid' });
    expect(resolveOpenUrl('a.step', 'not a url')).toEqual({ ok: false, reason: 'invalid' });
    expect(resolveOpenUrl('javascript:alert(1)', PAGE)).toEqual({ ok: false, reason: 'scheme' });
    expect(resolveOpenUrl('data:application/octet-stream;base64,AAAA', PAGE)).toEqual({ ok: false, reason: 'scheme' });
    expect(resolveOpenUrl('file:///C:/a.step', PAGE)).toEqual({ ok: false, reason: 'scheme' });
    expect(resolveOpenUrl('http://example.com/a.step', PAGE)).toEqual({ ok: false, reason: 'insecure' });
    expect(resolveOpenUrl('https://user:pw@example.com/a.step', PAGE)).toEqual({ ok: false, reason: 'credentials' });
    expect(resolveOpenUrl('https://user@gyutae-kim.github.io/a.step', PAGE)).toEqual({ ok: false, reason: 'credentials' });
  });
});

describe('받기 설정과 넘겨진 끝 주소', () => {
  it('다른 사이트만 CORS·쿠키 없음·보낸 쪽 주소 없음, 같은 사이트는 지금과 같은 빈 설정', () => {
    expect(openUrlInit({ crossOrigin: true })).toEqual({ mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
    expect(openUrlInit({ crossOrigin: false })).toEqual({});
  });

  it('같은 사이트에서 시작했으면 끝도 같은 사이트, 다른 사이트에서 시작했으면 https면 된다', () => {
    expect(openUrlFinalAllowed('https://gyutae-kim.github.io/x.step', { crossOrigin: false }, PAGE)).toBe(true);
    expect(openUrlFinalAllowed('https://example.com/x.step', { crossOrigin: false }, PAGE)).toBe(false);
    expect(openUrlFinalAllowed('https://objects.githubusercontent.com/x', { crossOrigin: true }, PAGE)).toBe(true);
    expect(openUrlFinalAllowed('http://example.com/x', { crossOrigin: true }, PAGE)).toBe(false);
    expect(openUrlFinalAllowed('https://u:p@example.com/x', { crossOrigin: true }, PAGE)).toBe(false);
    expect(openUrlFinalAllowed('', { crossOrigin: true }, PAGE)).toBe(true);
    expect(openUrlFinalAllowed('nope', { crossOrigin: true }, PAGE)).toBe(false);
  });
});

describe('githubRawUrl', () => {
  it('https GitHub 파일 쪽만 바꾼다', () => {
    expect(githubRawUrl(new URL('https://www.github.com/a/b/blob/dev/x.nc')).href).toBe('https://raw.githubusercontent.com/a/b/dev/x.nc');
    expect(githubRawUrl(new URL('http://github.com/a/b/blob/dev/x.nc')).href).toBe('http://github.com/a/b/blob/dev/x.nc');
    expect(githubRawUrl(new URL('https://github.com/a/b/tree/dev/x')).href).toBe('https://github.com/a/b/tree/dev/x');
    expect(githubRawUrl(new URL('https://gist.github.com/a/b/blob/x')).href).toBe('https://gist.github.com/a/b/blob/x');
  });
});

describe('openUrlLink', () => {
  it('앱 쪽 주소(언어 주소 그대로)의 다른 인자·조각을 빼고 ?open=<절대 주소>', () => {
    expect(openUrlLink(PAGE, 'https://raw.githubusercontent.com/acme/parts/main/a b.step')).toBe(
      'https://gyutae-kim.github.io/opencad-step/en/?open=https%3A%2F%2Fraw.githubusercontent.com%2Facme%2Fparts%2Fmain%2Fa%2520b.step',
    );
    expect(openUrlLink('https://gyutae-kim.github.io/opencad-nc/?open=old', '/opencad-nc/samples/a.nc')).toBe(
      'https://gyutae-kim.github.io/opencad-nc/?open=https%3A%2F%2Fgyutae-kim.github.io%2Fopencad-nc%2Fsamples%2Fa.nc',
    );
    // 링크를 다시 풀면 같은 파일
    const link = new URL(openUrlLink(PAGE, 'https://example.com/x.step?v=1&w=2'));
    expect(resolveOpenUrl(link.searchParams.get('open'), link.href)).toMatchObject({ ok: true, url: 'https://example.com/x.step?v=1&w=2' });
  });
});

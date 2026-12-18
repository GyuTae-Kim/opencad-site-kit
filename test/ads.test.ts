// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OPENCAD_ANALYTICS } from '../presets/opencad.mjs';

const CLIENT = 'ca-pub-0000000000000001';
const ADS = { ...OPENCAD_ANALYTICS.ads, client: CLIENT, slots: { dwgdxf: '1111111111', nc: '2222222222', step: '3333333333', skp: '4444444444' } };
const SITE = { ...OPENCAD_ANALYTICS, measurementId: 'G-TEST123', ads: ADS };

type AdsWindow = Window & { dataLayer?: unknown[]; gtag?: unknown; adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number } };
const w = window as AdsWindow;
const consentCommands = (): Record<string, string>[] => (w.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>)).filter((entry) => entry[0] === 'consent').map((entry) => entry[2] as Record<string, string>);
const script = (): HTMLScriptElement | null => document.getElementById('opencad-adsbygoogle') as HTMLScriptElement | null;
const click = (text: string): void => [...document.querySelectorAll('button')].find((button) => button.textContent === text)!.click();
/** 허용한 방문자(광고는 선택 전·거절에도 보이므로 허용은 Google 태그의 ad_storage에만 다르다) */
const allowAds = (): void => { localStorage.setItem('opencad.analytics-consent.v1', 'granted'); };
const box = (): string | null | undefined => document.getElementById('opencad-analytics-choice')?.textContent;
const listeners: { type: string; listener: EventListenerOrEventListenerObject }[] = [];
let intersect: (() => void) | undefined;

class FakeObserver {
  constructor(private readonly callback: IntersectionObserverCallback) {}
  observe(): void { intersect = () => this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver); }
  disconnect(): void { intersect = undefined; }
}

async function start(tool: 'dwgdxf' | 'nc' | 'step' | 'skp' = 'skp', site: object = SITE) {
  const ga = await import('../analytics/analytics');
  const ads = await import('../analytics/ads');
  ga.initAnalytics(site as typeof SITE, tool);
  const slot = ads.adSlot();
  document.body.append(slot);
  return { ga, ads, slot };
}

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.head.innerHTML = '';
  document.body.innerHTML = '';
  localStorage.clear();
  sessionStorage.clear();
  delete w.dataLayer; delete w.gtag; delete w.adsbygoogle;
  intersect = undefined;
  vi.stubGlobal('location', new URL('https://gyutae-kim.github.io/opencad-skp/zh-CN/'));
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: 'Asia/Shanghai' } as Intl.ResolvedDateTimeFormatOptions);
  vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://www.baidu.com/');
  Object.defineProperty(navigator, 'doNotTrack', { value: '0', configurable: true });
  Object.defineProperty(navigator, 'globalPrivacyControl', { value: false, configurable: true });
  for (const target of [window, document] as EventTarget[]) {
    const add = target.addEventListener.bind(target);
    vi.spyOn(target, 'addEventListener').mockImplementation((type, listener, options) => {
      if (listener && ['storage', 'click', 'languagechange'].includes(type)) listeners.push({ type, listener });
      add(type, listener, options);
    });
  }
});

afterEach(() => {
  for (const { type, listener } of listeners) { window.removeEventListener(type, listener); document.removeEventListener(type, listener); }
  listeners.length = 0;
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('start-screen ads', () => {
  it('stays off with the shipped preset (publisher only, no ad units yet) and keeps the analytics-only consent text', async () => {
    const { slot } = await start('skp', { ...OPENCAD_ANALYTICS, measurementId: 'G-TEST123' });
    expect(slot.hidden).toBe(true);
    expect(document.getElementById('opencad-analytics-choice')!.textContent).not.toContain('광고');
    click('허용');
    expect(slot.hidden).toBe(true);
    expect(script()).toBeNull();
    expect(document.getElementById('opencad-analytics-choice')).toBeNull();
    expect(consentCommands()[0]).toMatchObject({ ad_storage: 'denied' });
  });

  it('shows one non-personalized ad near the screen before a choice, and says so in the consent box', async () => {
    vi.stubGlobal('location', new URL('https://gyutae-kim.github.io/opencad-skp/zh-CN/'));
    const { slot } = await start();
    expect(box()).toContain('Google 광고(맞춤 광고 아님)는 선택과 관계없이 표시되며');
    expect(box()).toContain('수집 안 함을 고르면 광고도 표시하지 않습니다');
    const privacy = document.querySelector<HTMLAnchorElement>('#opencad-analytics-choice a')!;
    expect([privacy.textContent, privacy.href, privacy.target]).toEqual(['개인정보 처리 안내', 'https://gyutae-kim.github.io/privacy.html#zh-CN', '_blank']);
    // 고르기 전: Google Analytics는 아직 없고 광고 자리만 있다
    expect(consentCommands()).toEqual([]);
    expect(slot.hidden).toBe(false);
    expect(slot.querySelector('.opencad-ad-label')!.textContent).toBe('광고');
    const ins = slot.querySelector('ins.adsbygoogle')!;
    expect(ins.getAttribute('data-ad-client')).toBe(CLIENT);
    expect(ins.getAttribute('data-ad-slot')).toBe('4444444444');
    // 화면 가까이 오기 전에는 요청하지 않는다
    expect(script()).toBeNull();
    intersect!();
    expect(script()!.src).toBe(`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`);
    expect(w.adsbygoogle).toHaveLength(1);
    expect(w.adsbygoogle!.requestNonPersonalizedAds).toBe(1);
    expect([(ins as HTMLElement).style.width, (ins as HTMLElement).style.height]).toEqual(['320px', '100px']);
    click('허용');
    expect(consentCommands()[0]).toMatchObject({ ad_storage: 'granted', ad_user_data: 'denied', ad_personalization: 'denied' });
    // 고른 뒤에도 같은 광고 그대로(다시 요청하지 않는다)
    expect(slot.querySelector('ins')).toBe(ins);
    expect(w.adsbygoogle).toHaveLength(1);
  });

  it('keeps showing the ad after a limited choice, with the Google tag cookie-free', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'limited');
    const { slot } = await start();
    intersect!();
    expect(slot.hidden).toBe(false);
    expect(w.adsbygoogle).toHaveLength(1);
    expect(consentCommands()[0]).toMatchObject({ analytics_storage: 'denied', ad_storage: 'denied' });
  });

  it('picks the largest horizontal size that fits the slot', async () => {
    const { adSize } = await import('../analytics/ads');
    expect([adSize(880), adSize(728), adSize(640), adSize(468), adSize(360), adSize(0)]).toEqual([[728, 90], [728, 90], [468, 60], [468, 60], [320, 100], [320, 100]]);
  });

  it('shows nothing and requests nothing after "do not collect"', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'denied');
    const { slot } = await start();
    intersect?.();
    expect(slot.hidden).toBe(true);
    expect(script()).toBeNull();
    expect(slot.querySelector('ins')).toBeNull();
    expect(consentCommands()).toEqual([]);
  });

  it.each(['Europe/Berlin', 'Europe/London', 'Europe/Zurich', 'Atlantic/Reykjavik'])('shows no ad and no ad wording in %s', async (zone) => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: zone } as Intl.ResolvedDateTimeFormatOptions);
    const { slot } = await start();
    expect(box()).not.toContain('광고');
    expect(document.querySelector('#opencad-analytics-choice a')).toBeNull();
    expect(slot.hidden).toBe(true);
    click('허용');
    expect(slot.hidden).toBe(true);
    expect(consentCommands()[0]).toMatchObject({ ad_storage: 'denied' });
  });

  it('keeps owner and QA visits ad-free', async () => {
    allowAds();
    localStorage.setItem('opencad.analytics-internal.v1', '1');
    const { slot } = await start();
    intersect?.();
    expect(slot.hidden).toBe(true);
    expect(script()).toBeNull();
  });

  it.each([
    ['https://gyutae-kim.github.io/', true],
    ['https://gyutae-kim.github.io/portfolio/wedraw', true],
    ['https://gyutae-kim.github.io/en/research', true],
    ['https://gyutae-kim.github.io/opencad', false],
    ['https://gyutae-kim.github.io/zh-CN/opencad/guides/open-skp', false],
    ['https://gyutae-kim.github.io/opencad-dwgdxf/zh-CN/', false],
    ['https://www.baidu.com/', false],
  ])('a tab entering from %s stays ad-free: %s', async (referrer, quiet) => {
    vi.spyOn(document, 'referrer', 'get').mockReturnValue(referrer);
    allowAds();
    const { slot } = await start();
    expect(slot.hidden).toBe(quiet);
    expect(sessionStorage.getItem('opencad.ads-quiet.v1')).toBe(quiet ? '1' : null);
  });

  it('remembers a portfolio visit for the rest of the tab session', async () => {
    sessionStorage.setItem('opencad.ads-quiet.v1', '1');
    allowAds();
    const { slot } = await start();
    expect(slot.hidden).toBe(true);
  });

  it.each(['?open=https://example.test/customer.skp', '?name=customer.skp', '?shared=k1', '#view=1,2,3', '?sample', '?Sample', '?demo=g01', '?recent=k2', '?share=k3', '?share-error=no-file'])('shows no ad on an address that carries a document (%s)', async (suffix) => {
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io/opencad-skp/${suffix}`));
    allowAds();
    const { slot } = await start();
    expect(slot.hidden).toBe(true);
  });

  it('never requests after a file starts opening, and removes an ad already received', async () => {
    allowAds();
    const first = await start();
    first.ga.beginOpen('local', 'skp');
    intersect?.();
    expect(first.slot.hidden).toBe(true);
    expect(script()).toBeNull();

    vi.resetModules(); document.head.innerHTML = ''; document.body.innerHTML = ''; delete w.adsbygoogle;
    const second = await start();
    intersect!();
    expect(second.slot.hidden).toBe(false);
    expect(w.adsbygoogle).toHaveLength(1);
    second.ga.beginOpen('sample', 'skp');
    // 읽는 중·작업 화면, 열기에 실패해 돌아온 시작 화면(오류 알림)에 광고가 남지 않는다
    expect(second.slot.hidden).toBe(true);
    expect(second.slot.querySelector('ins')).toBeNull();
    // 열기에 실패한 뒤 동의를 바꿔도 다시 보이거나 요청하지 않는다
    second.ga.showAnalyticsSettings(); click('허용');
    intersect?.();
    expect(second.slot.hidden).toBe(true);
    expect(second.slot.querySelector('ins')).toBeNull();
    expect(w.adsbygoogle).toHaveLength(1);
  });

  it('removes the ad and its site cookies on "do not collect", and asks again only after another choice', async () => {
    allowAds();
    const { ga, slot } = await start();
    intersect!();
    document.cookie = '__gads=ID=private; path=/';
    document.cookie = '__gpi=UID=private; path=/';
    document.cookie = '_ga=GA1.1.private; path=/';
    // 거절(기본 방문만): _ga는 지우고 광고와 광고 쿠키는 그대로
    ga.showAnalyticsSettings(); click('거절 (기본 방문만)');
    expect(slot.hidden).toBe(false);
    expect(document.cookie).toMatch(/__gads/);
    expect(document.cookie).not.toMatch(/_ga=/);
    expect(consentCommands().at(-1)).toMatchObject({ ad_storage: 'denied' });
    ga.showAnalyticsSettings(); click('수집 안 함');
    expect(slot.hidden).toBe(true);
    expect(slot.querySelector('ins')).toBeNull();
    expect(document.cookie).not.toMatch(/__gads|__gpi/);
    ga.showAnalyticsSettings(); click('허용');
    expect(slot.hidden).toBe(false);
    intersect!();
    expect(w.adsbygoogle).toHaveLength(2);
  });

  it('follows "do not collect" chosen in another tab (or on the portfolio)', async () => {
    allowAds();
    const { slot } = await start();
    expect(slot.hidden).toBe(false);
    localStorage.setItem('opencad.analytics-consent.v1', 'denied');
    window.dispatchEvent(new StorageEvent('storage', { key: 'opencad.analytics-consent.v1', newValue: 'denied' }));
    expect(slot.hidden).toBe(true);
    window.dispatchEvent(new StorageEvent('storage', { key: 'opencad.analytics-consent.v1', newValue: 'limited' }));
    expect(slot.hidden).toBe(false);
  });

  it('folds the slot when Google has no ad or the script is blocked', async () => {
    allowAds();
    const unfilled = await start();
    intersect!();
    unfilled.slot.querySelector('ins')!.setAttribute('data-ad-status', 'unfilled');
    await Promise.resolve();
    expect(unfilled.slot.hidden).toBe(true);
    expect(unfilled.slot.querySelector('ins')).toBeNull();

    vi.resetModules(); document.head.innerHTML = ''; document.body.innerHTML = ''; delete w.adsbygoogle;
    const blocked = await start();
    intersect!();
    script()!.dispatchEvent(new Event('error'));
    expect(blocked.slot.hidden).toBe(true);

    vi.resetModules(); document.head.innerHTML = ''; document.body.innerHTML = ''; delete w.adsbygoogle;
    vi.useFakeTimers();
    const silent = await start();
    intersect!();
    vi.advanceTimersByTime(10_000);
    expect(silent.slot.hidden).toBe(true);
    expect(silent.slot.querySelector('ins')).toBeNull();
  });

  it('does nothing with Do Not Track or off the published host', async () => {
    allowAds();
    Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true });
    const dnt = await start();
    expect(dnt.slot.hidden).toBe(true);

    vi.resetModules(); document.body.innerHTML = '';
    Object.defineProperty(navigator, 'doNotTrack', { value: '0', configurable: true });
    vi.stubGlobal('location', new URL('http://localhost:5173/'));
    const local = await start();
    expect(local.slot.hidden).toBe(true);
    expect(script()).toBeNull();
  });

  it('previews the slot on a local address without asking Google', async () => {
    vi.stubGlobal('location', new URL('http://localhost:5173/#ads-preview'));
    const { slot } = await start();
    expect(slot.hidden).toBe(false);
    expect(slot.querySelector('.opencad-ad-preview')).not.toBeNull();
    expect(slot.querySelector('ins')).toBeNull();
    expect(script()).toBeNull();
  });

  it('returns the same slot on every call', async () => {
    const { ads, slot } = await start();
    expect(ads.adSlot()).toBe(slot);
  });

  it('recognizes European time zones only', async () => {
    const { europeanTimeZone } = await import('../analytics/analytics');
    expect(['Europe/Paris', 'Europe/Dublin', 'Atlantic/Canary', 'Arctic/Longyearbyen'].every(europeanTimeZone)).toBe(true);
    expect(['Asia/Shanghai', 'Asia/Seoul', 'America/New_York', 'Atlantic/Bermuda', undefined].some(europeanTimeZone)).toBe(false);
  });
});

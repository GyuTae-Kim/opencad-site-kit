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
/** 광고 문구가 있는 상자에서 허용한 방문자 */
const allowAds = (): void => { localStorage.setItem('opencad.analytics-consent.v1', 'granted'); localStorage.setItem('opencad.ads-consent.v1', 'granted'); };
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
  it('stays off with the shipped preset (no publisher ID) and keeps the analytics-only consent text', async () => {
    const { slot } = await start('skp', { ...OPENCAD_ANALYTICS, measurementId: 'G-TEST123' });
    expect(slot.hidden).toBe(true);
    expect(document.getElementById('opencad-analytics-choice')!.textContent).not.toContain('광고');
    click('허용');
    expect(slot.hidden).toBe(true);
    expect(script()).toBeNull();
    expect(document.getElementById('opencad-analytics-choice')).toBeNull();
    expect(consentCommands()[0]).toMatchObject({ ad_storage: 'denied' });
  });

  it('asks first, then shows one non-personalized ad near the screen to a visitor who allows', async () => {
    const { slot } = await start();
    expect(slot.hidden).toBe(true);
    expect(document.getElementById('opencad-analytics-choice')!.textContent).toContain('Google 광고(맞춤 광고 아님)');
    expect(script()).toBeNull();
    click('허용');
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
    expect(consentCommands()[0]).toMatchObject({ ad_storage: 'granted', ad_user_data: 'denied', ad_personalization: 'denied' });
  });

  it('picks the largest horizontal size that fits the slot', async () => {
    const { adSize } = await import('../analytics/ads');
    expect([adSize(880), adSize(728), adSize(640), adSize(468), adSize(360), adSize(0)]).toEqual([[728, 90], [728, 90], [468, 60], [468, 60], [320, 100], [320, 100]]);
  });

  it.each(['limited', 'denied'])('shows nothing and requests nothing after %s', async (choice) => {
    localStorage.setItem('opencad.analytics-consent.v1', choice);
    const { slot } = await start();
    intersect?.();
    expect(slot.hidden).toBe(true);
    expect(script()).toBeNull();
    expect(slot.querySelector('ins')).toBeNull();
    if (choice === 'limited') expect(consentCommands()[0]).toMatchObject({ ad_storage: 'denied' });
  });

  it.each(['Europe/Berlin', 'Europe/London', 'Europe/Zurich', 'Atlantic/Reykjavik'])('shows no ad and no ad wording in %s', async (zone) => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: zone } as Intl.ResolvedDateTimeFormatOptions);
    const { slot } = await start();
    expect(document.getElementById('opencad-analytics-choice')!.textContent).not.toContain('광고');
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

  it.each(['?open=https://example.test/customer.skp', '?name=customer.skp', '?shared=k1', '#view=1,2,3'])('shows no ad on an address that carries a document (%s)', async (suffix) => {
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io/opencad-skp/${suffix}`));
    allowAds();
    const { slot } = await start();
    expect(slot.hidden).toBe(true);
  });

  it('never requests after a file starts opening, and keeps an ad already received', async () => {
    allowAds();
    const first = await start();
    first.ga.beginOpen('local', 'skp');
    intersect?.();
    expect(first.slot.hidden).toBe(true);
    expect(script()).toBeNull();

    vi.resetModules(); document.head.innerHTML = ''; document.body.innerHTML = ''; delete w.adsbygoogle;
    const second = await start();
    intersect!();
    second.ga.beginOpen('sample', 'skp');
    expect(second.slot.hidden).toBe(false);
    expect(second.slot.querySelector('ins')).not.toBeNull();
    expect(w.adsbygoogle).toHaveLength(1);
  });

  it('removes the ad and its site cookies when the visitor withdraws, and asks again only on a new allow', async () => {
    allowAds();
    const { ga, slot } = await start();
    intersect!();
    document.cookie = '__gads=ID=private; path=/';
    document.cookie = '__gpi=UID=private; path=/';
    ga.showAnalyticsSettings(); click('거절 (기본 방문만)');
    expect(slot.hidden).toBe(true);
    expect(slot.querySelector('ins')).toBeNull();
    expect(document.cookie).not.toMatch(/__gads|__gpi/);
    expect(consentCommands().at(-1)).toMatchObject({ ad_storage: 'denied' });
    ga.showAnalyticsSettings(); click('허용');
    expect(slot.hidden).toBe(false);
    intersect!();
    expect(w.adsbygoogle).toHaveLength(2);
  });

  it('follows a choice made in another tab', async () => {
    const { slot } = await start();
    allowAds();
    window.dispatchEvent(new StorageEvent('storage', { key: 'opencad.analytics-consent.v1', newValue: 'granted' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'opencad.ads-consent.v1', newValue: 'granted' }));
    expect(slot.hidden).toBe(false);
    expect(document.getElementById('opencad-analytics-choice')).toBeNull();
    localStorage.removeItem('opencad.ads-consent.v1');
    window.dispatchEvent(new StorageEvent('storage', { key: 'opencad.ads-consent.v1', newValue: null }));
    expect(slot.hidden).toBe(true);
  });

  it('asks an earlier "allow" (portfolio or before ads) once more and shows nothing until answered', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    const { slot } = await start();
    expect(box()).toContain('Google 광고(맞춤 광고 아님)');
    expect(slot.hidden).toBe(true);
    expect(consentCommands()[0]).toMatchObject({ analytics_storage: 'granted', ad_storage: 'denied' });
    click('허용');
    expect(localStorage.getItem('opencad.ads-consent.v1')).toBe('granted');
    expect(document.getElementById('opencad-analytics-choice')).toBeNull();
    expect(slot.hidden).toBe(false);
    expect(consentCommands().at(-1)).toMatchObject({ ad_storage: 'granted' });
  });

  it('turns the repeated question into a refusal when the visitor declines', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    const { slot } = await start();
    click('거절 (기본 방문만)');
    expect(localStorage.getItem('opencad.analytics-consent.v1')).toBe('limited');
    expect(localStorage.getItem('opencad.ads-consent.v1')).toBeNull();
    expect(slot.hidden).toBe(true);
    expect(document.getElementById('opencad-analytics-choice')).toBeNull();
  });

  it('does not count an "allow" from a box without the ad wording', async () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone: 'Europe/Paris' } as Intl.ResolvedDateTimeFormatOptions);
    await start();
    click('허용');
    expect(localStorage.getItem('opencad.ads-consent.v1')).toBeNull();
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

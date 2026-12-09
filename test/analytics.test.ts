// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OPENCAD_ANALYTICS } from '../presets/opencad.mjs';

const TEST_SITE = { ...OPENCAD_ANALYTICS, measurementId: 'G-TEST123' };

type TaggedWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
const tagged = window as TaggedWindow;
const commands = (): unknown[][] => (tagged.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>));
const events = (): unknown[][] => commands().filter((entry) => entry[0] === 'event');
const click = (text: string): void => [...document.querySelectorAll('button')].find((button) => button.textContent === text)!.click();
const registrations: { target: EventTarget; type: string; listener: EventListenerOrEventListenerObject | null; options?: AddEventListenerOptions | boolean }[] = [];

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  document.getElementById('opencad-ga4')?.remove();
  localStorage.clear();
  delete tagged.dataLayer;
  delete tagged.gtag;
  vi.stubGlobal('location', new URL('https://gyutae-kim.github.io/opencad-skp/?open=customer-secret.skp&utm_source=github&utm_medium=referral#private'));
  Object.defineProperty(navigator, 'doNotTrack', { value: '0', configurable: true });
  Object.defineProperty(navigator, 'globalPrivacyControl', { value: false, configurable: true });
  for (const target of [window, document] as EventTarget[]) {
    const add = target.addEventListener.bind(target);
    vi.spyOn(target, 'addEventListener').mockImplementation((type, listener, options) => {
      if (['storage', 'click', 'languagechange'].includes(type)) registrations.push({ target, type, listener, options });
      add(type, listener, options);
    });
  }
});

afterEach(() => {
  for (const { target, type, listener, options } of registrations) target.removeEventListener(type, listener, options);
  registrations.length = 0;
  vi.restoreAllMocks();
});

describe('GA4 collection boundary', () => {
  it.each(['granted', 'limited'])('refreshes app language after its non-bubbling event in %s mode', async consent => {
    const root = document.createElement('div'); document.body.append(root);
    vi.stubGlobal('location', new URL('https://gyutae-kim.github.io/opencad-step/en/?open=private.step#secret'));
    localStorage.setItem('opencad.analytics-consent.v1', consent);
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'step');
    root.dispatchEvent(new CustomEvent('languagechange', { detail: 'untrusted-private-detail' }));
    expect(events()).toHaveLength(1);
    vi.stubGlobal('location', new URL('https://gyutae-kim.github.io/opencad-step/de/?open=private.step#secret'));
    root.dispatchEvent(new CustomEvent('languagechange', { detail: 'untrusted-private-detail' }));
    root.dispatchEvent(new CustomEvent('languagechange', { detail: 'untrusted-private-detail' }));
    expect(events()).toHaveLength(2);
    expect(events()[1]![2]).toMatchObject({ page_location: 'https://gyutae-kim.github.io/opencad-step/de/', page_language: 'de', page_referrer: consent === 'granted' ? 'https://gyutae-kim.github.io/opencad-step/en/' : '' });
    ga.beginOpen('local', 'step').success(); ga.trackExport('png');
    expect(events()).toHaveLength(consent === 'granted' ? 5 : 2);
    expect(events().slice(1).every(entry => (entry[2] as Record<string, string>).page_language === 'de')).toBe(true);
    expect(commands().filter(entry => entry[0] === 'config')).toHaveLength(1);
    expect(JSON.stringify(commands())).not.toMatch(/private\.step|#secret|open=|untrusted-private-detail/);
  });

  it('uses the current app language when consent is chosen after a switch', async () => {
    const root = document.createElement('div'); document.body.append(root);
    vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://www.google.com/search?q=private-query');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    vi.stubGlobal('location', new URL('https://gyutae-kim.github.io/opencad-skp/de/'));
    root.dispatchEvent(new CustomEvent('languagechange'));
    expect(commands()).toEqual([]);
    click('허용');
    expect(events()).toHaveLength(1);
    expect(events()[0]![2]).toMatchObject({ page_language: 'de', page_location: 'https://gyutae-kim.github.io/opencad-skp/de/', page_referrer: 'https://www.google.com' });
    expect(JSON.stringify(commands())).not.toContain('private-query');
  });

  it('never starts collection after a language switch when collection was denied', async () => {
    const root = document.createElement('div'); document.body.append(root);
    localStorage.setItem('opencad.analytics-consent.v1', 'denied');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    vi.stubGlobal('location', new URL('https://gyutae-kim.github.io/opencad-skp/de/'));
    root.dispatchEvent(new CustomEvent('languagechange'));
    expect(commands()).toEqual([]);
  });

  it.each((['dwgdxf', 'nc', 'step', 'skp', 'ifc'] as const).flatMap(tool =>
    (['ko', 'en', 'ja', 'zh-CN', 'de'] as const).map(language => ({ tool, language })),
  ))('retains the public $language URL on every $tool event', async ({ tool, language }) => {
    const path = `/opencad-${tool}/${language === 'ko' ? '' : language + '/'}`;
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${path}?open=https://private.example/customer.skp#private`));
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, tool);
    ga.beginOpen('local', 'skp').success();
    ga.trackExport('png');
    expect(events().map(entry => entry[1])).toEqual(['page_view', 'file_open_start', 'file_open_success', 'export_complete']);
    for (const event of events()) {
      expect(event[2]).toMatchObject({ page_location: `https://gyutae-kim.github.io${path}`, page_language: language });
    }
    expect(JSON.stringify(commands())).not.toMatch(/private\.example|customer\.skp|#private|open=/);
  });

  it.each([
    ['/opencad-step/en', '/opencad-step/en/', 'en'],
    ['/opencad-step/en/index.html', '/opencad-step/en/', 'en'],
    ['/opencad-step/index.html', '/opencad-step/', 'ko'],
    ['/opencad-step/fr/', '/opencad-step/', 'ko'],
    ['/opencad-step/de/customer-secret.skp', '/opencad-step/', 'ko'],
    ['/opencad-skp/ja/', '/opencad-step/', 'ko'],
  ])('normalizes %s without collecting arbitrary paths', async (pathname, path, language) => {
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${pathname}?name=private#secret`));
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'step');
    expect(events()[0]![2]).toMatchObject({ page_location: `https://gyutae-kim.github.io${path}`, page_language: language });
    expect(JSON.stringify(commands())).not.toMatch(/customer-secret|name=|#secret/);
  });

  it('keeps a limited foreign-language visit cookie-free and excludes CAD actions', async () => {
    vi.stubGlobal('location', new URL('https://gyutae-kim.github.io/opencad-skp/ja/?utm_source=github&open=private.skp#secret'));
    localStorage.setItem('opencad.analytics-consent.v1', 'limited');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    ga.beginOpen('local', 'skp').success(); ga.trackExport('png');
    expect(events()).toHaveLength(1);
    expect(events()[0]![2]).toMatchObject({ page_location: 'https://gyutae-kim.github.io/opencad-skp/ja/', page_language: 'ja', page_referrer: '' });
    expect(JSON.stringify(commands())).not.toMatch(/utm_source|private\.skp|#secret/);
  });

  it('identifies the language of each explicit public portfolio route', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'portfolio');
    ga.trackPage('/en/opencad', 'OpenCAD | 도구 모음', 'OpenCAD 소개');
    ga.trackPage('/de/opencad', 'OpenCAD | 도구 모음', 'OpenCAD 소개');
    expect(events().map(entry => (entry[2] as Record<string, string>).page_language)).toEqual(['en', 'de']);
  });

  it('waits for a choice, then refusal sends only cookie-free public visits', async () => {
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    ga.beginOpen('local', 'skp').success();
    expect(document.getElementById('opencad-ga4')).toBeNull();
    expect(commands()).toEqual([]);
    click('거절 (기본 방문만)');
    expect(localStorage.getItem('opencad.analytics-consent.v1')).toBe('limited');
    expect(document.getElementById('opencad-ga4')).not.toBeNull();
    expect(document.getElementById('opencad-analytics-choice')).toBeNull();
    expect(commands().find(entry => entry[0] === 'consent')![2]).toMatchObject({ analytics_storage: 'denied' });
    ga.beginOpen('local', 'skp').success(); ga.trackExport('png');
    expect(events().map(entry => entry[1])).toEqual(['page_view']);
    expect(events()[0]![2]).toMatchObject({ page_location: 'https://gyutae-kim.github.io/opencad-skp/', page_referrer: '' });
    expect(JSON.stringify(commands())).not.toMatch(/utm_source|utm_medium|customer-secret/);
  });

  it('pins public metadata and excludes file/URL/title/error content from events', async () => {
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    click('허용');
    document.title = 'private-customer.skp - OpenCAD';
    const attempt = ga.beginOpen('local', 'skp');
    attempt.success();
    attempt.success();
    attempt.error('parse_error');
    ga.beginOpen('url', 'secret/customer.nc').error('fetch_error');
    ga.trackExport('png');
    expect(events().map((event) => event[1])).toEqual(['page_view', 'file_open_start', 'file_open_success', 'file_open_start', 'file_open_error', 'export_complete']);
    const encoded = JSON.stringify(commands());
    expect(encoded).not.toMatch(/private-customer|customer-secret|secret\/customer|#private|open=/);
    expect(events().every((event) => (event[2] as Record<string, unknown>).page_title === 'OpenCAD | SKP 뷰어')).toBe(true);
    expect(encoded).toContain('utm_source=github');
    expect(commands().find((entry) => entry[0] === 'consent')![2]).toMatchObject({ ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
  });

  it('keeps sample success separate from real-file activation', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    ga.beginOpen('sample', 'skp').success();
    expect(events().map((entry) => entry[1])).toContain('sample_open_success');
    expect(events().map((entry) => entry[1])).not.toContain('file_open_success');
  });

  it('supports withdrawal and does not send later CAD actions', async () => {
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    click('허용');
    const count = events().length;
    expect(document.getElementById('opencad-analytics-choice')).toBeNull();
    ga.showAnalyticsSettings(); click('거절 (기본 방문만)');
    ga.beginOpen('local', 'skp').success(); ga.trackExport('png');
    expect(events()).toHaveLength(count);
    expect((window as unknown as Record<string, unknown>)['ga-disable-G-TEST123']).toBe(false);
  });

  it('preserves old complete refusals without reprompting or silently enabling Google', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'denied');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    expect(commands()).toEqual([]);
    expect(document.getElementById('opencad-analytics-choice')).toBeNull();
    ga.showAnalyticsSettings(); click('수집 안 함');
    expect(commands()).toEqual([]);
    expect(document.getElementById('opencad-analytics-choice')).toBeNull();
  });

  it('remembers limited collection across app loads and sends each public SPA route once', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'limited');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'portfolio');
    ga.trackPage('/research', '연구 | 목록', '연구');
    ga.trackPage('/research', '연구 | 목록', '연구');
    ga.trackPage('/opencad', 'OpenCAD | 도구 모음', 'OpenCAD 소개');
    ga.showAnalyticsSettings(); click('거절 (기본 방문만)');
    ga.showAnalyticsSettings(); click('허용');
    expect(events().map(entry => entry[1])).toEqual(['page_view', 'page_view']);
    expect(events().every(entry => (entry[2] as Record<string, string>).page_referrer === '')).toBe(true);
    expect(commands().filter(entry => entry[0] === 'config')).toHaveLength(1);
    ga.beginOpen('sample', 'skp').success();
    expect(events().at(-1)![1]).toBe('sample_open_success');
  });

  it('applies another tab’s choice without writing it back or continuing detailed collection', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    const listener = vi.spyOn(window, 'addEventListener');
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    const storage = listener.mock.calls.find(call => String(call[0]) === 'storage')![1] as unknown as (e: StorageEvent) => void;
    storage(new StorageEvent('storage', { key: 'opencad.analytics-consent.v1', newValue: 'limited' }));
    expect(write).not.toHaveBeenCalled();
    const count = events().length;
    ga.beginOpen('local', 'skp').success();
    expect(events()).toHaveLength(count);
    expect(commands().at(-1)).toEqual(['consent', 'update', { analytics_storage: 'denied' }]);
    storage(new StorageEvent('storage', { key: 'opencad.analytics-consent.v1', newValue: 'denied' }));
    expect((window as unknown as Record<string, unknown>)['ga-disable-G-TEST123']).toBe(true);
    listener.mockRestore(); write.mockRestore();
  });

  it.each(['localhost', 'preview.example.com'])('never loads GA on %s', async (host) => {
    vi.stubGlobal('location', new URL(`https://${host}/`));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    expect(document.getElementById('opencad-analytics-choice')).toBeNull();
    expect(commands()).toEqual([]);
  });

  it('honors browser privacy signals without loading Google', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    expect(commands()).toEqual([]);
  });

  it('sends one page view for each SPA route and does not invent a home visit', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'portfolio');
    expect(events()).toEqual([]);
    ga.trackPage('/opencad', 'OpenCAD | 도구 모음', 'OpenCAD 소개');
    ga.trackPage('/opencad', 'OpenCAD | 도구 모음', 'OpenCAD 소개');
    ga.trackPage('/opencad/projects/skp-viewer', 'OpenCAD 소개 | SKP 뷰어', 'OpenCAD 소개');
    expect(events().map((entry) => (entry[2] as Record<string, string>).page_location.split('?')[0])).toEqual(['https://gyutae-kim.github.io/opencad', 'https://gyutae-kim.github.io/opencad/projects/skp-viewer']);
    expect(commands().filter(entry => entry[0] === 'config')).toHaveLength(1);
    expect(events().map(entry => (entry[2] as Record<string, string>).content_group)).toEqual(['OpenCAD 소개', 'OpenCAD 소개']);
    expect((events()[1]![2] as Record<string, string>).page_referrer).toBe('https://gyutae-kim.github.io/opencad');
    const config = commands().find(entry => entry[0] === 'config')![2] as Record<string, unknown>;
    expect(config.page_title).toBeUndefined();
    const metadata = commands().filter(entry => entry[0] === 'set').at(-1)![1] as Record<string, string>;
    expect(metadata.page_title).toBe('OpenCAD 소개 | SKP 뷰어');
  });

  it.each([
    ['dwgdxf', 'OpenCAD | DWG/DXF 캐드'], ['nc', 'OpenCAD | NC 뷰어'],
    ['step', 'OpenCAD | STEP 뷰어'], ['skp', 'OpenCAD | SKP 뷰어'],
  ] as const)('uses a stable public identity for %s', async (tool, title) => {
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, tool); click('허용');
    expect(events()[0]![2]).toMatchObject({ page_title: title, content_group: 'OpenCAD 앱' });
  });

  it('retains only campaign slugs and tolerates a broken tracking function', async () => {
    const ga = await import('../analytics/analytics');
    expect(ga.campaignQuery('?utm_source=github&utm_medium=referral&utm_campaign=a%40b.com&open=secret&name=private')).toBe('?utm_source=github&utm_medium=referral');
    tagged.gtag = () => { throw new Error('blocked'); };
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    expect(() => ga.initAnalytics(TEST_SITE, 'skp')).not.toThrow();
    expect(() => ga.beginOpen('local', 'skp').success()).not.toThrow();
  });
});

describe('shared format lists', () => {
  it('reports the formats every OpenCAD app opens and exports, and only those', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'nc');
    for (const format of ['PGI', 'xml', 'step', 'mpr', 'secret']) ga.beginOpen('local', format).success();
    // step: 규격 부품 CAD 쪽의 STEP 받기, html: 공유용 HTML로 저장(opencad-site-kit/share-html)
    for (const format of ['stl', 'obj', 'csv', 'dwg', 'step', 'html'] as const) ga.trackExport(format);
    const starts = events().filter((entry) => entry[1] === 'file_open_start').map((entry) => (entry[2] as Record<string, unknown>).file_format);
    expect(starts).toEqual(['pgi', 'xml', 'step', 'mpr', 'other']);
    const exports = events().filter((entry) => entry[1] === 'export_complete').map((entry) => (entry[2] as Record<string, unknown>).export_format);
    expect(exports).toEqual(['stl', 'obj', 'csv', 'dwg', 'step', 'html']);
  });
});

describe('another site', () => {
  const OTHER = {
    measurementId: 'G-OTHER42', host: 'cad.example.com', consentKey: 'example.consent',
    apps: { home: { path: '/', title: 'Example | Home', group: 'Pages', site: true }, viewer: { path: '/viewer/', title: 'Example | Viewer' } },
    sourceTool: (url: URL) => (url.hostname === 'git.example.com' ? 'viewer' : null),
    text: { allow: 'Allow', limited: 'Basic only', deny: 'No' },
  };

  it('uses only its own host, paths, titles, consent key and source links', async () => {
    vi.stubGlobal('location', new URL('https://cad.example.com/viewer/en/?open=secret.step#private'));
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(OTHER, 'viewer');
    expect(document.querySelector('#opencad-analytics-choice')?.textContent).toContain('Basic only');
    click('Allow');
    expect(localStorage.getItem('example.consent')).toBe('granted');
    expect(events()[0]).toEqual(['event', 'page_view', expect.objectContaining({ send_to: 'G-OTHER42', tool: 'viewer', page_title: 'Example | Viewer', content_group: 'app', page_language: 'en', page_location: 'https://cad.example.com/viewer/en/' })]);
    expect(commands().find(entry => entry[0] === 'config')![2]).toMatchObject({ cookie_domain: 'cad.example.com' });
    const link = (href: string) => { const a = document.createElement('a'); a.href = href; a.addEventListener('click', event => event.preventDefault()); document.body.append(a); a.click(); };
    link('https://git.example.com/me/viewer'); link('https://github.com/GyuTae-Kim/opencad-step'); link('https://gyutae-kim.github.io/opencad-step/');
    expect(events().slice(1).map(entry => [entry[1], (entry[2] as Record<string, string>).target_tool])).toEqual([['source_open', 'viewer']]);
    expect(JSON.stringify(commands())).not.toMatch(/secret|#private|gyutae-kim/);
  });

  it('reports a routed site with trackPage and its default group', async () => {
    vi.stubGlobal('location', new URL('https://cad.example.com/en/'));
    localStorage.setItem('example.consent', 'granted');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(OTHER, 'home');
    expect(events()).toEqual([]);
    ga.trackPage('/en/docs', 'Example | Docs');
    expect(events()[0]![2]).toMatchObject({ page_location: 'https://cad.example.com/en/docs', page_language: 'en', content_group: 'Pages' });
  });

  it('stays off on other hosts, for unknown tools and without a configuration', async () => {
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    localStorage.setItem('example.consent', 'granted');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(OTHER, 'viewer');
    ga.initAnalytics(TEST_SITE, 'unknown');
    ga.initAnalytics(undefined as never, 'skp');
    ga.beginOpen('local', 'skp').success();
    expect(commands()).toEqual([]);
    expect(document.querySelector('#opencad-analytics-choice')).toBeNull();
  });
});

describe('embedded in another page', () => {
  it('never asks for consent or loads the tag inside a frame', async () => {
    vi.spyOn(window, 'top', 'get').mockReturnValue({} as Window);
    localStorage.setItem('opencad.analytics-consent.v1', 'granted');
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    ga.showAnalyticsSettings();
    ga.beginOpen('local', 'skp').success();
    expect(commands()).toEqual([]);
    expect(document.querySelector('#opencad-analytics-choice, #opencad-ga4')).toBeNull();
  });
});

describe('owner and QA visits', () => {
  const tagged = (): boolean[] => events().map((entry) => (entry[2] as Record<string, string>)['traffic_type'] === 'internal');
  beforeEach(() => { sessionStorage.clear(); localStorage.setItem('opencad.analytics-consent.v1', 'granted'); });

  it('sends ordinary visits without an internal tag', async () => {
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    ga.beginOpen('local', 'skp').success();
    expect(events().length).toBeGreaterThan(1);
    expect(tagged().some(Boolean)).toBe(false);
  });

  it('tags a QA link visit and its CAD events for the current tab only', async () => {
    vi.stubGlobal('location', new URL('https://gyutae-kim.github.io/opencad-skp/?utm_source=qa&utm_medium=verification'));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    ga.beginOpen('sample', 'skp').success();
    expect(tagged()).toEqual([true, true, true]);
    expect(commands().find((entry) => entry[0] === 'set')![1]).toMatchObject({ traffic_type: 'internal' });
    expect(sessionStorage.getItem('opencad.analytics-internal.v1')).toBe('1');
    expect(localStorage.getItem('opencad.analytics-internal.v1')).toBeNull();
  });

  it('lets the owner mark and clear this browser, shared with the portfolio key', async () => {
    vi.stubGlobal('location', new URL('https://gyutae-kim.github.io/opencad-nc/#ga-internal=on'));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'nc');
    expect(tagged()).toEqual([true]);
    expect(localStorage.getItem('opencad.analytics-internal.v1')).toBe('1');
    expect(ga.internalTraffic('', '#x=1&ga-internal=off', 'opencad.analytics-internal.v1')).toBe(false);
    expect(localStorage.getItem('opencad.analytics-internal.v1')).toBeNull();
  });

  it('treats unavailable storage as an ordinary visit', async () => {
    const ga = await import('../analytics/analytics');
    const blocked = { getItem: () => { throw new Error('blocked'); } } as unknown as Storage;
    expect(ga.internalTraffic('?utm_source=qa', '#ga-internal=on', 'k', { local: blocked, session: blocked })).toBe(false);
    expect(ga.internalTraffic('?utm_source=newsletter', '#ga-internal=maybe', 'k')).toBe(false);
  });
});

describe('tool pages inside an app (AnalyticsPage.pages)', () => {
  const tool = '/opencad-dwgdxf/dwg-version-converter/';
  beforeEach(() => { localStorage.setItem('opencad.analytics-consent.v1', 'granted'); });

  it.each(['ko', 'en', 'ja', 'zh-CN', 'de'])('counts the DWG version converter (%s) as dwgdxf with its own public address and title', async (language) => {
    const path = tool + (language === 'ko' ? '' : language + '/');
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${path}?open=private.dwg#secret`));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'dwgdxf');
    ga.beginOpen('local', 'dwg').success();
    ga.trackExport('dwg');
    expect(events().map(entry => entry[1])).toEqual(['page_view', 'file_open_start', 'file_open_success', 'export_complete']);
    for (const event of events()) expect(event[2]).toMatchObject({ tool: 'dwgdxf', page_location: `https://gyutae-kim.github.io${path}`, page_language: language, page_title: 'OpenCAD | DWG 버전 변환', content_group: 'OpenCAD 앱' });
    expect(JSON.stringify(commands())).not.toMatch(/private\.dwg|#secret|open=/);
  });

  it.each(['ko', 'en', 'de'])('counts the DWG PDF converter (%s) as dwgdxf with its own address and title, apart from the version converter', async (language) => {
    const path = '/opencad-dwgdxf/dwg-pdf-converter/' + (language === 'ko' ? '' : language + '/');
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${path}index.html?open=private.dxf`));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'dwgdxf');
    ga.trackExport('pdf');
    expect(events().map(entry => entry[1])).toEqual(['page_view', 'export_complete']);
    for (const event of events()) expect(event[2]).toMatchObject({ tool: 'dwgdxf', page_location: `https://gyutae-kim.github.io${path}`, page_language: language, page_title: 'OpenCAD | DWG PDF 변환' });
    expect(JSON.stringify(commands())).not.toMatch(/private\.dxf|open=/);
  });

  it.each(['ko', 'zh-CN'])('counts the G-code dictionary (%s) as nc with its own address and title', async (language) => {
    const path = '/opencad-nc/gcode-dictionary/' + (language === 'ko' ? '' : language + '/');
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${path}#G02`));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'nc');
    expect(events()[0]![2]).toMatchObject({ tool: 'nc', page_location: `https://gyutae-kim.github.io${path}`, page_language: language, page_title: 'OpenCAD | G코드 사전' });
  });

  it.each(['ko', 'en'])('counts the AutoCAD command dictionary (%s) as dwgdxf with its own address and title', async (language) => {
    const path = '/opencad-dwgdxf/autocad-commands/' + (language === 'ko' ? '' : language + '/');
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${path}#TRIM`));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'dwgdxf');
    expect(events()[0]![2]).toMatchObject({ tool: 'dwgdxf', page_location: `https://gyutae-kim.github.io${path}`, page_language: language, page_title: 'OpenCAD | AutoCAD 명령어 사전' });
  });

  it.each(['ko', 'de'])('counts the IFC CSV converter (%s) as ifc with its own address and title', async (language) => {
    const path = '/opencad-ifc/ifc-csv-converter/' + (language === 'ko' ? '' : language + '/');
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${path}?open=private.ifc`));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'ifc');
    expect(events()[0]![2]).toMatchObject({ tool: 'ifc', page_location: `https://gyutae-kim.github.io${path}`, page_language: language, page_title: 'OpenCAD | IFC CSV 변환' });
    expect(JSON.stringify(commands())).not.toMatch(/private\.ifc|open=/);
  });

  it.each(['ko', 'ja'])('counts the SketchUp STL converter (%s) as skp with its own address and title', async (language) => {
    const path = '/opencad-skp/skp-stl-converter/' + (language === 'ko' ? '' : language + '/');
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${path}?open=private.skp`));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'skp');
    expect(events()[0]![2]).toMatchObject({ tool: 'skp', page_location: `https://gyutae-kim.github.io${path}`, page_language: language, page_title: 'OpenCAD | SKP STL 변환' });
    expect(JSON.stringify(commands())).not.toMatch(/private\.skp|open=/);
  });

  it.each(['ko', 'zh-CN'])('counts the STEP STL converter (%s) as step with its own address and title', async (language) => {
    const path = '/opencad-step/step-stl-converter/' + (language === 'ko' ? '' : language + '/');
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${path}?open=private.step`));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'step');
    expect(events()[0]![2]).toMatchObject({ tool: 'step', page_location: `https://gyutae-kim.github.io${path}`, page_language: language, page_title: 'OpenCAD | STEP STL 변환' });
    expect(JSON.stringify(commands())).not.toMatch(/private\.step|open=/);
  });

  it.each(['ko', 'zh-CN'])('counts the WeChat file guide (%s) as dwgdxf with its own address and title', async (language) => {
    const path = '/opencad-dwgdxf/wechat/' + (language === 'ko' ? '' : language + '/');
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${path}`));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'dwgdxf');
    expect(events()[0]![2]).toMatchObject({ tool: 'dwgdxf', page_location: `https://gyutae-kim.github.io${path}`, page_language: language, page_title: 'OpenCAD | 위챗 파일 열기' });
  });

  it.each(['ko', 'ja'])('counts the standard parts generator (%s) as step with its own address and title', async (language) => {
    const path = '/opencad-step/standard-parts/' + (language === 'ko' ? '' : language + '/');
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${path}#bolt`));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'step');
    expect(events()[0]![2]).toMatchObject({ tool: 'step', page_location: `https://gyutae-kim.github.io${path}`, page_language: language, page_title: 'OpenCAD | 규격 부품 CAD' });
  });

  it.each([
    [tool + 'index.html', tool, 'ko'],
    [tool + 'en', tool + 'en/', 'en'],
    [tool + 'de/index.html', tool + 'de/', 'de'],
    [tool + 'fr/', '/opencad-dwgdxf/', 'ko'],
    [tool + 'customer-secret.dwg', '/opencad-dwgdxf/', 'ko'],
    ['/opencad-dwgdxf/dwg-version-converterx/', '/opencad-dwgdxf/', 'ko'],
  ])('normalizes %s to a known entry without collecting arbitrary paths', async (pathname, path, language) => {
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${pathname}`));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'dwgdxf');
    expect(events()[0]![2]).toMatchObject({ page_location: `https://gyutae-kim.github.io${path}`, page_language: language, page_title: path === '/opencad-dwgdxf/' ? 'OpenCAD | DWG/DXF 캐드' : 'OpenCAD | DWG 버전 변환' });
    expect(JSON.stringify(commands())).not.toMatch(/customer-secret|converterx|fr\//);
  });

  it('follows a language switch on the tool page and keeps the app pages as they were', async () => {
    const root = document.createElement('div'); document.body.append(root);
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${tool}`));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'dwgdxf');
    vi.stubGlobal('location', new URL(`https://gyutae-kim.github.io${tool}ja/`));
    root.dispatchEvent(new CustomEvent('languagechange'));
    expect(events().map(entry => (entry[2] as Record<string, string>).page_location)).toEqual([`https://gyutae-kim.github.io${tool}`, `https://gyutae-kim.github.io${tool}ja/`]);
    expect(events()[1]![2]).toMatchObject({ page_language: 'ja', page_title: 'OpenCAD | DWG 버전 변환', page_referrer: `https://gyutae-kim.github.io${tool}` });
  });

  it('sends viewer_open with the app for a link to its tool page', async () => {
    vi.stubGlobal('location', new URL('https://gyutae-kim.github.io/opencad-step/'));
    const ga = await import('../analytics/analytics');
    ga.initAnalytics(TEST_SITE, 'step');
    const link = (href: string) => { const a = document.createElement('a'); a.href = href; a.addEventListener('click', event => event.preventDefault()); document.body.append(a); a.click(); };
    link(`https://gyutae-kim.github.io${tool}`); link('https://gyutae-kim.github.io/opencad-dwgdxf/samples/a.dxf');
    expect(events().slice(1).map(entry => [entry[1], (entry[2] as Record<string, string>).target_tool])).toEqual([['viewer_open', 'dwgdxf']]);
  });

  it('starts nothing when an inner page is not under its app', async () => {
    vi.stubGlobal('location', new URL('https://gyutae-kim.github.io/opencad-dwgdxf/'));
    const ga = await import('../analytics/analytics');
    const apps = { ...TEST_SITE.apps, dwgdxf: { ...TEST_SITE.apps.dwgdxf, pages: [{ path: '/elsewhere/' }] } };
    ga.initAnalytics({ ...TEST_SITE, apps }, 'dwgdxf');
    expect(commands()).toEqual([]);
    expect(document.getElementById('opencad-analytics-choice')).toBeNull();
  });
});

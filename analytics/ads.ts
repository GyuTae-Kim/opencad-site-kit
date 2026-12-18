/**
 * 시작 화면 광고 자리(Google AdSense). 앱은 파일을 열기 전 시작 화면 끝에 adSlot()이 돌려준 요소를 넣기만 한다.
 * 광고를 보일지는 이 모듈이 정한다(README "광고"):
 * - initAnalytics가 배포 호스트에서 시작했고(로컬·iframe·DNT/GPC 제외) 설정 ads에 이 앱의 광고 단위가 있다
 * - 방문자가 「수집 안 함」을 고르지 않았다(선택 전·허용·거절에는 보이고, 동의 상자가 그렇게 알린다). 맞춤 광고는 쓰지 않는다
 * - 유럽(EEA·영국·스위스) 시간대가 아니다 — 인증 동의 플랫폼(TCF)이 없어 그 지역에는 보이지 않는다
 * - 소유자·QA 방문(internalKey)이 아니고, 포트폴리오에서 넘어온 탭(quietKey·quietReferrer)이 아니다
 * - 파일을 연 적이 없다(beginOpen) — 주소에 열 파일·예제(open·sample 등 시작 인자)나 화면 상태(#…)가 있어도 보이지 않는다
 * 광고 요청은 자리가 화면 가까이 올 때 한 번이다. 새로 고침하지 않고, 채울 광고가 없거나 막히면 자리를 접는다.
 * 파일을 열기 시작하면 이미 받은 광고도 지우고 자리를 접는다 — 읽는 중·작업 화면, 열기에 실패해 돌아온 시작 화면(오류 알림)에 광고가 남지 않는다.
 */
import { adsAllowed, adsContext, onConsentChange, onOpen } from './analytics';

type AdsWindow = Window & { adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number } };

const SCRIPT_ID = 'opencad-adsbygoogle';
const STYLE_ID = 'opencad-ad-style';
/** 스크립트가 막혀(중국 본토·차단 확장) 광고가 처리되지 않으면 이만큼 뒤에 자리를 접는다 */
const GIVE_UP_MS = 10_000;
const STYLE = [
  '.opencad-ad{display:block;margin:24px 0 8px;text-align:center}',
  '.opencad-ad[hidden]{display:none}',
  '.opencad-ad-frame{display:inline-block;max-width:100%;text-align:left}',
  '.opencad-ad-label{margin:0 0 4px;font:11px/1.4 system-ui,sans-serif;letter-spacing:.02em;opacity:.65}',
  '.opencad-ad ins.adsbygoogle{display:inline-block;max-width:100%}',
  '.opencad-ad .opencad-ad-preview{box-sizing:border-box;max-width:100%;border:1px dashed currentColor;opacity:.6;font:12px/1.3 system-ui,sans-serif;display:inline-flex;align-items:center;justify-content:center}',
].join('');
/** AdSense 반응형 "정확한 크기": 자리 폭에 맞는 가장 큰 가로형. 높이를 미리 잡아 광고가 늦게 와도 화면이 밀리지 않는다 */
const SIZES: readonly (readonly [number, number])[] = [[728, 90], [468, 60], [320, 100]];

let slot: HTMLElement | undefined;
let ins: HTMLModElement | undefined;
let requested = false;
let opened = false;
let quiet = false;
let failed = false;
let observer: IntersectionObserver | undefined;
let giveUp: ReturnType<typeof setTimeout> | undefined;

/** 같은 호스트의 앞 페이지가 광고 없이 둘 곳(포트폴리오)이면 이 탭은 끝까지 광고를 보이지 않는다 */
export function quietVisit(referrer: string, host: string, key: string, quietReferrer: ((url: URL) => boolean) | undefined, session?: Storage): boolean {
  let store: Storage | undefined;
  try { store = session ?? sessionStorage; } catch { store = undefined; }
  try {
    const from = new URL(referrer);
    if (from.hostname === host && quietReferrer?.(from)) store?.setItem(key, '1');
  } catch { /* 앞 페이지가 없거나 다른 꼴 */ }
  try { return store?.getItem(key) === '1'; } catch { return false; }
}

/**
 * 시작하자마자 문서를 여는 주소 인자: 열 파일(open·name), 공유 보기(shared), 예제(sample·demo), 공유 받기·홈 화면 앱(recent·share·share-error).
 * 이런 방문은 시작 화면을 곧 떠나거나(읽는 중·작업 화면) 받기 실패 알림을 보이므로 광고를 요청하지 않는다
 */
const DOCUMENT_PARAMS: ReadonlySet<string> = new Set(['open', 'name', 'shared', 'sample', 'demo', 'recent', 'share', 'share-error']);

/** 열 파일·예제나 화면 상태를 실은 주소(?open=…, ?sample, ?shared=…, #view=…)로 들어온 방문. 인자 이름은 앱의 시작 인자 풀이처럼 대소문자를 가리지 않는다 */
export function carriesDocument(search: string, hash: string): boolean {
  for (const key of new URLSearchParams(search).keys()) if (DOCUMENT_PARAMS.has(key.toLowerCase())) return true;
  const fragment = hash.replace(/^#/, '');
  return fragment !== '' && !/^(?:ga-internal=(?:on|off)|ads-preview)$/.test(fragment);
}

/** 자리 폭(없으면 부모 폭)에 맞는 광고 크기. 숨은 화면(폭 0)은 가장 작은 꼴로 잡고, 요청 직전에 다시 맞춘다 */
export function adSize(width: number): readonly [number, number] {
  return SIZES.find(([w]) => width >= w) ?? SIZES[SIZES.length - 1]!;
}

function fit(box: HTMLElement): void {
  const [width, height] = adSize(slot?.clientWidth || slot?.parentElement?.clientWidth || 0);
  box.style.width = `${width}px`;
  box.style.height = `${height}px`;
}

function style(): void {
  if (document.getElementById(STYLE_ID)) return;
  const element = document.createElement('style');
  element.id = STYLE_ID;
  element.textContent = STYLE;
  document.head.append(element);
}

function eligible(): boolean {
  return !!adsContext() && adsAllowed() && !opened && !quiet && !failed;
}

function clear(): void {
  observer?.disconnect();
  observer = undefined;
  if (giveUp) clearTimeout(giveUp);
  giveUp = undefined;
  ins?.remove();
  ins = undefined;
  if (slot) slot.hidden = true;
}

function request(): void {
  const context = adsContext();
  if (!context || !ins || requested || !eligible()) return;
  requested = true;
  observer?.disconnect();
  observer = undefined;
  // 받은 뒤에는 크기를 바꾸지 않는다
  fit(ins);
  const w = window as AdsWindow;
  w.adsbygoogle ??= [] as unknown as NonNullable<AdsWindow['adsbygoogle']>;
  // 맞춤 광고를 쓰지 않는다(npa=1)
  w.adsbygoogle.requestNonPersonalizedAds = 1;
  if (!document.getElementById(SCRIPT_ID)) {
    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${context.client}`;
    script.addEventListener('error', () => { failed = true; clear(); });
    document.head.append(script);
  }
  const current = ins;
  // 채울 광고가 없으면(unfilled) 빈 자리를 남기지 않는다
  new MutationObserver((_, watch) => {
    if (current.getAttribute('data-ad-status') === 'unfilled') { watch.disconnect(); if (ins === current) clear(); }
  }).observe(current, { attributes: true, attributeFilter: ['data-ad-status'] });
  giveUp = setTimeout(() => {
    giveUp = undefined;
    if (ins === current && current.getAttribute('data-adsbygoogle-status') !== 'done') { failed = true; clear(); }
  }, GIVE_UP_MS);
  try { w.adsbygoogle.push({}); } catch { failed = true; clear(); }
}

function show(): void {
  const context = adsContext();
  if (!slot || !context || !eligible()) { clear(); return; }
  if (!ins) {
    ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.setAttribute('data-ad-client', context.client);
    ins.setAttribute('data-ad-slot', context.slot);
    slot.querySelector('.opencad-ad-frame')!.append(ins);
    requested = false;
  }
  slot.hidden = false;
  if (!requested) fit(ins);
  if (requested) return;
  // 시작 화면이 숨었거나(파일 탭) 아래쪽에 있으면 화면 가까이 올 때 요청한다
  if (typeof IntersectionObserver === 'undefined') { request(); return; }
  observer ??= new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) request();
  }, { rootMargin: '200px 0px' });
  observer.observe(slot);
}

function preview(element: HTMLElement): boolean {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  if (!local || !/(?:^#|&)ads-preview(?:&|$)/.test(location.hash)) return false;
  // 개발 미리보기: 자리와 크기만 보이고 Google에 요청하지 않는다
  const box = document.createElement('div');
  box.className = 'opencad-ad-preview';
  box.textContent = 'Google 광고 자리 (미리보기 — 요청 없음)';
  element.querySelector('.opencad-ad-frame')!.append(box);
  element.hidden = false;
  // 넣은 자리의 폭은 붙인 뒤에 안다
  requestAnimationFrame(() => fit(box));
  return true;
}

/**
 * 시작 화면 끝에 넣을 광고 자리. 늘 같은 요소를 돌려주며, 광고를 보일 수 없으면 숨은 채로 있다.
 * initAnalytics 뒤에 부른다. 파일을 열면(beginOpen) 새 요청을 하지 않고, 이미 받은 광고도 지우고 자리를 접는다.
 * 로컬 개발 주소에서 #ads-preview를 붙이면 Google 요청 없이 자리만 보인다.
 */
export function adSlot(): HTMLElement {
  if (slot) return slot;
  style();
  slot = document.createElement('aside');
  slot.className = 'opencad-ad';
  slot.setAttribute('aria-label', '광고');
  slot.hidden = true;
  const frame = document.createElement('div');
  frame.className = 'opencad-ad-frame';
  const label = document.createElement('div');
  label.className = 'opencad-ad-label';
  label.textContent = '광고';
  frame.append(label);
  slot.append(frame);
  if (preview(slot)) return slot;
  const context = adsContext();
  if (!context) return slot;
  quiet = context.internal || quietVisit(document.referrer, context.host, context.quietKey, context.quietReferrer) || carriesDocument(location.search, location.hash);
  onOpen(() => {
    opened = true;
    // 받은 광고도 지우고 자리를 접는다: 열기에 실패해 시작 화면으로 돌아와도(오류 알림) 광고가 다시 보이지 않고, 새로 요청하지도 않는다
    clear();
  });
  onConsentChange(() => show());
  show();
  return slot;
}

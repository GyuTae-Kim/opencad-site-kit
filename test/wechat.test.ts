// @vitest-environment jsdom
/**
 * 위챗 안 브라우저 알림(share/wechat — README "위챗 안 브라우저"): 위챗(MicroMessenger)에서만 띠, 다섯 언어 글과 안내 쪽 링크, 닫으면 그 탭에서 다시 안 뜸.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { WECHAT_NOTICE_KEY, WECHAT_TEXT, isWeChat, weChatGuideUrl, weChatNotice } from '../share/wechat';
import { OPENCAD_ANALYTICS, OPENCAD_SITE } from '../presets/opencad.mjs';

const WECHAT_ANDROID = 'Mozilla/5.0 (Linux; Android 14; V2309A) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0 Mobile Safari/537.36 XWEB/1160065 MMWEBSDK/20240501 MicroMessenger/8.0.50.2701(0x28003235) WeChat/arm64 Weixin NetType/WIFI Language/zh_CN';
const WECHAT_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.49(0x18003137) NetType/WIFI Language/zh_CN';
const WECOM = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0 Safari/537.36 wxwork/4.1.20 MicroMessenger/7.0.1 Language/zh ColorScheme/Light';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function memoryStore(): Pick<Storage, 'getItem' | 'setItem'> & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

afterEach(() => {
  document.body.replaceChildren();
  sessionStorage.clear();
});

describe('isWeChat', () => {
  it('위챗(안드로이드·iOS)과 기업 위챗은 참, 보통 브라우저는 거짓', () => {
    expect([isWeChat(WECHAT_ANDROID), isWeChat(WECHAT_IOS), isWeChat(WECOM), isWeChat(CHROME), isWeChat('')]).toEqual([true, true, true, false, false]);
  });
});

describe('weChatNotice', () => {
  it('위챗 밖이면 null', () => {
    expect(weChatNotice({ userAgent: CHROME, storage: memoryStore() })).toBeNull();
  });

  it('위챗 안이면 그 언어 글·안내 쪽 링크·닫기 단추가 든 띠(role=note)', () => {
    const bar = weChatNotice({ userAgent: WECHAT_ANDROID, lang: 'zh-CN', storage: memoryStore() })!;
    expect(bar.getAttribute('role')).toBe('note');
    expect(bar.lang).toBe('zh-CN');
    expect(bar.querySelector('p')!.textContent).toContain('请点右上角「···」，选择「在浏览器打开」');
    const link = bar.querySelector('a')!;
    expect([link.getAttribute('href'), link.textContent]).toEqual(['https://gyutae-kim.github.io/opencad-dwgdxf/wechat/zh-CN/', '微信里收到的文件怎么打开']);
    const close = bar.querySelector('button')!;
    expect([close.type, close.getAttribute('aria-label')]).toEqual(['button', '关闭提示']);
  });

  it('닫으면 띠를 지우고 그 탭(저장소)에서는 다시 만들지 않는다', () => {
    const store = memoryStore();
    const bar = weChatNotice({ userAgent: WECHAT_IOS, lang: 'ko', storage: store })!;
    document.body.append(bar);
    bar.querySelector('button')!.click();
    expect(document.querySelector('.opencad-wechat-notice')).toBeNull();
    expect(store.data.get(WECHAT_NOTICE_KEY)).toBe('1');
    expect(weChatNotice({ userAgent: WECHAT_IOS, storage: store })).toBeNull();
  });

  it('기본 저장소는 sessionStorage, 저장소를 못 써도 띠는 뜨고 닫힌다', () => {
    const bar = weChatNotice({ userAgent: WECHAT_IOS })!;
    document.body.append(bar);
    bar.querySelector('button')!.click();
    expect(sessionStorage.getItem(WECHAT_NOTICE_KEY)).toBe('1');
    const broken = { getItem: () => { throw new Error('막힘'); }, setItem: () => { throw new Error('막힘'); } };
    const again = weChatNotice({ userAgent: WECHAT_IOS, storage: broken })!;
    document.body.append(again);
    again.querySelector('button')!.click();
    expect(again.isConnected).toBe(false);
  });

  it('guideUrl을 빈 글로 주면 링크 없이, 모르는 언어는 한국어', () => {
    const bar = weChatNotice({ userAgent: WECHAT_IOS, lang: 'fr' as never, guideUrl: '', storage: memoryStore() })!;
    expect(bar.querySelector('a')).toBeNull();
    expect(bar.lang).toBe('ko');
    expect(bar.textContent).toContain(WECHAT_TEXT.ko.message);
  });
});

describe('안내 쪽 주소와 설정', () => {
  it('언어마다 안내 쪽 주소(한국어는 뿌리), 그 쪽은 OpenCAD 설정의 앱 안 도구 쪽', () => {
    expect(['ko', 'en', 'ja', 'zh-CN', 'de'].map((l) => weChatGuideUrl(l as never))).toEqual([
      'https://gyutae-kim.github.io/opencad-dwgdxf/wechat/',
      'https://gyutae-kim.github.io/opencad-dwgdxf/wechat/en/',
      'https://gyutae-kim.github.io/opencad-dwgdxf/wechat/ja/',
      'https://gyutae-kim.github.io/opencad-dwgdxf/wechat/zh-CN/',
      'https://gyutae-kim.github.io/opencad-dwgdxf/wechat/de/',
    ]);
    expect(OPENCAD_SITE.routes.apps).toContain('/opencad-dwgdxf/wechat/');
    expect(OPENCAD_ANALYTICS.apps.dwgdxf!.pages).toContainEqual({ path: '/opencad-dwgdxf/wechat/', title: 'OpenCAD | 위챗 파일 열기' });
  });

  it('다섯 언어 글이 모두 있고 비지 않는다', () => {
    for (const [lang, t] of Object.entries(WECHAT_TEXT)) for (const [key, value] of Object.entries(t)) expect(value.trim(), `${lang}.${key}`).not.toBe('');
  });
});

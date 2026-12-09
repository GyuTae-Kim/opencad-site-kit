/**
 * 위챗(WeChat) 안 브라우저 알림(opencad-site-kit/wechat — README "위챗 안 브라우저"): 중국 방문자는 위챗 대화의 링크로 들어온다.
 * 위챗 안 브라우저는 보기는 되지만 내려받기(저장·내보내기·공유용 HTML)를 막으므로, 그 안에서만 「오른쪽 위 ··· → 브라우저에서 열기」를 알리는 띠를 보인다.
 * - 띠는 닫을 수 있고 닫으면 그 탭에서는 다시 띄우지 않는다(sessionStorage).
 * - 스타일은 CSSOM(element.style)으로 넣어 CSP style-src에 걸리지 않고, 앱 CSS 없이 보인다. 놓을 자리는 앱이 정한다(시작 화면 맨 위 등).
 * - 앱은 첫 화면 크기를 아끼려면 `isWeChat()`이 참일 때만 이 모듈을 나눠 받아도 된다(정규식 한 줄을 앱에 둔다).
 */

export type WeChatLanguage = 'ko' | 'en' | 'ja' | 'zh-CN' | 'de';

/** 위챗(기업 위챗 포함 — 같은 MicroMessenger 브라우저) 안인지. 위챗 미니 프로그램 웹뷰도 참 */
export function isWeChat(userAgent: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  return /MicroMessenger/i.test(userAgent);
}

/** 닫았음을 적는 열쇠(sessionStorage — 그 탭에서만) */
export const WECHAT_NOTICE_KEY = 'opencad.wechat-notice.closed';

/** 위챗으로 받은 파일 여는 법 안내 쪽(OpenCAD DWG·DXF 앱 안 도구 쪽) */
export const WECHAT_GUIDE_PATH = 'opencad-dwgdxf/wechat/';

type Text = Record<'message' | 'guide' | 'close', string>;

export const WECHAT_TEXT: Record<WeChatLanguage, Text> = {
  ko: {
    message: '위챗 안 브라우저에서는 파일을 볼 수 있지만 저장·내보내기는 막혀 있습니다. 오른쪽 위 「···」에서 「브라우저에서 열기」를 고르세요.',
    guide: '위챗으로 받은 파일 여는 법',
    close: '알림 닫기',
  },
  en: {
    message: 'You can view files in the WeChat in-app browser, but saving and exporting are blocked. Tap "···" at the top right and choose "Open in Browser".',
    guide: 'Opening files received in WeChat',
    close: 'Close notice',
  },
  ja: {
    message: 'WeChat のアプリ内ブラウザではファイルを表示できますが、保存・書き出しはできません。右上の「···」から「ブラウザで開く」を選んでください。',
    guide: 'WeChat で受け取ったファイルを開く方法',
    close: 'お知らせを閉じる',
  },
  'zh-CN': {
    message: '微信内置浏览器可以查看文件，但无法保存或导出。请点右上角「···」，选择「在浏览器打开」。',
    guide: '微信里收到的文件怎么打开',
    close: '关闭提示',
  },
  de: {
    message: 'Im WeChat-Browser lassen sich Dateien ansehen, aber nicht speichern oder exportieren. Tippen Sie oben rechts auf „···“ und wählen Sie „Im Browser öffnen“.',
    guide: 'In WeChat empfangene Dateien öffnen',
    close: 'Hinweis schließen',
  },
};

/** 안내 쪽 주소(그 언어 쪽 — 한국어는 뿌리) */
export function weChatGuideUrl(lang: WeChatLanguage = 'ko', base = 'https://gyutae-kim.github.io/'): string {
  return new URL(WECHAT_GUIDE_PATH + (lang === 'ko' ? '' : `${lang}/`), base).href;
}

export interface WeChatNoticeOptions {
  /** 띠 글 언어(기본 ko) */
  lang?: WeChatLanguage;
  /** 안내 쪽 링크(기본 weChatGuideUrl(lang)). 빈 글이면 링크를 두지 않는다 */
  guideUrl?: string;
  /** 사용자 에이전트(시험용, 기본 navigator.userAgent) */
  userAgent?: string;
  /** 닫음을 적을 곳(시험용, 기본 sessionStorage) */
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
}

function sessionStore(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

/**
 * 위챗 안이고 이 탭에서 닫지 않았으면 알림 띠(role="note")를, 아니면 null을 돌려준다. 앱이 원하는 자리에 넣는다.
 * 「닫기」를 누르면 띠를 지우고 그 탭에서는 다시 만들지 않는다.
 */
export function weChatNotice(options: WeChatNoticeOptions = {}): HTMLElement | null {
  if (!isWeChat(options.userAgent)) return null;
  const store = options.storage === undefined ? sessionStore() : options.storage;
  try {
    if (store?.getItem(WECHAT_NOTICE_KEY) === '1') return null;
  } catch {
    /* 저장소를 못 읽으면 띄운다 */
  }
  const lang: WeChatLanguage = options.lang && options.lang in WECHAT_TEXT ? options.lang : 'ko';
  const t = WECHAT_TEXT[lang];
  const bar = document.createElement('div');
  bar.className = 'opencad-wechat-notice';
  bar.setAttribute('role', 'note');
  bar.lang = lang;
  bar.style.cssText = 'display:flex;gap:8px;align-items:flex-start;padding:10px 12px;margin:0 0 12px;border:1px solid #d9a40066;border-radius:8px;background:#d9a4001f;color:inherit;font:14px/1.5 system-ui,sans-serif';
  const text = document.createElement('p');
  text.style.cssText = 'margin:0;flex:1;min-width:0;overflow-wrap:anywhere';
  text.append(t.message);
  const guide = options.guideUrl ?? weChatGuideUrl(lang);
  if (guide) {
    const link = document.createElement('a');
    link.href = guide;
    link.textContent = t.guide;
    link.style.cssText = 'color:inherit;text-decoration:underline;margin-left:4px';
    text.append(' ', link);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.setAttribute('aria-label', t.close);
  close.title = t.close;
  close.textContent = '×';
  close.style.cssText = 'flex:none;min-width:32px;min-height:32px;border:0;border-radius:6px;background:transparent;color:inherit;font:20px/1 system-ui,sans-serif;cursor:pointer';
  close.addEventListener('click', () => {
    try {
      store?.setItem(WECHAT_NOTICE_KEY, '1');
    } catch {
      /* 적지 못해도 지금 띠는 닫는다 */
    }
    bar.remove();
  });
  bar.append(text, close);
  return bar;
}

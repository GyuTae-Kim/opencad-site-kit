/**
 * 공유용 HTML 한 파일(opencad-site-kit/share-html — README "공유용 HTML"): 모형 파일을 품은 HTML을 만든다.
 * 받는 사람은 그 파일을 아무 브라우저에서 열면 OpenCAD 앱으로 모형을 본다(설치·회원가입 없음). 보낼 때마다 그 앱을 아는 사람이 는다.
 * - 파일은 gzip(만드는 브라우저에 CompressionStream이 있으면)·base64로 HTML 안에 든다. 받는 쪽은 풀어서 <opencad-viewer>의 open()으로
 *   iframe 앱에 넘긴다(앱은 브라우저 안에서만 연다 — 서버로 보내지 않음). 요소 원문(embed/opencad-embed.js)도 HTML 안에 그대로 품어 CDN이 필요 없다.
 * - 보기 화면은 앱 호스트(기본 https://gyutae-kim.github.io/)에서 불러오므로 인터넷이 필요하다. 못 불러와도 「원본 파일 받기」로 파일을 꺼낼 수 있다.
 * - 머리 줄: 파일 이름 · 원본 파일 받기 · 그 앱 열기(`utm_source=opencad_share` — 공유 파일로 들어온 방문을 센다). 꼬리 줄은 파일이 어디서 열리는지 알린다.
 */
import { APPS, appUrl, DEFAULT_BASE } from '../embed/opencad-embed.js';
import { EMBED_SOURCE } from './embed-source';

export type ShareApp = 'dwgdxf' | 'step' | 'skp' | 'nc' | 'ifc';
export type ShareLanguage = 'ko' | 'en' | 'ja' | 'zh-CN' | 'de';

export interface ShareHtmlInput {
  /** 여는 앱(요소의 app) */
  app: ShareApp;
  /** 원본 파일 이름(확장자 포함 — 받는 쪽 「원본 파일 받기」 이름이자 앱이 형식을 고르는 이름) */
  name: string;
  /** 원본 파일 내용 */
  data: Uint8Array | ArrayBuffer | Blob;
  /** 머리 줄과 앱 화면 언어(기본 ko) */
  lang?: ShareLanguage;
  /** 앱이 있는 곳(기본 https://gyutae-kim.github.io/ — 앱을 직접 배포했으면 그 주소) */
  base?: string;
}

/** 원본 파일 크기 한도(이보다 크면 `ShareHtmlError('too-large')`) — 메일·메신저로 보내기 어려운 크기이고, 받는 쪽 브라우저가 한 번에 풀어야 한다 */
export const SHARE_HTML_MAX_BYTES = 200 * 1024 * 1024;

export class ShareHtmlError extends Error {
  constructor(readonly code: 'too-large' | 'empty') {
    super(code);
    this.name = 'ShareHtmlError';
  }
}

type Text = Record<'download' | 'open' | 'loading' | 'note' | 'decompress' | 'load' | 'failed' | 'noscript', string>;

const TEXT: Record<ShareLanguage, Text> = {
  ko: {
    download: '원본 파일 받기',
    open: '{0} 열기',
    loading: '불러오는 중…',
    note: 'OpenCAD로 만든 공유 파일입니다. 모형은 이 파일 안에 들어 있고, 보기 화면은 {0}에서 OpenCAD 앱을 불러와 이 브라우저 안에서 엽니다(파일은 서버로 보내지 않습니다).',
    decompress: '이 브라우저는 공유 파일을 풀지 못합니다. 최신 Chrome·Edge·Safari·Firefox로 여십시오.',
    load: 'OpenCAD 앱을 불러오지 못했습니다. 인터넷 연결을 확인하십시오. 원본 파일은 「원본 파일 받기」로 받을 수 있습니다.',
    failed: '파일을 열지 못했습니다({0}). 원본 파일은 「원본 파일 받기」로 받을 수 있습니다.',
    noscript: '이 공유 파일은 JavaScript가 필요합니다.',
  },
  en: {
    download: 'Download original file',
    open: 'Open {0}',
    loading: 'Loading…',
    note: 'A share file made with OpenCAD. The model is stored inside this file; the viewer loads the OpenCAD app from {0} and opens the model in this browser (the file is not uploaded).',
    decompress: 'This browser cannot unpack the share file. Open it in a current Chrome, Edge, Safari or Firefox.',
    load: 'Could not load the OpenCAD app. Check your internet connection. You can still get the original file with "Download original file".',
    failed: 'Could not open the file ({0}). You can still get the original file with "Download original file".',
    noscript: 'This share file needs JavaScript.',
  },
  ja: {
    download: '元のファイルをダウンロード',
    open: '{0}を開く',
    loading: '読み込み中…',
    note: 'OpenCAD で作成した共有ファイルです。モデルはこのファイルの中にあり、表示画面は {0} から OpenCAD アプリを読み込んでこのブラウザ内で開きます(ファイルはサーバーに送信されません)。',
    decompress: 'このブラウザでは共有ファイルを展開できません。最新の Chrome・Edge・Safari・Firefox で開いてください。',
    load: 'OpenCAD アプリを読み込めませんでした。インターネット接続を確認してください。元のファイルは「元のファイルをダウンロード」で入手できます。',
    failed: 'ファイルを開けませんでした({0})。元のファイルは「元のファイルをダウンロード」で入手できます。',
    noscript: 'この共有ファイルには JavaScript が必要です。',
  },
  'zh-CN': {
    download: '下载原始文件',
    open: '打开{0}',
    loading: '正在加载…',
    note: '这是用 OpenCAD 制作的分享文件。模型保存在此文件中，查看界面从 {0} 加载 OpenCAD 应用，并在此浏览器中打开(文件不会上传到服务器)。',
    decompress: '此浏览器无法解压分享文件。请使用最新版 Chrome、Edge、Safari 或 Firefox 打开。',
    load: '无法加载 OpenCAD 应用。请检查网络连接。仍可通过“下载原始文件”获取原始文件。',
    failed: '无法打开文件({0})。仍可通过“下载原始文件”获取原始文件。',
    noscript: '此分享文件需要 JavaScript。',
  },
  de: {
    download: 'Originaldatei herunterladen',
    open: '{0} öffnen',
    loading: 'Wird geladen …',
    note: 'Mit OpenCAD erstellte Freigabedatei. Das Modell steckt in dieser Datei; die Ansicht lädt die OpenCAD-App von {0} und öffnet das Modell in diesem Browser (die Datei wird nicht hochgeladen).',
    decompress: 'Dieser Browser kann die Freigabedatei nicht entpacken. Öffnen Sie sie in einem aktuellen Chrome, Edge, Safari oder Firefox.',
    load: 'Die OpenCAD-App konnte nicht geladen werden. Prüfen Sie die Internetverbindung. Die Originaldatei erhalten Sie weiterhin über „Originaldatei herunterladen“.',
    failed: 'Die Datei konnte nicht geöffnet werden ({0}). Die Originaldatei erhalten Sie weiterhin über „Originaldatei herunterladen“.',
    noscript: 'Diese Freigabedatei benötigt JavaScript.',
  },
};

/** 앱 이름(머리 줄 「… 열기」·제목). ko·en은 요소의 iframe 이름과 같다 */
const APP_NAME: Record<ShareApp, Record<ShareLanguage, string>> = {
  dwgdxf: { ko: APPS.dwgdxf.label!.ko!, en: APPS.dwgdxf.label!.en!, ja: 'OpenCAD DWG/DXF CAD', 'zh-CN': 'OpenCAD DWG/DXF CAD', de: 'OpenCAD DWG/DXF-CAD' },
  step: { ko: APPS.step.label!.ko!, en: APPS.step.label!.en!, ja: 'OpenCAD STEPビューア', 'zh-CN': 'OpenCAD STEP 查看器', de: 'OpenCAD STEP-Viewer' },
  skp: { ko: APPS.skp.label!.ko!, en: APPS.skp.label!.en!, ja: 'OpenCAD SKPビューア', 'zh-CN': 'OpenCAD SKP 查看器', de: 'OpenCAD SKP-Viewer' },
  nc: { ko: APPS.nc.label!.ko!, en: APPS.nc.label!.en!, ja: 'OpenCAD NCビューア', 'zh-CN': 'OpenCAD NC 查看器', de: 'OpenCAD NC-Viewer' },
  ifc: { ko: APPS.ifc.label!.ko!, en: APPS.ifc.label!.en!, ja: 'OpenCAD IFCビューア', 'zh-CN': 'OpenCAD IFC 查看器', de: 'OpenCAD IFC-Viewer' },
};

const fill = (text: string, value: string): string => text.replace('{0}', value);

/** HTML 글·속성 값 이스케이프 */
function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** 인라인 <script> 안에 넣을 JS: `</script`를 `<\/script`로(JS에서는 같은 글이고 HTML은 거기서 스크립트를 닫지 않는다) */
function scriptSafe(source: string): string {
  return source.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
}

/** 공유 파일 이름: 원본 이름 + .html(경로 글자는 뺀다). 빈 이름은 opencad-share.html */
export function shareHtmlName(name: string): string {
  const base = name.replace(/^.*[\\/]/, '').replace(/[\u0000-\u001f<>:"|?*]/g, '').trim();
  return `${base || 'opencad-share'}.html`;
}

async function toBytes(data: ShareHtmlInput['data']): Promise<Uint8Array> {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new Uint8Array(await data.arrayBuffer());
}

/** base64(3바이트 배수 조각마다 btoa — 큰 파일도 이진 글 하나를 통째로 만들지 않는다) */
export function toBase64(bytes: Uint8Array): string {
  const parts: string[] = [];
  const step = 3 * 0x4000;
  for (let i = 0; i < bytes.length; i += step) {
    const chunk = bytes.subarray(i, i + step);
    let binary = '';
    for (let j = 0; j < chunk.length; j += 0x2000) binary += String.fromCharCode(...chunk.subarray(j, j + 0x2000));
    parts.push(btoa(binary));
  }
  return parts.join('');
}

async function gzip(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream !== 'function') return null;
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export interface ShareHtmlPayload {
  /** base64로 적은 파일(인코딩 뒤) */
  payload: string;
  /** gzip이면 받는 쪽이 DecompressionStream으로 푼다 */
  encoding: 'gzip' | 'identity';
  /** 원본 크기(바이트) */
  size: number;
}

/**
 * 공유용 HTML 글(순수 함수 — 시험·서버 쪽에서 쓴다). 보통은 `shareHtml()`을 쓴다.
 */
export function shareHtmlText(input: Omit<ShareHtmlInput, 'data'> & ShareHtmlPayload): string {
  const lang: ShareLanguage = input.lang && input.lang in TEXT ? input.lang : 'ko';
  const t = TEXT[lang];
  const appName = APP_NAME[input.app][lang];
  const base = input.base || DEFAULT_BASE;
  const link = new URL(appUrl(input.app, { base, lang }, undefined, base));
  link.searchParams.set('utm_source', 'opencad_share');
  link.searchParams.set('utm_medium', 'html');
  const host = new URL(base).host;
  const baseAttr = input.base && input.base !== DEFAULT_BASE ? ` base="${esc(input.base)}"` : '';
  const messages = JSON.stringify({ decompress: t.decompress, load: t.load, failed: t.failed });
  const decoder = `const T = ${messages};
const box = document.getElementById('opencad-file');
const status = document.getElementById('opencad-status');
const viewer = document.querySelector('opencad-viewer');
const download = document.getElementById('opencad-download');
const say = (text) => { status.textContent = text; status.hidden = false; };
function bytes(text) {
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(text);
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
let file;
try {
  let blob = new Blob([bytes(box.textContent.trim())]);
  if (box.dataset.encoding === 'gzip') {
    if (typeof DecompressionStream !== 'function') throw new Error('decompress');
    blob = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
  }
  file = new File([blob], box.dataset.name, { type: 'application/octet-stream' });
  download.href = URL.createObjectURL(file);
  download.hidden = false;
} catch (error) {
  say(error && error.message === 'decompress' ? T.decompress : T.failed.replace('{0}', String((error && error.message) || error)));
}
if (file) {
  const open = () => viewer.open(file).then(() => { status.hidden = true; });
  await customElements.whenDefined('opencad-viewer');
  open().catch((error) => {
    const code = (error && error.message) || String(error);
    if (code === 'timeout') {
      say(T.load);
      viewer.addEventListener('opencad-ready', () => open().catch((again) => say(T.failed.replace('{0}', (again && again.message) || String(again)))), { once: true });
    } else say(T.failed.replace('{0}', code));
  });
}`;
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="generator" content="OpenCAD share">
<title>${esc(input.name)} — ${esc(appName)}</title>
<style>html,body{margin:0;height:100%}body{display:flex;flex-direction:column;font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;background:Canvas;color:CanvasText}header{display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center;padding:8px 12px;border-bottom:1px solid #8886}header b{overflow-wrap:anywhere}a{color:LinkText}#opencad-status{margin:0;padding:8px 12px}opencad-viewer{flex:1 1 auto;height:auto;min-height:240px;border:0;border-radius:0}footer{padding:6px 12px;font-size:12px;opacity:.8;border-top:1px solid #8886}</style>
</head>
<body>
<header><b>${esc(input.name)}</b><a id="opencad-download" download="${esc(input.name)}" hidden>${esc(t.download)}</a><a href="${esc(link.href)}" target="_blank" rel="noopener">${esc(fill(t.open, appName))}</a></header>
<p id="opencad-status" role="status">${esc(t.loading)}</p>
<noscript><p>${esc(t.noscript)}</p></noscript>
<opencad-viewer app="${input.app}" lang="${lang}"${baseAttr}></opencad-viewer>
<footer>${esc(fill(t.note, host))}</footer>
<script type="text/plain" id="opencad-file" data-name="${esc(input.name)}" data-encoding="${input.encoding}" data-size="${input.size}">${input.payload}</script>
<script type="module">${scriptSafe(EMBED_SOURCE)}</script>
<script type="module">${scriptSafe(decoder)}</script>
</body>
</html>
`;
}

/**
 * 공유용 HTML(Blob, text/html). 앱의 「공유용 HTML로 저장」이 이것을 `shareHtmlName(name)`으로 내려받게 한다.
 * 빈 파일은 `ShareHtmlError('empty')`, 한도(`SHARE_HTML_MAX_BYTES`)보다 크면 `ShareHtmlError('too-large')`.
 */
export async function shareHtml(input: ShareHtmlInput): Promise<Blob> {
  // 크기는 읽기 전에 본다(한도를 넘는 Blob을 메모리에 올리지 않게)
  const size = input.data instanceof Blob ? input.data.size : input.data.byteLength;
  if (size === 0) throw new ShareHtmlError('empty');
  if (size > SHARE_HTML_MAX_BYTES) throw new ShareHtmlError('too-large');
  const bytes = await toBytes(input.data);
  const packed = await gzip(bytes);
  const smaller = packed && packed.byteLength < bytes.byteLength ? packed : null;
  const html = shareHtmlText({
    app: input.app,
    name: input.name,
    lang: input.lang,
    base: input.base,
    payload: toBase64(smaller ?? bytes),
    encoding: smaller ? 'gzip' : 'identity',
    size: bytes.byteLength,
  });
  return new Blob([html], { type: 'text/html;charset=utf-8' });
}

# OpenCAD 사이트 도구

English: [Embed OpenCAD in your web page](docs/EMBED.en.md)

**데모 (Demo)**: [https://gyutae-kim.github.io/opencad-site-kit/](https://gyutae-kim.github.io/opencad-site-kit/) — 이 저장소의 `<opencad-viewer>`를 안내대로 넣은 페이지입니다. 예제 앱, 화면 언어, 내 파일 열기를 바로 써 볼 수 있습니다.

OpenCAD 앱(STEP·SKP·NC·DWG·DXF)이 함께 쓰는 사이트 계층 도구입니다. 다섯 언어 페이지, 검색·공유 정보와 사이트맵, 내용 수정일,
홈 화면 앱 정보와 오프라인 서비스 워커, 방문 통계, 모바일 성능 측정, 다른 사이트에 앱을 넣는 임베드를 한곳에 모았습니다.
사이트마다 다른 값(통계 ID·호스트·앱 경로·언어 주소 규칙)은 코드에 두지 않고 설정으로 받습니다 — OpenCAD의 값은 `presets/opencad.mjs` 한 파일에 있습니다.
예전에는 같은 파일을 앱 저장소마다 복사해 써서, 공용 번역기 고침을 저장소마다 따로 옮겨야 했고 DWG만 갈래가 달라져 있었습니다.

함께 쓰는 저장소: [opencad-step](https://github.com/GyuTae-Kim/opencad-step) · [opencad-skp](https://github.com/GyuTae-Kim/opencad-skp) ·
[opencad-nc](https://github.com/GyuTae-Kim/opencad-nc) · [opencad-dwgdxf](https://github.com/GyuTae-Kim/opencad-dwgdxf) · [opencad-ifc](https://github.com/GyuTae-Kim/opencad-ifc)

## 내 웹사이트에 OpenCAD 설치하기

내 블로그·포트폴리오·제품 소개 페이지에 OpenCAD 앱(DWG·DXF 2D 캐드, STEP·SketchUp·NC 3D 뷰어)을 넣는 방법입니다.
서버·계정·빌드 도구 없이 스크립트 한 줄과 `<opencad-viewer>` 요소 하나면 됩니다. 이 저장소와 앱 저장소는 모두 공개돼 있고 MIT입니다.
IFC(BIM) 뷰어는 iframe(4번)으로 바로 넣을 수 있고, 요소의 `app="ifc"`와 `.ifc`·`.ifczip` 자동 선택은 0.5.0 요소 스크립트부터 됩니다.

| 내 사이트 | 방법 |
|---|---|
| HTML을 직접 넣을 수 있는 곳(정적 사이트, 블로그 테마, CMS의 HTML 블록) | [1. 스크립트 한 줄(CDN)](#1-스크립트-한-줄cdn) |
| 바깥 CDN을 쓰지 않는 사이트 | [2. 파일 하나를 내 사이트에 두기](#2-파일-하나를-내-사이트에-두기) |
| 번들러를 쓰는 웹앱(Vite·webpack·Next.js 등) | [3. npm으로 받기](#3-npm으로-받기) |
| 스크립트를 넣을 수 없는 곳 | [4. iframe만 넣기](#4-iframe만-넣기) |
| 앱까지 내 서버에서 내보내고 싶을 때 | [5. 앱을 직접 배포하기](#5-앱을-직접-배포하기) |

### 1. 스크립트 한 줄(CDN)

```html
<script type="module"
  src="https://cdn.jsdelivr.net/gh/GyuTae-Kim/opencad-site-kit@v0.3.3/embed/opencad-embed.js"
  integrity="sha384-iBez8mFLUyLflKQtwit6NVxPjwZK20PQTLuFw1NtYVAR5Q0GPShB9E6jPCoce9pM"
  crossorigin="anonymous"></script>

<opencad-viewer src="/files/bracket.step" lang="en" style="height: 520px"></opencad-viewer>
```

- 요소는 `src`의 확장자로 앱을 고릅니다: `.dwg`·`.dxf`는 DWG/DXF 캐드, `.step`·`.stp`는 STEP 뷰어, `.skp`는 SKP 뷰어, `.nc`·`.gcode` 등은 NC 뷰어입니다
- `src` 파일은 내 페이지가 직접 받아 앱에 넘깁니다. 그래서 내 사이트에 있는 파일이거나 CORS를 허용한 주소여야 합니다
- 주소에 `@v0.3.3`처럼 태그를 붙여 판을 고정합니다. 태그는 옮기지 않으므로 같은 주소는 늘 같은 파일이고, `integrity` 값도 그대로 맞습니다.
  파일이 한 바이트라도 다르면 브라우저가 실행하지 않습니다. 새 판으로 올릴 때는 주소와 `integrity`를 함께 바꿉니다:
  `curl -sL <스크립트 주소> | openssl dgst -sha384 -binary | openssl base64 -A`
- 크기는 CSS로 정합니다(기본 높이 480px, 너비는 부모에 맞춤). 화면 언어는 `lang`(`ko`·`en`·`ja`·`zh-CN`·`de`)으로 고릅니다

방문자가 자기 파일을 열게 하려면 `src` 없이 `app`을 주고, 파일을 고르면 `open()`을 부릅니다.

```html
<input type="file" id="pick" accept=".dwg,.dxf">
<opencad-viewer id="viewer" app="dwgdxf"></opencad-viewer>
<script type="module">
  const viewer = document.getElementById('viewer');
  document.getElementById('pick').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try { await viewer.open(file); }                         // 앱이 열기를 마치면 풀린다
    catch (error) { console.warn('열지 못함', error.message); }  // unsupported · too-large · timeout …
  });
</script>
```

속성·함수·이벤트와 오류 코드는 [docs/EMBED.md](docs/EMBED.md)에 있습니다.

### 2. 파일 하나를 내 사이트에 두기

요소 스크립트는 의존 없는 파일 하나입니다(12.6 KB, gzip 4.8 KB). 받아서 내 사이트에 올리고 그 주소로 불러옵니다.

```bash
curl -L -o opencad-embed.js https://cdn.jsdelivr.net/gh/GyuTae-Kim/opencad-site-kit@v0.3.3/embed/opencad-embed.js
```

```html
<script type="module" src="/js/opencad-embed.js"></script>
```

MIT 조건대로 이 저장소의 저작권·허가 문구([LICENSE](LICENSE))를 함께 둡니다. 앱은 그대로 `https://gyutae-kim.github.io/`의 것을 띄웁니다.

### 3. npm으로 받기

npm 레지스트리에서 받습니다(0.3.3부터).

```bash
npm install opencad-site-kit
```

GitHub 태그로 받을 수도 있습니다(설치하는 컴퓨터에 git이 있어야 합니다): `npm install "opencad-site-kit@github:GyuTae-Kim/opencad-site-kit#v0.3.3"`

```js
import 'opencad-site-kit/embed';   // <opencad-viewer>를 등록한다. 번들에는 이 파일 하나만 들어간다
```

- 패키지는 런타임 의존이 없고 설치 때 빌드하지 않습니다. `jsdom`·`vite`는 선택 의존이라 함께 깔리지 않습니다
- 형 선언이 들어 있어 TypeScript에서 `document.querySelector('opencad-viewer')`가 `OpenCadViewer`로 잡힙니다.
  `addEventListener('opencad-done', (event) => event.detail.id)`처럼 이벤트의 `detail` 형도 형 변환 없이 잡힙니다(요소·`document`·`window` 모두)
- 서버에서 페이지를 그리는 프레임워크(SSR)에서 가져와도 오류가 나지 않습니다. 브라우저가 아니면 요소를 등록하지 않고, 요소는 브라우저에서 그려집니다
- 이벤트는 요소에 `addEventListener('opencad-done', …)`로 겁니다. React·Vue·Next.js 예는 [안내 문서 "프레임워크에서 쓰기"](docs/EMBED.md#프레임워크에서-쓰기)에 있습니다

### 4. iframe만 넣기

스크립트를 넣을 수 없는 블로그 편집기 등에서는 앱 주소를 iframe으로 띄웁니다. 방문자가 그 안에서 자기 파일을 엽니다.
파일을 넘기거나 열기 결과를 받으려면 1~3을 씁니다.

```html
<iframe src="https://gyutae-kim.github.io/opencad-step/en/" title="OpenCAD STEP viewer"
  allow="fullscreen; clipboard-write" style="width:100%;height:520px;border:0"></iframe>
```

앱 주소는 `https://gyutae-kim.github.io/` 뒤에 `opencad-dwgdxf/` · `opencad-step/` · `opencad-skp/` · `opencad-nc/` · `opencad-ifc/`, 언어를 바꾸려면 그 뒤에 `en/` · `ja/` · `zh-CN/` · `de/`를 붙입니다(한국어는 붙이지 않음).

### 5. 앱을 직접 배포하기

쓸 앱 저장소를 fork해 내 GitHub Pages 등에 올리고 요소에 `base="https://me.github.io/"`를 줍니다.
저장소 이름을 바꿨을 때와 통계·언어 주소 설정을 바꾸는 법은 [docs/EMBED.md "앱을 직접 배포해 쓰기"](docs/EMBED.md#앱을-직접-배포해-쓰기)에 있습니다.

### 알아 둘 것

- **파일**: 내 페이지가 파일을 읽어 `postMessage`로 iframe 안의 앱에 넘기고, 앱은 브라우저 안에서만 엽니다. 앱은 다른 서버를 부르지 않습니다
- **통계**: iframe 안의 앱은 방문 통계를 켜지 않고 동의 상자·서비스 워커(오프라인·새 판 알림)도 쓰지 않습니다. 내 사이트 방문이 OpenCAD 통계에 섞이지 않습니다
- **느린 기기**: 앱이 30초 안에 준비되지 않으면 `opencad-error`(`timeout`)가 옵니다. 앱은 그 뒤에도 계속 불러오고, 준비되면 `opencad-ready`가 옵니다.
  `src`로 준 파일은 그때 다시 받아 열고, `open()`으로 넘긴 파일은 `opencad-ready`를 받은 뒤 다시 넘깁니다
- **브라우저**: 요소 스크립트는 Chrome·Edge 84, Firefox 90, Safari 15 이후에서 돕니다. 앱마다 더 필요한 기능(WebGL 등)은 각 앱 README에 있습니다
- **CSP를 쓰는 사이트**: `script-src`에 `https://cdn.jsdelivr.net`, `frame-src`에 `https://gyutae-kim.github.io`를 더합니다. 증상별 확인은 [안내 문서 "문제 해결"](docs/EMBED.md#문제-해결)에 있습니다
- **CDN을 쓰지 않을 때**: jsDelivr를 쓰지 않으면 2번처럼 파일을 내 사이트에 둡니다. 앱 iframe은 `gyutae-kim.github.io`(또는 `base`)에서 뜹니다

2026-11-19~20에 다른 출처 페이지(localhost)에서 위 1번 코드로 확인한 것(v0.2.0~v0.3.2):

- jsDelivr의 태그 주소 파일이 그 태그와 바이트까지 같고, CORS를 허용하며(`access-control-allow-origin: *`) 1년 동안 바뀌지 않는 파일로 캐시합니다
- `integrity` 값이 맞으면 요소가 등록되고, 값이 다르면 브라우저가 스크립트를 막습니다
- 네 앱 페이지는 다른 사이트가 iframe에 넣는 것을 막는 헤더(`X-Frame-Options`, CSP `frame-ancestors`)를 보내지 않습니다
- 배포된 네 앱 모두 파일 열기를 마쳤습니다(`opencad-done`): DXF(일본어 화면)·NC(독일어 화면)·SKP는 `src`로, STEP은 방문자가 고른 파일처럼 `open()`으로 넘겼습니다
- `loading="lazy"`(0.3.0)는 화면 밖 뷰어가 앱을 불러오지 않고, 스크롤해 다가간 뷰어만 앱을 띄워 열기를 마칩니다
- 인라인 스타일과 스크립트를 막은 CSP 페이지(`style-src 'self'`)에서 0.3.1은 뷰어가 300×150으로 줄었고, 0.3.2는 위반 없이 제 크기(높이 480px)로 열기를 마칩니다. `frame-src`가 빠지면 30초 뒤 `timeout`입니다
- npm으로 받은 패키지에서 `opencad-site-kit/embed`가 이 파일 하나로 풀리고, Node(서버)에서 가져와도 오류가 없습니다

## 들어 있는 것

| 가져오는 경로 | 내용 |
|---|---|
| `opencad-site-kit/i18n/core` | 공용 번역기: 다섯 언어, 사전 등록, `translate`(틀 `{0}`의 값은 그대로 — `uiParameters`면 화면 글 값도 옮김), 줄바꿈·` · `로 이은 글은 조각마다, 언어 주소(`currentLanguage`·`languageUrl`), 언어별 사이트 정보. 앱은 `configureI18n({ metadata, routes, untranslated })`로 사이트 정보와 언어 주소 규칙을 넘깁니다 |
| `opencad-site-kit/i18n/localization-plugin` | Vite 플러그인 `siteLocalization(site)`: 빌드한 `index.html`을 `<언어>/index.html`로 옮기고(글·속성·링크·언어 고르기 줄·`<base href="../">`), 개발 서버는 주소의 언어로. 도구 쪽은 `<쪽>/<언어>/index.html` |
| `opencad-site-kit/i18n/check-i18n` | 빌드 뒤 확인: 사전 열쇠·`{0}` 자리, 언어 페이지·언어 대안, 홈 화면 앱 정보(시작 주소·id·범위·공유 받기·아이콘), 서비스 워커가 페이지를 담는지(도구 쪽도) |
| `opencad-site-kit/i18n/language-menu` | 언어 고르기 메뉴(브라우저, TypeScript) |
| `opencad-site-kit/seo/site-metadata` | `defineSite({ metadata, history, manifest, routes, pages })`: 앱 하나의 사이트 설정. 검색·공유 태그와 구조화 자료, 사이트맵, 언어별 앱 정보, 앱 안 도구 쪽([도구 쪽](#도구-쪽)) |
| `opencad-site-kit/seo/pages` | 도구 쪽 설정 다듬기 `resolvePages`(브라우저에서도 — 도구 쪽 화면이 언어를 바꿀 때 그 쪽 사이트 정보를 옮긴다) |
| `opencad-site-kit/seo/site-plugin` | Vite 플러그인 `siteMetadata(site)`: `<!-- site-metadata -->` 자리에 검색 정보, `sitemap.xml`·`.nojekyll`·언어별 `manifest.webmanifest`, 개발 서버에서도 같은 것. 빌드 입력 도우미 `siteInputs(site)` |
| `opencad-site-kit/seo/content-dates`, `app-fingerprint`, `check-seo`, `update-content-dates`, `seo-test` | 내용 수정일: 앱 내용 지문(첫 쪽 내용 + 스크립트·스타일)과 도구 쪽마다의 지문, 바뀌었을 때만 날짜 올리기, 빌드 뒤 검색 정보 확인 |
| `opencad-site-kit/seo/compare-dist` | 두 빌드 결과 견주기(자산 이름의 내용 지문은 맞춘 뒤) — 이 도구를 적용하기 전·후 확인용 |
| `opencad-site-kit/pwa/manifest` | 언어별 앱 정보(`localizeManifest` — 이름·설명을 옮기고 시작 주소는 그 언어 페이지, 범위·아이콘은 앱 뿌리, `id`는 두지 않음) |
| `opencad-site-kit/pwa/sw-plugin` | Vite 플러그인 `serviceWorker(options)`: 빌드 끝에 `dist/sw.js`. 미리 담을 목록과 판 이름(내용 지문)을 정하고 워커 본문은 앱이 줍니다(`templateSource(파일)` 또는 함수) |
| `opencad-site-kit/pwa/client` | 서비스 워커 등록과 새 판 알림, 데스크톱 파일 열기(launchQueue), 공유 받기 주소 인자(브라우저, TypeScript) |
| `opencad-site-kit/analytics` | 방문 통계(GA4, 고르기 전에는 아무것도 보내지 않음, iframe 안에서는 꺼짐). `initAnalytics(설정, 앱 이름)` — 측정 ID·호스트·공개 경로·제목을 설정으로 받습니다(브라우저, TypeScript) |
| `opencad-site-kit/ads` | 시작 화면 광고(Google AdSense): `adSlot()`이 돌려준 자리를 시작 화면 끝에 넣습니다. 맞춤 광고 없이, 파일을 열기 전까지, 「수집 안 함」이면 끔 — [광고](#광고)(브라우저, TypeScript) |
| `opencad-site-kit/presets/opencad` | OpenCAD 사이트의 값: `OPENCAD_ANALYTICS`(통계·광고), `OPENCAD_SITE`(언어 주소 규칙·번역 제외 이름). 다른 사이트는 이 파일을 본보기로 자기 값을 만듭니다 |
| `opencad-site-kit/analytics/config` | `OPENCAD_ANALYTICS` 다시 내보내기(예전 `GA4_MEASUREMENT_ID`도 남김) |
| `opencad-site-kit/embed/app` | 앱 쪽 임베드: `acceptEmbeddedFiles(open, { accept })` — iframe에 넣은 앱이 부모 페이지가 넘긴 파일을 연다(브라우저, TypeScript) |
| `opencad-site-kit/embed` | 호스트 쪽 임베드: `<opencad-viewer>` 요소(의존 없는 한 파일 `embed/opencad-embed.js`) — [docs/EMBED.md](docs/EMBED.md) |
| `opencad-site-kit/open-url` | 시작 주소 `?open=<파일 주소>` 규칙: 같은 사이트와 다른 사이트의 https 공개 파일(받기 전 확인), GitHub 파일 쪽 주소 바꾸기, 받기 설정·넘겨진 끝 주소 검사, 공유 링크 — [파일 주소로 열기](#파일-주소로-열기)(브라우저, TypeScript) |
| `opencad-site-kit/share-html` | 공유용 HTML 한 파일: 모형 파일과 `<opencad-viewer>` 요소를 품어, 받는 사람이 아무 브라우저에서 열면 OpenCAD 앱으로 보입니다 — [공유용 HTML](#공유용-html)(브라우저, TypeScript) |
| `opencad-site-kit/wechat` | 위챗 안 브라우저 알림: 위챗(MicroMessenger)에서만 「저장·내보내기는 브라우저에서 열어야 한다」는 띠와 안내 쪽 링크 — [위챗 안 브라우저](#위챗-안-브라우저)(브라우저, TypeScript) |
| `opencad-site-kit/perf/*` | 모바일 성능 비교(압축해서 주는 미리 보기 서버, Lighthouse 결과 가운데값 표, 앱 예산 파일과 견주는 성능 예산 검사) |
| `opencad-site` 명령 | 앱 npm 스크립트가 부르는 명령(아래) |

서비스 워커 본문(최근 문서 저장소 꼴·공유 받기 흐름)은 앱마다 달라 이 도구에 넣지 않았습니다. 앱 화면 쪽(최근 문서·테마·단축키 등)도 아직 앱에 있습니다.

## 앱에서 쓰기

OpenCAD 앱은 GitHub 태그로 고정해 씁니다(npm 레지스트리의 같은 판도 됩니다). 빌드 때만 쓰므로 `devDependencies`에 둡니다(`npm install -D "opencad-site-kit@github:GyuTae-Kim/opencad-site-kit#<태그>"`).
아래 예는 OpenCAD 앱의 것입니다. 다른 사이트는 [다른 사이트에서 쓰기](#다른-사이트에서-쓰기)를 봅니다. 브라우저 모듈은 TypeScript 원본 그대로 내보내므로 Vite 같은 번들러와 `moduleResolution: "bundler"`가 필요합니다.
빌드 도구(`.mjs`)는 Node 22와 Vite 7에서 돌고, 형 선언(`.d.mts`)이 함께 있습니다. `jsdom`·`vite`는 앱이 이미 가진 것을 씁니다.

```json
"devDependencies": {
  "opencad-site-kit": "github:GyuTae-Kim/opencad-site-kit#v0.3.3"
},
"scripts": {
  "build": "tsc --noEmit && vite build && npm run check:seo && npm run check:i18n",
  "check:seo": "opencad-site check-seo",
  "test:seo": "opencad-site test-seo",
  "update:content-dates": "vite build && opencad-site update-content-dates",
  "check:i18n": "opencad-site check-i18n"
}
```

공용 번역기에 앱의 사이트 정보와 언어 주소 규칙을 넘기는 `site/i18n-core.mjs`(사전은 지금처럼 `site/i18n.mjs`가 넣습니다):

```js
import metadata from './metadata.json' with { type: 'json' };
import { configureI18n } from 'opencad-site-kit/i18n/core';
import { OPENCAD_SITE } from 'opencad-site-kit/presets/opencad';
configureI18n({ metadata, ...OPENCAD_SITE });
export * from 'opencad-site-kit/i18n/core';
```

빌드의 `defineSite`도 번역기를 설정하지만, `routes`를 주지 않으면 이 파일이 같은 사이트 정보로 준 규칙을 그대로 씁니다.

사이트 설정 `tools/site.mjs`(vite.config.ts와 시험이 같이 씁니다)와 `vite.config.ts`:

```js
// tools/site.mjs
import metadata from '../site/metadata.json' with { type: 'json' };
import history from '../site/content-history.json' with { type: 'json' };
import '../site/i18n.mjs';
import { defineSite } from 'opencad-site-kit/seo/site-metadata';
import { templateSource } from 'opencad-site-kit/pwa/sw-plugin';
export const site = defineSite({ metadata, history, manifest: { source: new URL('../public/manifest.webmanifest', import.meta.url) } });
export const offline = { source: templateSource(new URL('./sw-template.js', import.meta.url)) };
```

```ts
// vite.config.ts
import { siteLocalization } from 'opencad-site-kit/i18n/localization-plugin';
import { siteMetadata } from 'opencad-site-kit/seo/site-plugin';
import { serviceWorker } from 'opencad-site-kit/pwa/sw-plugin';
import { offline, site } from './tools/site.mjs';
export default defineConfig({ base: './', plugins: [siteLocalization(site), siteMetadata(site), serviceWorker(offline)] });
```

`defineSite`의 `manifest`:

- `source`: 한국어 원본 앱 정보 파일
- `extend(manifest)`: 원본에 더할 것(예: 여는 확장자로 만든 `share_target`·`file_handlers`)
- `emitDefault`: 한국어 `manifest.webmanifest`도 빌드가 씁니다(원본이 `public/` 밖일 때). 아니면 `public/`이 그대로 복사합니다
- `links`: `'html'`(기본 — `index.html`에 적은 앱 정보 링크·홈 화면 이름을 언어 페이지마다 바꿈) 또는 `'metadata'`(검색 정보 자리에 언어별로 넣음)

`serviceWorker`의 선택:

- `source(values)`: 워커 원본. `values`는 `{ version, staticVersion, precache, assets, files }`. `templateSource(파일)`은
  `'__VERSION__'`·`'__STATIC__'`(JSON 문자열)와 `__PRECACHE__`(미리 담을 주소)·`__ASSETS__`(assets의 스크립트·스타일 전부)를 채웁니다
- `precache(path, { lazy })`: 처음 설치 때 담을 파일인지(기본: 소스 맵·`sw.js`·사이트맵·`robots.txt`·`.nojekyll`·공유 그림만 뺌)
- `lazy`: 쓸 때만 받는 덩어리를 가리는 규칙(`lazyFiles`), `staticDirs`: 따로 판을 매기고 처음에 담지 않는 큰 정적 폴더
- `sortUrls`, `version`(`{ length, key: 'file' | 'url', separator, terminator }`): 앱이 예전에 쓰던 목록 차례·판 이름을 그대로 두는 설정.
  새 앱은 기본값(앞 16자리, 파일 경로, 이름과 내용 사이·뒤에 `\0`)을 씁니다

이 설정의 형은 `ServiceWorkerOptions`이고, 시험에서는 같은 설정을 `serviceWorkerValues(listFiles(dist), read, offline)`에 그대로 넘겨
미리 담을 목록·판 이름을 봅니다(`source`는 쓰지 않고 규칙 꼴 `lazy`는 빈 모음 — 모음을 주려면 `{ ...offline, lazy: new Set([...]) }`).

브라우저 쪽은 패키지 경로로 가져옵니다.

```ts
import { createLanguageMenu } from 'opencad-site-kit/i18n/language-menu';
import { initAnalytics, beginOpen, trackExport } from 'opencad-site-kit/analytics';
import { OPENCAD_ANALYTICS } from 'opencad-site-kit/presets/opencad';
import { adSlot } from 'opencad-site-kit/ads';
import { canUseServiceWorker, consumeLaunchFiles, registerServiceWorker, whenVisible, type SwContainer } from 'opencad-site-kit/pwa/client';
import { acceptEmbeddedFiles } from 'opencad-site-kit/embed/app';

initAnalytics(OPENCAD_ANALYTICS, 'step');
// 시작 화면 끝(소개·안내 글 뒤)에 광고 자리 — 보일 수 없으면 숨은 채로 있다(아래 "광고")
startScreen.append(adSlot());
if (import.meta.env.PROD && canUseServiceWorker(location, navigator))
  void registerServiceWorker(navigator.serviceWorker as unknown as SwContainer, new URL('sw.js', document.baseURI), (apply) => offerUpdate(apply), undefined, { onVisible: whenVisible });
consumeLaunchFiles((files) => openFiles(files));
// 다른 사이트에 넣었을 때(iframe) 부모 페이지가 넘기는 파일 — 열기를 마치면 풀리는 Promise를 돌려주면 부모가 끝을 안다
acceptEmbeddedFiles((files) => openFiles(files, { remember: false }), { accept: ['.step', '.stp', '.p21', '.stpz'] });
```

iframe 안에서는 `initAnalytics`가 아무것도 하지 않고 `canUseServiceWorker`가 false입니다(남의 페이지 안에서 동의 상자·새 판 알림을 띄우지 않고,
그 사이트 방문을 OpenCAD 통계에 섞지 않습니다). `acceptEmbeddedFiles`는 `<html data-embedded>`를 달아 앱이 넣은 화면에서만 숨길 것을 CSS로 가릴 수 있게 합니다.

네 앱에 처음 적용하는 순서와 앱마다 바꿀 것은 [docs/ADOPTION.md](docs/ADOPTION.md)에 있습니다.

## 도구 쪽

앱 안에 검색에 따로 잡히는 쪽(예: DWG 앱의 「DWG 버전 변환」)을 둘 때 씁니다. 도구 쪽은 앱 안의 또 다른 뿌리이고, 언어 쪽은 앱 뿌리와 같은 꼴로 그 아래 한 단계에 둡니다.
도구 쪽을 쓰지 않는 앱의 빌드 결과는 그대로입니다(`test/unchanged-output.test.ts`).

| 쪽 | 주소 | 빌드 결과(`dist/`) |
|---|---|---|
| 앱 | `/opencad-dwgdxf/`, `/opencad-dwgdxf/en/`·`ja/`·`zh-CN/`·`de/` | `index.html`, `en/index.html` … |
| 도구 쪽 | `/opencad-dwgdxf/dwg-version-converter/`, `…/dwg-version-converter/en/`·`ja/`·`zh-CN/`·`de/` | `dwg-version-converter/index.html`, `dwg-version-converter/en/index.html` … |

설정은 `defineSite`의 `pages`에 쪽마다 둡니다. 브라우저 코드도 같은 목록을 쓰도록 node 모듈 없는 파일(`site/pages.mjs`)에 두면 좋습니다.

```js
// site/pages.mjs — 도구 쪽 목록(빌드의 tools/site.mjs와 도구 쪽 화면이 같이 쓴다)
import converter from './pages/dwg-version-converter.json' with { type: 'json' };
export const pages = [{ path: 'dwg-version-converter/', name: 'DWG 버전 변환', metadata: converter }];
```

그 쪽의 사이트 정보 `site/pages/dwg-version-converter.json`(준 열쇠만 앱의 `site/metadata.json`을 바꿉니다):

```json
{
  "title": "DWG 버전 변환 | OpenCAD DWG·DXF 캐드",
  "description": "새 버전 AutoCAD로 저장한 도면을 AutoCAD 2000~2018 형식으로 낮춰 저장합니다. 파일은 이 브라우저 안에서만 처리합니다.",
  "image": { "url": "https://gyutae-kim.github.io/opencad-dwgdxf/og-dwg-version-converter.jpg", "type": "image/jpeg", "width": 1200, "height": 630, "alt": "DWG 버전 변환 화면" },
  "application": { "name": "OpenCAD DWG 버전 변환", "applicationCategory": "DesignApplication", "operatingSystem": "Web browser", "isAccessibleForFree": true }
}
```

```js
// tools/site.mjs
import { pages } from '../site/pages.mjs';
export const site = defineSite({ metadata, history, manifest: { source: new URL('../public/manifest.webmanifest', import.meta.url) }, pages });
```

- `path`: 앱 뿌리 기준 폴더(`/`로 끝남). 언어 이름(`en/` 등)은 쓸 수 없습니다
- `metadata`: 그 쪽의 사이트 정보. 준 열쇠만 앱의 것을 바꿉니다(한 단계 — `image`·`application` 같은 묶음은 통째로 바꿈). `url`은 앱 주소 + `path`로 정해지고,
  `breadcrumbs`를 주지 않으면 앱의 이동 경로 끝에 이 쪽(`name`, 없으면 `title`)을 더합니다. 다른 언어 쪽은 앱 사전으로 옮기므로 이 글들도 사전(`site/locales/*.json`)에 넣습니다
- 입구 HTML은 `<path>index.html`로 정해져 있습니다(Vite는 HTML을 원본과 같은 상대 경로에 쓰므로, 다른 파일은 그 쪽 주소에 놓이지 않습니다)

입구 HTML `dwg-version-converter/index.html`은 앱의 `index.html`처럼 `<!-- site-metadata -->` 자리 하나를 두고, 앱 뿌리의 파일은 `../`로 가리킵니다.

```html
<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <!-- site-metadata -->
    <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
    <link rel="manifest" href="../manifest.webmanifest" />
    <link rel="apple-touch-icon" href="../apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-title" content="OpenCAD" />
  </head>
  <body>
    <main><!-- 검색에 잡히는 소개(다섯 언어 쪽에서 앱 사전으로 옮긴다) --></main>
    <script type="module" src="./main.ts"></script>
  </body>
</html>
```

`vite.config.ts`는 바꾸지 않아도 됩니다: 앱이 `build.rollupOptions.input`을 정하지 않았으면 `siteMetadata`가 첫 쪽과 도구 쪽 HTML을 입력으로 넣습니다.
입력을 따로 정하는 앱은 `siteInputs(site)`(`{ index, 'dwg-version-converter' }` — 절대 경로)를 더합니다. 빠지면 빌드가 실패합니다.
HTML 입력이 둘 이상이면 Vite가 함께 쓰는 코드를 나눈 덩어리(`modulepreload-polyfill` 등)로 내므로, 도구 쪽을 처음 더하는 앱은 첫 쪽의 덩어리 구성과 앱 내용 수정일도 한 번 바뀝니다.

```ts
import { siteInputs, siteMetadata } from 'opencad-site-kit/seo/site-plugin';
export default defineConfig({ base: './', plugins: [siteLocalization(site), siteMetadata(site), serviceWorker(offline)],
  build: { rollupOptions: { input: { ...siteInputs(site), other: 'other.html' } } } });   // 입력을 따로 정할 때만
```

명령에는 `--site tools/site.mjs`를 붙여 도구 쪽도 확인·기록하게 합니다(그 모듈이 `site`를 내보내고 node로 가져올 수 있어야 합니다).

```json
"check:seo": "opencad-site check-seo --site tools/site.mjs",
"test:seo": "opencad-site test-seo --site tools/site.mjs",
"update:content-dates": "vite build && opencad-site update-content-dates --site tools/site.mjs",
"check:i18n": "opencad-site check-i18n --site tools/site.mjs"
```

이 도구가 도구 쪽에 하는 일:

| 무엇 | 도구 쪽에서 |
|---|---|
| 검색 정보 | 입구 HTML의 자리에 그 쪽의 제목·설명·대표 주소·공유 그림·구조화 자료(`WebApplication`·`BreadcrumbList`), 다섯 언어 대안과 `x-default`. 사이트맵 링크는 앱의 `sitemap.xml` |
| 언어 쪽 | 빌드 때 `<path><언어>/index.html`(글·링크·언어 고르기 줄은 그 쪽 주소로, `<base href="../">`는 도구 폴더라 입구 HTML의 상대 경로가 그대로 맞음) |
| 사이트맵 | 앱의 다섯 주소 뒤에 쪽마다 다섯 언어 주소와 서로의 언어 대안 |
| 내용 수정일 | `site/content-history.json`의 `pages["dwg-version-converter/"]`(`lastmod`·`fingerprint`). 쪽의 지문은 그 쪽 내용과 그 쪽 HTML이 부르는 스크립트·스타일(입구·`modulepreload`·`stylesheet` — 덩어리 이름에 내용 지문이 있어 부르는 덩어리가 바뀌어도 바뀜). 바뀐 쪽만 날짜가 오릅니다. 앱의 지문은 지금처럼 `assets/`의 스크립트·스타일 전부라, 함께 쓰는 코드가 바뀌면 앱 날짜도 오릅니다. 처음에는 기록이 없어 `dateModified`·`lastmod`를 빼고, `check:seo`가 날짜를 기록하라고 실패합니다 |
| 확인 | `check-seo`·`check-i18n`·`test-seo`가 쪽마다 앱과 같은 것을 봅니다 |
| 개발 서버 | `/dwg-version-converter/`, `/dwg-version-converter/en/`(`index.html`도)를 그 언어의 도구 쪽으로 줍니다. 번역기의 `languageUrl`도 개발 서버(`localhost`)에서 이 앱의 도구 쪽(`/dwg-version-converter/`)을 압니다 |
| 오프라인 | 기본 `precache`는 dist의 모든 쪽을 담습니다. 앱이 `precache`를 따로 정했으면 `<path>index.html`과 `<path><언어>/index.html`도 담게 고칩니다(`check-i18n`이 빠진 쪽을 알립니다) |
| 앱 정보 | 앱의 것을 그대로 씁니다(언어 쪽은 그 언어의 앱 정보 — 홈 화면에 추가하면 앱의 그 언어 쪽이 열림) |

브라우저 쪽:

- 번역기: 빌드의 `defineSite`는 도구 쪽 뿌리를 주소 규칙에 더하지만, 브라우저의 `site/i18n-core.mjs`도 알아야 언어 주소(`languageUrl`)가 맞습니다. OpenCAD는 `OPENCAD_SITE.routes.apps`에 넣어 두었고,
  다른 사이트는 `routes.apps`에 넣거나 `configureI18n({ …, pageRoots: ['/cad/convert/'] })`로 넘깁니다. 앱 뿌리보다 도구 쪽 뿌리(더 긴 것)를 먼저 고르고, 다른 하위 경로(예제 파일 등)는 지금처럼 그대로 둡니다
- 언어를 바꿀 때 머리 정보는 그 쪽의 것으로: `metadataForLanguage(language, page.metadata)`(`page`는 `resolvePages(metadata, null, pages)[0]` — `opencad-site-kit/seo/pages`는 브라우저에서도 씀).
  개발 서버에서 주소를 앱 뿌리로 고쳐 쓰는 코드가 있으면 도구 쪽 경로를 버리지 않게 `languageUrl` 결과를 그대로 씁니다
- 방문 통계: `initAnalytics(OPENCAD_ANALYTICS, 'dwgdxf')` — 앱 설정의 `pages`(`{ path, title }`)에 있는 쪽은 같은 앱(`dwgdxf`)으로 세고, `page_location`은 그 쪽의 언어별 주소(`/opencad-dwgdxf/dwg-version-converter/en/`),
  `page_title`은 그 쪽 제목(`OpenCAD | DWG 버전 변환`)입니다. 다른 앱에서 그 쪽으로 가는 링크는 `viewer_open`(`target_tool: dwgdxf`). 광고는 앱 단위 그대로(`ads.slots.dwgdxf`)

## 광고

앱 시작 화면 끝(파일을 열기 전 화면의 소개·안내 글 뒤)에 Google AdSense 디스플레이 광고 하나를 둡니다. 앱은 자리만 넣고, 보일지·언제 요청할지는 이 도구가 정합니다.

```ts
import { initAnalytics } from 'opencad-site-kit/analytics';
import { adSlot } from 'opencad-site-kit/ads';
initAnalytics(OPENCAD_ANALYTICS, 'step');   // 광고 설정도 여기(OPENCAD_ANALYTICS.ads)에서 읽는다
startScreen.append(adSlot());              // 늘 같은 요소. 보일 수 없으면 hidden
```

광고가 보이는 때는 아래를 모두 갖춘 때뿐입니다.

- `initAnalytics`가 배포 호스트의 https 페이지에서 시작했다(로컬 개발·iframe 안·DNT/GPC 브라우저는 통계와 같이 꺼짐)
- 설정 `ads.client`(게시자 ID `ca-pub-` + 16자리)와 이 앱의 `ads.slots[앱 이름]`(광고 단위 ID 10자리)이 있다
- 방문자가 **수집 안 함**을 고르지 않았다. 고르기 전·허용·거절(기본 방문만)에는 보이고, 동의 상자가 광고 문구(`adsMessage`)로 그렇게 알린다
- 유럽(EEA·영국·스위스) 시간대가 아니다. 이 페이지들은 AdSense가 그 지역에 요구하는 인증 동의 플랫폼(TCF)을 쓰지 않는다
- 소유자·QA 방문(`internalKey`)이 아니다 — 자기 광고를 누르지 않게
- 포트폴리오를 거쳐 온 탭이 아니다. 같은 호스트의 앞 페이지가 `quietReferrer`에 맞으면 그 탭은 세션 동안(`sessionStorage`의 `quietKey`) 광고가 없다.
  OpenCAD는 포트폴리오의 홈·프로젝트·연구·노트·연락 쪽이고, 포트폴리오도 그 쪽을 보여 줄 때 같은 키를 남긴다
- 파일을 연 적이 없다(`beginOpen`). 주소에 열 파일·예제(`?open=`·`?name=`·`?shared=`·`?sample`·`?demo=`·`?recent=`·`?share=`·`?share-error=`, 이름은 대소문자 무관)나 화면 상태(`#view=` 등)가 있어도 보이지 않는다

요청과 표시:

- 자리가 화면 가까이(200px) 올 때 한 번 요청합니다. 새로 고침하지 않습니다. 맞춤 광고는 쓰지 않습니다(`requestNonPersonalizedAds = 1`).
- 크기는 자리 폭에 맞는 가로형(728×90 · 468×60 · 320×100)으로, 높이를 미리 잡아 광고가 늦게 와도 화면이 밀리지 않습니다.
- 채울 광고가 없거나(`data-ad-status="unfilled"`) 스크립트가 막히면(오류, 10초 안에 처리되지 않음 — 중국 본토·차단 확장) 자리를 접습니다.
- 파일을 열기 시작하면 새 요청을 하지 않고, 이미 받은 광고도 지우고 자리를 접습니다. 읽는 중·작업 화면은 물론, 열기에 실패해 시작 화면으로 돌아왔을 때(오류 알림)도 광고가 다시 보이지 않습니다.
  파일을 연 뒤의 창 제목·탭 이름(파일명)이 광고 요청에 실리지 않습니다.
- 라벨은 「광고」(앱 사전이 언어별로 옮깁니다). 메뉴·버튼과 다른 모양이고, 시작 화면의 마지막에 두어 파일 열기 단추와 떨어집니다.

동의와 쿠키:

- 광고는 동의를 받아야 하는 맞춤 광고가 아니므로(유럽 제외) 고르기 전에도 보입니다. 방문 통계(Google Analytics)는 지금처럼 고르기 전에는 아무것도 보내지 않습니다.
- 광고가 있는 페이지의 동의 상자는 `text.adsMessage`를 보입니다: 광고는 선택과 관계없이 표시되고(맞춤 광고 아님), 광고 빈도 제한·부정 클릭 방지에 쿠키가 쓰일 수 있으며, 수집 안 함을 고르면 광고도 끈다.
  `ads.privacyUrl`이 있으면 끝에 `text.privacy` 링크(페이지 언어의 `#ko`·`#en`·…)를 붙입니다. 광고가 없는 페이지·유럽 시간대는 `text.message` 그대로입니다.
- 애드센스 정책상 광고 쿠키를 알리는 개인정보 처리 안내가 사이트에 있어야 합니다(OpenCAD: `https://gyutae-kim.github.io/privacy.html`, 포트폴리오 저장소).
- Google 태그 동의 `ad_storage`는 허용한 방문자에게만 `granted`입니다. `ad_user_data`·`ad_personalization`은 늘 `denied`입니다.
- 수집 안 함을 고르면 광고를 지우고 사이트 쿠키 `__gads`·`__gpi`·`__eoi`를 지웁니다(거절은 `_ga`만 지움). 다른 탭이나 같은 호스트의 다른 페이지(포트폴리오)에서 바꾼 선택도 따릅니다.
- 앱 사전에는 `광고`, `adsMessage`, `개인정보 처리 안내` 원문의 번역을 둡니다.

AdSense 계정에서 할 일(사이트 소유자):

1. 사이트 `gyutae-kim.github.io`를 추가하고 소유 확인은 `ads.txt`로 합니다. 파일은 사이트 뿌리(`https://gyutae-kim.github.io/ads.txt` — 포트폴리오 저장소)에 둡니다.
   개인정보 처리 안내(`privacy.html`)도 같은 저장소에 먼저 올립니다.
2. 디스플레이 광고 단위를 앱마다 하나씩(반응형) 만들고, 게시자 ID와 광고 단위 ID를 `presets/opencad.mjs`의 `OPENCAD_ANALYTICS.ads`에 넣어 판을 냅니다.
3. **자동 광고는 끕니다.** 스크립트 주소에 게시자 ID가 들어가므로, 켜 두면 Google이 작업 화면을 포함해 화면 아무 곳에나 광고를 넣습니다.
4. 개인 정보 보호 및 메시지 → **유럽 규정 메시지**를 켭니다. 시간대로 거르지 못한 유럽 방문자에게 Google의 인증 동의 메시지가 뜹니다.
5. 차단 관리에서 민감한 광고 분류(도박 등)를 필요한 만큼 막습니다.

개발 중에는 로컬 주소에 `#ads-preview`를 붙이면 Google에 요청하지 않고 자리와 크기만 보입니다(`http://localhost:5173/#ads-preview`).

## 파일 주소로 열기

앱 주소 뒤에 `?open=<파일 주소>`를 붙이면 그 파일을 바로 엽니다. 포럼·메신저에 「이 파일 보기」 링크로 붙이는 꼴입니다.

```ts
import { openUrlFinalAllowed, openUrlInit, openUrlLink, resolveOpenUrl } from 'opencad-site-kit/open-url';

const target = resolveOpenUrl(new URLSearchParams(location.search).get('open'), location.href);
if (target.ok && (!target.crossOrigin || (await askUser(target.host, target.url)))) {
  const res = await fetch(target.url, { signal, ...openUrlInit(target) });
  if (!openUrlFinalAllowed(res.url, target, location.href)) throw new Error('…');
  // 받은 파일 열기. 공유 링크는 openUrlLink(location.href, target.url)
}
```

- 같은 사이트 파일은 지금처럼 받습니다(개발 서버의 `http://localhost`도).
- 다른 사이트는 **https만** 받고, 앱이 받기 전에 확인 창으로 사이트 이름(`host`)과 주소를 보입니다. 사용자가 고른 뒤에만 받습니다.
  받기는 쿠키와 보낸 쪽 주소 없이 브라우저가 그 사이트에서 직접 합니다(OpenCAD 서버를 거치지 않음). 그 사이트가 다른 사이트의 읽기(CORS)를 막으면 받지 못합니다.
- GitHub 파일 쪽 주소(`github.com/<소유자>/<저장소>/blob/<브랜치>/<경로>`)는 원본 파일 주소(`raw.githubusercontent.com/…`)로 바꿉니다.
- `file:`·`data:`·`javascript:` 주소, 다른 사이트의 http 주소, 사용자 이름·암호가 든 주소는 받지 않습니다(`reason`: `scheme`·`insecure`·`credentials`, 빈 값 `empty`, 읽지 못하는 주소 `invalid`).
- 넘겨진(redirect) 끝 주소: 같은 사이트에서 시작했으면 같은 사이트만, 다른 사이트에서 시작했으면 https면 됩니다.

## 공유용 HTML

앱의 「공유용 HTML로 저장」이 만드는 파일입니다. 받는 사람은 그 HTML을 두 번 눌러 열기만 하면 OpenCAD 앱으로 모형을 봅니다(설치·회원가입 없음).

```ts
import { shareHtml, shareHtmlName, ShareHtmlError } from 'opencad-site-kit/share-html';

const blob = await shareHtml({ app: 'step', name: file.name, data: file, lang: 'ko' }); // ShareHtmlError: 'empty'·'too-large'
download(blob, shareHtmlName(file.name)); // bracket.step → bracket.step.html
```

- 파일은 gzip(만드는 브라우저에 `CompressionStream`이 있고 줄어들 때)·base64로 HTML 안에 듭니다. 원본 크기 한도는 200 MiB(`SHARE_HTML_MAX_BYTES`)입니다.
- 받는 쪽은 파일을 풀어 `<opencad-viewer>`의 `open()`으로 iframe 앱에 넘깁니다. 요소 원문(`embed/opencad-embed.js`)을 HTML 안에 그대로 품어 CDN이 필요 없고,
  보기 화면만 앱 호스트(기본 `https://gyutae-kim.github.io/`, `base`로 바꿈)에서 불러옵니다. 인터넷이 없거나 앱이 뜨지 않아도 「원본 파일 받기」로 파일을 꺼낼 수 있습니다.
- 머리 줄은 파일 이름·원본 파일 받기·그 앱 열기 링크(`utm_source=opencad_share&utm_medium=html` — 공유 파일로 들어온 방문을 셉니다), 꼬리 줄은 파일이 어디서 열리는지 알립니다. 다섯 언어(`lang`).
- iframe 안의 앱은 [알아 둘 것](#알아-둘-것)대로 방문 통계를 켜지 않습니다. 로컬 파일(`file://`)로 연 공유 파일의 출처는 `null`이라 앱이 `'*'`로 답합니다(`embed/app.ts`).
- 요소 파일을 고치면 `npm run embed:source`로 `share/embed-source.ts`를 다시 만듭니다(시험이 둘이 같은지 봅니다).

## 위챗 안 브라우저

중국 방문자는 위챗 대화의 링크로 들어옵니다. 위챗 안 브라우저는 파일 보기는 되지만 내려받기(저장·내보내기·공유용 HTML)를 막고, 안드로이드 일부 판은 파일 고르기도 막습니다.

```ts
// 첫 화면 크기를 아끼려면 위챗일 때만 나눠 받는다
if (/MicroMessenger/i.test(navigator.userAgent)) {
  const { weChatNotice } = await import('opencad-site-kit/wechat');
  const bar = weChatNotice({ lang: 'zh-CN' }); // 위챗 밖이거나 이 탭에서 닫았으면 null
  if (bar) startScreen.prepend(bar);
}
```

- 띠는 「오른쪽 위 ··· → 브라우저에서 열기」를 다섯 언어로 알리고, 안내 쪽(`/opencad-dwgdxf/wechat/` — 위챗으로 받은 CAD 파일 여는 법)으로 잇습니다(`guideUrl`, 빈 글이면 링크 없음).
- 닫으면 그 탭에서는 다시 띄우지 않습니다(`sessionStorage`의 `opencad.wechat-notice.closed`). 기업 위챗도 같은 브라우저라 띄웁니다.
- 스타일은 `element.style`로 넣어 앱 CSS가 필요 없고 CSP `style-src`에 걸리지 않습니다. 자리는 앱이 정합니다.

## 다른 사이트에서 쓰기

이 도구는 OpenCAD 앱을 위해 만들었지만, 사이트 값은 모두 설정으로 받으므로 자기 Vite 웹앱(예: 직접 배포한 OpenCAD 앱 사본)에도 씁니다.
`presets/opencad.mjs`를 본보기로 자기 값을 만듭니다.

```js
// site/i18n-core.mjs — 앱이 https://me.example/cad/ 에 있고 블로그(/blog/)도 언어 앞머리(/en/blog/)를 쓰는 사이트
import metadata from './metadata.json' with { type: 'json' };   // url: "https://me.example/cad/"
import { configureI18n } from 'opencad-site-kit/i18n/core';
configureI18n({
  metadata,
  routes: { apps: ['/cad/'], site: { root: '/', sections: ['blog'] } },  // 없으면 metadata.url의 경로(/cad/) 하나만 앱으로 본다
  untranslated: ['My Site'],
});
export * from 'opencad-site-kit/i18n/core';
```

```ts
// 방문 통계: 이 호스트의 https 페이지에서만, 방문자가 고른 뒤에만 보낸다
initAnalytics({
  measurementId: 'G-XXXXXXXXXX',
  host: 'me.example',
  consentKey: 'me.analytics-consent.v1',
  internalKey: 'me.analytics-internal.v1',   // 내 방문·QA 표시(#ga-internal=on|off, ?utm_source=qa) → traffic_type=internal
  apps: { cad: { path: '/cad/', title: 'My Site | CAD 뷰어' } },   // GA에는 이 공개 경로·제목만 남는다(파일 이름·문서 제목은 보내지 않음)
  text: { message: '…', allow: '허용', limited: '기본 방문만', deny: '수집 안 함' },  // 동의 상자 글(기본 한국어)
}, 'cad');
```

| 설정 | 쓰는 곳 | 주지 않으면 |
|---|---|---|
| `routes.apps`(앱 뿌리, `/`로 시작·끝) | `languageUrl`·언어 페이지 링크 | `metadata.url`의 경로 하나. 이 컴퓨터(localhost)에서는 `/`도 |
| `routes.aliases`(옛 뿌리 → 지금 뿌리) | 옛 주소 링크 | 없음 |
| `routes.site`(`root`, `sections`) | 언어를 앞머리로 두는 사이트 쪽 | 없음 |
| `untranslated` | `sourceMessage`가 거꾸로 찾지 않을 이름 | 없음 |
| `pageRoots`(앱 안 도구 쪽 뿌리) | `languageUrl` — `defineSite({ pages })`는 스스로 넘김 | 없음 |
| `defineSite({ pages })`([도구 쪽](#도구-쪽)) | 도구 쪽 검색 정보·언어 쪽·사이트맵·수정일·확인 | 도구 쪽 없음 |
| `AnalyticsPage.pages`(`{ path, title }`) | 도구 쪽의 `page_location`·`page_title` | 앱 뿌리로 셈 |
| `AnalyticsConfig`(`measurementId`·`host`·`apps` 필수, `consentKey`·`internalKey`·`formats`·`sourceTool`·`text`) | `initAnalytics` | 통계를 켜지 않음 |
| `AnalyticsConfig.ads`(`client`·`slots`, `privacyUrl`·`quietKey`·`quietReferrer`) | `adSlot` | 광고 없음 |

언어는 아직 한국어·영어·일본어·중국어(간체)·독일어 다섯 가지로 정해져 있습니다(사전 열쇠는 한국어 원문).

## 0.2.0으로 옮기기

0.1.x는 OpenCAD 값(통계 ID·호스트·앱 경로·언어 주소 규칙)이 코드에 있었습니다. 0.2.0은 설정으로 받으므로 앱에서 세 곳을 바꿉니다.

1. `site/i18n-core.mjs`: `configureI18n({ metadata })` → `configureI18n({ metadata, ...OPENCAD_SITE })`(`opencad-site-kit/presets/opencad`에서 가져옴).
   빼면 다른 OpenCAD 앱·포트폴리오로 가는 링크가 언어 주소로 바뀌지 않습니다
2. 통계: `initAnalytics(GA4_MEASUREMENT_ID, 'step')` → `initAnalytics(OPENCAD_ANALYTICS, 'step')`. 형이 바뀌어 예전 꼴은 형 검사에서 걸립니다
3. (선택) 임베드: `consumeLaunchFiles` 옆에 `acceptEmbeddedFiles(…)`

네 앱을 옮기며 `opencad-site compare-dist`로 견주니 HTML·사이트맵·sw.js는 자산 이름·날짜·판 이름을 맞추면 0.1.6과 같고 앱 정보는 바이트까지 같았습니다.
언어 주소는 0.1.x 규칙과 520가지 주소·언어 조합으로 견줬습니다(`test/i18n-core.test.ts`). 바뀌는 동작은 iframe 안에서 통계·서비스 워커가 꺼지는 것뿐입니다.
첫 화면 스크립트는 1~2 kB(gzip) 늘고 스크립트가 바뀌므로 내용 수정일은 올립니다.

소유자·검증 방문은 `traffic_type=internal`로 표시해 GA4의 내부 트래픽 데이터 필터로 뺄 수 있습니다. 공개 페이지에 `#ga-internal=on`을 붙여 한 번 열면 그 브라우저(localStorage)를, `?utm_source=qa` 링크는 그 탭(sessionStorage)만 표시합니다. `#ga-internal=off`로 지웁니다. 열쇠는 `internalKey`(기본 `analytics-internal.v1`, OpenCAD는 포트폴리오와 같은 `opencad.analytics-internal.v1`)입니다. 저장소를 쓸 수 없으면 일반 방문으로 봅니다.

방문 통계의 `page_location`은 `/opencad-step/de/`처럼 앱의 실제 언어별 정식 주소를 보존하고, `page_language`는 `ko`·`en`·`ja`·`zh-CN`·`de` 중 하나로 기록합니다. 페이지 조회와 파일 열기·내보내기 이벤트에 같은 언어 문맥을 사용합니다. 기존 앱이 URL 갱신 뒤 보내는 `languagechange` 이벤트도 캡처해 언어를 전환할 때 새 조회를 한 번 기록합니다. 알려진 언어 진입 주소만 허용하며 파일명·임의 하위 경로·파일 URL·fragment를 보내지 않습니다. 허용된 캠페인 값은 기존처럼 분석 동의 시에만 전송합니다. 이전 판에서 기본 주소에 합쳐진 GA 이력은 소급 복원할 수 없습니다.

## 명령

앱 뿌리(작업 폴더)에서 돌고, 앱 파일은 관례 경로에서 읽습니다(`--metadata`·`--history`·`--i18n`·`--root`로 바꿀 수 있습니다).
`--site tools/site.mjs`를 주면 사이트 정보·내용 수정일·도구 쪽을 그 모듈의 `site`에서 읽어 도구 쪽도 확인·기록합니다([도구 쪽](#도구-쪽)). 도구 쪽이 없는 앱은 주지 않아도 됩니다.

| 명령 | 하는 일 |
|---|---|
| `opencad-site check-seo` | `dist/`의 검색 정보 확인. 앱 내용 지문이 `site/content-history.json`과 다르면 수정일을 올리라고 실패합니다 |
| `opencad-site check-i18n` | `site/i18n.mjs`(사전)를 읽고 `dist/`의 다섯 언어 페이지·앱 정보·사전을 확인합니다 |
| `opencad-site update-content-dates --at <UTC>` | 내용이 바뀌었을 때만 `site/content-history.json`의 날짜를 올립니다(`npm run update:content-dates -- --at …`) |
| `opencad-site test-seo` | 사이트 설정이 검색·공유·앱 설명과 날짜를 모두 채우는지(node:test) |
| `opencad-site compare-dist <전> <후> [--fail-on-change]` | 두 빌드 결과 견주기 |
| `opencad-site serve-performance <폴더> <포트>`, `opencad-site performance-summary <폴더>` | 모바일 성능 비교(CI) |
| `opencad-site check-performance-budget <폴더> [예산.json]` | 후보 가운데값(`comparison.json`)이 예산(기본 `tools/performance-budget.json` — `{ budget: { performance: { min }, fcp: { max }, … } }`)을 넘는지. 표를 찍고 넘으면 1로 끝납니다 |

## 판 올리기

- 판은 `package.json`의 `version`과 같은 이름의 태그(`v0.1.0`)로 냅니다. 앱은 태그로 고정해 씁니다(`#v0.1.0`). 태그를 옮기거나 다시 쓰지 않습니다.
- 앱 출력을 바꾸지 않는 고침은 끝자리(`v0.1.1`), 선택 필드·새 내보내기를 더하는 것은 가운데 자리(`v0.2.0`)를 올립니다.
  앱이 설정이나 가져오는 경로를 바꿔야 하는 변경도 0.x 동안은 가운데 자리를 올리고, README에 옮기는 법을 적습니다.
- 같은 입력에서 앱 출력(HTML·앱 정보·사이트맵·sw.js·번역)을 바꾸는 변경은 확인된 버그를 고칠 때만 하고, 판 설명에 앱마다 무엇이 바뀌는지 적습니다.
  앱은 판을 올릴 때 전·후 빌드를 `opencad-site compare-dist`로 견줍니다.
- 태그를 올린 뒤 같은 이름의 GitHub 릴리스를 냅니다. 본문은 CHANGELOG의 그 판 절에서 `npm run -s release:notes -- vX.Y.Z`가 만듭니다
  (상대 링크는 태그 주소로, 요소 스크립트가 있는 판은 `integrity`를 붙인 `<script>` 줄, 끝에 앞 판과의 비교 링크).
  `gh release create vX.Y.Z --verify-tag --title "$(npm run -s release:notes -- vX.Y.Z --title)" --notes-file <본문>` — 제목은 태그 주석의 첫 줄입니다.
- 같은 판을 npm에도 올립니다(0.3.3부터). 태그를 받은 깨끗한 작업 트리에서 `npm publish`를 돌리고, 올린 판은 고치거나 다시 쓰지 않습니다.
- 태그를 올린 뒤 각 앱의 `package.json`을 새 태그로 바꾸고 `npm install`로 잠금 파일을 갱신합니다.
- 요소 스크립트(`embed/opencad-embed.js`)가 바뀐 판이면, 판을 내는 PR에서 README·`docs/EMBED*.md`의 CDN 주소·npm 태그를 새 판으로 바꾸고
  `integrity`는 `npm run embed:snippet`이 찍는 값으로 바꿉니다. 주소·태그가 판 하나를 가리키지 않거나 무결성 값이 그 판의 파일과 다르면
  `test/embed-docs.test.ts`가 실패합니다. 다른 사이트는 안내를 그대로 복사해 쓰므로, 값이 어긋나면 브라우저가 스크립트를 막습니다.

## 개발

```bash
npm install
npm run typecheck
npm test            # 단위 시험 + 합성 앱 빌드(Vite) + 명령
npm run variants    # 갈래 비교용 앱 원본 꺼내기(옆 폴더의 opencad-step·opencad-skp·opencad-nc·2dcad-viewer, --ref 기본 origin/main)
npm test            # .runtime/variants가 있으면 원본과 견주는 시험도 돈다
```

갈래 비교 시험(`test/variants`)은 앱 원본의 사이트 계층(`git show`로 꺼낸 파일만 — 앱 전체를 복사하지 않습니다)과 이 도구를
[docs/ADOPTION.md](docs/ADOPTION.md) 설정으로 쓴 것을 같은 입력으로 빌드해 dist가 바이트까지 같은지, 원본 `check-i18n`과 내용 지문이 같은지,
앱 사전 전체로 번역 결과가 같은지 봅니다. 앱이 이 도구로 옮긴 뒤에는 `--ref`로 옮기기 전 커밋을 주면 됩니다.
`OPENCAD_SITE_KIT_DISTS=step:<dist>,dwg:<dist>`를 주면 실제 빌드 결과의 파일 목록으로 sw.js 원본도 견줍니다(읽기만 합니다).

## 적용한 앱

| 앱 | 적용한 판 | PR |
|---|---|---|
| [opencad-nc](https://github.com/GyuTae-Kim/opencad-nc) | v0.1.1 | #17 |
| [opencad-step](https://github.com/GyuTae-Kim/opencad-step) | v0.1.2 | #18 |
| [opencad-skp](https://github.com/GyuTae-Kim/opencad-skp) | v0.1.3 | #21 |
| [opencad-dwgdxf](https://github.com/GyuTae-Kim/opencad-dwgdxf) | v0.1.3 | #28 |
| [opencad-ifc](https://github.com/GyuTae-Kim/opencad-ifc) | 처음부터(main `d5c98ef`) | — |

0.2.0(설정 분리·임베드) 적용 PR: opencad-step #114 · opencad-skp #115 · opencad-nc #106 · opencad-dwgdxf #176.
0.3.0(임베드 요소 lazy·이벤트 형) 적용 PR: opencad-step #120 · opencad-skp #122 · opencad-nc #112 · opencad-dwgdxf #181. 앱이 쓰는 파일은 바뀌지 않은 판이라 의존·잠금 파일만 바꿨습니다.
0.3.1(React 19·Vue에서 요소 `app` 고침) 적용 PR: opencad-step #121 · opencad-skp #123 · opencad-nc #113 · opencad-dwgdxf #182. 0.3.0과 같이 의존·잠금 파일만 바꿨습니다.
0.3.2(CSP 페이지의 요소 크기 고침) 적용 PR: opencad-step #122 · opencad-skp #124 · opencad-nc #114 · opencad-dwgdxf #183. 의존·잠금 파일만 바꿨습니다.
0.3.3(npm 레지스트리 첫 공개) 적용 PR: opencad-step #125 · opencad-skp #127 · opencad-nc #117 · opencad-dwgdxf #186. 의존·잠금 파일만 바꿨습니다.

단계마다의 빌드 결과 비교와 바뀐 동작은 [docs/ADOPTION.md](docs/ADOPTION.md)의 "적용 기록"에 있습니다. 앱이 새 판으로 올릴 때는 이 표도 고칩니다.

## 남은 일

- 서비스 워커 본문과 최근 문서 저장소(앱의 `recent.ts`)는 앱마다 꼴이 달라 아직 앱에 있습니다. 같은 꼴로 모으면 워커 틀도 이 도구로 옮깁니다
- 서비스 워커 판 이름 짓기·미리 담을 목록 차례는 앱마다 예전 방식을 설정으로 남겼습니다(기본값으로 바꾸면 사용자 브라우저가 한 번 새 판으로 받습니다)
- 새 OpenCAD 앱을 더하면 `presets/opencad.mjs`(언어 주소 규칙·통계 공개 경로)와 `embed/opencad-embed.js`의 `APPS`를 고칩니다
- 앱에 새 도구 쪽을 더하면 `presets/opencad.mjs`의 `OPENCAD_SITE.routes.apps`와 `OPENCAD_ANALYTICS.apps.<앱>.pages`에도 넣습니다(다른 앱·브라우저의 언어 주소와 방문 통계)
- 언어(다섯 가지)는 아직 코드에 정해져 있습니다

## 내력

네 앱 저장소의 `tools/`·`site/`·`src/app/` 사이트 계층 파일을 합쳤습니다(기준 커밋: opencad-step `4d3dd50`, opencad-skp `424a666`,
opencad-nc `eb2bd8c`, opencad-dwgdxf `eea2fcf`). 갈래마다 고친 쪽을 따랐습니다(여러 줄·이은 문장 번역, 화면 글 값 옮기기,
첫 설치 때 다시 읽지 않기 등 — [docs/ADOPTION.md](docs/ADOPTION.md)의 "합치면서 바뀌는 동작").

## 기여·보안

- 판마다 바뀐 점: [CHANGELOG.md](CHANGELOG.md)
- 버그 신고·PR 안내: [CONTRIBUTING.md](CONTRIBUTING.md)(한국어·영어)
- 보안 문제는 공개 이슈 대신 [SECURITY.md](SECURITY.md)의 비공개 신고로 알려 주십시오
- 참여하는 모든 분은 [행동 강령](CODE_OF_CONDUCT.md)을 따릅니다
- 판별 릴리스 노트: [GitHub 릴리스](https://github.com/GyuTae-Kim/opencad-site-kit/releases)

## 라이선스

MIT

앱이 언어별로 생성하는 탭 제목에는 `translate="no"`를 지정합니다. 앱 생성 제목과 그 안의 원본 파일명을 번역 대상에서 제외하도록 표시하며, SEO·i18n 검사가 이 속성을 확인합니다. 번역기의 속성 준수 여부와 사용자 브라우저 설정에 따라 본문·언어 속성의 표시가 달라질 수 있습니다.

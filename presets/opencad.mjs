/**
 * OpenCAD 사이트(gyutae-kim.github.io — 포트폴리오와 다섯 앱)의 설정 묶음. 공용 도구의 코드는 사이트 값을 갖지 않고 설정으로 받는다.
 * OpenCAD 앱은 이 값을 넘기고, 다른 사이트는 이 파일을 본보기로 자기 값을 만든다(README "다른 사이트에서 쓰기").
 */

export const OPENCAD_HOST = 'gyutae-kim.github.io';

/**
 * 번역기 설정(configureI18n에 metadata와 함께 넘긴다).
 * - routes.apps: 언어 페이지를 그 아래 한 단계(en/·ja/ …)로 두는 앱 뿌리와 앱 안 도구 쪽 뿌리(README "도구 쪽"). 서로의 링크도 언어 주소로 바꾼다
 * - routes.aliases: 옛 앱 경로 → 지금 경로(2D CAD 저장소 이름을 바꾸기 전 주소)
 * - routes.site: 언어를 뿌리 바로 아래 앞머리(/en/…)로 두는 사이트(포트폴리오)와 그 아래 언어를 붙이는 쪽들
 * - untranslated: 번역문에서 한국어 원문을 거꾸로 찾지 않을 이름
 */
export const OPENCAD_SITE = {
  routes: {
    apps: ['/opencad-dwgdxf/', '/opencad-skp/', '/opencad-step/', '/opencad-nc/', '/opencad-ifc/',
      // 앱 안 도구 쪽: DWG 버전 변환·DWG PDF 변환·AutoCAD 명령어 사전(opencad-dwgdxf의 pages), STEP STL·OBJ 변환(opencad-step), 스케치업 STL·OBJ 변환(opencad-skp), IFC 일람표 CSV(opencad-ifc), G코드·M코드 사전(opencad-nc)
      '/opencad-dwgdxf/dwg-version-converter/', '/opencad-dwgdxf/dwg-pdf-converter/', '/opencad-dwgdxf/autocad-commands/', '/opencad-step/step-stl-converter/', '/opencad-skp/skp-stl-converter/',
      '/opencad-ifc/ifc-csv-converter/', '/opencad-nc/gcode-dictionary/', '/opencad-step/standard-parts/',
      '/opencad-dwgdxf/wechat/'],
    aliases: { '/2dcad-viewer/': '/opencad-dwgdxf/' },
    site: { root: '/', sections: ['opencad', 'portfolio', 'research', 'contact', 'notes'] },
  },
  untranslated: ['OpenCAD', 'Sean Kim', 'GitHub'],
};

const SOURCE = /^\/GyuTae-Kim\/(?:opencad-(?:dwgdxf|nc|step|skp|ifc|viewer3d)|GyuTae-Kim.github.io)\/?$/i;

/** 방문 통계(initAnalytics에 넘긴다). 개인 GA4 계정 412270261, 속성 559257929 — 회사 속성은 쓰지 않는다 */
export const OPENCAD_ANALYTICS = {
  measurementId: 'G-51B8MJ5C4C',
  host: OPENCAD_HOST,
  consentKey: 'opencad.analytics-consent.v1',
  /** 소유자·QA 방문 표시(#ga-internal=on|off, utm_source=qa). 포트폴리오(GyuTae-Kim.github.io)와 같은 키 */
  internalKey: 'opencad.analytics-internal.v1',
  apps: {
    portfolio: { path: '/', title: '포트폴리오 | 홈', group: '포트폴리오', site: true },
    /** 앱 안 도구 쪽(pages)은 같은 앱(dwgdxf)으로 세고, page_location은 그 쪽의 언어별 주소(/opencad-dwgdxf/dwg-version-converter/en/), page_title은 그 쪽 제목 */
    dwgdxf: { path: '/opencad-dwgdxf/', title: 'OpenCAD | DWG/DXF 캐드', group: 'OpenCAD 앱',
      pages: [
        { path: '/opencad-dwgdxf/dwg-version-converter/', title: 'OpenCAD | DWG 버전 변환' },
        { path: '/opencad-dwgdxf/dwg-pdf-converter/', title: 'OpenCAD | DWG PDF 변환' },
        { path: '/opencad-dwgdxf/autocad-commands/', title: 'OpenCAD | AutoCAD 명령어 사전' },
        { path: '/opencad-dwgdxf/wechat/', title: 'OpenCAD | 위챗 파일 열기' },
      ] },
    nc: { path: '/opencad-nc/', title: 'OpenCAD | NC 뷰어', group: 'OpenCAD 앱',
      pages: [{ path: '/opencad-nc/gcode-dictionary/', title: 'OpenCAD | G코드 사전' }] },
    step: { path: '/opencad-step/', title: 'OpenCAD | STEP 뷰어', group: 'OpenCAD 앱',
      pages: [{ path: '/opencad-step/step-stl-converter/', title: 'OpenCAD | STEP STL 변환' }, { path: '/opencad-step/standard-parts/', title: 'OpenCAD | 규격 부품 CAD' }] },
    skp: { path: '/opencad-skp/', title: 'OpenCAD | SKP 뷰어', group: 'OpenCAD 앱',
      pages: [{ path: '/opencad-skp/skp-stl-converter/', title: 'OpenCAD | SKP STL 변환' }] },
    ifc: { path: '/opencad-ifc/', title: 'OpenCAD | IFC 뷰어', group: 'OpenCAD 앱',
      pages: [{ path: '/opencad-ifc/ifc-csv-converter/', title: 'OpenCAD | IFC CSV 변환' }] },
  },
  /**
   * 시작 화면 광고(opencad-site-kit/ads — README "광고"). 개인 AdSense 게시자 ID와 앱별 디스플레이 광고 단위 ID가 있으면 켜진다.
   * 사이트 승인 뒤 만드는 광고 단위 ID(slots)가 비어 있으면 광고가 없고 동의 상자도 방문 통계 문구 그대로다. 포트폴리오(portfolio)에는 광고 단위를 두지 않는다.
   * 선택 전·허용·거절에는 보이고 수집 안 함·DNT/GPC·유럽 시간대에는 보이지 않는다.
   */
  ads: {
    /** 개인 AdSense 계정(사이트 gyutae-kim.github.io — 포트폴리오 저장소의 ads.txt와 같은 게시자) */
    client: 'ca-pub-9563144675568922',
    slots: { dwgdxf: '', nc: '', step: '', skp: '', ifc: '' },
    /** 광고 쿠키를 알리는 개인정보 처리 안내(포트폴리오 저장소 src/privacy.html, 언어마다 #ko·#en·#ja·#zh-CN·#de) */
    privacyUrl: 'https://gyutae-kim.github.io/privacy.html',
    /** 포트폴리오를 거쳐 온 탭은 그 세션 동안 광고 없음(포트폴리오도 같은 키를 쓴다) */
    quietKey: 'opencad.ads-quiet.v1',
    /** 포트폴리오의 OpenCAD 밖 쪽(홈·프로젝트·연구·노트·연락)에서 들어온 방문. OpenCAD 소개·가이드(/opencad…)와 앱 사이 이동은 아니다 */
    quietReferrer(url) {
      return !/^\/(?:(?:en|ja|zh-CN|de)\/)?opencad(?:[/-]|$)/.test(url.pathname);
    },
  },
  /** 소스 저장소 링크(source_open)의 target_tool */
  sourceTool(url) {
    if (url.hostname !== 'github.com' || !SOURCE.test(url.pathname)) return null;
    const repo = url.pathname.split('/')[2].toLowerCase();
    return repo.startsWith('opencad-') ? repo.slice(8) : 'portfolio';
  },
};

/**
 * 공유용 HTML(share/share-html — README "공유용 HTML"): 품은 요소 원문이 embed/opencad-embed.js와 같은지, 파일을 품고 다시 꺼내면 같은지(gzip·그대로),
 * 이름·글 이스케이프, 앱·언어·앱 링크(utm), 인라인 스크립트가 HTML을 깨지 않는지, 크기 한도.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { EMBED_SOURCE } from '../share/embed-source';
import { SHARE_HTML_MAX_BYTES, ShareHtmlError, shareHtml, shareHtmlName, shareHtmlText, toBase64 } from '../share/share-html';

// jsdom(확인 도구가 쓰는 선택 의존)에는 형 선언이 없어 require로 가져온다
const { JSDOM } = createRequire(import.meta.url)('jsdom') as { JSDOM: new (html: string) => { window: Window } };

const parse = (html: string): Document => new JSDOM(html).window.document;

function unpack(doc: Document): Uint8Array {
  const box = doc.getElementById('opencad-file')!;
  const raw = Buffer.from(box.textContent!.trim(), 'base64');
  return new Uint8Array(box.dataset.encoding === 'gzip' ? gunzipSync(raw) : raw);
}

const STEP = new TextEncoder().encode(`ISO-10303-21;\nHEADER;\n${'#1=CARTESIAN_POINT(\'\',(0.,0.,0.));\n'.repeat(400)}ENDSEC;\nEND-ISO-10303-21;\n`);

describe('품은 요소 원문', () => {
  it('share/embed-source.ts가 embed/opencad-embed.js와 같다(다르면 npm run embed:source)', () => {
    expect(EMBED_SOURCE).toBe(readFileSync(new URL('../embed/opencad-embed.js', import.meta.url), 'utf8'));
  });
});

describe('shareHtml', () => {
  it('파일을 gzip·base64로 품고, 꺼내면 원본과 같다 — 앱·언어·이름·크기', async () => {
    const blob = await shareHtml({ app: 'step', name: 'bracket.step', data: STEP, lang: 'en' });
    expect(blob.type).toBe('text/html;charset=utf-8');
    const html = await blob.text();
    const doc = parse(html);
    const box = doc.getElementById('opencad-file')!;
    expect([box.getAttribute('type'), box.dataset.name, box.dataset.encoding, box.dataset.size]).toEqual(['text/plain', 'bracket.step', 'gzip', String(STEP.byteLength)]);
    expect(unpack(doc)).toEqual(STEP);
    // 되풀이가 많은 STEP 글은 크게 준다
    expect(box.textContent!.length).toBeLessThan(STEP.byteLength / 4);
    const viewer = doc.querySelector('opencad-viewer')!;
    expect([viewer.getAttribute('app'), viewer.getAttribute('lang'), viewer.hasAttribute('base')]).toEqual(['step', 'en', false]);
    expect(doc.documentElement.lang).toBe('en');
    expect(doc.title).toBe('bracket.step — OpenCAD STEP viewer');
  });

  it('줄지 않는 파일(이미 압축된 것)은 그대로 품는다', async () => {
    const noise = new Uint8Array(4096);
    let x = 12345;
    for (let i = 0; i < noise.length; i++) noise[i] = (x = (x * 1103515245 + 12345) >>> 0) >>> 24;
    const doc = parse(await (await shareHtml({ app: 'skp', name: 'room.skp', data: noise.buffer })).text());
    expect(doc.getElementById('opencad-file')!.dataset.encoding).toBe('identity');
    expect(unpack(doc)).toEqual(noise);
  });

  it('Blob도 받는다', async () => {
    const doc = parse(await (await shareHtml({ app: 'nc', name: 'O1000.nc', data: new Blob(['G0 X0 Y0\nM30\n']) })).text());
    expect(new TextDecoder().decode(unpack(doc))).toBe('G0 X0 Y0\nM30\n');
  });

  it('빈 파일·한도보다 큰 파일은 받지 않는다(큰 Blob은 읽기 전에)', async () => {
    await expect(shareHtml({ app: 'step', name: 'a.step', data: new Uint8Array(0) })).rejects.toMatchObject({ code: 'empty' });
    const huge = { size: SHARE_HTML_MAX_BYTES + 1, arrayBuffer: () => Promise.reject(new Error('읽으면 안 됨')) };
    Object.setPrototypeOf(huge, Blob.prototype);
    const error = await shareHtml({ app: 'step', name: 'a.step', data: huge as unknown as Blob }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ShareHtmlError);
    expect((error as ShareHtmlError).code).toBe('too-large');
  });
});

describe('shareHtmlText', () => {
  const base = { app: 'dwgdxf' as const, payload: 'QUJD', encoding: 'identity' as const, size: 3 };

  it('이름은 글·속성 모두 이스케이프한다', () => {
    const name = 'x"><img src=x onerror=alert(1)>\'.dwg';
    const html = shareHtmlText({ ...base, name });
    expect(html).not.toContain('<img');
    const doc = parse(html);
    expect(doc.querySelector('header b')!.textContent).toBe(name);
    expect(doc.getElementById('opencad-download')!.getAttribute('download')).toBe(name);
    expect(doc.getElementById('opencad-file')!.dataset.name).toBe(name);
    expect(doc.title).toBe(`${name} — OpenCAD DWG/DXF 캐드`);
  });

  it('인라인 스크립트 셋(파일·요소·풀기)이 HTML을 깨지 않는다 — 요소 원문의 </script는 <\\/script로', () => {
    const html = shareHtmlText({ ...base, name: 'a.dxf' });
    // 요소 원문에는 </script(설명 주석의 예)가 있다 — 그대로 두면 스크립트가 거기서 닫힌다. <!--(스크립트 안 주석 꼴)도 없앤다
    expect(EMBED_SOURCE).toMatch(/<\/script/i);
    expect(html.match(/<\/script/gi)).toHaveLength(3);
    expect(html).not.toContain('<!--');
    const scripts = [...parse(html).querySelectorAll('script')];
    expect(scripts.map((s) => s.getAttribute('type'))).toEqual(['text/plain', 'module', 'module']);
    expect(scripts[1]!.textContent).toContain("customElements.define('opencad-viewer', OpenCadViewer)");
    expect(scripts[2]!.textContent).toContain("viewer.open(file)");
  });

  it('앱 링크는 그 언어 앱 주소 + utm, 꼬리 줄은 앱 호스트를 알린다 — 언어마다', () => {
    const ko = parse(shareHtmlText({ ...base, name: 'a.dwg' }));
    const open = ko.querySelector('header a[target]')!;
    expect(open.getAttribute('href')).toBe('https://gyutae-kim.github.io/opencad-dwgdxf/?utm_source=opencad_share&utm_medium=html');
    expect([open.textContent, open.getAttribute('rel')]).toEqual(['OpenCAD DWG/DXF 캐드 열기', 'noopener']);
    expect(ko.querySelector('footer')!.textContent).toContain('gyutae-kim.github.io에서 OpenCAD 앱을 불러와');
    expect(ko.getElementById('opencad-download')!.hasAttribute('hidden')).toBe(true);
    const cases: [Parameters<typeof shareHtmlText>[0]['lang'], string, string][] = [
      ['ja', 'https://gyutae-kim.github.io/opencad-ifc/ja/?utm_source=opencad_share&utm_medium=html', 'OpenCAD IFCビューアを開く'],
      ['zh-CN', 'https://gyutae-kim.github.io/opencad-ifc/zh-CN/?utm_source=opencad_share&utm_medium=html', '打开OpenCAD IFC 查看器'],
      ['de', 'https://gyutae-kim.github.io/opencad-ifc/de/?utm_source=opencad_share&utm_medium=html', 'OpenCAD IFC-Viewer öffnen'],
    ];
    for (const [lang, href, text] of cases) {
      const doc = parse(shareHtmlText({ ...base, app: 'ifc', name: 'a.ifc', lang }));
      const a = doc.querySelector('header a[target]')!;
      expect([doc.documentElement.lang, a.getAttribute('href'), a.textContent], lang).toEqual([lang, href, text]);
    }
  });

  it('앱을 직접 배포한 곳(base)이면 요소의 base와 링크·꼬리 줄이 그곳', () => {
    const doc = parse(shareHtmlText({ ...base, app: 'step', name: 'a.step', lang: 'en', base: 'https://cad.example.com/apps/' }));
    expect(doc.querySelector('opencad-viewer')!.getAttribute('base')).toBe('https://cad.example.com/apps/');
    expect(doc.querySelector('header a[target]')!.getAttribute('href')).toBe('https://cad.example.com/apps/opencad-step/en/?utm_source=opencad_share&utm_medium=html');
    expect(doc.querySelector('footer')!.textContent).toContain('from cad.example.com');
  });
});

describe('이름·base64', () => {
  it('shareHtmlName: 원본 이름 + .html, 경로·금지 글자는 뺀다', () => {
    expect(shareHtmlName('bracket.step')).toBe('bracket.step.html');
    expect(shareHtmlName('C:\\work\\도면 1.dwg')).toBe('도면 1.dwg.html');
    expect(shareHtmlName('a/b/c?.skp')).toBe('c.skp.html');
    expect(shareHtmlName('   ')).toBe('opencad-share.html');
  });

  it('toBase64: 조각으로 나눠도 Buffer와 같다', () => {
    const bytes = new Uint8Array(3 * 0x4000 * 2 + 7).map((_, i) => (i * 31) & 255);
    expect(toBase64(bytes)).toBe(Buffer.from(bytes).toString('base64'));
    expect(toBase64(new Uint8Array(0))).toBe('');
  });
});

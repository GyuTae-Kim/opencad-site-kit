import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { currentLanguage, languages, languageUrl, translate } from './core.mjs';
import { pageOfHtml } from '../seo/site-plugin.mjs';
export { localizeManifest } from '../pwa/manifest.mjs';

const escape = value => value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const decode = value => value.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * 빌드한 index.html을 language 페이지로 옮긴다: 검색 정보 자리를 그 언어로 다시 쓰고, body의 글·alt·title·aria-label·placeholder를
 * 사전으로 옮기고(script·style 안은 그대로), 링크는 그 언어 주소로, 언어 고르기 줄(data-static-languages)을 넣는다.
 * 다른 언어 페이지는 <언어>/에 있으므로 <base href="../">로 앱 뿌리의 파일을 쓴다.
 * site.manifest.links가 'html'(기본)이면 index.html의 앱 정보 링크를 <언어>/manifest.webmanifest로 바꾸고 홈 화면 이름(iOS)도 옮긴다.
 * page(site.pages의 하나)를 주면 그 도구 쪽(<path>index.html)을 옮긴다: 검색 정보·언어 고르기 줄은 그 쪽 주소로, <base href="../">는 그 쪽 폴더,
 * 앱 정보 링크는 그 쪽에서 앱 뿌리로 가는 href="../manifest.webmanifest"(경로 한 단계마다 ../)를 ../<언어>/manifest.webmanifest로 바꾼다.
 */
/**
 * 링크 하나를 그 언어 쪽으로. 도구 쪽(page)의 상대 링크(../ — 앱 뿌리 등)는 그 쪽 주소에서 풀어 본다:
 * languageUrl은 상대 주소를 앱 뿌리에서 풀어, 도구 쪽의 ../가 앱 밖(사이트 뿌리)으로 나갔다.
 * 언어 주소로 바뀌지 않는 링크(한국어 쪽, 앱 밖·도구 폴더 안 파일)는 원래 상대 주소를 그대로 둔다(그 쪽 폴더에서 같은 곳을 가리킨다)
 */
function localHref(value, language, page) {
  if (!page || /^(?:[a-z][a-z\d+.-]*:|\/\/|#|\/)/i.test(value)) return languageUrl(value, language);
  const absolute = new URL(value, page.url).href;
  const localized = languageUrl(absolute, language);
  return localized === absolute ? value : localized;
}

export function localizeHtml(html, language, site, page = null) {
  html=html.replace(/<!-- localized-metadata:start -->[\s\S]*?<!-- localized-metadata:end -->/,`<!-- localized-metadata:start -->${page ? site.renderMetadata(language, page) : site.renderMetadata(language)}<!-- localized-metadata:end -->`);
  const body=html.indexOf('<body');
  let raw=false;
  html=html.slice(0,body)+html.slice(body).replace(/<[^>]+>|[^<]+/g,token=>{
    if(token.startsWith('<')){
      if(/^<(?:script|style)\b/i.test(token))raw=true;
      if(/^<\/(?:script|style)>/i.test(token))raw=false;
      return raw?token:token.replace(/\b(alt|title|aria-label|placeholder|href)="([^"]*)"/g,(_,name,value)=>`${name}="${escape(name==='href'?localHref(decode(value),language,page):translate(decode(value),language))}"`);
    }
    if(raw)return token;
    const translated=translate(decode(token),language);
    return translated===decode(token)?token:(token.match(/^\s*/)?.[0]??'')+escape(translated)+(token.match(/\s*$/)?.[0]??'');
  });
  const pageUrl = page ? page.url : site.metadata.url;
  const navigation = `<nav data-static-languages aria-label="Language">${languages.map(item => `<a href="${languageUrl(pageUrl,item.code)}" lang="${item.code}" hreflang="${item.code}"${item.code===language?' aria-current="true"':''}>${item.label}</a>`).join(' · ')}</nav>`;
  if (html.includes('data-static-languages')) html=html.replace(/<nav data-static-languages[^>]*>[\s\S]*?<\/nav>/,navigation);
  else html=html.replace(/(<main\b[^>]*>)/,'$1'+navigation);
  html=html.replace(/<html lang="[^"]*"/,`<html lang="${language}"`);
  if(language!=='ko'){
    html=html.replace('<head>','<head>\n    <base href="../">');
    if(site.manifest?.links!=='metadata'){
      // 홈 화면에 추가하면 그 언어 페이지로 열리게 언어별 앱 정보를 가리키고, iOS 홈 화면 이름도 옮긴다
      const up = page ? '../'.repeat(page.path.split('/').length - 1) : './';
      html=html.replace(`href="${up}manifest.webmanifest"`,`href="${up}${language}/manifest.webmanifest"`);
      html=html.replace(/(<meta name="apple-mobile-web-app-title" content=")([^"]*)"/,(_,head,title)=>head+escape(translate(decode(title),language))+'"');
    }
  }
  return html;
}

/**
 * 개발 서버: 도구 쪽의 언어 주소(<path><언어>/, <path><언어>/index.html)를 그 쪽 HTML(<path>index.html)로 보낸다.
 * 처음 주소(originalUrl)는 그대로라 transformIndexHtml이 그 언어로 옮긴다. 앞에 base가 붙어 있어도 된다.
 */
export function pageLanguageRewrite(site) {
  const routes = (site.pages ?? []).map(page => ({ page, pattern: new RegExp('^(.*/)?' + escapeRegExp(page.path) + '(?:en|ja|zh-CN|de)/(?:index\\.html)?$') }));
  return (req, _res, next) => {
    const url = req.url ?? '';
    const at = url.search(/[?#]/);
    const path = at < 0 ? url : url.slice(0, at);
    for (const { page, pattern } of routes) {
      const match = path.match(pattern);
      if (match) { req.url = (match[1] ?? '/') + page.html + (at < 0 ? '' : url.slice(at)); break; }
    }
    next();
  };
}

/**
 * Vite 플러그인: 개발 서버는 주소의 언어로 옮겨 주고, 빌드는 dist/<언어>/index.html을 쓴다(앱 정보 파일은 siteMetadata가 쓴다).
 * 도구 쪽(site.pages)은 빌드 때 dist/<path><언어>/index.html, 개발 서버에서는 <path><언어>/ 주소도 그 쪽을 그 언어로 준다.
 */
export function siteLocalization(site){
 const pages=site.pages??[];
 let root=process.cwd();
 const plugin={
  name:'opencad-localized-pages',enforce:'post',
  configResolved(config){root=config.root;},
  transformIndexHtml:{order:'post',handler(html,ctx){return localizeHtml(html,currentLanguage(new URL(ctx.originalUrl??ctx.path,'http://localhost').href),site,pageOfHtml(site,ctx,root));}},
  writeBundle(options){
    const root=options.dir??'dist';const html=readFileSync(join(root,'index.html'),'utf8');
    for(const{code}of languages.filter(item=>item.code!=='ko')){
      mkdirSync(join(root,code),{recursive:true});writeFileSync(join(root,code,'index.html'),localizeHtml(html,code,site));
    }
    for(const page of pages){
      const source=join(root,page.html);
      if(!existsSync(source))throw new Error(`siteLocalization: tool page ${page.html} was not built. Add it to build.rollupOptions.input (siteInputs(site) lists every page).`);
      const pageHtml=readFileSync(source,'utf8');
      for(const{code}of languages.filter(item=>item.code!=='ko')){
        mkdirSync(join(root,page.path,code),{recursive:true});writeFileSync(join(root,page.path,code,'index.html'),localizeHtml(pageHtml,code,site,page));
      }
    }
  },
 };
 if(pages.length)plugin.configureServer=server=>{server.middlewares.use(pageLanguageRewrite(site));};
 return plugin;
}

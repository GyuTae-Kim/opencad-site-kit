import type { Plugin } from 'vite';
import type { Site, SitePage } from './site-metadata.mjs';
export function siteMetadata(site: Site, options?: { nojekyll?: boolean }): Plugin;
/** 빌드 입력: { index: <root>/index.html, '<도구 쪽 경로>': <root>/<path>index.html } (root 기본 process.cwd()) */
export function siteInputs(site: Pick<Site, 'pages'>, root?: string): Record<string, string>;
/** Vite 문맥(ctx.filename, 없으면 ctx.path)에서 이 HTML의 도구 쪽 — 앱의 첫 쪽이면 null */
export function pageOfHtml(site: Pick<Site, 'pages'>, ctx: { filename?: string; path?: string } | undefined, root: string): SitePage | null;

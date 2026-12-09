import type { SiteRoutes } from '../i18n/core.mjs';

export const OPENCAD_HOST: 'gyutae-kim.github.io';
export const OPENCAD_SITE: { routes: SiteRoutes; untranslated: string[] };
export type OpenCadTool = 'portfolio' | 'dwgdxf' | 'nc' | 'step' | 'skp' | 'ifc';
export const OPENCAD_ANALYTICS: {
  measurementId: string;
  host: string;
  consentKey: string;
  internalKey: string;
  apps: Record<OpenCadTool, { path: string; title: string; group: string; site?: boolean; pages?: readonly { path: string; title?: string }[] }>;
  ads: {
    client: string;
    slots: Record<Exclude<OpenCadTool, 'portfolio'>, string>;
    privacyUrl: string;
    quietKey: string;
    quietReferrer(url: URL): boolean;
  };
  sourceTool(url: URL): string | null;
};

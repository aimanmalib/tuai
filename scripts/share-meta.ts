// Link preview tags and site icon files for the page head (docs/decisions/0018-share-preview.md).
// Every value comes from config/tuai.json (`project.siteUrl`, `web.share`, `web.defaultLocale`) or the lang files;
// this module only arranges them. `shareTags` is pure so tests can check the tags without a build.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import type { TuaiConfig } from '../src/config.ts';
import { escapeHtml } from './og/card.ts';

export interface HeadTag {
  tag: 'title' | 'meta' | 'link';
  attrs: Record<string, string>;
  text?: string;
}

/** Text the tags need from each catalogue's `web` block. */
interface ShareText {
  title: string;
  description: string;
  imageAlt: string;
}

const IMAGE_TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
const FILE_TYPES: Record<string, string> = { ...IMAGE_TYPES, svg: 'image/svg+xml', ico: 'image/x-icon' };

const extOf = (path: string): string => path.split('.').pop()?.toLowerCase() ?? '';

/** `web.title`, `web.meta.description` and `web.meta.imageAlt` of one catalogue; a missing one stops the build. */
export function shareText(messages: unknown, locale: string): ShareText {
  const web = (messages as { web?: Record<string, unknown> } | undefined)?.web ?? {};
  const meta = (web.meta ?? {}) as Record<string, unknown>;
  const pick = (value: unknown, key: string): string => {
    if (typeof value !== 'string' || value.trim() === '') throw new Error(`share preview: lang/${locale}.json has no web.${key}`);
    return value;
  };
  return { title: pick(web.title, 'title'), description: pick(meta.description, 'meta.description'), imageAlt: pick(meta.imageAlt, 'meta.imageAlt') };
}

/** Content hash of a served file, added as `?v=` so a cached copy of an older image is not shown. */
export const contentVersion = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex').slice(0, 12);

/**
 * Every head tag of the link preview and the site icons, in the default locale. `catalogues` holds each locale's
 * messages; every one must carry the text, so a missing translation stops the build instead of the preview.
 */
export function shareTags(config: TuaiConfig, catalogues: Record<string, unknown>, imageVersion: string): HeadTag[] {
  const share = config.web.share;
  if (!share) throw new Error('share preview: config/tuai.json has no web.share block');
  const site = config.project.siteUrl;
  if (!/^https:\/\/[^/]+$/.test(site)) throw new Error('share preview: project.siteUrl must be an https origin without a trailing slash');
  const locale = config.web.defaultLocale;
  for (const [code, messages] of Object.entries(catalogues)) shareText(messages, code);
  const text = shareText(catalogues[locale], locale);
  const imageType = IMAGE_TYPES[extOf(share.image)];
  if (!imageType) throw new Error(`share preview: web.share.image must be a PNG or JPEG, not ${share.image}`);
  const ogLocale = (code: string): string => {
    const tag = share.ogLocales[code as 'en' | 'ms'];
    if (!tag) throw new Error(`share preview: web.share.ogLocales has no entry for ${code}`);
    return tag;
  };
  const pageUrl = `${site}/`;
  const imageUrl = `${site}${share.image}?v=${imageVersion}`;
  const prop = (property: string, content: string): HeadTag => ({ tag: 'meta', attrs: { property, content } });
  const name = (n: string, content: string): HeadTag => ({ tag: 'meta', attrs: { name: n, content } });
  const icoSizes = share.faviconIcoSizes.map((n) => `${n}x${n}`).join(' ');
  const touch = `${share.appleTouchIconSize}x${share.appleTouchIconSize}`;
  return [
    { tag: 'title', attrs: {}, text: text.title },
    name('description', text.description),
    { tag: 'link', attrs: { rel: 'icon', type: FILE_TYPES.svg ?? '', href: share.favicon } },
    { tag: 'link', attrs: { rel: 'icon', href: share.faviconIco, sizes: icoSizes } },
    { tag: 'link', attrs: { rel: 'apple-touch-icon', sizes: touch, href: share.appleTouchIcon } },
    { tag: 'link', attrs: { rel: 'canonical', href: pageUrl } },
    prop('og:type', 'website'),
    prop('og:site_name', share.siteName),
    prop('og:url', pageUrl),
    prop('og:title', text.title),
    prop('og:description', text.description),
    prop('og:image', imageUrl),
    prop('og:image:type', imageType),
    prop('og:image:width', String(share.imageWidth)),
    prop('og:image:height', String(share.imageHeight)),
    prop('og:image:alt', text.imageAlt),
    prop('og:locale', ogLocale(locale)),
    ...Object.keys(catalogues).filter((c) => c !== locale).map((c) => prop('og:locale:alternate', ogLocale(c))),
    name('twitter:card', share.twitterCard),
    name('twitter:title', text.title),
    name('twitter:description', text.description),
    name('twitter:image', imageUrl),
    name('twitter:image:alt', text.imageAlt),
  ];
}

export function renderTag({ tag, attrs, text }: HeadTag): string {
  const attrText = Object.entries(attrs).map(([k, v]) => ` ${k}="${escapeHtml(v)}"`).join('');
  return tag === 'title' ? `<title>${escapeHtml(text ?? '')}</title>` : `<${tag}${attrText} />`;
}

/** Puts the tags before `</head>`. The page source must not set its own title, description or icon. */
export function applyShareTags(html: string, tags: readonly HeadTag[]): string {
  const at = html.search(/<\/head>/i);
  if (at < 0) throw new Error('share preview: index.html has no </head>');
  // Only the head is checked: the body's inline SVG figures carry their own <title>.
  if (/<title[\s>]|<meta\s+name="description"|<link\s[^>]*rel="(?:icon|apple-touch-icon)"/i.test(html.slice(0, at))) {
    throw new Error('share preview: index.html sets its own title, description or icon; they come from config and lang');
  }
  const block = tags.map((t) => `    ${renderTag(t)}\n`).join('');
  return `${html.slice(0, at).trimEnd()}\n${block}  ${html.slice(at)}`;
}

/** The repo file behind every site path in `web.share.files`; a missing file stops the build. */
export function shareFiles(config: TuaiConfig, root: string): { path: string; type: string; file: string }[] {
  return Object.entries(config.web.share.files).map(([path, src]) => {
    const file = resolve(root, src);
    if (!existsSync(file)) throw new Error(`share preview: ${src} (served at ${path}) does not exist`);
    const type = FILE_TYPES[extOf(path)];
    if (!type) throw new Error(`share preview: no content type for ${path}`);
    return { path, type, file };
  });
}

/** Loads every `lang/<code>.json` named in `web.share.ogLocales`. */
export function loadCatalogues(config: TuaiConfig, root: string): Record<string, unknown> {
  const codes = Object.keys(config.web.share.ogLocales);
  return Object.fromEntries(codes.map((c) => [c, JSON.parse(readFileSync(resolve(root, `lang/${c}.json`), 'utf8')) as unknown]));
}

/** Vite plugin: the same head tags in dev and build, the icon and image files served in dev and written into the build. */
export function shareMetaPlugin(config: TuaiConfig, root: string): Plugin {
  const files = shareFiles(config, root);
  const image = files.find((f) => f.path === config.web.share.image);
  if (!image) throw new Error(`share preview: web.share.files has no source file for ${config.web.share.image}`);
  const tags = shareTags(config, loadCatalogues(config, root), contentVersion(readFileSync(image.file)));
  return {
    name: 'tuai-share-meta',
    transformIndexHtml: { order: 'pre', handler: (html) => applyShareTags(html, tags) },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0];
        const f = files.find((x) => x.path === path);
        if (!f) return next();
        res.setHeader('Content-Type', f.type);
        res.end(readFileSync(f.file));
      });
    },
    generateBundle() {
      for (const f of files) this.emitFile({ type: 'asset', fileName: f.path.slice(1), source: readFileSync(f.file) });
    },
  };
}

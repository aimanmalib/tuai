import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadConfig, REPO_ROOT, type TuaiConfig } from '../src/config.ts';
import { applyShareTags, loadCatalogues, renderTag, shareFiles, shareMetaPlugin, shareTags } from '../scripts/share-meta.ts';

const config = loadConfig();
const catalogues = loadCatalogues(config, REPO_ROOT);
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const html = (tags = shareTags(config, catalogues, 'abc123def456')) => tags.map(renderTag).join('\n');
const attr = (out: string, key: string, name: string): string | undefined =>
  new RegExp(`<meta ${key}="${name.replace(/:/g, ':')}" content="([^"]*)"`).exec(out)?.[1];

describe('share preview tags', () => {
  const out = html();
  const en = catalogues[config.web.defaultLocale] as { web: { title: string; meta: { description: string; imageAlt: string } } };

  it('carries every Open Graph and card tag from config and the default locale', () => {
    for (const p of ['og:type', 'og:site_name', 'og:url', 'og:title', 'og:description', 'og:image', 'og:image:type',
      'og:image:width', 'og:image:height', 'og:image:alt', 'og:locale', 'og:locale:alternate']) {
      expect(attr(out, 'property', p), p).toBeTruthy();
    }
    for (const n of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt']) {
      expect(attr(out, 'name', n), n).toBeTruthy();
    }
    expect(attr(out, 'property', 'og:title')).toBe(en.web.title);
    expect(attr(out, 'name', 'twitter:card')).toBe(config.web.share.twitterCard);
    expect(attr(out, 'property', 'og:image:width')).toBe(String(config.web.share.imageWidth));
    expect(attr(out, 'property', 'og:locale')).toBe(config.web.share.ogLocales[config.web.defaultLocale]);
    expect(out).toContain(`<title>${en.web.title}</title>`);
  });

  it('gives an absolute https image address with a content version', () => {
    const image = attr(out, 'property', 'og:image') ?? '';
    expect(image).toBe(`${config.project.siteUrl}${config.web.share.image}?v=abc123def456`);
    expect(image.startsWith('https://')).toBe(true);
    expect(attr(out, 'name', 'twitter:image')).toBe(image);
    expect(attr(out, 'property', 'og:url')).toBe(`${config.project.siteUrl}/`);
  });

  it('links the icon files named in config', () => {
    const s = config.web.share;
    expect(out).toContain(`rel="icon" type="image/svg+xml" href="${s.favicon}"`);
    expect(out).toContain(`href="${s.faviconIco}" sizes="${s.faviconIcoSizes.map((n) => `${n}x${n}`).join(' ')}"`);
    expect(out).toContain(`rel="apple-touch-icon" sizes="${s.appleTouchIconSize}x${s.appleTouchIconSize}"`);
    expect(out).toContain(`rel="canonical" href="${config.project.siteUrl}/"`);
  });

  it('escapes HTML in every value', () => {
    const c = clone(catalogues) as Record<string, { web: { title: string } }>;
    for (const k of Object.keys(c)) c[k]!.web.title = 'A & <b> "q"';
    const o = html(shareTags(config, c, 'v'));
    expect(o).toContain('<title>A &amp; &lt;b&gt; &quot;q&quot;</title>');
    expect(o).toContain('content="A &amp; &lt;b&gt; &quot;q&quot;"');
    expect(o).not.toContain('<b>');
  });

  it('stops on a missing text in any locale', () => {
    for (const code of Object.keys(catalogues)) {
      const c = clone(catalogues) as Record<string, { web: { meta: Record<string, string> } }>;
      delete c[code]!.web.meta.imageAlt;
      expect(() => shareTags(config, c, 'v')).toThrow(`lang/${code}.json has no web.meta.imageAlt`);
    }
  });

  it('stops without web.share or with a site address that is not https', () => {
    const noShare = clone(config) as Partial<TuaiConfig['web']> & TuaiConfig;
    delete (noShare.web as Partial<TuaiConfig['web']>).share;
    expect(() => shareTags(noShare, catalogues, 'v')).toThrow('no web.share block');
    const http = clone(config);
    http.project.siteUrl = 'http://example.org';
    expect(() => shareTags(http, catalogues, 'v')).toThrow('https origin');
  });

  it('stops when a served file is missing', () => {
    const c = clone(config);
    c.web.share.files[c.web.share.image] = 'brand/missing.png';
    expect(() => shareFiles(c, REPO_ROOT)).toThrow('brand/missing.png');
    expect(() => shareMetaPlugin(c, REPO_ROOT)).toThrow('brand/missing.png');
  });
});

describe('page head', () => {
  const source = readFileSync(resolve(REPO_ROOT, 'web/index.html'), 'utf8');

  it('leaves title, description and icons to the build', () => {
    expect(source.slice(0, source.indexOf('</head>'))).not.toMatch(/<title[\s>]|name="description"|rel="icon"|data:image/);
    const out = applyShareTags(source, shareTags(config, catalogues, 'v'));
    expect(out.indexOf('<meta property="og:image"')).toBeLessThan(out.indexOf('</head>'));
    expect(out.slice(out.indexOf('<body>'))).toBe(source.slice(source.indexOf('<body>')));
  });

  it('refuses a page that sets its own title', () => {
    expect(() => applyShareTags('<head><title>x</title></head>', [])).toThrow('sets its own title');
    expect(() => applyShareTags('<head><link rel="icon" href="/x.ico" /></head>', [])).toThrow('own title, description or icon');
    expect(applyShareTags('<head></head><body><svg><title>t</title></svg></body>', [])).toContain('<svg><title>t</title>');
  });
});

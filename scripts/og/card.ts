// Pure helpers for the link preview image and the site icons (docs/decisions/0018-share-preview.md).
// They fill scripts/og/card.html from config/tuai.json, the default locale's text, the page's colour tokens
// and brand/logo.svg. No file or browser access here, so tests can recompute the input hash.
import { createHash } from 'node:crypto';
import type { TuaiConfig } from '../../src/config.ts';

export const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface CardSources {
  config: TuaiConfig;
  /** The default locale's message catalogue. */
  messages: unknown;
  template: string;
  /** The page stylesheet; only its first `:root` block is used. */
  css: string;
  logoSvg: string;
}

/** The first `:root { ... }` block of the page stylesheet: colours and font stacks shared with the card. */
export function rootTokens(css: string): string {
  const match = /:root\s*\{[^}]*\}/.exec(css);
  if (!match) throw new Error('preview card: the page stylesheet has no :root block');
  return match[0];
}

/** Replaces every `{{slot}}`; an unknown slot stops the render. */
export function fillSlots(template: string, slots: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = slots[key];
    if (value === undefined) throw new Error(`preview card: card.html has an unknown slot {{${key}}}`);
    return value;
  });
}

/** A message from the `web` block of a catalogue; a missing or empty one stops the render. */
export function webText(messages: unknown, key: string): string {
  const value = (messages as { web?: Record<string, unknown> })?.web?.[key];
  if (typeof value !== 'string' || value === '') throw new Error(`preview card: lang has no web.${key}`);
  return value;
}

const decorative = (svg: string): string => svg.replace('<svg ', '<svg aria-hidden="true" ');

/** The brand mark without its square: the stalk alone, drawn large on the card. */
export function stalkOnly(logoSvg: string): string {
  const out = logoSvg.replace(/<rect\b[^>]*\/>/, '');
  if (out === logoSvg) throw new Error('preview card: brand/logo.svg has no <rect> background to drop');
  return decorative(out);
}

export function cardHtml(src: CardSources): string {
  const { share, defaultLocale } = src.config.web;
  return fillSlots(src.template, {
    lang: defaultLocale,
    tokens: rootTokens(src.css),
    width: String(share.imageWidth),
    height: String(share.imageHeight),
    stalk: stalkOnly(src.logoSvg),
    siteName: escapeHtml(share.siteName),
    tagline: escapeHtml(webText(src.messages, 'tagline')),
    host: escapeHtml(new URL(src.config.project.siteUrl).host),
  });
}

/** One square icon page. `square` drops the rounded corners, for the Apple touch icon (iOS rounds it itself). */
export function iconHtml(logoSvg: string, size: number, square: boolean): string {
  let svg = logoSvg.replace('<svg ', `<svg width="${size}" height="${size}" `);
  if (square) svg = svg.replace(/ rx="[^"]*"/, '');
  return `<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block}</style></head><body>${svg}</body></html>`;
}

export interface RenderJob {
  /** Repo file written. */
  out: string;
  html: string;
  width: number;
  height: number;
  /** Keep transparent corners (favicon sizes). */
  transparent: boolean;
}

/** Every page the image script captures, in a fixed order. The ICO is assembled from the favicon sizes. */
export function renderJobs(src: CardSources): { card: RenderJob; touch: RenderJob; favicons: RenderJob[] } {
  const s = src.config.web.share;
  const file = (path: string): string => {
    const f = s.files[path];
    if (!f) throw new Error(`preview card: web.share.files has no source file for ${path}`);
    return f;
  };
  const n = s.appleTouchIconSize;
  return {
    card: { out: file(s.image), html: cardHtml(src), width: s.imageWidth, height: s.imageHeight, transparent: false },
    touch: { out: file(s.appleTouchIcon), html: iconHtml(src.logoSvg, n, true), width: n, height: n, transparent: false },
    favicons: s.faviconIcoSizes.map((k) => ({ out: file(s.faviconIco), html: iconHtml(src.logoSvg, k, false), width: k, height: k, transparent: true })),
  };
}

/** Hash of everything the images are drawn from; brand/og.json records it so a test sees a stale image. */
export function inputHash(src: CardSources): string {
  const j = renderJobs(src);
  const s = src.config.web.share;
  const parts = [j.card, j.touch, ...j.favicons].map((r) => [r.out, r.width, r.height, r.transparent, r.html]);
  const fmt = s.image.endsWith('.png') ? 'png' : 'jpeg';
  return createHash('sha256').update(JSON.stringify({ fmt, parts })).digest('hex');
}

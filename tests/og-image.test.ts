// The committed preview image and icons match config/tuai.json and are not stale (docs/decisions/0018-share-preview.md).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardHtml, escapeHtml, iconHtml, inputHash, stalkOnly } from '../scripts/og/card.ts';
import { packIco, pngSize, readIco } from '../scripts/og/ico.ts';
import { loadCardSources, ogRecordPath, repoFile } from '../scripts/og/sources.ts';

const src = loadCardSources();
const share = src.config.web.share;
const file = (sitePath: string): Buffer => readFileSync(repoFile(share.files[sitePath] ?? `missing${sitePath}`));

function jpegSize(b: Buffer): { width: number; height: number } {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i += 1; continue; }
    const marker = b[i + 1] ?? 0;
    if (marker >= 0xc0 && marker <= 0xc2) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error('no JPEG frame header');
}

describe('preview image and icons (committed files)', () => {
  it('has the preview image at the configured size and within the byte budget', () => {
    const img = file(share.image);
    const size = share.image.endsWith('.png') ? pngSize(img) : jpegSize(img);
    expect(size).toEqual({ width: share.imageWidth, height: share.imageHeight });
    expect(img.length).toBeLessThanOrEqual(share.imageMaxKb * 1024);
  });

  it('has an Apple touch icon PNG at the configured size', () => {
    const n = share.appleTouchIconSize;
    expect(pngSize(file(share.appleTouchIcon))).toEqual({ width: n, height: n });
  });

  it('has favicon.ico holding one PNG per configured size', () => {
    const sizes = readIco(file(share.faviconIco)).map((png) => pngSize(png).width);
    expect(sizes).toEqual(share.faviconIcoSizes);
  });

  it('was drawn from the current text, colours, template and logo (run npm run og after changing them)', () => {
    const record = JSON.parse(readFileSync(repoFile(ogRecordPath), 'utf8')) as { inputHash: string };
    expect(record.inputHash).toBe(inputHash(src));
  });
});

describe('preview card helpers', () => {
  it('fills every slot of the template with escaped text', () => {
    const html = cardHtml({ ...src, messages: { web: { tagline: 'a & <b> "c"' } } });
    expect(html).not.toMatch(/\{\{\w+\}\}/);
    expect(html).toContain('a &amp; &lt;b&gt; &quot;c&quot;');
    expect(html).toContain(new URL(src.config.project.siteUrl).host);
  });

  it('stops on a missing tagline or an unknown slot', () => {
    expect(() => cardHtml({ ...src, messages: { web: {} } })).toThrow(/web\.tagline/);
    expect(() => cardHtml({ ...src, template: '{{nope}}' })).toThrow(/\{\{nope\}\}/);
  });

  it('draws the touch icon square and keeps the favicon corners', () => {
    expect(iconHtml(src.logoSvg, 180, true)).not.toMatch(/ rx="/);
    expect(iconHtml(src.logoSvg, 32, false)).toMatch(/ rx="/);
    expect(stalkOnly(src.logoSvg)).not.toMatch(/<rect/);
  });

  it('changes the input hash when the default tagline changes', () => {
    const other = { web: { ...(src.messages as { web: object }).web, tagline: 'x' } };
    expect(inputHash({ ...src, messages: other })).not.toBe(inputHash(src));
  });

  it('round trips PNG entries through the ICO container', () => {
    const png = (n: number) => {
      const b = Buffer.alloc(33);
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
      b.writeUInt32BE(n, 16);
      b.writeUInt32BE(n, 20);
      return b;
    };
    const ico = packIco([png(32), png(48)]);
    expect(ico.readUInt16LE(4)).toBe(2);
    expect(readIco(ico).map((p) => pngSize(p).width)).toEqual([32, 48]);
    expect(escapeHtml('&')).toBe('&amp;');
  });
});

// Reads the files the preview image and icons are drawn from. Shared by the image script and its test.
import { readFileSync } from 'node:fs';
import { loadConfig } from '../../src/config.ts';
import type { CardSources } from './card.ts';

export const repoRoot = new URL('../../', import.meta.url);
export const repoFile = (path: string): URL => new URL(path, repoRoot);
export const ogRecordPath = 'brand/og.json';

export function loadCardSources(): CardSources {
  const config = loadConfig();
  const read = (path: string) => readFileSync(repoFile(path), 'utf8');
  return {
    config,
    messages: JSON.parse(read(`lang/${config.web.defaultLocale}.json`)),
    template: read('scripts/og/card.html'),
    css: read('web/src/style.css'),
    logoSvg: read(config.web.share.files[config.web.share.favicon] ?? 'brand/logo.svg').trim(),
  };
}

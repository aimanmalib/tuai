// Draws the link preview image, the Apple touch icon and favicon.ico with headless Chromium
// (docs/decisions/0018-share-preview.md). Run by hand after changing the preview text, colours, template or
// brand mark: `npm run og`. The output files are committed, so building the site never needs a browser.
import { writeFileSync } from 'node:fs';
import { chromium, type Browser } from '@playwright/test';
import { inputHash, renderJobs, type RenderJob } from './og/card.ts';
import { packIco } from './og/ico.ts';
import { loadCardSources, ogRecordPath, repoFile } from './og/sources.ts';

const src = loadCardSources();
const share = src.config.web.share;
const jobs = renderJobs(src);

async function capture(browser: Browser, job: RenderJob, type: 'png' | 'jpeg'): Promise<Buffer> {
  const page = await browser.newPage({ viewport: { width: job.width, height: job.height }, deviceScaleFactor: 1 });
  try {
    await page.setContent(job.html, { waitUntil: 'load' });
    await page.evaluate('document.fonts.ready.then(() => undefined)');
    return await page.screenshot({ type, omitBackground: job.transparent, ...(type === 'jpeg' ? { quality: 85 } : {}) });
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch();
try {
  const card = await capture(browser, jobs.card, share.image.endsWith('.png') ? 'png' : 'jpeg');
  if (card.length > share.imageMaxKb * 1024) {
    throw new Error(`preview image is ${Math.ceil(card.length / 1024)} KB, over web.share.imageMaxKb ${share.imageMaxKb}`);
  }
  writeFileSync(repoFile(jobs.card.out), card);
  writeFileSync(repoFile(jobs.touch.out), await capture(browser, jobs.touch, 'png'));
  const icons: Buffer[] = [];
  for (const job of jobs.favicons) icons.push(await capture(browser, job, 'png'));
  const icoOut = jobs.favicons[0]?.out;
  if (icoOut) writeFileSync(repoFile(icoOut), packIco(icons));
  writeFileSync(repoFile(ogRecordPath), `${JSON.stringify({ inputHash: inputHash(src) }, null, 2)}\n`);
  console.log(`wrote ${jobs.card.out} (${Math.ceil(card.length / 1024)} KB), ${jobs.touch.out}, ${icoOut} and ${ogRecordPath}`);
} finally {
  await browser.close();
}

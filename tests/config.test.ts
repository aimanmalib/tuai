import { decodeCashAddress } from '@bitauth/libauth';
import { describe, expect, it } from 'vitest';
import { loadConfig, validateConfig, type TuaiConfig } from '../src/config.ts';
import { flatKeys, loadMessages, t } from '../src/i18n.ts';

const clone = (): TuaiConfig => structuredClone(loadConfig());

describe('config/tuai.json', () => {
  it('loads and validates', () => {
    expect(validateConfig(loadConfig())).toEqual([]);
  });

  it('gives the banner prizeAddress as a valid mainnet token-aware cashaddr', () => {
    // The prize and vote address of this entry: a checksum or type typo must fail here, not on the live banner.
    const decoded = decodeCashAddress(loadConfig().banner.prizeAddress);
    if (typeof decoded === 'string') throw new Error(`banner.prizeAddress: ${decoded}`);
    expect(decoded.prefix).toBe('bitcoincash');
    expect(decoded.type).toBe('p2pkhWithTokens');
  });

  it('defines every network with a delay', () => {
    const c = loadConfig();
    for (const n of ['mock', 'chipnet', 'mainnet'] as const) {
      expect(c.networks[n].activationDelayBlocks).toBeGreaterThan(0);
    }
  });

  it('rejects a threshold above the operator count', () => {
    const c = clone();
    c.operators.threshold = c.operators.total + 1;
    expect(validateConfig(c).join()).toMatch(/operators.threshold/);
  });

  it('keeps the live numbers refresh inside 5..60 seconds', () => {
    for (const seconds of [4, 61, 7.5, 0]) {
      const c = clone();
      c.web.statsRefreshSeconds = seconds;
      expect(validateConfig(c).join()).toMatch(/web\.statsRefreshSeconds/);
    }
  });

  it('keeps the chain check re-reads inside 1..10', () => {
    for (const n of [0, 11, 2.5]) {
      const c = clone();
      c.web.chainCheckAttempts = n;
      expect(validateConfig(c).join()).toMatch(/web\.chainCheckAttempts/);
    }
  });

  it('keeps the wallet balance refresh inside 3..60 seconds', () => {
    for (const seconds of [2, 61, 4.5, 0]) {
      const c = clone();
      c.web.walletBalanceRefreshSeconds = seconds;
      expect(validateConfig(c).join()).toMatch(/web\.walletBalanceRefreshSeconds/);
    }
    expect(validateConfig(clone()).join()).not.toMatch(/walletBalanceRefreshSeconds/);
  });

  it('rejects a tree deeper than 32 levels', () => {
    const c = clone();
    c.tree.maxDepth = 33;
    expect(validateConfig(c).join()).toMatch(/maxDepth/);
  });

  it('rejects a shard count outside 1..64', () => {
    for (const shards of [0, 65, 1.5]) {
      const c = clone();
      c.pool.shards = shards;
      expect(validateConfig(c).join()).toMatch(/pool\.shards/);
    }
  });

  it('rejects an invalid cost comparison setup', () => {
    const c = clone();
    c.cost.recipientCounts = [0];
    c.cost.sponsorCategory = 'xyz';
    const problems = validateConfig(c).join();
    expect(problems).toMatch(/cost.recipientCounts/);
    expect(problems).toMatch(/cost.sponsorCategory/);
  });

  it('keeps the banner deck, repository, first commit and note well formed', () => {
    const cases: [(c: TuaiConfig) => void, RegExp][] = [
      [(c) => (c.banner.deckUrl = 'https://example.org/deck.pdf'), /banner\.deckUrl/],
      [(c) => (c.banner.deckUrl = '/deck/../x.pdf'), /banner\.deckUrl/],
      [(c) => (c.banner.repoUrl = `${c.project.repoUrl}-other`), /banner\.repoUrl/],
      [(c) => (c.banner.firstCommit = 'd99169c'), /banner\.firstCommit/],
      [(c) => ((c.banner as { note: unknown }).note = 'yes'), /banner\.note/],
    ];
    for (const [change, problem] of cases) {
      const c = clone();
      change(c);
      expect(validateConfig(c).join()).toMatch(problem);
    }
  });

  it('rejects a sponsor API interval below one minute', () => {
    const c = clone();
    c.sponsorApi.minIntervalSeconds = 10;
    expect(validateConfig(c).join()).toMatch(/minIntervalSeconds/);
  });

  it('rejects malformed operator keys and categories', () => {
    const c = clone();
    c.operators.publicKeys = ['02', '03', '04'];
    c.networks.chipnet.rewardCategory = 'xyz';
    const problems = validateConfig(c).join();
    expect(problems).toMatch(/publicKeys/);
    expect(problems).toMatch(/rewardCategory/);
  });

  it('rejects a timelock that does not fit a relative block lock', () => {
    const c = clone();
    c.networks.mainnet.activationDelayBlocks = 70_000;
    expect(validateConfig(c).join()).toMatch(/activationDelayBlocks/);
  });
});

describe('web.share (link preview and icons)', () => {
  it('names a missing share block', () => {
    const c = clone();
    delete (c.web as Partial<TuaiConfig['web']>).share;
    expect(validateConfig(c).join()).toMatch(/web\.share is missing/);
  });

  it('rejects a card type other than the large image card', () => {
    const c = clone();
    (c.web.share as { twitterCard: string }).twitterCard = 'summary';
    expect(validateConfig(c).join()).toMatch(/web\.share\.twitterCard/);
  });

  it('rejects an image path that is not a site path', () => {
    const c = clone();
    c.web.share.image = 'og.png';
    expect(validateConfig(c).join()).toMatch(/web\.share\.image/);
  });

  it('rejects an image budget above 300 KB and a served path with no source file', () => {
    const c = clone();
    c.web.share.imageMaxKb = 301;
    c.web.share.files = { ...c.web.share.files, [c.web.share.appleTouchIcon]: '' };
    const problems = validateConfig(c).join();
    expect(problems).toMatch(/web\.share\.imageMaxKb/);
    expect(problems).toMatch(/web\.share\.files/);
  });

  it('needs an og locale for the default locale', () => {
    const c = clone();
    c.web.share.ogLocales = { ms: 'ms_MY' };
    expect(validateConfig(c).join()).toMatch(/web\.share\.ogLocales/);
  });
});

describe('lang files', () => {
  it('have the same keys in English and Malay', () => {
    expect(flatKeys(loadMessages('ms')).sort()).toEqual(flatKeys(loadMessages('en')).sort());
  });

  it('fill placeholders', () => {
    expect(t('cli.unknownCommand', { command: 'x' })).toContain('x');
    expect(t('cli.unknownCommand', { command: 'x' }, 'ms')).toContain('x');
  });

  it('throw on a missing key', () => {
    expect(() => t('cli.nope')).toThrow(/Missing message key/);
  });
});

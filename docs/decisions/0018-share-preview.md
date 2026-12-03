# 0018: Link preview image, tags and site icons

Status: accepted, 3 Dec 2026.

## Context

A link to the site shared in a chat app or social network showed no image, title or summary, because the page head
had only a title and a description. The browser tab icon was an inline data URI, so `/favicon.ico` and
`/apple-touch-icon.png` were answered with the page itself. The fix must not change the page body, must not add
packages, and every value that may change (text, sizes, paths, card type) must live in `config/tuai.json` or `lang/`.

## Decision

- `config/tuai.json` `web.share` holds the site name, the preview image path and size, its byte budget (at most
  300 KB, the size above which some chat apps drop the picture), the card type, the icon paths and sizes, the Open
  Graph locale for each page locale, and `files`: the repo file served at each site path. `src/config.ts` validates
  it; a missing block or a wrong value is a named config error.
- Text comes from the default locale (`web.defaultLocale`): the title is the existing `web.title`, the summary and
  the image description are `web.meta.description` and `web.meta.imageAlt` in both `lang/en.json` and `lang/ms.json`.
- The preview image is drawn, not designed in a separate tool: `scripts/og/card.html` uses the page's own colour
  tokens (the first `:root` block of `web/src/style.css`), its serif and the stalk from `brand/logo.svg`, with the
  name, the tagline and the host. The Apple touch icon (square, opaque) and `favicon.ico` (PNG images inside an ICO
  container, assembled in `scripts/og/ico.ts`) are the same logo drawn at their sizes.
- `npm run og` (`scripts/og-image.ts`) renders them with the Playwright Chromium the end to end tests already use.
  The output files are committed so the site build needs no browser. `brand/og.json` records a hash of every input;
  `tests/og-image.test.ts` fails when the text, template, colours or logo change without a new render, and checks
  sizes, the byte budget and the ICO entries against the config.
- A template package (satori and similar) or an icon generator was not used: they add dependencies for a handful of
  static images that the existing browser draws from the page's own styles.

## Head tags

- `scripts/share-meta.ts` builds the head tags from `project.siteUrl`, `web.share` and the default locale's text:
  title, description, the SVG and ICO icons, the Apple touch icon, the canonical address, the Open Graph tags
  (with `og:locale:alternate` for each other locale) and the large image card tags. Every value is HTML escaped.
- The image address is absolute (`project.siteUrl` + `web.share.image`) with `?v=` and the first 12 hex digits of
  the image's SHA-256, so a CDN or chat app copy of an older image is not reused after a new render.
- A Vite plugin (`shareMetaPlugin`, called from `vite.config.ts`) adds the tags before `</head>` in dev and in the
  build, writes each `web.share.files` entry to the site root of the build and serves it in dev. `web/index.html`
  has no title, description or icon of its own; the plugin stops the build if the head sets one, if a text is
  missing in any locale, or if a served file is missing. The page body is unchanged.
- One set of tags for the single page, in the default locale. The page switches language in the browser, so per
  locale or per route prerendering is out of scope.

## Rollback

Revert the commits that add `web.share`, `web.meta`, `scripts/og*`, `scripts/share-meta.ts` and the `brand/` images. The page body does not
depend on any of them.

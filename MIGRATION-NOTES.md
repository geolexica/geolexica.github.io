# Migration notes — standard stack (Astro 7 · Vite 8 · Vue islands · Tailwind 4)

Tracking issue: [#19](https://github.com/geolexica/geolexica.github.io/issues/19)
Date: 2026-12-08

## Starting point (verified, not assumed)

The repo is a deployment-config repo: `@glossarist/concept-browser` provides the
application. `0.7.142` (the pin before this change) already shipped Astro 7, Vite 8,
`@astrojs/vue`, and Tailwind 4, so the "stack" was present — but **the Astro build
was failing** on this site's data and the CLI silently fell back to the old Vite SPA:

```
Astro build failed (**datasets → osgeo** data does not match collection schema.
  **owner**: Expected type `"string"`, received `"object"`
), falling back to Vite SPA
```

Consequences of the fallback: only `index.html` + `404.html` existed, deep links
such as `/dataset/isotc211` returned **HTTP 404**, and no sitemap was emitted. The
migration therefore had to fix the Astro path, not just bump a version.

Two other pre-existing issues surfaced during the survey:

- `isotc204`'s GCR URL (`.../isotc204.gcr`) 404s — the release assets were renamed
  to `isotc204-2025.gcr`. The build skipped the dataset silently.
- `site-config.yml` is read raw by the Astro layouts (camelCase keys such as
  `branding.hostedBy`), while the CLI normalizes snake_case for the client. The
  config is intentionally left camelCase so the Astro-rendered footer keeps
  working.

## Old → new

| Concern | Before | After |
|---|---|---|
| Toolchain pin | `npm install -g @glossarist/concept-browser@0.7.142` | `npm ci` from `package-lock.json`, `@glossarist/concept-browser@0.8.11` |
| Build command | `npx concept-browser build` | `npm run build` (`concept-browser build`) |
| Rendering | Vite SPA fallback (Astro failed) | Astro 7 static output, 2,296 HTML pages |
| Deep links | `404.html` fallback, HTTP 404 | Pre-rendered routes, HTTP 200 |
| Content | In-memory JSON | `.cb-content/` Astro content collections (datasets, concepts, pages) |
| Island | Whole app in a Vite mount | `AppIsland` as a `client:only="vue"` island |
| Sitemap | none | `sitemap-index.xml` + `sitemap-0.xml` via `@astrojs/sitemap` |
| CI install | global npm install | `npm ci` + acceptance suite, `cache: npm` |
| `isotc204` | GCR 404, dataset skipped | `isotc204-2025.gcr`, 313 concepts built |

## Patches (`patches/@glossarist+concept-browser+0.8.11.patch`)

`npm ci` runs `patch-package` via `postinstall`. Three temporary patches:

1. **`scripts/bridge-to-astro.{js,ts}` — owner normalization.**
   The published content schema requires `owner: string`, but the osgeo dataset's
   register carries a structured owner (`{ entity: { name: "OSGeo" } }`). The bridge
   now projects that to `"OSGeo"`. Without it, Astro aborts and the CLI falls back
   to the SPA.
   Remove when upstream accepts structured owners (or normalizes in the bridge).

2. **`src/pages/index.astro` — home title.**
   The package titles the home page with the first dataset in collection order,
   which changed the old `Geolexica` title and made it depend on dataset ordering.
   It now prefers `site-config.yml`'s `title`, falling back to the first dataset.
   Remove when upstream uses the site title for the home page.

3. **`src/pages/[...path].astro` — catch-all title.**
   Same issue for `/about`, `/learn`, `/dataset/:id/stats`, etc. They now use the
   site title, matching the pre-migration `<title>Geolexica</title>`.
   Remove when upstream fixes the catch-all page title.

## Islands and hydration

`src/layouts/Default.astro` renders `<AppIsland client:only="vue" />`. The island
boots the existing Vue app and router; view components stay lazy-loaded. No prose
page has added client JS. Dataset, concept, search, graph, learn, about, stats,
sources, curation, browse, and contributor routes are pre-rendered so they return
`200`; client-only routes that are not in `[...path].astro`'s static-path list
(e.g. `/proposals`, `/editor/...`, `/ontology/...`) still use the `404.html` SPA
shell and therefore return `404` with the app booting, as before.

## Theming

Unchanged semantics. `Default.astro` runs an inline pre-paint script that applies
`.dark` from the `theme` cookie or `prefers-color-scheme`, so there is no FOUC.
Tailwind 4 dark utilities (`dark:bg-ink-900`) and `.dark` component overrides are
present in the built CSS. The theme toggle itself is client-rendered inside the
island.

## URLs

All pre-existing public URLs are preserved: `/`, `/dataset/:id`, `/dataset/:id/concept/:cid`,
`/search`, `/graph`, `/about`, `/learn/*`, `/contributors`, `/dataset/:id/{about,stats,sources,curation,browse}`.
Concept URLs keep the same `/dataset/:registerId/concept/:conceptId` shape (with a
trailing slash on GitHub Pages). No redirects were needed.

## Verification

```
npm ci && npm run build
SKIP_BUILD=1 npm test
Summary: 33/33 passed, 0 failed
```

The suite proves the Astro build (not the fallback), `sitemap-index.xml`, 5
pre-rendered route files, 22 route requests returning 200, the `datasets.json`
endpoint, the 404 fallback, light/dark theming, and that no build output is
committed.

## Follow-ups

- File the owner-schema bug upstream and delete patch #1 when released.
- Delete patches #2–#3 when upstream uses the site title for generic pages.
- [#18](https://github.com/geolexica/geolexica.github.io/issues/18): emit
  `news-data/newsml.xml`. The site has no dated prose posts yet; the Astro content
  collections are the groundwork.
- `datasets.yml` is a legacy diagnostic registry and `index.html` is a legacy
  landing page; neither participates in the build. Decide whether to retire them.
- The `isotc204-2025.gcr` asset name is edition-specific; revisit when the dataset
  publishes a new edition.

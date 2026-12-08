# www.geolexica.org

Deployment configuration for [www.geolexica.org](https://www.geolexica.org), the
multi-dataset hub for Geolexica terminology registers.

The site runs on the network standard stack — **Astro 7 (static output) · Vite 8 ·
Vue islands · Tailwind 4** — supplied by
[`@glossarist/concept-browser`](https://github.com/glossarist/concept-browser).
This repo owns the deployment configuration; the package owns the application and
the Vue view components.

## Datasets

`site-config.yml` is the source of truth for what the hub serves:

| ID | Title | Owner |
|---|---|---|
| `isotc211` | ISO/TC 211 Multi-Lingual Glossary | ISO/TC 211 |
| `isotc204` | ISO/TC 204 ITS Vocabulary | ISO/TC 204 |
| `osgeo` | OSGeo Lexicon | OSGeo |

The IEV dataset is temporarily removed (see PR #13). `datasets.yml` is a legacy
diagnostic registry used by `concept-browser doctor`; the build reads
`site-config.yml` only.

## Build and test

```bash
npm ci          # installs concept-browser + applies patches/
npm run build   # fetch datasets → generate → Astro build → dist/
npm test        # build + acceptance suite (routes, themes, Astro output)
SKIP_BUILD=1 npm test   # re-use an existing dist/
```

Requires Node 24 (`engines` in `package.json`).

## Deployment

Pushing to `main` triggers the
[build_deploy workflow](.github/workflows/build_deploy.yml), which:

1. Runs `npm ci` and `npm run build`.
2. Runs the acceptance suite against the built `dist/`.
3. Uploads `dist/` as the GitHub Pages artifact and deploys it.

Pull requests run the same build and acceptance suite but do not deploy.

## Repository structure

```
site-config.yml          Site identity, datasets, branding (build source of truth)
datasets.yml             Legacy diagnostic registry (not read by the build)
package.json             Standard-stack build entry point and pinned toolchain
patches/                 Temporary upstream patches (see MIGRATION-NOTES.md)
tests/acceptance/        Zero-dependency acceptance suite
.github/workflows/       CI/CD: build, test, deploy to GitHub Pages
index.html               Legacy static landing page (not part of the build)
```

## Adding a dataset

Add an entry under `datasets:` in `site-config.yml`. Use `gcrPackage` for a
published `.gcr`, `sourceRepo` for a Git repository, or `localPath` for a local
directory. No application code changes are required.

## License

MIT

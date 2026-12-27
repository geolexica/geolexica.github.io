#!/usr/bin/env node
// Acceptance suite for the Geolexica hub.
//
// Proves the migrated site (Astro 7 + Vue islands + Tailwind 4, built by
// @glossarist/concept-browser) preserves the public URLs and serves real
// static pages instead of the old SPA 404 fallback.
//
// Zero dependencies: node:http + global fetch, so it runs on a bare runner.
//
//   node tests/acceptance/run.mjs              # build, then test
//   SKIP_BUILD=1 node tests/acceptance/run.mjs # reuse an existing dist/

import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { validateOutput } from 'newsmlg2'

const ROOT_DIR = process.cwd()
const DIST_DIR = path.join(ROOT_DIR, 'dist')
const SITE_ORIGIN = 'https://www.geolexica.org'

const skipBuild =
  process.argv.includes('--no-build') || process.env.SKIP_BUILD === '1'

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.woff2': 'font/woff2',
}

// Every route here is a real pre-rendered Astro page. The old build served the
// same URLs from a single SPA shell with a 404 status; these now return 200.
const ROUTES = [
  {
    path: '/',
    title: 'Geolexica',
    markers: ['astro-island', '/_astro/'],
  },
  {
    path: '/dataset/isotc211/',
    markers: ['ISO/TC 211 Multi-Lingual Glossary', 'Geographic information terminology'],
  },
  {
    path: '/dataset/isotc204/',
    markers: ['ISO/TC 204 ITS Vocabulary', 'Intelligent transport systems'],
  },
  {
    path: '/dataset/osgeo/',
    markers: ['OSGeo Lexicon', 'Open Source Geospatial Foundation'],
  },
  {
    path: '/dataset/isotc211/concept/2/',
    markers: ['abbreviation', 'designation formed by omitting words'],
  },
  {
    path: '/dataset/isotc204/concept/3.1.1.1/',
    markers: ['entity — Concept'],
  },
  {
    path: '/dataset/osgeo/concept/1/',
    markers: ['3-D Elevation Program'],
  },
  { path: '/search/', markers: ['Search'] },
  { path: '/graph/', markers: ['Graph'] },
  // Pages whose body is entirely the client app: assert the Astro shell and the
  // preserved site title. Their rendered content is the same Vue island as the
  // old SPA, so a static fetch cannot see more.
  { path: '/about/', title: 'Geolexica', markers: ['astro-island'] },
  { path: '/contributors/', title: 'Geolexica', markers: ['astro-island'] },
  { path: '/learn/', title: 'Geolexica', markers: ['astro-island'] },
  { path: '/learn/relationships/', title: 'Geolexica', markers: ['astro-island'] },
  { path: '/learn/designations/', title: 'Geolexica', markers: ['astro-island'] },
  { path: '/learn/statuses/', title: 'Geolexica', markers: ['astro-island'] },
  { path: '/learn/inline-content/', title: 'Geolexica', markers: ['astro-island'] },
  { path: '/dataset/isotc211/about/', title: 'Geolexica', markers: ['astro-island'] },
  { path: '/dataset/isotc211/stats/', title: 'Geolexica', markers: ['astro-island'] },
  { path: '/dataset/isotc211/sources/', title: 'Geolexica', markers: ['astro-island'] },
  { path: '/dataset/isotc211/curation/', title: 'Geolexica', markers: ['astro-island'] },
  { path: '/dataset/isotc211/browse/', title: 'Geolexica', markers: ['astro-island'] },
  { path: '/dataset/osgeo/about/', title: 'Geolexica', markers: ['astro-island'] },
]

const CONFIGURED_DATASETS = ['isotc211', 'isotc204', 'osgeo']

let passed = 0
let failed = 0

function recordPass(label, detail = '') {
  passed += 1
  console.log(`PASS  ${label}${detail ? ` — ${detail}` : ''}`)
}

function recordFail(label, detail = '') {
  failed += 1
  console.error(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`)
}

function extractTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  return match ? match[1].replace(/<[^>]+>/g, '').trim() : ''
}

function walkFiles(dir, extFilter = null) {
  if (!fs.existsSync(dir)) return []
  const results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, extFilter))
    } else if (!extFilter || full.endsWith(extFilter)) {
      results.push(full)
    }
  }
  return results
}

function resolveDistFile(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split('?')[0])
  const rel = cleanPath.replace(/^\/+/, '')

  const candidates = []
  if (rel === '') {
    candidates.push(path.join(DIST_DIR, 'index.html'))
  } else {
    candidates.push(path.join(DIST_DIR, rel))
    candidates.push(path.join(DIST_DIR, `${rel}.html`))
    candidates.push(path.join(DIST_DIR, rel, 'index.html'))
  }

  for (const candidate of candidates) {
    const resolved = path.resolve(candidate)
    if (!resolved.startsWith(DIST_DIR)) continue
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return { filePath: resolved, status: 200 }
    }
  }

  const notFoundPath = path.join(DIST_DIR, '404.html')
  if (fs.existsSync(notFoundPath) && fs.statSync(notFoundPath).isFile()) {
    return { filePath: notFoundPath, status: 404 }
  }

  return { filePath: null, status: 404 }
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const { filePath, status } = resolveDistFile(req.url || '/')
      if (!filePath) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Not Found')
        return
      }
      const ext = path.extname(filePath).toLowerCase()
      const contentType = MIME_TYPES[ext] || 'application/octet-stream'
      res.writeHead(status, { 'Content-Type': contentType })
      fs.createReadStream(filePath).pipe(res)
    })

    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      resolve({ server, baseUrl: `http://127.0.0.1:${address.port}` })
    })
  })
}

function runBuildCheck() {
  if (skipBuild) {
    if (fs.existsSync(DIST_DIR)) {
      recordPass('build', 'skipped (SKIP_BUILD=1), reusing existing dist/')
      return true
    }
    recordFail('build', 'SKIP_BUILD=1 but dist/ does not exist')
    return false
  }

  const result = spawnSync('npm', ['run', 'build'], {
    cwd: ROOT_DIR,
    stdio: 'pipe',
    encoding: 'utf8',
    shell: process.platform === 'win32',
  })
  const output = `${result.stdout || ''}\n${result.stderr || ''}`

  if (result.status !== 0 || !fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    const tail = output.trim().split('\n').slice(-15).join('\n')
    recordFail('build', `npm run build exited with ${result.status}\n${tail}`)
    return false
  }

  // The CLI silently falls back to the old Vite SPA when Astro fails. A green
  // exit code is not enough — the Astro build must have actually run.
  if (output.includes('Astro build failed')) {
    const reason = output
      .split('\n')
      .find((line) => line.includes('Astro build failed'))
    recordFail('build', `Astro failed and fell back to the Vite SPA: ${reason.trim()}`)
    return false
  }

  recordPass('build', 'npm run build succeeded (Astro static output)')
  return true
}

function runStaticOutputChecks() {
  // Astro's sitemap only exists in the new build — the old Vite SPA never
  // emitted one. Its presence is the migration's liveness proof.
  const sitemapIndex = path.join(DIST_DIR, 'sitemap-index.xml')
  if (!fs.existsSync(sitemapIndex)) {
    recordFail('astro: sitemap-index.xml', 'missing dist/sitemap-index.xml')
  } else {
    const sitemap = fs.readFileSync(sitemapIndex, 'utf8')
    if (sitemap.includes(SITE_ORIGIN)) {
      recordPass('astro: sitemap-index.xml', `references ${SITE_ORIGIN}`)
    } else {
      recordFail('astro: sitemap-index.xml', `does not reference ${SITE_ORIGIN}`)
    }
  }

  // The old build's only HTML files were index.html and 404.html. Real
  // per-route directories prove Astro's getStaticPaths ran.
  const astroRoutes = [
    'dataset/isotc211/index.html',
    'dataset/isotc204/index.html',
    'dataset/osgeo/index.html',
    'dataset/isotc211/concept/2/index.html',
    'search/index.html',
  ]
  const missing = astroRoutes.filter(
    (route) => !fs.existsSync(path.join(DIST_DIR, route))
  )
  if (missing.length === 0) {
    recordPass('astro: static routes', `${astroRoutes.length} pre-rendered route files present`)
  } else {
    recordFail('astro: static routes', `missing: ${missing.join(', ')}`)
  }

  const indexHtml = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8')
  if (indexHtml.includes('astro-island') && indexHtml.includes('/_astro/')) {
    recordPass('astro: island hydration', 'index.html contains an astro-island and /_astro/ assets')
  } else {
    recordFail('astro: island hydration', 'index.html is not Astro output')
  }

  // Every dataset configured in site-config.yml must have made it into the
  // build. This catches the GCR 404 that silently skipped isotc204.
  try {
    const registry = JSON.parse(fs.readFileSync(path.join(DIST_DIR, 'datasets.json'), 'utf8'))
    const ids = registry.map((dataset) => dataset.id).sort()
    const expected = [...CONFIGURED_DATASETS].sort()
    if (JSON.stringify(ids) === JSON.stringify(expected)) {
      recordPass('data: all configured datasets built', ids.join(', '))
    } else {
      recordFail('data: all configured datasets built', `got ${ids.join(', ')}; expected ${expected.join(', ')}`)
    }
  } catch (err) {
    recordFail('data: all configured datasets built', err.message)
  }
}

async function runRouteChecks(baseUrl) {
  for (const route of ROUTES) {
    const url = `${baseUrl}${route.path}`
    try {
      const res = await fetch(url)
      if (res.status !== 200) {
        recordFail(`route ${route.path}`, `expected HTTP 200, got ${res.status}`)
        continue
      }
      const html = await res.text()
      const title = extractTitle(html)
      if (!title) {
        recordFail(`route ${route.path}`, 'missing or empty <title>')
        continue
      }
      if (route.title && title !== route.title) {
        recordFail(`route ${route.path}`, `title "${title}" != "${route.title}"`)
        continue
      }
      const missingMarkers = route.markers.filter((marker) => !html.includes(marker))
      if (missingMarkers.length > 0) {
        recordFail(
          `route ${route.path}`,
          `missing markers: ${missingMarkers.map((m) => JSON.stringify(m)).join(', ')}`
        )
        continue
      }
      recordPass(`route ${route.path}`, `200, title="${title}"`)
    } catch (err) {
      recordFail(`route ${route.path}`, err.message)
    }
  }

  // Unknown paths keep GitHub Pages' 404 status and serve 404.html, which the
  // CLI makes a copy of the SPA shell so client-side routes still boot.
  try {
    const unknownPath = '/this-route-does-not-exist-acceptance-check'
    const res = await fetch(`${baseUrl}${unknownPath}`)
    const body = await res.text()
    const notFoundFile = path.join(DIST_DIR, '404.html')
    const has404File = fs.existsSync(notFoundFile)
    const expected404 = has404File ? fs.readFileSync(notFoundFile, 'utf8') : ''

    if (res.status !== 404) {
      recordFail(`route ${unknownPath} (404)`, `expected HTTP 404, got ${res.status}`)
    } else if (!has404File || body !== expected404) {
      recordFail(`route ${unknownPath} (404)`, 'response did not serve dist/404.html')
    } else {
      recordPass(`route ${unknownPath} (404)`, '404 status with dist/404.html fallback')
    }
  } catch (err) {
    recordFail('route 404 fallback', err.message)
  }

  // The island fetches these JSON endpoints at runtime. They must be served
  // with 200 as well, even though they are not HTML routes.
  try {
    const res = await fetch(`${baseUrl}/datasets.json`)
    const data = await res.json()
    const ids = data.map((dataset) => dataset.id).sort()
    const expected = [...CONFIGURED_DATASETS].sort()
    if (res.status !== 200) {
      recordFail('endpoint /datasets.json', `expected HTTP 200, got ${res.status}`)
    } else if (JSON.stringify(ids) !== JSON.stringify(expected)) {
      recordFail('endpoint /datasets.json', `got ${ids.join(', ')}; expected ${expected.join(', ')}`)
    } else {
      recordPass('endpoint /datasets.json', `200, ${ids.length} datasets`)
    }
  } catch (err) {
    recordFail('endpoint /datasets.json', err.message)
  }
}

async function runThemeChecks(baseUrl) {
  try {
    const res = await fetch(`${baseUrl}/`)
    const html = await res.text()

    const hasThemeInit =
      html.includes('prefers-color-scheme') && /classList\.add\(['"]dark['"]\)/.test(html)
    if (hasThemeInit) {
      recordPass('theme: pre-paint init', 'inline script applies .dark from cookie/prefers-color-scheme')
    } else {
      recordFail('theme: pre-paint init', 'no inline theme initializer found')
    }

    if (/<body[^>]*dark:bg-ink-900/.test(html)) {
      recordPass('theme: dark body classes', 'body carries dark: utilities')
    } else {
      recordFail('theme: dark body classes', 'body has no dark: utilities')
    }
  } catch (err) {
    recordFail('theme: pre-paint init', err.message)
  }

  try {
    const darkSelectorRe = /(\.dark\b|\[data-theme\s*=\s*["']?dark["']?\])/
    const cssFiles = walkFiles(DIST_DIR, '.css')
    const htmlFiles = walkFiles(DIST_DIR, '.html')

    let matchedSource = null
    for (const file of cssFiles) {
      if (darkSelectorRe.test(fs.readFileSync(file, 'utf8'))) {
        matchedSource = path.relative(ROOT_DIR, file)
        break
      }
    }
    if (!matchedSource) {
      for (const file of htmlFiles) {
        const content = fs.readFileSync(file, 'utf8')
        const styles = [...content.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)]
        if (styles.some((match) => darkSelectorRe.test(match[1]))) {
          matchedSource = `${path.relative(ROOT_DIR, file)} (<style>)`
          break
        }
      }
    }

    if (matchedSource) {
      recordPass('theme: dark CSS', `dark selector found in ${matchedSource}`)
    } else {
      recordFail('theme: dark CSS', 'no .dark or [data-theme="dark"] selector found in dist/')
    }
  } catch (err) {
    recordFail('theme: dark CSS', err.message)
  }
}

function runGitTrackedBuildCheck() {
  try {
    const tracked = execFileSync('git', ['ls-files'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    })
      .split(/\r?\n/)
      .filter(Boolean)

    const forbidden = tracked.filter((file) =>
      /^(dist|\.astro|node_modules|\.cb-content|\.datasets|\.gcb-cache|\.gcr)(\/|$)/.test(file) ||
      /^public\/(data|embed|pages)(\/|$)/.test(file) ||
      /^public\/(datasets|site-config|routing)\.json$/.test(file) ||
      /^public\/favicon/.test(file) ||
      /^public\/apple-touch-icon/.test(file)
    )

    if (forbidden.length === 0) {
      recordPass('git: no committed build output', '0 tracked build artifacts')
    } else {
      recordFail(
        'git: no committed build output',
        `found tracked build files: ${forbidden.slice(0, 10).join(', ')}`
      )
    }
  } catch (err) {
    recordFail('git: no committed build output', err.message)
  }
}

function runNewsmlChecks() {
  const newsDir = path.join(ROOT_DIR, 'news')
  const outDir = path.join(DIST_DIR, 'news-data')
  const datedPostRe = /^(\d{4}-\d{2}-\d{2})-(.+)\.(md|adoc)$/

  const posts = fs.existsSync(newsDir)
    ? fs.readdirSync(newsDir)
        .filter((name) => datedPostRe.test(name))
        .sort()
        .map((name) => {
          const [, date, slug] = name.match(datedPostRe)
          return { name, id: `${date}-${slug}` }
        })
    : []

  if (posts.length >= 1) {
    recordPass('newsml: dated posts present', `${posts.length} post(s) in news/`)
  } else {
    recordFail('newsml: dated posts present', 'expected at least one dated post in news/')
    return
  }

  const validationErrors = validateOutput(outDir)
  if (validationErrors.length === 0) {
    recordPass('newsml: validateOutput', '0 errors')
  } else {
    recordFail('newsml: validateOutput', validationErrors.join('; '))
  }

  const articlesDir = path.join(outDir, 'articles')
  const emittedPackages = fs.existsSync(articlesDir) ? fs.readdirSync(articlesDir).sort() : []
  const expectedIds = posts.map((p) => p.id)
  const packagesOk =
    JSON.stringify(emittedPackages) === JSON.stringify(expectedIds) &&
    posts.every(
      (p) =>
        fs.existsSync(path.join(articlesDir, p.id, 'newsml.xml')) &&
        fs.existsSync(path.join(articlesDir, p.id, 'body.md'))
    )

  const feedPath = path.join(outDir, 'newsml.xml')
  const feedXml = fs.existsSync(feedPath) ? fs.readFileSync(feedPath, 'utf8') : ''
  const newsItems = feedXml.match(/<newsItem\b/g) ?? []

  if (packagesOk && newsItems.length === posts.length) {
    recordPass('newsml: packages and items', `${posts.length} article package(s) and <newsItem>(s)`)
  } else {
    recordFail(
      'newsml: packages and items',
      `packages=${emittedPackages.join(',')}, items=${newsItems.length}, expected=${posts.length}`
    )
  }

  const canonicals = [...feedXml.matchAll(/<link\s+rel="irel:canonical"\s+href="([^"]+)"/g)].map(
    (m) => m[1]
  )
  const expectedCanonicals = posts.map((p) => `${SITE_ORIGIN}/news/${p.id}/`)
  const missingPages = posts
    .map((p) => path.join('dist', 'news', p.id, 'index.html'))
    .filter((rel) => !fs.existsSync(path.join(ROOT_DIR, rel)))

  if (
    JSON.stringify(canonicals.slice().sort()) === JSON.stringify(expectedCanonicals.slice().sort()) &&
    missingPages.length === 0
  ) {
    recordPass('newsml: canonicals and built pages', `${canonicals.length} canonical(s) match dist/news/*/index.html`)
  } else {
    recordFail(
      'newsml: canonicals and built pages',
      `canonicals=${canonicals.join(',')}; missingPages=${missingPages.join(',')}`
    )
  }

  const beforeFiles = walkFiles(outDir).sort()
  const beforeBytes = new Map(beforeFiles.map((f) => [f, fs.readFileSync(f)]))
  execFileSync('node', ['scripts/emit-newsml.mjs'], { cwd: ROOT_DIR, stdio: 'pipe' })
  const afterFiles = walkFiles(outDir).sort()
  const nonDeterministic =
    JSON.stringify(afterFiles) !== JSON.stringify(beforeFiles)
      ? ['file list changed']
      : afterFiles.filter((f) => Buffer.compare(beforeBytes.get(f), fs.readFileSync(f)) !== 0)

  if (nonDeterministic.length === 0) {
    recordPass('newsml: deterministic re-emit', `${afterFiles.length} file(s) byte-identical`)
  } else {
    recordFail(
      'newsml: deterministic re-emit',
      `changed: ${nonDeterministic.map((f) => path.relative(ROOT_DIR, f)).join(', ')}`
    )
  }
}

async function main() {
  console.log('Running Geolexica acceptance tests...\n')

  const buildOk = runBuildCheck()
  runStaticOutputChecks()
  runNewsmlChecks()

  if (buildOk && fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    const { server, baseUrl } = await startStaticServer()
    try {
      await runRouteChecks(baseUrl)
      await runThemeChecks(baseUrl)
    } finally {
      await new Promise((resolve) => server.close(resolve))
    }
  }

  runGitTrackedBuildCheck()

  const total = passed + failed
  console.log(`\nSummary: ${passed}/${total} passed, ${failed} failed`)
  process.exit(failed === 0 ? 0 : 1)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

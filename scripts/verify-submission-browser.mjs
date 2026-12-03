/** Independent, offline Chromium gate for an already-built static catalogue. */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import {
  denseCatalogue,
  denseCompleteCatalogue,
  denseLatinCatalogue,
} from '../contest/fixtures/site.dense-forty.mjs'
import { parseSite, safeHref, statusLabel } from '../contest/src/model.ts'
import { parseExpandedSite } from '../contest/src/showcase-model.ts'
import {
  accessibleDocs,
  localDocumentationHref,
} from '../contest/src/docs-routing.ts'

const workspace = fileURLToPath(new URL('..', import.meta.url))
const docsOnly = process.argv.includes('--docs-only')
const budgetOnly = process.argv.includes('--budget-only')
const introOnly = process.argv.includes('--intro-only')
assert.ok(
  [docsOnly, budgetOnly, introOnly].filter(Boolean).length <= 1,
  'Choose only one focused check',
)
const args = process.argv
  .slice(2)
  .filter(
    (arg) =>
      !['--gate-only', '--docs-only', '--budget-only', '--intro-only'].includes(
        arg,
      ),
  )
assert.ok(
  args.length === 0 || (args.length === 2 && args[0] === '--root'),
  'Usage: node scripts/verify-submission-browser.mjs [--root DIR] [--budget-only | --docs-only | --intro-only]',
)
const root = resolve(args[1] ?? join(workspace, 'dist/client'))
const originalBytes = await readFile(
  join(workspace, 'contest/public/site.json'),
)
const actualBytes = await readFile(join(root, 'site.json'))
const actual = JSON.parse(actualBytes)
const strict = (await readFile(join(root, 'index.html'), 'utf8')).includes(
  'data-catalogue-mode="strict"',
)
assert.ok(
  !budgetOnly || strict,
  '--budget-only requires the strict submission build',
)
if (!actual.showcase)
  assert.deepEqual(
    actualBytes,
    originalBytes,
    'Original submission JSON changed',
  )
const fixtures = await Promise.all(
  [
    ['built input', actualBytes],
    ...(await Promise.all(
      ['sparse', 'one', 'stress', 'forty', 'identity-changed'].map(
        async (name) => [
          name,
          await readFile(
            join(workspace, 'contest/fixtures', `site.${name}.json`),
          ),
        ],
      ),
    )),
    ...(strict
      ? [
          ['dense-forty', Buffer.from(JSON.stringify(denseCatalogue, null, 2))],
          [
            'dense-latin-forty',
            Buffer.from(JSON.stringify(denseLatinCatalogue, null, 2)),
          ],
          [
            'dense-complete-forty',
            Buffer.from(JSON.stringify(denseCompleteCatalogue, null, 2)),
          ],
          [
            'unknown-fields',
            Buffer.from(
              JSON.stringify({
                ...actual,
                company: { ...actual.company, note: 'Ignored company note' },
                showcase: {
                  version: 1,
                  decorations: { world: true },
                  projects: {
                    [actual.projects[0].id]: {
                      scene: {
                        kind: 'generic',
                        title: 'Ignored extension title',
                        steps: [],
                      },
                    },
                  },
                },
              }),
            ),
          ],
        ]
      : []),
  ].map(async ([name, bytes]) => ({
    name,
    bytes,
    site: (strict ? parseSite : parseExpandedSite)(JSON.parse(bytes)),
  })),
)
assert.deepEqual(
  fixtures.map((f) => f.site.projects.length),
  [4, 4, 1, 18, 40, 4, ...(strict ? [40, 40, 40, 4] : [])],
)
const original = parseSite(JSON.parse(originalBytes))
const localeCopy = JSON.parse(
  await readFile(join(workspace, 'contest/src/locale-copy.json'), 'utf8'),
)
const actualFixture = fixtures[0]
let data = actualFixture
const types = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
}
let transfers = []
const server = createServer(async (request, response) => {
  // A request finishing after a navigation belongs to the load that started it.
  const load = transfers
  try {
    const pathname = new URL(request.url, 'http://127.0.0.1').pathname
    const path = decodeURIComponent(pathname)
    const file = resolve(root, `.${path === '/' ? '/index.html' : path}`)
    assert.ok(file.startsWith(root + '/'))
    const body = path === '/site.json' ? data.bytes : await readFile(file)
    response.writeHead(200, {
      'content-type': types[extname(file)] ?? 'application/octet-stream',
      'content-length': body.length,
      'cache-control': 'no-store',
    })
    response.once('finish', () => {
      load.push({
        pathname,
        image: request.headers['sec-fetch-dest'] === 'image',
        length: body.length,
      })
    })
    response.end(body)
  } catch {
    response.writeHead(404)
    response.end('Not found')
  }
})
await new Promise((ok, fail) => {
  server.once('error', fail)
  server.listen(0, '127.0.0.1', ok)
})
const base = `http://127.0.0.1:${server.address().port}/`
const profile = await mkdtemp(join(tmpdir(), 'contest-gate-'))
const chrome = spawn(
  process.env.CHROME_BIN || 'google-chrome-stable',
  [
    '--headless=new',
    '--disable-dev-shm-usage',
    '--disable-background-networking',
    '--disable-extensions',
    '--disable-gpu',
    '--enable-unsafe-swiftshader',
    '--no-first-run',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
)
let chromeLog = ''
chrome.stderr.on('data', (chunk) => {
  chromeLog += String(chunk)
})
chrome.on('error', (error) => {
  chromeLog += String(error)
})
let socket
let messageId = 0
const pending = new Map()
let failures = []
let remote = []
let errors = []
let recording = false
const idleLoaders = new Set()

function command(method, params = {}) {
  const id = ++messageId
  return new Promise((ok, fail) => {
    const timeout = setTimeout(() => {
      pending.delete(id)
      fail(new Error(`CDP timeout: ${method}`))
    }, 20_000)
    pending.set(id, { ok, fail, timeout })
    socket.send(JSON.stringify({ id, method, params }))
  })
}
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  })
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text)
  return result.result.value
}
async function until(expression, label) {
  for (let i = 0; i < 150; i++) {
    try {
      if (await evaluate(expression)) return
    } catch (error) {
      if (!String(error).includes('Cannot find context')) throw error
    }
    await delay(50)
  }
  throw new Error(`Timed out: ${label ?? expression}`)
}

const string = JSON.stringify
const normalized = (value) => value.replace(/\s+/g, ' ').trim()
const mainText = () =>
  evaluate('document.querySelector("main")?.innerText || ""')
async function contains(value, label) {
  if (!value) return
  assert.ok(
    normalized(await mainText()).includes(normalized(value)),
    `${label}: missing supplied text ${String(value).slice(0, 100)}`,
  )
}
async function pageCheck(label) {
  const state = await evaluate(String.raw`(()=>{
    const root=document.documentElement;
    const duplicateIds=[...document.querySelectorAll('[id]')].map(e=>e.id).filter((id,i,ids)=>ids.indexOf(id)!==i);
    const missingLabels=[...document.querySelectorAll('[aria-labelledby]')].flatMap(el=>el.getAttribute('aria-labelledby').split(/\s+/).filter(id=>id&&!document.getElementById(id)));
    return {overflow:Math.max(root.scrollWidth,document.body.scrollWidth)-root.clientWidth,duplicateIds,missingLabels}
  })()`)
  assert.ok(
    state.overflow <= 1,
    `${label}: horizontal overflow ${state.overflow}px`,
  )
  assert.deepEqual(state.duplicateIds, [], `${label}: duplicate element IDs`)
  assert.deepEqual(
    state.missingLabels,
    [],
    `${label}: missing accessible labels`,
  )
  assert.deepEqual(errors, [], `${label}: runtime errors`)
  assert.deepEqual(failures, [], `${label}: failed requests`)
  assert.deepEqual(remote, [], `${label}: remote requests`)
}
async function resize(width, height) {
  await command('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  })
}
async function motion(value, theme = 'light') {
  await command('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-reduced-motion', value },
      { name: 'prefers-color-scheme', value: theme },
    ],
  })
}
async function coldHome(waitForNetworkIdle = false) {
  recording = false
  await command('Page.navigate', { url: 'about:blank' })
  await until('location.href === "about:blank"', 'blank document')
  errors = []
  remote = []
  failures = []
  transfers = []
  idleLoaders.clear()
  recording = true
  const start = Date.now()
  const { loaderId } = await command('Page.navigate', { url: base })
  await until(
    'document.readyState==="complete" && !!document.querySelector("main [data-project-id], main #projects.portfolio-section .portfolio-plane")',
    'home loaded',
  )
  await evaluate('document.fonts.ready.then(()=>true)')
  if (waitForNetworkIdle) {
    for (let i = 0; i < 150 && !idleLoaders.has(loaderId); i++) await delay(50)
    assert.ok(idleLoaders.has(loaderId), 'Home network did not become idle')
  }
  return start
}
async function route(hash, selector) {
  await command('Page.navigate', { url: base + hash })
  await until(
    `location.hash===${string(hash)} && !!document.querySelector(${string(selector)})`,
    `route ${hash}`,
  )
  // React updates, resize observers, and deferred fonts settle before overflow checks.
  await evaluate(
    'new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))',
  )
}
async function checkIntroSweep() {
  // The entry screen must be visible during real page loading, then leave via
  // nine animated rows. Observe both phases even on very fast local loads.
  const { identifier } = await command(
    'Page.addScriptToEvaluateOnNewDocument',
    {
      source: `window.__introSweep = null;
      const observer = new MutationObserver(() => {
        const screen = document.getElementById('entry-preloader');
        const phase = document.documentElement?.dataset.entryPreloader;
        if (!screen || !phase || getComputedStyle(screen).display === 'none') return;
        const rows = screen.querySelectorAll('.entry-preloader-row');
        window.__introSweep ??= { rows: rows.length, hidden: screen.getAttribute('aria-hidden'), fixed: getComputedStyle(screen).position === 'fixed', loading: false, revealing: false };
        if (phase === 'loading') window.__introSweep.loading = true;
        if (phase === 'revealing') window.__introSweep.revealing = getComputedStyle(rows[0]).animationName !== 'none';
      });
      observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-entry-preloader'] });`,
    },
  )
  try {
    data = actualFixture
    await resize(
      process.env.INTRO_SCREENSHOT ? 1440 : 360,
      process.env.INTRO_SCREENSHOT ? 900 : 800,
    )
    await motion('no-preference', 'dark')
    await coldHome()
    if (process.env.INTRO_SCREENSHOT) {
      await until(
        'document.documentElement.dataset.entryPreloader === "revealing"',
        'capture the reveal in progress',
      )
      await delay(240)
      const { data: screenshot } = await command('Page.captureScreenshot', {
        format: 'png',
      })
      await writeFile(
        process.env.INTRO_SCREENSHOT,
        Buffer.from(screenshot, 'base64'),
      )
    }
    await until(
      '!document.getElementById("entry-preloader")',
      'entry preloader removes itself after revealing the page',
    )
    assert.deepEqual(await evaluate('window.__introSweep'), {
      rows: 9,
      hidden: 'true',
      fixed: true,
      loading: true,
      revealing: true,
    })
    // A full navigation to the hash homepage is also an initial entry.
    await command('Page.navigate', { url: 'about:blank' })
    await route('#/', '.hero-headline')
    await until(
      '!document.getElementById("entry-preloader")',
      'hash home intro completes',
    )
    assert.equal(await evaluate('window.__introSweep?.revealing'), true)
    const skipProbe = await command('Page.addScriptToEvaluateOnNewDocument', {
      source: `const skipObserver = new MutationObserver(() => {
        if (document.documentElement?.dataset.entryPreloader !== 'loading') return;
        skipObserver.disconnect();
        window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
        window.__entrySkip = true;
      });
      skipObserver.observe(document, {childList: true, subtree: true, attributes: true, attributeFilter: ['data-entry-preloader']});`,
    })
    try {
      await coldHome()
      assert.equal(await evaluate('window.__entrySkip'), true)
      assert.equal(
        await evaluate('!!document.getElementById("entry-preloader")'),
        false,
      )
    } finally {
      await command('Page.removeScriptToEvaluateOnNewDocument', {
        identifier: skipProbe.identifier,
      })
    }
    await motion('reduce')
    await coldHome()
    assert.equal(await evaluate('window.__introSweep'), null)
    await motion('no-preference')
    await command('Page.navigate', { url: 'about:blank' })
    await route(
      `#/projects/${actualFixture.site.projects[0].id}`,
      '.product-page h1',
    )
    assert.equal(await evaluate('window.__introSweep'), null)
    console.log(
      'Intro: visible loading screen, nine-row reveal, root/hash-home entry, Escape skip, automatic removal, reduced motion and deep-link skip passed',
    )
  } finally {
    await command('Page.removeScriptToEvaluateOnNewDocument', { identifier })
  }
}
async function homeCheck(label) {
  const { site } = data
  const header = await evaluate(
    'document.querySelector(".site-header .brand")?.getAttribute("aria-label")',
  )
  assert.equal(
    header,
    `${site.company.name} home`,
    `${label}: current company name in navigation`,
  )
  await contains(site.company.name, label)
  assert.equal(
    normalized(await evaluate('document.querySelector("main h1").textContent')),
    normalized(site.company.tagline ?? site.company.name),
    `${label}: company headline from current data`,
  )
  const lead = site.company.about?.split(/\n\s*\n/).find((part) => part.trim())
  if (lead)
    assert.equal(
      normalized(
        await evaluate(
          'document.querySelector(".classic-hero-lead")?.textContent ?? ""',
        ),
      ),
      normalized(lead),
      `${label}: complete first company paragraph`,
    )
  const ready = site.projects.find(
    (project) => project.status === 'released' && project.install,
  )
  assert.equal(
    await evaluate(
      'document.querySelector(".hero-install code")?.textContent ?? null',
    ),
    ready?.install ?? null,
    `${label}: quick install uses the current released project's command`,
  )
  const cards = await evaluate(
    `[...document.querySelectorAll('main [data-project-id]')].map(el=>({id:el.dataset.projectId, name:el.querySelector('h3 a')?.textContent, summary:el.querySelector('.card-summary')?.textContent, audience:el.querySelector('.audience p')?.textContent, status:el.querySelector('.status')?.textContent, note:el.querySelector('.status-note')?.textContent}))`,
  )
  assert.equal(
    cards.length,
    site.projects.length,
    `${label}: catalogue must contain all projects by default`,
  )
  for (const p of site.projects) {
    const card = cards.find((c) => c.id === p.id)
    assert.equal(
      card?.name?.trim(),
      p.name,
      `${label}: exact project name ${p.id}`,
    )
    if (p.summary || p.tagline)
      assert.equal(
        normalized(card.summary ?? ''),
        normalized(p.summary || p.tagline),
        `${label}: exact summary ${p.id}`,
      )
    if (p.audience)
      assert.equal(
        normalized(card.audience ?? ''),
        normalized(p.audience),
        `${label}: exact audience ${p.id}`,
      )
    assert.equal(
      normalized(card.status ?? ''),
      statusLabel(p.status),
      `${label}: project status ${p.id}`,
    )
    if (p.status_note)
      assert.equal(
        normalized(card.note ?? ''),
        normalized(p.status_note),
        `${label}: exact status note ${p.id}`,
      )
  }
  assert.equal(
    await evaluate(
      'document.querySelectorAll(".header-language select option").length',
    ),
    4,
    `${label}: four language choices`,
  )
  if (!site.showcase) {
    assert.equal(
      await evaluate(
        'document.querySelectorAll(".company-team,.company-join,.workflow-section,.platform-section,.hero-lab,.world-screen,.world-play,.footer-sandbox,.popularity-main,.popularity-bottom").length',
      ),
      0,
      `${label}: unexpected showcase blocks without extension`,
    )
  } else {
    if (site.showcase.home?.platformExamples?.length)
      assert.ok(
        await evaluate('!!document.querySelector(".platform-section")'),
        `${label}: supplied platform example not shown`,
      )
    if (site.showcase.decorations?.world)
      assert.ok(
        await evaluate(
          '!!document.querySelector(".world-play") && !document.querySelector(".world-screen")',
        ),
        `${label}: supplied game should be inactive until play`,
      )
  }
  await pageCheck(label)
}

/** The complete catalogue is present on load. Secondary presentation may wait
 * until the reader scrolls past it, outside the cold-transfer budget. */
async function checkHomePanels(label) {
  const { site } = data
  if (strict) {
    await until(
      '!!document.querySelector(".home-panels-anchor")',
      `${label}: secondary content anchor`,
    )
    await evaluate(
      'document.querySelector(".home-panels-anchor").scrollIntoView({block:"center",behavior:"instant"});true',
    )
  }
  await until(
    '!!document.querySelector(".ecosystem-dashboard")',
    `${label}: secondary catalogue dashboard`,
  )
  assert.equal(
    await evaluate('document.querySelectorAll(".portfolio-plane").length'),
    site.projects.length >= 2 && site.projects.length <= 4
      ? site.projects.length
      : 0,
    `${label}: exactly one portfolio plane per project in small catalogues`,
  )
  if (site.projects.length >= 2 && site.projects.length <= 4)
    assert.ok(
      await evaluate(
        `document.querySelector('.portfolio-section .portfolio-heading h2').textContent.includes(${JSON.stringify(site.company.name)})`,
      ),
      `${label}: current company in portfolio heading`,
    )
  if (!site.showcase)
    assert.equal(
      await evaluate(
        'document.querySelectorAll(".company-team,.company-join,.workflow-section,.platform-section,.hero-lab,.world-screen,.world-play,.footer-sandbox,.popularity-main,.popularity-bottom").length',
      ),
      0,
      `${label}: deferred panels must not add showcase blocks without extension`,
    )
  await pageCheck(`${label}: secondary content`)
}

/** Cold strict loads keep links immediately available but defer footer artwork. */
async function checkFooterArtworkCold(label) {
  assert.equal(
    await evaluate(
      'document.querySelectorAll(".site-footer .oyu-band,.site-footer .footer-identity .soup-bowl").length',
    ),
    0,
    `${label}: offscreen footer art must be deferred`,
  )
  assert.equal(
    await evaluate(
      'document.querySelectorAll(\'.site-footer .footer-columns a[href^="#/projects/"]\').length',
    ),
    data.site.projects.length,
    `${label}: footer links are not deferred with the artwork`,
  )
}

async function checkFooterArtworkVisible(label) {
  await evaluate(
    'document.querySelector(".site-footer").scrollIntoView({block:"start",behavior:"instant"});true',
  )
  await until(
    '!!document.querySelector(".site-footer .oyu-band") && !!document.querySelector(".site-footer .footer-identity .soup-bowl")',
    `${label}: footer artwork once in view`,
  )
  const before = await evaluate(
    'document.querySelector(".site-footer .oyu-band").dataset.scrollPaused',
  )
  await evaluate(`(()=>{
    const input = document.querySelector('.site-footer button.oyu-band-toggle');
    input.focus();
    if (document.activeElement !== input || !input.getAttribute('aria-label')) throw new Error('Ornament control not focusable or named');
    input.click();
    return true;
  })()`)
  await until(
    `document.querySelector('.site-footer .oyu-band').dataset.scrollPaused !== ${string(before)}`,
    `${label}: footer pause control works`,
  )
  await evaluate(
    'document.querySelector(".site-footer button.oyu-band-toggle").click();true',
  )
  await until(
    `document.querySelector('.site-footer .oyu-band').dataset.scrollPaused === ${string(before)}`,
    `${label}: restore footer playback state`,
  )
  await pageCheck(`${label}: footer artwork`)
}

async function checkFilters() {
  const item = data.site.projects[21]
  const selector = '#projects [data-project-id]'
  const query = 'Unique summary for record 21:'
  await evaluate(`(()=>{
    const input=document.querySelector('#projects input[type=search]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${string(query)});
    input.dispatchEvent(new Event('input',{bubbles:true}));
    return true;
  })()`)
  await until(
    `document.querySelectorAll(${string(selector)}).length === 1 && document.querySelector(${string(selector)})?.dataset.projectId===${string(item.id)}`,
    'catalogue search',
  )
  await evaluate(`(()=>{
    const select=document.querySelector('select[aria-label="Filter by status"]');
    select.value=${string(item.status)};
    select.dispatchEvent(new Event('change',{bubbles:true}));
    const category=document.querySelector('select[aria-label="Filter by category"]');
    category.value=${string(item.category)};
    category.dispatchEvent(new Event('change',{bubbles:true}));
    return true;
  })()`)
  await until(
    `document.querySelectorAll(${string(selector)}).length === 1`,
    'composed search and filters',
  )
  await evaluate(`(()=>{
    const select=document.querySelector('select[aria-label="Filter by status"]');
    select.value=${string(item.status === 'released' ? 'beta' : 'released')};
    select.dispatchEvent(new Event('change',{bubbles:true}));return true
  })()`)
  await until(
    `document.querySelectorAll(${string(selector)}).length===0 && document.querySelector('#projects .state-panel')?.innerText.includes('No matching projects')`,
    'no matching result',
  )
  await evaluate(
    `[...document.querySelectorAll('#projects button')].find(button=>button.textContent.trim()==='Reset').click();true`,
  )
  await until(
    `document.querySelectorAll(${string(selector)}).length===40`,
    'reset restores all projects',
  )
}

async function detailCheck(project) {
  const label = `${data.name} · ${project.id}`
  await route('#/projects/' + project.id, '.product-hero')
  await until(
    `document.querySelector('main h1')?.textContent.includes(${string(project.name)})`,
    label,
  )
  const detailText = normalized(await mainText())
  for (const value of [
    project.id,
    project.name,
    project.tagline,
    project.summary,
    project.description,
    project.audience,
    project.status_note,
    project.category,
    project.license,
    project.install,
    project.updated,
    project.parent,
    project.image,
    statusLabel(project.status),
    ...project.tags,
    ...project.highlights.flatMap((h) => [h.label, h.value]),
    ...project.features.flatMap((f) => [f.title, f.text]),
  ])
    if (value)
      assert.ok(
        detailText.includes(normalized(value)),
        `${label}: missing supplied text ${String(value).slice(0, 100)}`,
      )
  if (data.name === 'identity-changed') {
    const before = original.projects.find((p) => p.id === project.id)
    for (const value of [
      before?.summary,
      before?.tagline,
      before?.description,
      before?.status_note,
    ]) {
      if (value)
        assert.ok(
          !detailText.includes(normalized(value)),
          `${label}: old fact leaked into replacement detail`,
        )
    }
  }
  if (project.featured !== undefined) {
    const feature = await evaluate(
      `[...document.querySelectorAll('main dt')].find(el=>el.textContent.trim()==='Featured')?.nextElementSibling?.textContent.trim()`,
    )
    assert.equal(
      feature,
      project.featured ? 'Yes' : 'No',
      `${label}: featured flag`,
    )
  }
  const links = await evaluate(
    `[...document.querySelectorAll('main a[href]')].map(el=>({href:el.href,text:el.textContent}))`,
  )
  for (const link of project.links) {
    const href = safeHref(link.url)
    const labelText = link.label || link.kind || link.url
    await contains(labelText, label)
    if (link.kind) await contains(link.kind, label)
    if (href) {
      const scope = accessibleDocs(
        data.site.projects,
        data.site.company.links,
        data.site.showcase?.archive,
      )
      const expected = new URL(
        localDocumentationHref(link.url, scope) ?? href,
        base,
      ).href
      assert.ok(
        links.some((l) => l.href === expected),
        `${label}: missing supplied or scoped local href ${expected}`,
      )
    }
    if (!href)
      assert.ok(
        await evaluate(
          `[...document.querySelectorAll('main .disabled-link')].some(el=>el.textContent.includes(${string(labelText)}))`,
        ),
        `${label}: partial link should be visible and disabled`,
      )
  }
  for (const child of data.site.projects.filter((p) => p.parent === project.id))
    await contains(child.name, label)
  if (!data.site.showcase)
    assert.equal(
      await evaluate(
        'document.querySelectorAll("main .hero-lab,main .feature-proof,main .cli-journey,main .project-memory-visual").length',
      ),
      0,
      `${label}: stale specialized showcase`,
    )
  await pageCheck(label)
}

/** UI labels may be translated; supplied company and project fields must stay literal. */
async function checkStrictLanguages() {
  const collision = {
    schema: 1,
    company: {
      name: 'Aster',
      tagline: 'Filter by status',
      about: 'Reset',
      links: [{ kind: 'site', label: 'Category', url: 'https://example.org/' }],
    },
    projects: [
      {
        id: 'literal',
        name: 'Literal project',
        status: 'Category',
        tagline: 'Explore project',
        summary: 'Reset',
        audience: 'Category',
        status_note: 'Filter by status',
        description: 'Project information',
        category: 'About',
        features: [{ title: 'Reset', text: 'Category' }],
        links: [{ kind: 'site', label: 'Reset', url: 'https://example.org/' }],
      },
    ],
  }
  const literalFixture = {
    name: 'interface-word collision',
    site: parseSite(collision),
    bytes: Buffer.from(JSON.stringify(collision)),
  }
  await resize(360, 800)
  await motion('reduce')
  for (const fixture of [actualFixture, literalFixture]) {
    data = fixture
    await coldHome()
    for (const code of ['zh-CN', 'ar', 'kk']) {
      const label = `${fixture.name} strict locale ${code}`
      await route('#/', 'main .hero-headline')
      await evaluate(
        `(()=>{const select=document.querySelector('.header-language select'); select.value=${string(code)}; select.dispatchEvent(new Event('change',{bubbles:true})); return true})()`,
      )
      await until(
        `document.documentElement.lang===${string(code)} && document.querySelector('.header-language select').value===${string(code)}`,
        label,
      )
      assert.equal(
        normalized(
          await evaluate(
            'document.querySelector(".hero-headline").textContent',
          ),
        ),
        fixture.site.company.tagline ?? fixture.site.company.name,
        `${label}: literal headline`,
      )
      assert.equal(
        normalized(
          await evaluate('document.querySelector("#projects h2").textContent'),
        ),
        `${localeCopy[code].allProjects}.`,
        `${label}: localized catalogue heading`,
      )
      const cards = await evaluate(
        `[...document.querySelectorAll('main [data-project-id]')].map(el=>({id:el.dataset.projectId, name:el.querySelector('h3 a')?.textContent, summary:el.querySelector('.card-summary')?.textContent, audience:el.querySelector('.audience p')?.textContent, category:el.querySelector('.card-category')?.textContent, status:el.querySelector('.status')?.textContent, note:el.querySelector('.status-note')?.textContent}))`,
      )
      assert.equal(cards.length, fixture.site.projects.length, label)
      for (const project of fixture.site.projects) {
        const card = cards.find((record) => record.id === project.id)
        assert.ok(card, `${label}: missing card ${project.id}`)
        for (const [actual, expected, field] of [
          [card.name, project.name, 'name'],
          [card.summary, project.summary || project.tagline, 'summary'],
          [card.audience, project.audience, 'audience'],
          [card.category, project.category, 'category'],
          [card.note, project.status_note, 'status note'],
          ...(fixture === literalFixture
            ? [[card.status, project.status, 'unknown status']]
            : []),
        ])
          if (expected)
            assert.equal(
              normalized(actual ?? ''),
              normalized(expected),
              `${label} ${project.id}: literal ${field}`,
            )
      }
      await pageCheck(`${label} home`)
      for (const project of fixture.site.projects) {
        await route('#/projects/' + project.id, '.product-hero')
        await until(
          `document.querySelector('main h1')?.textContent.includes(${string(project.name)})`,
          `${label} ${project.id}`,
        )
        const detail = normalized(await mainText())
        for (const value of [
          project.name,
          project.tagline,
          project.summary,
          project.description,
          project.audience,
          project.status_note,
          project.category,
          project.license,
          project.install,
          project.updated,
          project.parent,
          ...project.tags,
          ...project.highlights.flatMap((highlight) => [
            highlight.label,
            highlight.value,
          ]),
          ...project.features.flatMap((feature) => [
            feature.title,
            feature.text,
          ]),
          ...project.links.map((link) => link.label),
        ])
          if (value)
            assert.ok(
              detail.includes(normalized(value)),
              `${label} ${project.id}: missing literal ${value.slice(0, 100)}`,
            )
        if (project.summary)
          assert.equal(
            normalized(
              await evaluate(
                'document.querySelector(".detail-summary").innerText',
              ),
            ),
            normalized(project.summary),
            `${label}: exact detail summary`,
          )
        if (project.description)
          assert.equal(
            normalized(
              await evaluate(
                'document.querySelector(".project-intro-copy .prose").innerText',
              ),
            ),
            normalized(project.description),
            `${label}: exact detail description`,
          )
        await pageCheck(`${label} ${project.id}`)
      }
      await route('#/about', 'main .company-page')
      if (fixture.site.company.tagline)
        assert.equal(
          normalized(
            await evaluate(
              'document.querySelector(".company-cover-tagline").innerText',
            ),
          ),
          normalized(fixture.site.company.tagline),
          `${label}: exact about tagline`,
        )
      if (fixture.site.company.about)
        assert.equal(
          normalized(
            await evaluate(
              'document.querySelector(".company-mission .prose").innerText',
            ),
          ),
          normalized(fixture.site.company.about),
          `${label}: exact about description`,
        )
      await pageCheck(`${label} about`)
      console.log(`${label}: supplied text unchanged and interface localized`)
    }
  }
  await evaluate(
    `(()=>{const select=document.querySelector('.header-language select'); select.value='en'; select.dispatchEvent(new Event('change',{bubbles:true})); return true})()`,
  )
  await until(
    `document.documentElement.lang==='en'`,
    'reset interface language',
  )
}

// The official limit applies to every fixture. For the bounded dense regression
// fixture, reserve an additional 50 kB rather than merely passing at the edge.
const transferLimit = 1_500_000
const denseTransferLimits = new Map([
  ['dense-complete-forty', 1_480_000],
  ['dense-forty', 1_450_000],
  ['dense-latin-forty', 1_480_000],
])

function checkTransfer(label, limit = transferLimit) {
  const images = new Set()
  const origin = new URL(base).origin
  for (const { image } of data.site.projects) {
    if (!image || !URL.canParse(image, base)) continue
    const url = new URL(image, base)
    if (url.origin === origin) images.add(url.pathname)
  }
  let total = 0
  let excluded = 0
  for (const request of transfers) {
    if (request.image && images.has(request.pathname))
      excluded += request.length
    else total += request.length
  }
  assert.ok(
    transfers.some(
      (request) =>
        request.pathname === '/site.json' &&
        request.length === data.bytes.length,
    ),
    `${label}: current site.json transfer was not recorded`,
  )
  assert.ok(
    !transfers.some(({ pathname }) =>
      /\.wasm(?:\?|$)|FooterSandbox|SoupWorld|\.(mp3|ogg|wav)(?:\?|$)/i.test(
        pathname,
      ),
    ),
    `${label}: heavyweight interactive resource requested without a user action`,
  )
  console.log(
    `${label}: ${total.toLocaleString()} bytes (${excluded.toLocaleString()} actual data image bytes excluded); ${(transferLimit - total).toLocaleString()} bytes remaining against the contest limit`,
  )
  if (budgetOnly) {
    const sizes = new Map()
    for (const request of transfers) {
      if (request.image && images.has(request.pathname)) continue
      sizes.set(
        request.pathname,
        (sizes.get(request.pathname) ?? 0) + request.length,
      )
    }
    for (const [pathname, size] of [...sizes].sort((a, b) => b[1] - a[1]))
      console.log(`  ${size.toString().padStart(7)} B  ${pathname}`)
  }
  if (data.name === 'dense-latin-forty') {
    // The extra Latin glyphs must still render in the branded fonts rather
    // than passing the budget by silently falling back to a system font.
    for (const family of ['onest', 'jetbrains-mono'])
      assert.ok(
        transfers.some(
          ({ pathname }) =>
            pathname.includes(`/assets/${family}-extra-`) &&
            pathname.endsWith('.woff2'),
        ),
        `${label}: the mixed-script fixture must request ${family}'s complementary glyph subset`,
      )
  }
  assert.ok(
    total > 0 && total <= limit,
    `${label}: initial transfer ${total} bytes exceeds ${limit} byte ${limit === transferLimit ? 'contest limit' : 'regression budget'}`,
  )
}

async function checkStrictCompactFonts(label) {
  const fonts = await evaluate(
    `document.fonts.ready.then(()=>Array.from(document.fonts).map(({family,status,unicodeRange})=>({family,status,unicodeRange})))`,
  )
  const loaded = fonts.filter((font) => font.status === 'loaded')
  const counts = Object.fromEntries(
    ['Onest Compact', 'JetBrains Mono Compact'].map((family) => [
      family,
      loaded.filter(
        (font) =>
          font.family.replaceAll('"', '').replaceAll("'", '') === family,
      ).length,
    ]),
  )
  console.log(`${label}: compact faces loaded ${JSON.stringify(counts)}`)
  assert.deepEqual(
    fonts.filter((font) => font.status === 'error'),
    [],
    `${label}: downloaded font failed decoding`,
  )
  if (data.name === 'dense-complete-forty') {
    assert.equal(
      await evaluate('document.documentElement.dataset.catalogueFonts'),
      'system',
      `${label}: large formatted data must select system fonts`,
    )
    assert.ok(
      !transfers.some(({ pathname }) => /\.woff2?$/.test(pathname)),
      `${label}: large data must not download webfonts`,
    )
    assert.ok(
      !transfers.some(({ pathname }) =>
        pathname.includes('community-brand-marks'),
      ),
      `${label}: generic links must not download platform-specific artwork`,
    )
    await pageCheck(`${label}: cold load settled`)
    return
  }
  assert.equal(
    await evaluate('document.documentElement.dataset.catalogueFonts'),
    'custom',
    `${label}: ordinary data must keep the branded fonts`,
  )
  const minimum = data.name === 'dense-forty' ? 1 : 2
  for (const [family, count] of Object.entries(counts))
    assert.ok(
      count >= minimum,
      `${label}: expected at least ${minimum} successfully loaded ${family} face(s), got ${count}`,
    )
  await pageCheck(`${label}: cold load settled`)
}
const widths = [
  [360, 800],
  [768, 1024],
  [1440, 900],
]

/** Sweep every archived guide against its own saved heading metadata. */
async function docsSweep() {
  const archive = actualFixture.site.showcase?.archive
  assert.ok(archive, 'Docs sweep requires an extended data set')
  const evidence = {
    root,
    slugs: archive.slugs.length,
    browser: (await command('Browser.getVersion')).product,
    pages: [],
    originalWithoutArchive: false,
    startedAt: new Date().toISOString(),
  }
  const documents = await Promise.all(
    archive.slugs.map(async (slug) => {
      const page = JSON.parse(
        await readFile(
          join(workspace, 'src/soup/docs/pages', slug + '.json'),
          'utf8',
        ),
      )
      return {
        slug,
        title: page.title,
        headings: page.headings.map((h) => ({ id: h.id, level: h.level })),
      }
    }),
  )
  data = actualFixture
  await motion('reduce')
  for (const [width, height] of widths) {
    await resize(width, height)
    await coldHome()
    const summary = {
      width,
      height,
      passed: 0,
      anchorsClicked: 0,
      headingsChecked: 0,
      failures: [],
      invalidAnchorPassed: false,
    }
    for (const doc of documents) {
      errors = []
      remote = []
      failures = []
      try {
        const hash = '#/docs/' + doc.slug
        await command('Page.navigate', { url: base + hash })
        await until(
          `location.hash===${string(hash)} && document.querySelector('.docs-article')?.getAttribute('aria-label')===${string(doc.title)} && !!document.querySelector('.docs-article h1')`,
          doc.slug,
        )
        await evaluate(
          'new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))',
        )
        const article = await evaluate(`(()=>{
          const a=document.querySelector('.docs-article');
          return {title:a.querySelector('h1').textContent, headings:[...a.querySelectorAll('h2[id],h3[id],h4[id],h5[id],h6[id]')].map(h=>({id:h.id,level:Number(h.tagName[1])}))}
        })()`)
        assert.equal(
          normalized(article.title),
          normalized(doc.title),
          'Article title differs from preserved title',
        )
        for (const expected of doc.headings)
          assert.ok(
            article.headings.some(
              (h) => h.id === expected.id && h.level === expected.level,
            ),
            `Missing heading ${expected.id}`,
          )
        summary.headingsChecked += doc.headings.length
        await pageCheck(`${width}px ${doc.slug}`)
        const first = doc.headings[0]
        if (first) {
          const clicked = await evaluate(`(()=>{
            const article=document.querySelector('.docs-inline-toc');
            const selector='a[href="'+${string(hash + '#' + encodeURIComponent(first.id))}+'"]';
            let link;
            if(article?.getBoundingClientRect().width){article.open=true; link=article.querySelector(selector);}
            else link=document.querySelector('.docs-reader-toc')?.querySelector(selector);
            if(!link) return false;
            link.click();
            return true;
          })()`)
          assert.ok(clicked, 'TOC link for first heading missing')
          await until(
            `location.hash===${string(hash + '#' + encodeURIComponent(first.id))} && document.activeElement?.id===${string(first.id)}`,
            `anchor ${first.id}`,
          )
          assert.ok(
            await evaluate(
              `(()=>{const r=document.activeElement.getBoundingClientRect();return r.bottom>0 && r.top<innerHeight})()`,
            ),
            'Focused heading not in viewport',
          )
          summary.anchorsClicked++
          await pageCheck(`${width}px ${doc.slug} anchor`)
        }
        summary.passed++
      } catch (error) {
        summary.failures.push({ slug: doc.slug, message: String(error) })
        console.error(`${width}px ${doc.slug}: ${error}`)
      }
    }
    try {
      const slug = documents[0].slug
      await command('Page.navigate', {
        url: base + '#/docs/' + slug + '#heading-not-in-archive',
      })
      await until(
        'document.querySelector(".docs-reader-main [role=status]")?.textContent.includes("Heading not found")',
        'missing heading state',
      )
      assert.equal(await evaluate('window.scrollY'), 0)
      summary.invalidAnchorPassed = true
    } catch (error) {
      summary.failures.push({ slug: 'invalid-anchor', message: String(error) })
    }
    evidence.pages.push(summary)
    console.log(
      `Archived docs ${width}×${height}: ${summary.passed}/${documents.length} passed, ${summary.anchorsClicked} anchors, ${summary.headingsChecked} headings, ${summary.failures.length} failures`,
    )
  }
  try {
    data = { name: 'original input', bytes: originalBytes, site: original }
    await resize(360, 800)
    await coldHome()
    await route('#/docs', 'main .documentation-center')
    assert.equal(
      await evaluate(
        'document.querySelectorAll(".docs-library,.docs-learning-path").length',
      ),
      0,
    )
    await route('#/docs/' + documents[0].slug, 'main .docs-empty')
    await until(
      'document.querySelector("main h1")?.textContent.includes("Documentation unavailable")',
      'archive disabled',
    )
    await pageCheck('Original data archive disabled')
    evidence.originalWithoutArchive = true
  } catch (error) {
    evidence.originalArchiveError = String(error)
  }
  evidence.finishedAt = new Date().toISOString()
  const output = process.env.DOCS_SWEEP_OUTPUT
    ? resolve(process.env.DOCS_SWEEP_OUTPUT)
    : join(workspace, 'docs/soup/qa/egm-remediation/docs-sweep.json')
  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, JSON.stringify(evidence, null, 2) + '\n')
  console.log(`Wrote ${output}`)
  assert.equal(
    evidence.pages.reduce((n, page) => n + page.failures.length, 0),
    0,
    'Archived docs sweep had failures',
  )
  assert.ok(
    evidence.originalWithoutArchive,
    'Original data must not enable archive',
  )
}
try {
  let port
  for (let i = 0; i < 100; i++) {
    try {
      port = (
        await readFile(join(profile, 'DevToolsActivePort'), 'utf8')
      ).split('\n')[0]
      break
    } catch {
      if (chrome.exitCode !== null) throw new Error(chromeLog)
      await delay(100)
    }
  }
  assert.ok(port, `Chrome did not start: ${chromeLog}`)
  const targets = await (
    await fetch(`http://127.0.0.1:${port}/json/list`)
  ).json()
  socket = new WebSocket(
    targets.find((t) => t.type === 'page').webSocketDebuggerUrl,
  )
  await new Promise((ok, fail) => {
    socket.addEventListener('open', ok, { once: true })
    socket.addEventListener('error', fail, { once: true })
  })
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (message.id) {
      const waiter = pending.get(message.id)
      pending.delete(message.id)
      if (waiter) {
        clearTimeout(waiter.timeout)
        if (message.error) waiter.fail(new Error(message.error.message))
        else waiter.ok(message.result)
      }
      return
    }
    const p = message.params
    if (message.method === 'Fetch.requestPaused') {
      const method = p.request.url.startsWith(base)
        ? 'Fetch.continueRequest'
        : 'Fetch.failRequest'
      const settings =
        method === 'Fetch.failRequest'
          ? { requestId: p.requestId, errorReason: 'BlockedByClient' }
          : { requestId: p.requestId }
      void command(method, settings).catch((e) => errors.push(String(e)))
      return
    }
    if (!recording) return
    if (message.method === 'Page.lifecycleEvent' && p.name === 'networkIdle')
      idleLoaders.add(p.loaderId)
    else if (message.method === 'Runtime.exceptionThrown')
      errors.push(
        p.exceptionDetails.exception?.description ?? p.exceptionDetails.text,
      )
    else if (
      message.method === 'Runtime.consoleAPICalled' &&
      p.type === 'error'
    )
      errors.push(p.args.map((v) => v.value ?? v.description).join(' '))
    else if (
      message.method === 'Log.entryAdded' &&
      /failed to decode downloaded font|OTS parsing error|could not decode font/i.test(
        p.entry?.text ?? '',
      )
    )
      errors.push(p.entry.text)
    else if (message.method === 'Network.requestWillBeSent') {
      const url = p.request.url
      if (/^https?:/.test(url) && !url.startsWith(base)) remote.push(url)
    } else if (message.method === 'Network.loadingFailed' && !p.canceled)
      failures.push(p.errorText)
    else if (message.method === 'Network.responseReceived') {
      const response = p.response
      if (response.status >= 400)
        failures.push(`${response.status} ${response.url}`)
    }
  })
  await command('Page.enable')
  await command('Page.setLifecycleEventsEnabled', { enabled: true })
  await command('Runtime.enable')
  await command('Log.enable')
  await command('Network.enable')
  await command('Network.setCacheDisabled', { cacheDisabled: true })
  // Links never cause a remote fetch during the offline acceptance test.
  await command('Fetch.enable', {
    patterns: [
      { urlPattern: 'http://*', requestStage: 'Request' },
      { urlPattern: 'https://*', requestStage: 'Request' },
    ],
  })

  console.log(`Testing exact static assets under ${root}`)
  if (docsOnly) {
    await docsSweep()
  } else if (introOnly) {
    await checkIntroSweep()
  } else if (budgetOnly) {
    await motion('no-preference')
    for (const [fixtureName, limit] of denseTransferLimits) {
      data = fixtures.find((fixture) => fixture.name === fixtureName)
      assert.ok(data, `Regression fixture ${fixtureName} is required`)
      console.log(
        `${fixtureName} input size: ${data.bytes.length.toLocaleString()} bytes`,
      )
      for (const [width, height] of widths) {
        await resize(width, height)
        const start = await coldHome(true)
        await homeCheck(`${fixtureName} budget home ${width}×${height}`)
        await delay(Math.max(0, 10_000 - (Date.now() - start)))
        checkTransfer(`${fixtureName} budget ${width}×${height}`, limit)
        await checkStrictCompactFonts(
          `${fixtureName} budget ${width}×${height}`,
        )
        await checkFooterArtworkCold(`${fixtureName} budget ${width}×${height}`)
      }
    }
    console.log(
      'All dense transfer budgets passed at all three required widths',
    )
  } else {
    await checkIntroSweep()
    await motion('no-preference')
    for (const [width, height] of widths) {
      data = actualFixture
      await resize(width, height)
      const start = await coldHome()
      await homeCheck(`Cold home ${width}×${height} normal motion`)
      await until(
        `(() => {
        const header = document.querySelector('.site-header').getBoundingClientRect();
        return ['.hero-headline', '.hero-actions .button.primary'].every(selector => {
          const el=document.querySelector(selector), r=el.getBoundingClientRect(), x=r.left+r.width/2,y=r.top+r.height/2;
          if(r.top < header.bottom-1 || r.bottom > innerHeight+1 || r.left<0 || r.right>document.documentElement.clientWidth+1) return false;
          for(let parent=el;parent;parent=parent.parentElement){const style=getComputedStyle(parent);if(style.visibility!=='visible'||Number(style.opacity)<0.95) return false;}
          return el.contains(document.elementFromPoint(x,y));
        });
      })()`,
        `Cold home ${width}×${height}: headline and primary CTA onscreen and unobstructed`,
      )
      assert.ok(
        Date.now() - start < 10000,
        `Cold home ${width}: meaningful first screen before 10 s`,
      )
      await delay(Math.max(0, 10_000 - (Date.now() - start)))
      if (strict) {
        const layout = await evaluate(`(() => ({
          catalogueTop: document.querySelector('#projects').getBoundingClientRect().top,
          headlineTop: document.querySelector('.hero-headline').getBoundingClientRect().top,
          cardHeights: [...document.querySelectorAll('#projects [data-project-id]')].map(card=>card.getBoundingClientRect().height)
        }))()`)
        assert.ok(
          layout.catalogueTop < height - 70,
          `Catalogue should begin on first screen at ${width}px`,
        )
        assert.ok(
          layout.headlineTop < height * 0.45,
          `Main message should be prominent at ${width}px`,
        )
        if (width === 1440)
          assert.ok(
            Math.max(...layout.cardHeights) < 470,
            'Compact catalogue rows should fit within half a desktop screen',
          )
        console.log(
          `First-screen layout ${width}px: catalogue y=${Math.round(layout.catalogueTop)}, card heights ${layout.cardHeights.map(Math.round).join(', ')} px`,
        )
      }
      checkTransfer(`Cold home ${width}×${height} normal motion, 10 s`)
      if (strict) await checkFooterArtworkCold(`Cold home ${width}×${height}`)
      await pageCheck(`Cold home ${width}×${height} after 10 s`)
      await checkHomePanels(`Home panels ${width}×${height}`)
      if (strict)
        await checkFooterArtworkVisible(`Home footer ${width}×${height}`)
    }

    await motion('reduce')
    for (const fixture of fixtures) {
      data = fixture
      for (const [width, height] of widths) {
        await resize(width, height)
        if (strict) await motion('no-preference')
        const start = await coldHome(strict)
        await homeCheck(`${fixture.name} home ${width}`)
        if (strict) {
          if (denseTransferLimits.has(fixture.name))
            await delay(Math.max(0, 10_000 - (Date.now() - start)))
          checkTransfer(
            `${fixture.name} cold home ${width}×${height}`,
            denseTransferLimits.get(fixture.name) ?? transferLimit,
          )
          if (denseTransferLimits.has(fixture.name))
            await checkStrictCompactFonts(
              `${fixture.name} cold home ${width}×${height}`,
            )
        }
        await checkHomePanels(`${fixture.name} home panels ${width}×${height}`)
        if (strict) {
          // The other forty-project fixture already covers every detail route.
          // The fully populated variant also exercises a detail page with all
          // bounded lists present and a large child-project list.
          if (denseTransferLimits.has(fixture.name)) {
            if (fixture.name === 'dense-complete-forty') {
              await motion('reduce')
              await detailCheck(fixture.site.projects[0])
            }
            continue
          }
          await motion('reduce')
        }
        if (fixture.name === 'unknown-fields') {
          assert.ok(!(await mainText()).includes('Ignored company note'))
          assert.ok(!(await mainText()).includes('Ignored extension title'))
        }
        if (fixture.name === 'forty') await checkFilters()
        if (fixture.name === 'identity-changed') {
          for (const project of original.projects) {
            if (project.summary)
              assert.ok(
                !normalized(await mainText()).includes(
                  normalized(project.summary),
                ),
                'Old project summary leaked into replacement catalogue',
              )
          }
          assert.ok(
            !normalized(await mainText()).includes(
              normalized(original.company.about),
            ),
            'Old company copy leaked into replacement catalogue',
          )
        }
        for (const project of fixture.site.projects) await detailCheck(project)
        await route('#/about', 'main .company-page')
        await contains(
          fixture.site.company.name,
          `${fixture.name} about ${width}`,
        )
        await contains(
          fixture.site.company.about,
          `${fixture.name} about ${width}`,
        )
        await contains(
          fixture.site.company.email,
          `${fixture.name} about ${width}`,
        )
        if (!fixture.site.showcase?.team) {
          assert.equal(
            await evaluate(
              'document.querySelectorAll(".company-team,.company-join").length',
            ),
            0,
            `${fixture.name}: team without supplied extension`,
          )
        }
        await pageCheck(`${fixture.name} about ${width}`)
        if (!fixture.site.showcase?.archive) {
          await route('#/docs', 'main .documentation-center')
          assert.equal(
            await evaluate(
              'document.querySelectorAll(".docs-library,.docs-archive,.docs-sidebar").length',
            ),
            0,
            `${fixture.name}: archive without descriptor`,
          )
          await pageCheck(`${fixture.name} docs hub ${width}`)
        }
        console.log(
          `${fixture.name}: ${fixture.site.projects.length} projects and about · ${width} px passed`,
        )
      }
    }
    // One additional dark-mode and RTL layout check with the actual long-text dataset.
    data = fixtures.find((f) => f.name === 'forty')
    await resize(360, 800)
    await motion('reduce', 'dark')
    await coldHome()
    await evaluate('document.documentElement.dir="rtl"; true')
    await homeCheck('40 entries · RTL dark · 360 px')
    await checkHomePanels('40 entries · RTL dark · 360 px')
    await detailCheck(data.site.projects[0])
    if (strict) await checkStrictLanguages()
    console.log(
      'Offline submission browser gate passed (1, 4, 18, 40, same-ID replacement; all required widths)',
    )
  }
} finally {
  recording = false
  socket?.close()
  chrome.kill()
  if (chrome.exitCode === null)
    await Promise.race([
      new Promise((ok) => chrome.once('exit', ok)),
      delay(2000),
    ])
  server.close()
  await rm(profile, { recursive: true, force: true, maxRetries: 3 })
}

/** Local-only browser smoke checks against a plain static server (no rewrites). */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve, extname } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import {
  featureEvidence,
  projectFeatureSections,
} from '../contest/src/product-hero.ts'
import { parseExpandedSite as parseSite } from '../contest/src/showcase-model.ts'
import {
  accessibleDocs,
  localDocumentationHref,
} from '../contest/src/docs-routing.ts'

if (process.argv.includes('--gate-only')) {
  await import('./verify-submission-browser.mjs')
  process.exit(0)
}

const root = resolve('dist/client')
const real = JSON.parse(await readFile(join(root, 'site.json'), 'utf8'))
const localeCopy = JSON.parse(
  await readFile('contest/src/locale-copy.json', 'utf8'),
)
const popularity = JSON.parse(
  await readFile('contest/src/popularity.snapshot.json', 'utf8'),
)
const download = popularity.downloads[0]
const totalDownloads = download.points.reduce(
  (sum, point) => sum + point.downloads,
  0,
)
const repository = popularity.repositories.find((repo) =>
  real.projects
    .find((p) => p.id === 'soup-cli')
    ?.links.some(
      (link) =>
        link.url.toLowerCase().replace(/\/$/, '') ===
        repo.url.toLowerCase().replace(/\/$/, ''),
    ),
)
const stress = JSON.parse(
  await readFile('contest/fixtures/site.stress.json', 'utf8'),
)
const large = {
  schema: 1,
  company: {
    name: 'Independent Research Collective',
    tagline: 'A catalogue that changes at runtime.',
  },
  projects: Array.from({ length: 40 }, (_, i) => ({
    id: `item-${i}`,
    name: `Research project ${i}`,
    status: i % 2 ? 'beta' : 'released',
    summary: `Summary for item ${i}`,
    category: 'Research',
    audience: 'Readers',
    tags: ['study'],
    featured: i % 7 === 0,
  })),
}
let data = real
const types = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
}
const holdStory = process.argv.includes('--startup-critical-only')
const failFooter = process.argv.includes('--optional-footer-failure-only')
const failNavigation = process.argv.includes(
  '--optional-navigation-failure-only',
)
const footerPreviewAsset =
  /\/assets\/Footer(?:WorldPreview|PixelWordmark)-[^/]+\.js$/
const navigationAsset = /\/assets\/NavigationPanels-[^/]+\.js$/
let releaseStory
const storyGate = new Promise((resolve) => {
  releaseStory = resolve
})
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://127.0.0.1').pathname
  try {
    if (holdStory && /\/assets\/HomeStory-/.test(path)) await storyGate
    if (failFooter && footerPreviewAsset.test(path)) {
      response.writeHead(503)
      response.end('Temporarily unavailable')
      return
    }
    if (failNavigation && navigationAsset.test(path)) {
      response.writeHead(503)
      response.end('Temporarily unavailable')
      return
    }
    if (path === '/site.json') {
      const body = Buffer.from(JSON.stringify(data))
      response.writeHead(200, {
        'content-type': types['.json'],
        'cache-control': 'no-store',
        'content-length': body.length,
      })
      response.end(body)
      return
    }
    const file = resolve(root, `.${path === '/' ? '/index.html' : path}`)
    assert.ok(file.startsWith(`${root}/`))
    const bytes = await readFile(file)
    response.writeHead(200, {
      'content-type': types[extname(file)] ?? 'application/octet-stream',
      'content-length': bytes.length,
    })
    response.end(bytes)
  } catch {
    response.writeHead(404)
    response.end('Not found')
  }
})
await new Promise((resolve, reject) => {
  server.once('error', reject)
  server.listen(0, '127.0.0.1', resolve)
})
const base = `http://127.0.0.1:${server.address().port}/`
const profile = await mkdtemp(join(tmpdir(), 'contest-browser-'))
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
let socket
let id = 0
let initialRequests = null
const pending = new Map(),
  errors = [],
  remote = [],
  failures = []
function command(method, params = {}) {
  const key = ++id
  return new Promise((resolve, reject) => {
    pending.set(key, { resolve, reject })
    socket.send(JSON.stringify({ id: key, method, params }))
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
async function until(expression) {
  for (let i = 0; i < 100; i++) {
    if (await evaluate(expression)) return
    await delay(50)
  }
  throw new Error(`Timed out: ${expression}`)
}
async function open(hash = '') {
  await command('Page.navigate', { url: base + hash })
  await until(
    'document.readyState === "complete" && !!document.querySelector("main h1")',
  )
  await evaluate('document.fonts.ready.then(() => true)')
}
async function checkCliCommandPicker() {
  const terminal = "document.querySelector('.cli-chat-terminal')"
  await until(
    `${terminal}?.querySelector('button[aria-pressed="true"]')?.textContent === 'chat'`,
  )
  for (const [name, args, sample] of [
    ['init', '--template chat', 'soup.yaml'],
    ['doctor', '--config soup.yaml', './data/train.jsonl'],
    ['train', '--config soup.yaml', 'Supervised fine-tuning'],
    ['chat', '--model ./output', 'Қошқармүйіз.'],
  ]) {
    await evaluate(
      `Array.from(${terminal}.querySelectorAll('button')).find(b => b.textContent === '${name}').click(); true`,
    )
    await until(`${terminal}.querySelector('code').textContent === 'soup ${name} ${args}'
      && ${terminal}.querySelector('button[aria-pressed="true"]').textContent === '${name}'
      && ${terminal}.textContent.includes('${sample}')`)
  }
}
function checkTransfer(label) {
  const size = [...initialRequests.values()].reduce((a, b) => a + b, 0)
  assert.ok(
    size > 0 && size <= 1_500_000,
    `${label}: initial home transfer ${size} bytes`,
  )
  console.log(
    `${label}: ${(size / 1000).toFixed(1)} KB uncompressed initial home transfer`,
  )
  initialRequests = null
}
async function rect(width, height) {
  await command('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false,
  })
  // Chromium can update viewport metrics before applying media-query layout.
  // Wait for a real paint, then check the frame; this never relaxes its geometry.
  await evaluate(
    'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))',
  )
  await until(
    `innerWidth === ${width} && matchMedia('(max-width: 1024px)').matches === ${width <= 1024}`,
  )
}
async function checkSiteFrame(label) {
  const frame = await evaluate(`(()=>{
    const viewport = document.documentElement.clientWidth;
    const expected = innerWidth <= 1024 ? viewport : Math.min(viewport * .9, 1440);
    const edge = (viewport - expected) / 2;
    const rect = el => el.getBoundingClientRect();
    const full = [...document.querySelectorAll('.site-shell, .site-header, main, .site-footer, .mega-menu, .mobile-menu, .classic-hero, .soup-hero-field, .product-hero-stage, .product-stage-art, .company-mission--soup, .company-join, .company-teaser, .footer-pixel-wordmark, .footer-sandbox')].filter(el=>rect(el).width > 0).filter(el=>Math.abs(rect(el).left) > 1 || Math.abs(rect(el).width - viewport) > 1).map(el=>({name:el.className,width:rect(el).width}));
    const centered = [...document.querySelectorAll('.wrap, .ecosystem-dashboard > .panel-heading, .metrics-main, .metrics-bottom, .team-grid, .product-features > .panel-heading, .feature-showcase, .product-related > .panel-heading, .related-grid, .docs-intro, .docs-projects, .docs-library, .docs-reader, .footer-pixel-interaction, .world-inner')].filter(el=>rect(el).width > 0);
    const wrongWidth = centered.filter(el=>Math.abs(rect(el).width - expected)>1 || Math.abs(rect(el).left-edge)>1).map(el=>({name:el.className,width:rect(el).width}));
    const contained = [...document.querySelectorAll('.project-preview, .hero-lab, .product-feature, .feature-proof, .project-content-grid, .product-snapshot, .company-hero > *, .company-mission > *, .company-teaser > *, .company-contact > *, .company-join > *')].filter(el=>rect(el).width>0).filter(el=>rect(el).left<edge-1 || rect(el).right>viewport-edge+1).map(el=>el.className);
    return {full,wrongWidth,contained};
  })()`)
  assert.deepEqual(
    frame.full,
    [],
    `${label}: outer sections and backgrounds must be full viewport width`,
  )
  assert.deepEqual(
    frame.wrongWidth,
    [],
    `${label}: content frame width and centering`,
  )
  assert.deepEqual(
    frame.contained,
    [],
    `${label}: elements spilling outside the content frame`,
  )
}
async function checkMobileMenu(label, count) {
  assert.ok(
    await evaluate(`(() => {
    const burger=document.querySelector('.mobile-menu-toggle');
    const nav=document.querySelector('.desktop-navigation');
    return !!burger && burger.getBoundingClientRect().width>=44 &&
      burger.getBoundingClientRect().height>=44 && !!nav &&
      getComputedStyle(nav).display==='none' &&
      burger.getAttribute('aria-expanded')==='false';
  })()`),
    `${label}: single-row header with a closed hamburger`,
  )
  await screenshot(`mobile-header-closed-${label.replace(/[^a-z0-9]+/gi, '-')}`)
  await evaluate(`document.querySelector('.mobile-menu-toggle').click();true`)
  await until(
    `document.querySelector('.mobile-menu-toggle')?.getAttribute('aria-expanded')==='true' && !document.querySelector('#mobile-navigation-panel')?.hidden`,
  )
  assert.ok(
    await evaluate(`(() => {
    const p=document.querySelector('#mobile-navigation-panel'),r=p.getBoundingClientRect();
    return r.width>0 && r.left>=0 && r.right<=document.documentElement.clientWidth+1 &&
      r.bottom<=innerHeight+1 && !!p.querySelector('a[href="#/docs"]') &&
      !!p.querySelector('a[href="#/about"]');
  })()`),
    `${label}: navigation panel and primary links`,
  )
  await screenshot(`mobile-navigation-${label.replace(/[^a-z0-9]+/gi, '-')}`)
  await evaluate(
    `document.querySelector('.mobile-projects-toggle').click();true`,
  )
  await until(
    `!document.querySelector('#mobile-project-list')?.hidden && document.querySelectorAll('.mobile-project-link').length===${count}`,
  )
  assert.ok(
    await evaluate(
      `!!document.querySelector('#mobile-project-list a[href="#/projects"]')`,
    ),
    `${label}: complete project navigation`,
  )
  await checkPage(`${label} open`)
  await screenshot(`mobile-menu-${label.replace(/[^a-z0-9]+/gi, '-')}`)
  await command('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  })
  await command('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27,
  })
  await until(
    `document.querySelector('#mobile-navigation-panel').hidden && document.querySelector('.mobile-menu-toggle').getAttribute('aria-expanded')==='false'`,
  )
  assert.equal(
    await evaluate(
      `document.activeElement?.classList.contains('mobile-menu-toggle')`,
    ),
    true,
    `${label}: Escape restores focus`,
  )
}

async function checkPage(label) {
  await checkSiteFrame(label)
  if (data === real)
    assert.equal(
      await evaluate(
        `document.querySelectorAll('.feature-demo-note,.lab-hint,.preview-note,.cli-step-note,.footer-language-note').length`,
      ),
      0,
      `${label}: no editorial footnotes or surplus interface explanations`,
    )
  if (await evaluate('innerWidth <= 767')) {
    const mobileHeader = await evaluate(`(() => {
      const header=document.querySelector('.header-inner').getBoundingClientRect();
      const controls=[...document.querySelectorAll('.header-inner .brand, .header-inner .theme-control, .header-inner .mobile-menu-toggle')];
      return controls.map(el=>{
        const box=el.getBoundingClientRect();
        return {name:el.className,height:box.height,offset:Math.abs((header.top+header.bottom-box.top-box.bottom)/2),left:box.left,right:box.right,viewport:document.documentElement.clientWidth};
      })
    })()`)
    assert.equal(mobileHeader.length, 3, `${label}: three header controls`)
    assert.ok(
      mobileHeader.every(
        (item) =>
          item.height >= 43.5 &&
          item.offset <= 2 &&
          item.left >= 0 &&
          item.right <= item.viewport,
      ),
      `${label}: mobile header controls must be aligned and touch-sized: ${JSON.stringify(mobileHeader)}`,
    )
    assert.ok(
      await evaluate(`(() => {
      const panel=document.querySelector('.mobile-menu');
      if(panel.hidden) return true;
      const box=panel.getBoundingClientRect();
      return [...panel.querySelectorAll('.mobile-nav-row, .mobile-all-projects, .mobile-project-link')].filter(el=>el.getBoundingClientRect().width>0).every(el=>{
        const r=el.getBoundingClientRect();return r.height>=44 && r.left>=box.left && r.right<=box.right;
      });
    })()`),
      `${label}: mobile menu touch targets fit its panel`,
    )
  }
  assert.ok(
    await evaluate(
      `!!document.querySelector('.catalogue-tools') === (document.querySelector('.catalogue')?.dataset.compact === 'true')`,
    ),
    `${label}: filters appear only on large catalogues`,
  )
  assert.equal(
    await evaluate(
      `document.querySelectorAll('.product-related, .related-grid, .related-card').length`,
    ),
    0,
    `${label}: no redundant related projects section`,
  )
  assert.deepEqual(
    await evaluate(
      `[...document.querySelectorAll('.eyebrow')].filter(el => /^\\d{2}\\s*\\//.test(el.textContent.trim())).map(el => el.textContent)`,
    ),
    [],
    `${label}: no decorative section numbers`,
  )
  assert.equal(
    await evaluate(
      `document.querySelectorAll('.card-index > span:first-child:not(.card-icon), .workflow-card-index, .ecosystem-control-number, .ecosystem-stage-count').length`,
    ),
    0,
    `${label}: no ornamental card or module counters`,
  )
  const overflow = await evaluate(
    'document.documentElement.scrollWidth - innerWidth',
  )
  assert.ok(overflow <= 1, `${label}: ${overflow}px horizontal overflow`)
  assert.equal(
    await evaluate('window.scrollX'),
    0,
    `${label}: document panned horizontally`,
  )
  assert.deepEqual(
    await evaluate(
      `Array.from(document.querySelectorAll('.site-header, .project-preview, .hero-lab, .metrics-main, .metrics-bottom, .product-feature, .feature-proof, .project-content-grid, .product-snapshot')).filter(el => {const r=el.getBoundingClientRect();return r.width > 0 && (r.left < -1 || r.right > document.documentElement.clientWidth + 1)}).map(el => el.className)`,
    ),
    [],
    `${label}: clipped content`,
  )
  const unsafe = await evaluate(
    '[...document.querySelectorAll("a[href]")].filter(a => !/^(#|https?:|mailto:)/i.test(a.getAttribute("href")) && !(a.closest(".footer-languages") && a.getAttribute("href").startsWith("?lang="))).length',
  )
  assert.equal(unsafe, 0, `${label}: unsupported link protocol`)
  assert.equal(
    await evaluate(
      'document.querySelectorAll("main script, main iframe, main object, main embed").length',
    ),
    0,
    `${label}: active HTML from content`,
  )
}
async function contains(value, label) {
  if (typeof value !== 'string' || !value.trim()) return
  const normalized = value.replace(/\s+/g, ' ').trim()
  assert.ok(
    await evaluate(
      `document.body.innerText.replace(/\\s+/g, ' ').includes(${JSON.stringify(normalized)})`,
    ),
    `${label}: missing ${normalized.slice(0, 80)}`,
  )
}
async function checkProductSnapshot(project, width) {
  const parsed = parseSite(real).projects.find(
    (record) => record.id === project.id,
  )
  await until(`!!document.querySelector('.product-snapshot')`)
  assert.ok(
    await evaluate(
      `(()=>{const e=document.querySelector('.product-snapshot');return !!e && !e.querySelector('button,input,select,[role="button"],[tabindex="0"]') && getComputedStyle(e).animationName==='none' && !document.querySelector('.product-hero-stage [role="status"]')})()`,
    ),
    'Example is visible without controls, a loading state, or animation',
  )
  if (project.id === 'layer-streaming') {
    assert.equal(
      await evaluate(`document.querySelectorAll('.layer-slot').length`),
      parsed.showcase.scene.steps.length,
    )
    assert.equal(
      await evaluate(
        `document.querySelectorAll('.layer-slot[data-resident="true"]').length`,
      ),
      1,
    )
    assert.equal(
      await evaluate(
        `document.querySelectorAll('.layer-bank[data-memory]').length`,
      ),
      2,
    )
    assert.ok(
      await evaluate(
        `!!document.querySelector('.product-stage-art') && !!document.querySelector('.memory-board-scene .layer-pcb') && !document.querySelector('.snapshot-memory')`,
      ),
      'Layer streaming preserves the pixel backdrop and shows a single isometric board',
    )
    assert.equal(
      await evaluate(`document.querySelector('.layer-vram')?.dataset.layer`),
      'layer-2',
    )
    assert.equal(
      await evaluate(
        `document.querySelector('.layer-active-label')?.textContent`,
      ),
      'Layer 03',
    )
    assert.ok(
      await evaluate(
        `!matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('.memory-board-scene').getAnimations({subtree:true}).length===0`,
      ),
      'Reduced motion keeps the memory diagram static',
    )
    assert.ok(
      await evaluate(
        `(()=>{const box=document.querySelector('.memory-board-scene').getBoundingClientRect();return [...document.querySelectorAll('.layer-tag')].every(el=>{const r=el.getBoundingClientRect();return r.left >= box.left-1 && r.right <= box.right+1})})()`,
      ),
      'RAM and VRAM labels stay inside the mobile scene',
    )
  } else if (project.id === 'soup-wall') {
    assert.ok(
      await evaluate(
        `(()=>{const stage=document.querySelector('.product-hero-stage');return !!stage.querySelector('.product-stage-art') && getComputedStyle(stage).backgroundImage.includes('radial-gradient')})()`,
      ),
      'Wall shares the product pixel and gradient backdrop',
    )
    assert.equal(
      await evaluate(
        `document.querySelectorAll('.product-snapshot .snapshot-policy').length`,
      ),
      0,
      'The redundant Agent/Gateway strip is removed',
    )
    assert.equal(
      await evaluate(
        `document.querySelectorAll('.wall-outcome[data-outcome="allow"]').length`,
      ),
      1,
    )
    assert.equal(
      await evaluate(
        `document.querySelectorAll('.wall-outcome[data-outcome="block"]').length`,
      ),
      1,
    )
    assert.ok(
      await evaluate(
        `!!document.querySelector('.wall-traffic-scene[role="img"][aria-label]')`,
      ),
    )
  } else if (project.id === 'soup-zero') {
    const lab = parsed.showcase.lab
    assert.equal(
      await evaluate(
        `document.querySelectorAll('.zero-studio .zero-station').length`,
      ),
      3,
    )
    assert.ok(
      await evaluate(
        `!!document.querySelector('.product-hero-stage .product-stage-art') && !!document.querySelector('.zero-workstation .zero-screen-plane') && !!document.querySelector('.zero-workstation .zero-keyboard') && !document.querySelector('.zero-model-block, .zero-window, .snapshot-workbench')`,
      ),
      'Zero keeps the pixel backdrop and uses a single isometric scene',
    )
    for (const [step, value] of [
      ['teach', lab.teach.file],
      ['check', lab.check.rows[0][1]],
      ['run', (lab.run.rows[1] ?? lab.run.rows[0])[1]],
    ])
      assert.ok(
        await evaluate(
          `document.querySelector('.zero-station[data-step="${step}"]').textContent.includes(${JSON.stringify(value)})`,
        ),
        `Zero ${step} uses supplied data`,
      )
  }
  await checkPage(`${project.id} snapshot ${width}`)
  await evaluate(
    `document.querySelector('.product-snapshot').scrollIntoView({block:'center',behavior:'instant'});true`,
  )
  if ([360, 606, 900, 1440].includes(width))
    await screenshot(`${project.id}-snapshot-${width}`)
}
async function selectFeature(index) {
  await evaluate(
    `document.getElementById('feature-tab-${index}').click(); true`,
  )
  await until(
    `document.getElementById('feature-tab-${index}').getAttribute('aria-current') === 'location'`,
  )
}
async function checkAboutSections(label) {
  assert.equal(
    await evaluate(
      `document.querySelector('.team-contributor-source')?.getAttribute('href')`,
    ),
    real.showcase.team.contributorsSource,
    `${label}: contributor ranking links to its source`,
  )
  assert.equal(
    await evaluate(
      `document.querySelector('.team-ranking-date')?.getAttribute('datetime')`,
    ),
    real.showcase.team.contributorsRetrieved,
    `${label}: contributor ranking shows the source snapshot date`,
  )
  assert.ok(
    await evaluate(
      `document.querySelector('.team-ranking-heading h3')?.textContent.includes('40')`,
    ),
    `${label}: contributor ranking explicitly identifies the top 40`,
  )
  await until(`!!document.querySelector('.company-mission')`)
  await until(`!!document.querySelector('.about-emblem')`)
  assert.equal(
    await evaluate(
      `document.querySelectorAll('.about-emblem button:not(.about-emblem-drag)').length`,
    ),
    0,
    `${label}: no separate animation player button`,
  )
  assert.equal(
    await evaluate(
      `document.querySelector('.about-emblem-logo').getAttribute('aria-hidden')`,
    ),
    'true',
  )
  assert.equal(
    await evaluate(
      `document.querySelector('.about-mission-wave').getAttribute('aria-hidden')`,
    ),
    'true',
  )
  assert.equal(
    await evaluate(
      `document.querySelectorAll('.about-emblem [data-tile]').length`,
    ),
    25,
  )
  assert.equal(
    await evaluate(
      `document.querySelectorAll('.about-mission-signal, .about-ecosystem-stage, .join-terminal').length`,
    ),
    0,
  )
  assert.equal(
    await evaluate(
      `document.querySelector('.about-team-cta').getAttribute('aria-controls')`,
    ),
    'about-team',
  )
  await until('!!document.querySelector(".footer-identity .soup-bowl")')
  assert.equal(
    await evaluate(`(() => {
      const about = document.querySelector('.join-bowl .soup-bowl');
      const footer = document.querySelector('.footer-identity .soup-bowl');
      return !!about && !!footer && about.getAttribute('viewBox') === footer.getAttribute('viewBox') &&
        about.innerHTML === footer.innerHTML && about.getAttribute('aria-hidden') === 'true';
    })()`),
    true,
    `${label}: About uses the same animated bowl as the footer`,
  )
  if (
    await evaluate(`matchMedia('(prefers-reduced-motion: reduce)').matches`)
  ) {
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('.about-emblem-logo')).transform`,
      ),
      'none',
    )
  }
  await evaluate(`window.scrollTo({top:0,behavior:'instant'});true`)
  await checkPage(`${label} hero`)
  await screenshot(`about-hero-${label}`)
  assert.equal(
    await evaluate(`!!document.querySelector('.company-team')`),
    true,
    `${label}: team section`,
  )
  assert.equal(
    await evaluate(`!!document.querySelector('.company-join')`),
    true,
    `${label}: contribute section`,
  )
  assert.equal(
    await evaluate(
      `document.querySelectorAll('.company-page .company-workflow, .company-page .company-ecosystem').length`,
    ),
    0,
    `${label}: no repeated ecosystem sections`,
  )
  assert.equal(
    await evaluate(
      `document.querySelectorAll('.company-team .team-person[data-group="founder"]').length`,
    ),
    2,
  )
  assert.deepEqual(
    await evaluate(
      `Array.from(document.querySelectorAll('.team-ranked-contributor'), link => [link.getAttribute('href'), Number(link.dataset.commits)])`,
    ),
    real.showcase.team.contributors.map((person) => [
      person.links[0].url,
      person.commits,
    ]),
    `${label}: 40 ranked GitHub links display in snapshot order`,
  )
  await contains('Rafik Mamedov', label)
  await contains('Alpamys Makazhan', label)
  assert.ok(
    await evaluate(
      `document.querySelector('.company-join').getBoundingClientRect().top - document.querySelector('.company-team').getBoundingClientRect().bottom >= 24`,
    ),
    `${label}: visible separation between team and join`,
  )
  assert.ok(
    await evaluate(
      `document.querySelector('.company-contact').getBoundingClientRect().top - document.querySelector('.company-join').getBoundingClientRect().bottom >= 24`,
    ),
    `${label}: visible separation between join and contact`,
  )
  assert.equal(
    await evaluate(
      `document.querySelector('#join-title').innerText.replace(/\\s+/g, ' ').trim()`,
    ),
    `${real.showcase.team.join.title}.`,
    `${label}: heading maintains spaces at every width`,
  )
  assert.equal(
    await evaluate(`document.querySelectorAll('.company-team img').length`),
    [...real.showcase.team.founders, ...real.showcase.team.contributors].filter(
      (person) => person.avatar,
    ).length,
  )
  assert.equal(
    await evaluate(
      `document.querySelector('.company-join a[href^="mailto:"]')?.getAttribute('href')`,
    ),
    'mailto:team@trysoup.dev',
  )
  for (const section of ['mission', 'team', 'join']) {
    await evaluate(
      `document.querySelector('.company-${section}').scrollIntoView({block:'start',behavior:'instant'}); true`,
    )
    await delay(120)
    await checkPage(`${label} ${section}`)
    await screenshot(`about-${section}-${label}`)
  }
  await evaluate(
    `document.querySelector('.team-contributors').scrollIntoView({block:'start',behavior:'instant'});true`,
  )
  await until(
    `[...document.querySelectorAll('.company-team img')].every(img => img.complete && img.naturalWidth > 0)`,
  )
  await screenshot(`about-contributors-${label}`)
  if (
    process.env.CONTEST_SCREENSHOTS &&
    (label === 'dark-1440' || label === 'dark-360')
  ) {
    await evaluate(
      `document.querySelector('.company-contact').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await delay(450)
    await evaluate(
      `window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});true`,
    )
    await delay(450)
    await evaluate(`window.scrollTo({top:0,behavior:'instant'});true`)
    await delay(350)
    const { cssContentSize } = await command('Page.getLayoutMetrics')
    const { data } = await command('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { ...cssContentSize, scale: 1 },
    })
    await writeFile(
      join(process.env.CONTEST_SCREENSHOTS, `about-full-${label}.png`),
      Buffer.from(data, 'base64'),
    )
  }
}
async function screenshot(name) {
  if (!process.env.CONTEST_SCREENSHOTS) return
  const { data } = await command('Page.captureScreenshot', { format: 'png' })
  await writeFile(
    join(process.env.CONTEST_SCREENSHOTS, `${name}.png`),
    Buffer.from(data, 'base64'),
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
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (message.id) {
      const waiter = pending.get(message.id)
      pending.delete(message.id)
      if (message.error) waiter?.reject(new Error(message.error.message))
      else waiter?.resolve(message.result)
    } else if (message.method === 'Runtime.exceptionThrown')
      errors.push(message.params.exceptionDetails.text)
    else if (message.method === 'Network.requestWillBeSent') {
      const url = message.params.request.url
      if (!url.startsWith(base) && !url.startsWith('data:')) remote.push(url)
    } else if (message.method === 'Network.responseReceived') {
      const response = message.params.response
      if (response.status >= 400) failures.push(response.url)
      if (
        initialRequests &&
        response.url.startsWith(base) &&
        !response.url.startsWith(base + 'images/')
      ) {
        const length = Object.entries(response.headers).find(
          ([key]) => key.toLowerCase() === 'content-length',
        )?.[1]
        if (response.status === 200 && length !== undefined)
          initialRequests.set(response.url, Number(length))
      }
    }
  })
  await command('Page.enable')
  await command('Runtime.enable')
  await command('Network.enable')
  await command('Network.setCacheDisabled', { cacheDisabled: true })
  await command('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: 'dark' },
      { name: 'prefers-reduced-motion', value: 'reduce' },
    ],
  })
  if (failNavigation) {
    await rect(1440, 900)
    await open('#/')
    const moveTo = async (selector) => {
      const point = await evaluate(
        `(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
      )
      await command('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        ...point,
      })
    }
    await moveTo('.products-trigger')
    await until(
      `!!document.querySelector('#products-menu.navigation-recovery a[href="#/projects"]')`,
    )
    await moveTo('#products-menu a[href="#/projects"]')
    await delay(220)
    assert.ok(
      await evaluate(
        `!!document.querySelector('#products-menu.navigation-recovery')`,
      ),
      'Pointer entry keeps the recovery menu open',
    )
    await evaluate(
      `document.querySelector('#products-menu a[href="#/projects"]').focus();true`,
    )
    await moveTo('.hero-headline')
    await delay(220)
    assert.ok(
      await evaluate(
        `document.activeElement?.closest('#products-menu.navigation-recovery') !== null`,
      ),
      'Pointer departure does not remove a keyboard-focused recovery link',
    )
    await evaluate(
      `document.querySelector('#products-menu a[href="#/projects"]').click();true`,
    )
    await until(
      `location.hash==='#/projects' && document.activeElement.id==='projects-title'`,
    )
    await rect(360, 800)
    await evaluate(`document.querySelector('.mobile-menu-toggle').click();true`)
    await until(
      `!!document.querySelector('#mobile-navigation-panel:not([hidden]) .navigation-recovery a[href="#/about"]')`,
    )
    await evaluate(
      `document.querySelector('#mobile-navigation-panel a[href="#/about"]').click();true`,
    )
    await until(
      `location.hash==='#/about' && !!document.querySelector('.company-hero h1')`,
    )
    assert.ok(
      failures.some((url) => navigationAsset.test(new URL(url).pathname)),
      'A navigation chunk request must have failed',
    )
    console.log(
      'Optional menu chunk failure preserves pointer and keyboard navigation',
    )
  } else if (failFooter) {
    await rect(1440, 900)
    await open('#/')
    await until(
      `!!document.querySelector('.lazy-section-error') || document.getElementById('root')?.children.length === 0`,
    )
    assert.ok(
      await evaluate(
        `!!document.querySelector('.hero-headline') && !!document.querySelector('.site-footer .footer-columns')`,
      ),
      'The page and footer navigation survive an unavailable decorative chunk',
    )
    await evaluate(
      `document.querySelector('.hero-actions .primary').click();true`,
    )
    await until(
      `location.hash === '#/projects' && document.activeElement.id === 'projects-title'`,
    )
    await evaluate(`location.hash = '#/projects/soup-wall'; true`)
    await until(`!!document.querySelector('.product-page h1')`)
    assert.ok(
      failures.some((url) => footerPreviewAsset.test(new URL(url).pathname)),
      'A decorative module request must have failed',
    )
    console.log(
      'Optional footer chunk failure leaves core content and navigation available',
    )
  } else if (holdStory) {
    await rect(360, 800)
    await command('Page.navigate', { url: base })
    await until(
      `!!document.querySelector('.hero-headline') && !!document.querySelector('#projects .portfolio-tabs [role=tab]')`,
    )
    assert.ok(
      await evaluate(
        `!document.querySelector('.site-footer') && !document.querySelector('.platform-section')`,
      ),
      'Hero and project index render before optional below-the-fold code; footer cannot move after activation',
    )
    releaseStory()
    await until(
      `!!document.querySelector('.platform-section') && !!document.querySelector('.site-footer')`,
    )
    assert.ok(
      await evaluate(
        `!!document.querySelector('meta[name=description]')?.content`,
      ),
      'SEO description',
    )
    console.log('Critical startup and stable delayed footer passed')
  } else if (process.argv.includes('--local-navigation-only')) {
    for (const [width, height] of [
      [1440, 900],
      [360, 800],
    ]) {
      await rect(width, height)
      await open('#/')
      await until(`!!document.querySelector('.resource-carousel')`)
      assert.equal(
        await evaluate(
          `document.querySelectorAll('.resource-carousel a[href^="http"]').length`,
        ),
        0,
        'Home resources stay local',
      )
      assert.equal(
        await evaluate(
          `document.querySelectorAll('.resource-carousel a[href="#/docs/soup-zero-guide"]').length`,
        ),
        1,
      )
      await checkPage(`Local home links ${width}`)
      await open('#/docs')
      await until(`!!document.querySelector('.docs-library-list')`)
      assert.ok(
        await evaluate(
          `(()=>{const input=document.querySelector('.docs-intro .docs-search input');if(!input)return false;const r=input.getBoundingClientRect();return r.height>=44&&r.top>=0&&r.bottom<=innerHeight})()`,
        ),
        'Documentation search is available on arrival',
      )
      assert.equal(
        await evaluate(
          `document.querySelectorAll('.docs-intro-actions a[href^="http"]').length`,
        ),
        0,
      )
      assert.equal(
        await evaluate(
          `document.querySelectorAll('.docs-library-list .docs-library-group > a').length`,
        ),
        real.showcase.archive.slugs.length + 1,
      )
      assert.ok(
        await evaluate(
          `!!document.querySelector('.docs-projects a[href="#/projects/soup-zero"]') && !!document.querySelector('.docs-projects a[href="#/docs/soup-zero-guide"]')`,
        ),
        'Soup Zero resources resolve internally',
      )
      await evaluate(
        `(()=>{const input=document.querySelector('.docs-search input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'credential manager');input.dispatchEvent(new Event('input',{bubbles:true}));return true})()`,
      )
      await until(
        `!!document.querySelector('.docs-library-list a[href="#/docs/soup-zero-guide"]')`,
      )
      assert.equal(
        await evaluate(`document.querySelectorAll('.docs-projects').length`),
        0,
        'Search results are not buried below project cards',
      )
      await evaluate(
        `document.querySelector('.docs-search-clear').click();true`,
      )
      await until(
        `!!document.querySelector('.docs-projects') && document.querySelector('.docs-search input').value==='' `,
      )
      await evaluate(
        `(()=>{const input=document.querySelector('.docs-search input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'credential manager');input.dispatchEvent(new Event('input',{bubbles:true}));return true})()`,
      )
      await until(
        `!!document.querySelector('.docs-library-list a[href="#/docs/soup-zero-guide"]')`,
      )
      await evaluate(
        `document.querySelector('.docs-library-list a[href="#/docs/soup-zero-guide"]').click();true`,
      )
      await until(
        `document.querySelector('.docs-article h1')?.textContent==='Soup Zero guide'`,
      )
      await checkPage(`Local guide ${width}`)
      assert.ok(
        await evaluate(
          `(()=>{const table=document.querySelector('.docs-article table');const header=table?.querySelector('th');return table?.parentElement.classList.contains('docs-table-scroll')&&getComputedStyle(table).display==='table'&&getComputedStyle(header).overflowWrap==='normal'})()`,
        ),
        'Tables preserve native layout and readable column headings',
      )
      await evaluate(
        `location.hash='#/docs/soup-zero-guide#your-first-model';true`,
      )
      await until(`document.activeElement?.id==='your-first-model'`)
      await open('#/docs/getting-started')
      await until(`!!document.querySelector('.docs-article h1')`)
      assert.equal(
        await evaluate(
          `document.querySelectorAll('.docs-article a[href="https://trysoup.dev/support"]').length`,
        ),
        0,
        'Repeated donation footer is not a navigation action',
      )
      await checkPage(`Archived CLI guide ${width}`)
      await open('#/projects/soup-cli')
      await until(`!!document.querySelector('.cli-guide-link')`)
      assert.equal(
        await evaluate(
          `document.querySelectorAll('.cli-guide-link[href^="http"]').length`,
        ),
        0,
      )
      await checkPage(`CLI local links ${width}`)
      console.log(
        `Local navigation, documentation library, guide search and anchor: ${width}px passed`,
      )
    }
  } else if (process.argv.includes('--overnight-regression-only')) {
    await rect(1440, 900)
    await open('#/about')
    await until(`!!document.querySelector('.company-page h1')`)
    await evaluate(`document.querySelector('.products-trigger').click();true`)
    await until(`!!document.querySelector('.mega-project')`)
    const tile = await evaluate(
      `(()=>{const r=document.querySelector('.mega-project').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
    )
    await command('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      ...tile,
      pointerType: 'mouse',
    })
    await evaluate(`document.querySelector('.mega-project').focus();true`)
    await command('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: 1,
      y: 899,
      pointerType: 'mouse',
    })
    await delay(300)
    assert.ok(
      await evaluate(
        `document.querySelector('.mega-menu')?.contains(document.activeElement)`,
      ),
      'Focused desktop project menu must not disappear on incidental mouse leave',
    )
    await evaluate(
      `document.querySelector('.desktop-navigation a[href="#/about"]').focus();true`,
    )
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    })
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    })
    await until(
      `!document.querySelector('.mega-menu') && document.activeElement===document.querySelector('main')`,
    )
    await evaluate(
      `document.querySelector('.footer-languages a[hreflang="ar"]').focus();true`,
    )
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    })
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    })
    await until(
      `document.documentElement.lang==='ar' && scrollY===0 && document.activeElement===document.querySelector('main')`,
    )
    await evaluate(
      `document.querySelector('.footer-languages a[hreflang="en"]').click();true`,
    )
    await until(`document.documentElement.lang==='en'`)
    await rect(390, 844)
    await open('#/docs/getting-started')
    await until(`!!document.querySelector('.docs-article h1')`)
    await evaluate(
      `document.querySelector('.docs-inline-toc').open=true;document.querySelector('.docs-inline-toc a').click();true`,
    )
    await until(
      `document.activeElement?.closest('.docs-article') && !!document.activeElement.id`,
    )
    const headingId = await evaluate(`document.activeElement.id`)
    await evaluate(
      `window.scrollTo({top:0,behavior:'instant'});document.querySelector('.docs-mobile-bar button').click();true`,
    )
    await until(
      `document.querySelector('.docs-reader-sidebar').classList.contains('is-open')`,
    )
    await evaluate(`document.querySelector('.docs-inline-toc a').click();true`)
    await until(
      `!document.querySelector('.docs-reader-sidebar').classList.contains('is-open') && document.activeElement?.id===${JSON.stringify(headingId)} && scrollY>0`,
    )
    assert.ok(
      await evaluate(
        `(()=>{const e=document.activeElement,r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));})()`,
      ),
      'Repeated anchor link repositions an unobscured heading',
    )
    await open('#/')
    await until(`!!document.querySelector('.timeline-plot')`)
    await evaluate(
      `document.querySelector('.timeline-plot').scrollIntoView({block:'center',behavior:'instant'});document.querySelector('.timeline-plot').focus({preventScroll:true});true`,
    )
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'ArrowRight',
      code: 'ArrowRight',
      windowsVirtualKeyCode: 39,
    })
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'ArrowRight',
      code: 'ArrowRight',
      windowsVirtualKeyCode: 39,
    })
    await until(
      `document.querySelector('.popularity-chart [role="status"]')?.textContent.includes('downloads')`,
    )
    await evaluate(
      `document.querySelector('.world-play').scrollIntoView({block:'center',behavior:'instant'});document.querySelector('.world-play').click();true`,
    )
    await until(
      `document.querySelector('.world-screen')?.dataset.ready==='true'`,
    )
    await evaluate(
      `document.querySelector('.world-top-actions button:nth-last-child(3)').click();true`,
    )
    await until(
      `document.querySelector('.world-screen').dataset.inventory==='true'`,
    )
    await evaluate(
      `document.querySelector('.theme-control').focus({preventScroll:true});true`,
    )
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Tab',
      code: 'Tab',
      windowsVirtualKeyCode: 9,
    })
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Tab',
      code: 'Tab',
      windowsVirtualKeyCode: 9,
    })
    await until(
      `document.querySelector('.world-screen').dataset.inventory==='false' && !document.querySelector('.world-screen').contains(document.activeElement)`,
    )
    await evaluate(`document.querySelector('.world-exit').click();true`)
    await until(`!!document.querySelector('.world-play')`)
    await command('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: 'dark' },
        { name: 'prefers-reduced-motion', value: 'no-preference' },
      ],
    })
    await evaluate(
      `window.scrollTo({top:0,behavior:'instant'});window.__soupOldTransition=document.startViewTransition;window.__soupPending=[];document.startViewTransition=callback=>{let done;const finished=new Promise(resolve=>{done=resolve});window.__soupPending.push(()=>{callback();done()});return {finished,skipTransition(){}}};true`,
    )
    const originalTheme = await evaluate(
      `document.documentElement.dataset.theme`,
    )
    await evaluate(`document.querySelector('.theme-control').click();true`)
    await until(`window.__soupPending.length===1`)
    await evaluate(`document.querySelector('.theme-control').click();true`)
    await until(
      `document.querySelector('.theme-control').getAttribute('aria-pressed')===${JSON.stringify(String(originalTheme === 'dark'))} && localStorage.getItem('contest-theme')===${JSON.stringify(originalTheme)}`,
    )
    await evaluate(`window.__soupPending[0]();true`)
    await delay(100)
    assert.equal(
      await evaluate(`document.documentElement.dataset.theme`),
      originalTheme,
      'Stale theme transition cannot commit after a newer choice',
    )
    assert.ok(
      await evaluate(
        `!document.documentElement.hasAttribute('data-soup-theme-transition')`,
      ),
      'No stale view transition marker',
    )
    await evaluate(
      `document.startViewTransition=window.__soupOldTransition;true`,
    )
    console.log(
      'Desktop hover/keyboard coexistence, current route focus, locale focus, repeated article anchor, chart announcement, nonmodal inventory and theme transition race: passed',
    )
  } else if (process.argv.includes('--mobile-polish-only')) {
    await rect(390, 844)
    await open('#/projects')
    await until(
      `scrollY>0 && document.querySelectorAll('#projects .portfolio-tabs [role=tab]').length === ${real.projects.length}`,
    )
    assert.ok(
      await evaluate(
        `!!document.querySelector('#projects.portfolio-section') && !document.querySelector('.catalogue') && document.activeElement.id === 'projects-title'`,
      ),
      'Mobile projects entry opens the complete product stack and focuses its heading',
    )
    await evaluate(
      `document.querySelector('#projects .portfolio-tabs [role=tab]:last-child').click();true`,
    )
    await evaluate(
      `document.querySelector('#projects .portfolio-panel:not([hidden]) .portfolio-link').focus();true`,
    )
    await until(`document.activeElement?.classList.contains('portfolio-link')`)
    await screenshot('projects-last-390')
    await evaluate(`document.activeElement.click();true`)
    await until(`!!document.querySelector('.product-page')`)
    await open('#/projects')
    await checkPage('Return from project to compact catalogue')
    await rect(740, 360)
    await checkPage('Landscape compact catalogue')
    await rect(390, 844)
    await open('#/docs/getting-started')
    await until(`!!document.querySelector('.docs-article h1')`)
    await evaluate(
      `(() => {const a=document.querySelector('.docs-article');window.scrollTo(0,a.offsetTop+Math.min(a.offsetHeight-400,800));return true})()`,
    )
    await delay(100)
    assert.ok(
      await evaluate(
        `(() => {const r=document.querySelector('.docs-mobile-bar').getBoundingClientRect(),h=document.querySelector('.site-header').getBoundingClientRect();return r.top>=h.bottom-1&&r.bottom<=innerHeight})()`,
      ),
      'Browse guides reachable while reading',
    )
    await evaluate(
      `document.querySelector('.docs-mobile-bar button').click();true`,
    )
    await until(
      `document.querySelector('.docs-reader-sidebar').classList.contains('is-open')`,
    )
    await screenshot('docs-sticky-navigation-390')
    await evaluate(
      `document.querySelector('.docs-reader-sidebar input').focus();true`,
    )
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Escape',
      code: 'Escape',
      windowsVirtualKeyCode: 27,
    })
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Escape',
      code: 'Escape',
      windowsVirtualKeyCode: 27,
    })
    await until(
      `!document.querySelector('.docs-reader-sidebar').classList.contains('is-open') && document.activeElement===document.querySelector('.docs-mobile-bar button')`,
    )
    await evaluate(
      `document.querySelector('.docs-mobile-bar button').click();document.querySelector('.docs-inline-toc').open=true;true`,
    )
    await until(
      `document.querySelector('.docs-reader-sidebar').classList.contains('is-open')`,
    )
    await evaluate(`document.querySelector('.docs-inline-toc a').click();true`)
    await until(
      `document.activeElement?.closest('.docs-article') && document.activeElement.id`,
    )
    assert.ok(
      await evaluate(
        `(()=>{const e=document.activeElement,r=e.getBoundingClientRect();return !document.querySelector('.docs-reader-sidebar').classList.contains('is-open') && e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));})()`,
      ),
      'TOC destination closes guides and is not obscured',
    )
    await open('#/about')
    await until(`!!document.querySelector('.company-page h1')`)
    await evaluate(`document.querySelector('.mobile-menu-toggle').click();true`)
    await until(`!document.querySelector('.mobile-menu').hidden`)
    await evaluate(
      `document.querySelector('.mobile-navigation a[href="#/about"]').focus();true`,
    )
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    })
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Enter',
      code: 'Enter',
      windowsVirtualKeyCode: 13,
    })
    await until(
      `document.querySelector('.mobile-menu').hidden && document.activeElement===document.querySelector('main')`,
    )
    await open('#/docs')
    await until(`!!document.querySelector('.docs-intro')`)
    assert.ok(
      await evaluate(
        `document.querySelector('.docs-intro-actions a[href="#/docs/getting-started"]').textContent.toLowerCase().includes('archived') && !!document.querySelector('.docs-intro-actions a[href="#/docs/soup-zero-guide"]')`,
      ),
      'Archive and desktop guide are distinguished before navigation',
    )
    await open('#/docs/getting-started')
    await until(`!!document.querySelector('.docs-article h1')`)
    assert.ok(
      await evaluate(
        `!!document.querySelector('.docs-article .docs-article-date a[href^="https://trysoup.dev/docs/"]')`,
      ),
      'The archived article retains the original source link',
    )
    await open('#/')
    await until(`!!document.querySelector('.resource-dots button')`)
    assert.ok(
      await evaluate(
        `Array.from(document.querySelectorAll('.resource-dots button')).every(b=>b.getBoundingClientRect().width>=24&&b.getBoundingClientRect().height>=44)`,
      ),
      'Touch-size resource dots',
    )
    // Use real touch coordinates on adjacent carousel controls, not just DOM click().
    await command('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 1,
    })
    const touch = async (selector) => {
      const pt = await evaluate(
        `(() => {const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
      )
      await command('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [pt],
      })
      await command('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    }
    await evaluate(
      `document.querySelector('.resource-controls').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await touch('.resource-dots button:nth-child(2)')
    await until(
      `document.querySelector('.resource-dots button:nth-child(2)').getAttribute('aria-current')==='true'`,
    )
    await touch('.resource-dots button:nth-child(3)')
    await until(
      `document.querySelector('.resource-dots button:nth-child(3)').getAttribute('aria-current')==='true'`,
    )
    await screenshot('carousel-touch-targets-390')
    await evaluate(`window.scrollTo(0,0);true`)
    for (const theme of ['dark', 'light']) {
      if (
        (await evaluate('document.documentElement.dataset.theme')) !== theme
      ) {
        await touch('.theme-control')
        await until(
          `document.documentElement.dataset.theme===${JSON.stringify(theme)}`,
        )
      }
      await touch('.mobile-menu-toggle')
      await until(`!document.querySelector('.mobile-menu').hidden`)
      await touch('.mobile-projects-toggle')
      await until(`!document.querySelector('#mobile-project-list').hidden`)
      const contrast = await evaluate(`(()=>{
        const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true}); ctx.canvas.width=ctx.canvas.height=1;
        const rgb=c=>{ctx.clearRect(0,0,1,1);ctx.fillStyle='#000';ctx.fillStyle=c;ctx.fillRect(0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data).map(x=>x/255)};
        const over=(f,b)=>[0,1,2].map(i=>f[i]*f[3]+b[i]*(1-f[3])).concat(1);
        const lum=v=>v.slice(0,3).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((x,y,i)=>x+y*[.2126,.7152,.0722][i],0);
        return ['.mobile-nav-row span','.mobile-project-text strong','.mobile-project-category','.mobile-project-text .status span[lang]','.mobile-project-text .status-availability'].map(selector=>{
          const e=document.querySelector(selector); if(!e)return null;const parents=[];for(let n=e;n;n=n.parentElement)parents.unshift(n);
          const bg=parents.reduce((b,n)=>over(rgb(getComputedStyle(n).backgroundColor),b),[1,1,1,1]); const fg=over(rgb(getComputedStyle(e).color),bg);const a=lum(fg),b=lum(bg);return {selector,ratio:Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100};
        }).filter(Boolean);
      })()`)
      console.log(
        `Solid-background mobile navigation contrast ${theme}: ${JSON.stringify(contrast)}`,
      )
      assert.ok(
        contrast.every((item) => item.ratio >= 4.5),
        `Mobile navigation text contrast ${theme}`,
      )
      await touch('.mobile-menu-toggle')
      await until(`document.querySelector('.mobile-menu').hidden`)
    }
    await open('#/projects/soup-cli')
    await until(`!!document.querySelector('.product-actions button')`)
    await evaluate(`document.documentElement.lang='ar';true`)
    assert.equal(
      await evaluate(
        `document.querySelector('.product-actions button').closest('[lang]').lang`,
      ),
      'en',
      'English-only controls have explicit language',
    )
    await open('#/docs')
    await until(`!!document.querySelector('.docs-intro-actions')`)
    assert.equal(
      await evaluate(
        `document.querySelector('.docs-intro-actions button').closest('[lang]').lang`,
      ),
      'en',
      'Archive controls marked English',
    )
    data = large
    await command('Page.navigate', { url: 'about:blank' })
    await command('Page.navigate', { url: base + '#/' })
    await until(
      `document.querySelectorAll('main [data-project-id]').length===40`,
    )
    await command('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 1,
    })
    const tap = async (selector) => {
      const pt = await evaluate(
        `(() => {const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
      )
      await command('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [pt],
      })
      await command('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    }
    await tap('.mobile-menu-toggle')
    await until(`!document.querySelector('.mobile-menu').hidden`)
    await tap('.mobile-projects-toggle')
    await until(
      `document.querySelectorAll('.mobile-project-link').length===40 && !document.querySelector('#mobile-project-list').hidden`,
    )
    const expectedLast = await evaluate(
      `document.querySelector('.mobile-project-link:last-child').getAttribute('href')`,
    )
    await evaluate(
      `document.querySelector('.mobile-project-link:last-child').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await tap('.mobile-project-link:last-child')
    // Menu items are sorted by the catalogue's feature/status order, not raw array order.
    await until(
      `location.hash.startsWith('#/projects/') && !!document.querySelector('.product-page h1') && document.querySelector('.mobile-menu').hidden`,
    )
    const chosen = await evaluate(`location.hash`)
    assert.ok(
      chosen === expectedLast,
      'Last visible entry opens a project from the 40-item catalogue',
    )
    await tap('.mobile-menu-toggle')
    await until(`!document.querySelector('.mobile-menu').hidden`)
    await tap('.mobile-projects-toggle')
    await until(`!document.querySelector('#mobile-project-list').hidden`)
    await evaluate(
      `document.querySelector('.mobile-navigation a[href="#/docs"]').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await tap('.mobile-navigation a[href="#/docs"]')
    await until(
      `location.hash==='#/docs' && !!document.querySelector('.docs-intro') && document.querySelector('.mobile-menu').hidden`,
    )
    console.log(
      'Mobile catalogue links, sticky docs, Escape, same-route keyboard focus, archive link labels, touch targets and 40-project navigation passed',
    )
  } else if (process.argv.includes('--mobile-audit-only')) {
    await command('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 1,
    })
    const findings = []
    const routes = [
      ['home', '#/', '.hero-headline'],
      ['projects', '#/projects', '#projects'],
      ...real.projects.map((p) => [
        p.id,
        `#/projects/${p.id}`,
        '.product-page h1',
        p.name,
      ]),
      ['about', '#/about', '.company-page h1'],
      ['docs', '#/docs', '.docs-intro h1'],
      ['article', '#/docs/getting-started', '.docs-article h1'],
      ['missing', '#/missing-route', '.state-panel h1'],
    ]
    const viewports = [
      [320, 568],
      [360, 800],
      [390, 844],
      [430, 932],
      [740, 360],
    ]
    const tap = async (selector) => {
      const point = await evaluate(
        `(() => {const el=document.querySelector(${JSON.stringify(selector)});const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
      )
      await command('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [point],
      })
      await command('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    }
    for (const theme of ['dark', 'light']) {
      await command('Emulation.setEmulatedMedia', {
        features: [
          { name: 'prefers-color-scheme', value: theme },
          { name: 'prefers-reduced-motion', value: 'reduce' },
        ],
      })
      for (const [width, height] of viewports) {
        for (const [name, hash, selector, heading] of routes) {
          const label = `${name}-${theme}-${width}x${height}`
          try {
            await rect(width, height)
            await command('Page.navigate', { url: 'about:blank' })
            await command('Page.navigate', { url: base + hash })
            await until(
              `!!document.querySelector(${JSON.stringify(selector)})` +
                (heading
                  ? ` && document.querySelector(${JSON.stringify(selector)}).textContent.includes(${JSON.stringify(heading)})`
                  : ''),
            )
            await evaluate('document.fonts.ready.then(() => true)')
            if (name === 'catalogue') await until('scrollY > 0')
            if (width === 390) await screenshot(`audit-${label}`)
            const metrics = await evaluate(
              `(() => {const root=document.documentElement,v=root.clientWidth; const r=e=>e.getBoundingClientRect();return {overflow:root.scrollWidth-v,headerHeight:r(document.querySelector('.site-header')).height,theme:root.dataset.theme,main:document.querySelector('main h1')?.textContent,clipped:[...document.querySelectorAll('main h1, main h2, main h3, .button, .status, .product-actions, .docs-project-heading, .docs-resource-links')].filter(e=>!e.closest('.resource-track')&&r(e).width>0&&(r(e).left<-1||r(e).right>v+1)).map(e=>({class:e.className,text:e.textContent.slice(0,60),left:r(e).left,right:r(e).right})).slice(0,12)}})()`,
            )
            if (metrics.overflow > 1 || metrics.clipped.length)
              findings.push({ label, metrics })
            await checkPage(label)
            await tap('.mobile-menu-toggle')
            await until(`!document.querySelector('.mobile-menu').hidden`)
            await checkPage(`${label}-menu`)
            await tap('.mobile-projects-toggle')
            await until(
              `!document.querySelector('.mobile-project-list').hidden`,
            )
            const panel = await evaluate(
              `(() => {const el=document.querySelector('.mobile-menu');const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth};})()`,
            )
            assert.ok(
              panel.bottom <= height + 1 &&
                panel.scrollWidth <= panel.clientWidth + 1,
              `${label}: menu scroll bounds ${JSON.stringify(panel)}`,
            )
            await evaluate(
              `document.querySelector('.mobile-menu').scrollTop=document.querySelector('.mobile-menu').scrollHeight; true`,
            )
            const lastVisible = await evaluate(
              `(() => {const p=document.querySelector('.mobile-menu').getBoundingClientRect(), last=document.querySelector('.mobile-navigation').lastElementChild.getBoundingClientRect();return last.top>=p.top-1 && last.bottom<=p.bottom+1})()`,
            )
            assert.ok(lastVisible, `${label}: last navigation link reachable`)
            await tap('.mobile-menu-toggle')
            await until(`document.querySelector('.mobile-menu').hidden`)
            if (name === 'article') {
              await evaluate(`window.scrollTo(0,0); true`)
              await tap('.docs-mobile-bar button')
              await until(
                `document.querySelector('.docs-reader-sidebar').classList.contains('is-open')`,
              )
              await checkPage(`${label}-doc-nav`)
              await tap('.docs-mobile-bar button')
              await until(
                `!document.querySelector('.docs-reader-sidebar').classList.contains('is-open')`,
              )
            }
            console.log(`PASS ${label}`)
          } catch (e) {
            findings.push({ label, error: e.message })
            if (process.env.CONTEST_SCREENSHOTS)
              await screenshot(`failed-${label}`).catch(() => {})
            console.log(`FAIL ${label} ${e.message}`)
          }
        }
      }
    }
    console.log(JSON.stringify(findings, null, 2))
    assert.deepEqual(findings, [], 'Mobile audit findings')
  } else if (process.argv.includes('--mobile-menu-only')) {
    await command('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 1,
    })
    const tapAt = async (x, y) => {
      await command('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y }],
      })
      await command('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
    }
    const tap = async (selector) => {
      const point = await evaluate(
        `(() => {const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
      )
      await tapAt(point.x, point.y)
    }
    const menuVisible = `!document.querySelector('#mobile-navigation-panel').hidden`
    for (const [width, height] of [
      [360, 800],
      [390, 844],
      [430, 932],
    ]) {
      await rect(width, height)
      await open('#/')
      await checkPage(`mobile ${width}`)
      await checkMobileMenu(`${width}`, real.projects.length)
      await tap('.mobile-menu-toggle')
      await until(menuVisible)
      await tapAt(width / 2, height - 20)
      await until(`!(${menuVisible})`)
      await tap('.mobile-menu-toggle')
      await until(menuVisible)
      await tap('.mobile-projects-toggle')
      await until(`!document.querySelector('#mobile-project-list').hidden`)
      await tap('.mobile-project-link')
      await until(
        `location.hash.startsWith('#/projects/') && !!document.querySelector('.product-page h1') && document.querySelector('#mobile-navigation-panel').hidden`,
      )
      await screenshot(`mobile-closed-${width}`)
      for (const [href, expected] of [
        ['#/docs', '.docs-intro'],
        ['#/about', '.company-page h1'],
      ]) {
        await tap('.mobile-menu-toggle')
        await until(menuVisible)
        await tap(`.mobile-navigation a[href="${href}"]`)
        await until(
          `location.hash===${JSON.stringify(href)} && !!document.querySelector(${JSON.stringify(expected)}) && !(${menuVisible})`,
        )
      }
    }
    console.log(
      'Mobile hamburger, touch dismissal, project disclosure, Escape focus, and project/docs/company navigation: passed',
    )
  } else if (process.argv.includes('--cli-journey-only')) {
    await command('Browser.grantPermissions', {
      origin: new URL(base).origin,
      permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
    })
    const scroll = async (selector) => {
      await evaluate(
        `document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: 'start', behavior: 'instant' }); true`,
      )
      await delay(150)
    }
    const chapters = [
      'install',
      'configure',
      'data',
      'train',
      'check',
      'adapter',
    ]
    async function assertModelLayer(active) {
      const expected = [
        ['active', 'pending', 'pending', 'pending', 'pending'],
        ['complete', 'active', 'pending', 'pending', 'pending'],
        ['active', 'active', 'complete', 'pending', 'pending'],
        ['complete', 'active', 'active', 'active', 'complete'],
        ['complete', 'complete', 'complete', 'complete', 'active'],
        ['complete', 'complete', 'complete', 'complete', 'active'],
      ]
      assert.equal(
        await evaluate(`document.querySelector('.cli-scene').dataset.scene`),
        'neural-network',
        'Quickstart uses a neural graph rather than a hardware core',
      )
      assert.equal(
        await evaluate(`document.querySelectorAll('.cli-neural-node').length`),
        28,
      )
      assert.equal(
        await evaluate(`document.querySelectorAll('.cli-neural-edge').length`),
        144,
      )
      assert.deepEqual(
        await evaluate(
          `Array.from(document.querySelectorAll('.cli-neural-layer')).map(layer => layer.dataset.phase)`,
        ),
        expected[active],
        'Neural layers respond to the current Quickstart chapter',
      )
      assert.equal(
        await evaluate(
          `document.querySelector('.cli-scene').dataset.networkMode`,
        ),
        chapters[active],
      )
      assert.ok(
        await evaluate(
          `document.querySelectorAll('.cli-neural-signal').length > 0`,
        ),
      )
      assert.ok(
        await evaluate(
          `document.querySelectorAll('.cli-core-part').length === 0`,
        ),
      )
    }
    for (const [theme, width, height] of [
      ['dark', 1440, 900],
      ['light', 1285, 860],
      ['dark', 390, 844],
      ['light', 360, 800],
    ]) {
      await rect(width, height)
      await open('#/projects/soup-cli')
      await until(`document.querySelectorAll('.cli-guide-step').length === 6`)
      assert.equal(
        await evaluate(`document.querySelectorAll('.cli-step-note').length`),
        0,
        'No explanatory footnotes in the CLI guide',
      )
      assert.ok(
        await evaluate(
          `!document.querySelector('.cli-guide-intro').textContent.includes('not a verified full run')`,
        ),
        'No editorial or verification caveat in intro',
      )
      await evaluate(
        `if(document.documentElement.dataset.theme !== '${theme}') document.querySelector('.theme-control').click();true`,
      )
      await until(`document.documentElement.dataset.theme === '${theme}'`)
      await evaluate(
        `document.querySelector('.cli-quickstart-link').click();true`,
      )
      await until(`document.activeElement?.id === 'cli-guide-heading'`)
      await scroll('#cli-guide')
      await until(`document.querySelector('.cli-scene').dataset.step === '0'`)
      await checkPage(`CLI journey guide ${theme} ${width}`)
      await screenshot(`cli-guide-${theme}-${width}`)
      await assertModelLayer(0)
      for (const active of [1, 2]) {
        await evaluate(
          `document.querySelectorAll('.cli-step-nav button')[${active}].click();true`,
        )
        await until(
          `document.querySelector('.cli-scene').dataset.chapter === '${chapters[active]}'`,
        )
        await assertModelLayer(active)
        if (width > 820)
          await screenshot(`cli-${chapters[active]}-${theme}-${width}`)
      }

      await evaluate(
        `document.querySelectorAll('.cli-step-nav button')[3].click();true`,
      )
      await until(
        `document.querySelector('.cli-scene').dataset.station === 'compute' && document.querySelector('.cli-guide-step[data-active="true"]').id === 'cli-step-train'`,
      )
      await assertModelLayer(3)
      if (width <= 820) {
        assert.ok(
          await evaluate(`(() => {
            const frame = document.querySelector('.cli-scene').getBoundingClientRect();
            const header = document.querySelector('.site-header').getBoundingClientRect();
            const heading = document.querySelector('#cli-step-train h3').getBoundingClientRect();
            return frame.top >= header.bottom - 1 && frame.bottom < heading.top && heading.bottom < innerHeight;
          })()`),
          'The mobile neural network and the selected chapter are visible together',
        )
        await command('Emulation.setEmulatedMedia', {
          features: [
            { name: 'prefers-reduced-motion', value: 'no-preference' },
          ],
        })
        await until(
          `document.querySelector('.cli-neural-canvas .cli-neural-signal').getAnimations()[0]?.playState === 'running'`,
        )
        await screenshot(`cli-train-${theme}-${width}`)
        await command('Emulation.setEmulatedMedia', {
          features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
        })
      }
      if (width === 1440) {
        const signal = "document.querySelector('.cli-neural-signal')"
        const network = "document.querySelector('.cli-neural-canvas')"
        await command('Emulation.setEmulatedMedia', {
          features: [
            { name: 'prefers-reduced-motion', value: 'no-preference' },
          ],
        })
        await until(`${signal}.getAnimations()[0]?.playState === 'running'`)
        assert.ok(
          await evaluate(
            `[...${network}.querySelectorAll('.cli-neural-activation')].some(node => node.getAnimations()[0]?.playState === 'running')`,
          ),
          'The training signal activates neurons along its route',
        )
        assert.equal(
          await evaluate(
            `${signal}.getAnimations()[0].effect.getTiming().iterations`,
          ),
          2,
          'Quickstart sends two visible passes when entering a chapter',
        )
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.cli-neural-route[data-direction="backward"]').length`,
          ),
          1,
        )
        const packetError = await evaluate(`(() => {
          const signal = ${signal};
          const animation = signal.getAnimations()[0];
          const path = signal.parentElement.querySelector('path');
          animation.pause();
          animation.currentTime = animation.effect.getTiming().duration * 0.35;
          const target = path.getPointAtLength(path.getTotalLength()/2).matrixTransform(path.getScreenCTM());
          const box = signal.getBoundingClientRect();
          return Math.hypot(target.x - box.left - box.width/2, target.y - box.top - box.height/2);
        })()`)
        assert.ok(
          packetError < 3,
          `Training packet follows its connection, distance ${packetError}`,
        )
        const activation = await evaluate(`(() => {
          const nodes = [...document.querySelector('.cli-neural-activations')
            .querySelectorAll('.cli-neural-activation')];
          const delays = nodes.map(node => node.getAnimations()[0].effect.getTiming().delay);
          for (const animation of ${network}.getAnimations({subtree:true})) {
            if (!(animation instanceof CSSAnimation)) continue;
            animation.pause();
            animation.currentTime = delays[2] + 29;
          }
          return {
            ordered: delays.every((delay, i) => !i || delay > delays[i - 1]),
            lit: Number(getComputedStyle(nodes[2]).opacity),
            next: Number(getComputedStyle(nodes[3]).opacity),
          };
        })()`)
        assert.ok(
          activation.ordered && activation.lit > 0.8 && activation.next === 0,
          'Neurons flare in sequence as the packet reaches them',
        )
        await screenshot('cli-neural-signal-dark-1440')
        await evaluate('window.scrollTo({top:0,behavior:"instant"});true')
        await until(`!${network}.hasAttribute('data-moving')`)
        assert.equal(
          await evaluate(`${network}.getAnimations({subtree:true}).length`),
          0,
        )
        await command('Emulation.setEmulatedMedia', {
          features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
        })
        await scroll('#cli-step-train')
        await until(
          `document.querySelector('.cli-scene').dataset.networkMode === 'train'`,
        )
        assert.equal(
          await evaluate(`${network}.getAnimations({subtree:true}).length`),
          0,
        )
      }
      assert.equal(
        await evaluate(
          `document.querySelector('.cli-step-nav button[aria-current="step"]').textContent`,
        ),
        '04Train',
      )
      if (width > 820) {
        assert.equal(
          await evaluate(
            `getComputedStyle(document.querySelector('.cli-guide-sidebar')).position`,
          ),
          'sticky',
        )
        await screenshot(`cli-train-${theme}-${width}`)
      }
      await evaluate(
        `document.querySelectorAll('.cli-step-nav button')[4].click();true`,
      )
      await until(
        `document.querySelector('.cli-scene').dataset.chapter === 'check'`,
      )
      await assertModelLayer(4)
      if (width > 820) await screenshot(`cli-check-${theme}-${width}`)
      await scroll('#cli-step-adapter')
      await until(
        `document.querySelector('.cli-scene').dataset.station === 'output'`,
      )
      await assertModelLayer(5)
      if (width > 820) {
        assert.ok(
          await evaluate(
            `(() => { const scene = document.querySelector('.cli-scene').getBoundingClientRect(); const header = document.querySelector('.site-header').getBoundingClientRect(); return scene.top >= header.bottom - 1 && scene.bottom <= innerHeight })()`,
          ),
          'The full model remains visible when the final chapter is reached',
        )
        await screenshot(`cli-adapter-${theme}-${width}`)
      }
      assert.equal(
        await evaluate(
          `document.querySelectorAll('#cli-jobs, .cli-live-terminal').length`,
        ),
        0,
      )
      assert.equal(
        await evaluate(
          `document.querySelectorAll('#cli-recipes, [href="#cli-recipes"]').length`,
        ),
        0,
      )
      const copyPoint = await evaluate(
        `(()=>{const el=document.querySelector('#cli-step-adapter .cli-copy');el.scrollIntoView({block:'center',behavior:'instant'});const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
      )
      await command('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        button: 'left',
        clickCount: 1,
        ...copyPoint,
      })
      await command('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        button: 'left',
        clickCount: 1,
        ...copyPoint,
      })
      await until(
        `document.querySelector('#cli-step-adapter .cli-copy').innerText.includes('Copied')`,
      )
      assert.equal(
        await evaluate('navigator.clipboard.readText()'),
        'soup chat --model ./output',
      )
      console.log(
        `CLI journey ${theme} ${width}px: scroll chapters and copy passed`,
      )
    }
    await open('#/projects/soup-wall')
    await until(
      `document.querySelector('.product-page')?.dataset.tone === 'shield'`,
    )
    assert.equal(
      await evaluate(`document.querySelectorAll('.cli-journey').length`),
      0,
    )
    console.log('Quickstart guide and project isolation passed')
  } else if (process.argv.includes('--platform-only')) {
    await command('Browser.grantPermissions', {
      origin: new URL(base).origin,
      permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
    })
    for (const theme of ['dark', 'light']) {
      for (const [width, height] of [
        [1920, 980],
        [1285, 906],
        [360, 800],
      ]) {
        await rect(width, height)
        await command('Page.navigate', { url: 'about:blank' })
        await command('Page.navigate', { url: base + '#/' })
        await until(`!!document.querySelector('.platform-editor')`)
        await evaluate(
          `if(document.documentElement.dataset.theme !== '${theme}') document.querySelector('.theme-control').click();true`,
        )
        await until(`document.documentElement.dataset.theme === '${theme}'`)
        await evaluate('document.fonts.ready.then(() => true)')
        await delay(140)
        await evaluate(
          `document.querySelector('.platform-grid').scrollIntoView({block:'start',behavior:'instant'});true`,
        )
        await delay(100)
        await checkPage(`Platform ${theme} ${width}`)
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.platform-node[data-node]').length`,
          ),
          4,
        )
        assert.equal(
          await evaluate(
            `document.querySelector('.platform-editor').dataset.view`,
          ),
          'config',
        )
        assert.ok(
          await evaluate(
            `document.querySelector('.platform-terminal-code').innerText.includes('task: sft')`,
          ),
        )
        await screenshot(`platform-${theme}-${width}`)
        await evaluate(
          `document.querySelector('.platform-editor-tabs button[data-view="install"]').click();true`,
        )
        await until(
          `document.querySelector('.platform-editor').dataset.view === 'install' && document.querySelector('.platform-terminal-code').innerText.includes('soup init --template chat')`,
        )
        await evaluate(
          `document.querySelector('.platform-editor-tabs button[data-view="train"]').click();true`,
        )
        await until(
          `document.querySelector('.platform-editor').dataset.view === 'train' && document.querySelector('.platform-terminal-code').innerText.includes('soup train --config soup.yaml')`,
        )
        assert.deepEqual(
          await evaluate(
            `[...document.querySelectorAll('.platform-node[data-active="true"]')].map(node=>node.dataset.node)`,
          ),
          ['model', 'adapter'],
        )
        await evaluate(
          `document.querySelector('.platform-editor-toolbar button').scrollIntoView({block:'center',behavior:'instant'});true`,
        )
        const copyPoint = await evaluate(
          `(()=>{const r=document.querySelector('.platform-editor-toolbar button').getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
        )
        await command('Input.dispatchMouseEvent', {
          type: 'mousePressed',
          button: 'left',
          clickCount: 1,
          ...copyPoint,
        })
        await command('Input.dispatchMouseEvent', {
          type: 'mouseReleased',
          button: 'left',
          clickCount: 1,
          ...copyPoint,
        })
        await until(
          `document.querySelector('.platform-editor-note').innerText.includes('Copied')`,
        )
        assert.equal(
          await evaluate('navigator.clipboard.readText()'),
          'soup doctor --config soup.yaml\nsoup train --config soup.yaml',
        )
        await evaluate(
          `document.querySelector('.platform-editor').scrollIntoView({block:'center',behavior:'instant'});true`,
        )
        await screenshot(`platform-terminal-${theme}-${width}`)
        console.log(
          `Platform ${theme} ${width}px: previews, tabs, code copy and layout passed`,
        )
      }
    }
  } else if (
    process.argv.includes('--workflow-motion-only') ||
    process.argv.includes('--portfolio-only')
  ) {
    for (const theme of ['dark', 'light']) {
      for (const [width, height] of [
        [1440, 900],
        [768, 1024],
        [360, 800],
        [320, 800],
      ]) {
        await rect(width, height)
        await command('Emulation.setEmulatedMedia', {
          features: [
            { name: 'prefers-color-scheme', value: theme },
            { name: 'prefers-reduced-motion', value: 'reduce' },
          ],
        })
        await command('Page.navigate', { url: 'about:blank' })
        await open('#/')
        await until(`!!document.querySelector('.portfolio-section')`)
        assert.ok(
          await evaluate(
            `document.querySelector('.classic-hero').nextElementSibling?.id === 'ecosystem' && !document.querySelector('.catalogue') && document.querySelector('#projects')?.classList.contains('portfolio-section')`,
          ),
          'Public activity directly follows the hero; the stack replaces duplicate cards',
        )
        await evaluate(
          `document.querySelector('.hero-actions .primary').click();true`,
        )
        await until(
          `location.hash === '#/projects' && document.activeElement.id === 'projects-title'`,
        )
        assert.equal(
          await evaluate(`document.querySelectorAll('#projects').length`),
          1,
          'The unchanged Hero action reaches the stack project index',
        )

        await evaluate(
          `if(document.documentElement.dataset.theme !== '${theme}') document.querySelector('.theme-control').click();true`,
        )
        await until(`document.documentElement.dataset.theme === '${theme}'`)
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.portfolio-plane').length`,
          ),
          real.projects.length,
        )
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.portfolio-tabs [role=tab]').length`,
          ),
          real.projects.length,
        )
        for (const module of real.showcase.home.modules) {
          const tab = `.portfolio-tabs button[aria-controls$="-panel-${module.projectId}"]`
          const project = real.projects.find((p) => p.id === module.projectId)
          assert.ok(project)
          const summary = await evaluate(
            `document.querySelector(${JSON.stringify(tab + ' .portfolio-tab-summary')})?.textContent`,
          )
          assert.ok(
            summary?.includes(module.purpose),
            `${project.name}: purpose is visible without selection`,
          )
          assert.ok(
            summary?.includes(module.audience),
            `${project.name}: audience is visible without selection`,
          )
          assert.equal(
            await evaluate(
              `document.querySelector(${JSON.stringify(tab + ' .status')})?.dataset.status`,
            ),
            project.status,
            `${project.name}: status is visible without selection`,
          )
        }
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.portfolio-plane[data-selected=true]').length`,
          ),
          1,
        )
        assert.ok(
          await evaluate(
            `!document.querySelector('.workflow-stage') && document.querySelector('.portfolio-caption').textContent.includes('not a runtime pipeline')`,
          ),
        )
        for (const project of real.projects) {
          await evaluate(
            `document.querySelector('.portfolio-tabs button[aria-controls$="-panel-${project.id}"]').click();true`,
          )
          await until(
            `document.querySelector('.portfolio-plane[data-selected=true]').dataset.layerId === '${project.id}' && document.querySelector('.portfolio-panel:not([hidden]) h3').textContent === ${JSON.stringify(project.name)}`,
          )
          assert.equal(
            await evaluate(
              `document.querySelector('.portfolio-panel:not([hidden]) .portfolio-link').getAttribute('href')`,
            ),
            '#/projects/' + project.id,
          )
          assert.equal(
            await evaluate(
              `document.querySelector('.portfolio-plane[data-selected=true] .product-plane').dataset.filled`,
            ),
            'true',
          )
          const module = real.showcase?.home?.modules.find(
            (m) => m.projectId === project.id,
          )
          if (module?.action)
            assert.ok(
              await evaluate(
                `document.querySelector('.portfolio-panel:not([hidden])').textContent.includes(${JSON.stringify(module.action)})`,
              ),
              'Selected role is the runtime module action',
            )
          const tabCount = await evaluate(
            `document.querySelectorAll('.portfolio-tabs [tabindex="0"]').length`,
          )
          assert.equal(tabCount, 1, 'Only selected tab is in tab order')
        }
        // Select through SVG hit area; then absolute keyboard navigation.
        await evaluate(
          `document.querySelector('.portfolio-plane[data-layer-id="${real.projects[0].id}"] .portfolio-plane-hit').dispatchEvent(new MouseEvent('click',{bubbles:true}));true`,
        )
        await until(
          `document.querySelector('.portfolio-plane[data-selected=true]').dataset.layerId === '${real.projects[0].id}' && document.activeElement.getAttribute('role')==='tab'`,
        )
        await command('Input.dispatchKeyEvent', {
          type: 'keyDown',
          key: 'Home',
          code: 'Home',
          windowsVirtualKeyCode: 36,
        })
        await command('Input.dispatchKeyEvent', {
          type: 'keyUp',
          key: 'Home',
          code: 'Home',
          windowsVirtualKeyCode: 36,
        })
        await until(
          `document.querySelector('.portfolio-tabs button:first-child').getAttribute('aria-selected')==='true'`,
        )
        assert.equal(
          await evaluate(
            `document.querySelector('.portfolio-svg').getAnimations({subtree:true}).length`,
          ),
          0,
          'Reduced motion is static',
        )
        await evaluate(
          `document.querySelector('.portfolio-section').scrollIntoView({block:'start',behavior:'instant'});true`,
        )
        await checkPage(`Portfolio ${theme} ${width}`)
        await screenshot(`portfolio-${theme}-${width}`)
        assert.ok(
          await evaluate(
            `document.querySelectorAll('.home-evidence .evidence-disclosure[open]').length===0`,
          ),
          'Evidence does not repeat explanatory paragraphs by default',
        )
        await evaluate(
          `document.querySelector('.home-evidence .evidence-disclosure summary').click();true`,
        )
        assert.ok(
          await evaluate(
            `!!document.querySelector('.home-evidence .evidence-disclosure[open]')`,
          ),
          'Source context is accessible on demand',
        )
        await evaluate(
          `document.querySelector('.home-evidence .evidence-disclosure[open] summary').click();true`,
        )
        if (width >= 768) {
          await evaluate(
            `document.querySelector('.products-trigger').focus();document.querySelector('.products-trigger').click();true`,
          )
          await until(`!!document.querySelector('.mega-menu')`)
          await evaluate(
            `document.querySelector('.header-language select').focus();true`,
          )
          assert.ok(
            await evaluate(`!!document.querySelector('.mega-menu')`),
            'Keyboard focus does not close project links before they can be reached',
          )
          await evaluate(`document.querySelector('.mega-project').focus();true`)
          assert.ok(
            await evaluate(
              `document.activeElement.classList.contains('mega-project')`,
            ),
          )
          await command('Input.dispatchKeyEvent', {
            type: 'keyDown',
            key: 'Escape',
            code: 'Escape',
            windowsVirtualKeyCode: 27,
          })
          await command('Input.dispatchKeyEvent', {
            type: 'keyUp',
            key: 'Escape',
            code: 'Escape',
            windowsVirtualKeyCode: 27,
          })
          await until(`!document.querySelector('.mega-menu')`)
        } else {
          await evaluate(
            `document.querySelector('.mobile-menu-toggle').click();true`,
          )
          await until(`!document.querySelector('.mobile-menu').hidden`)
          await evaluate(
            `document.querySelector('.mobile-projects-toggle').click();true`,
          )
          await until(`!document.querySelector('.mobile-project-list').hidden`)
          assert.ok(
            await evaluate(
              `Array.from(document.querySelectorAll('.mobile-project-link')).every(el=>el.querySelector('.mobile-project-icon').getBoundingClientRect().right<=el.querySelector('.mobile-project-text').getBoundingClientRect().left+1)`,
            ),
            'Product marks fit mobile menu grid tracks',
          )
          await evaluate(
            `document.querySelector('.mobile-menu-toggle').click();true`,
          )
        }
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.header-language select option').length`,
          ),
          4,
        )
        await evaluate(
          `(()=>{const s=document.querySelector('.header-language select');s.value='ar';s.dispatchEvent(new Event('change',{bubbles:true}));return true})()`,
        )
        await until(
          `document.documentElement.lang==='ar' && new URLSearchParams(location.search).get('lang')==='ar'`,
        )
        await checkPage(`Arabic portfolio ${width}`)
        await evaluate(
          `(()=>{const s=document.querySelector('.header-language select');s.value='en';s.dispatchEvent(new Event('change',{bubbles:true}));return true})()`,
        )
        await until(`document.documentElement.lang==='en'`)
        console.log(
          `Portfolio ${theme} ${width}px: selection, keyboard, reduced motion, locale and frame passed`,
        )
      }
    }
    await command('Page.navigate', { url: base + '?lang=ru#/projects' })
    await until(
      `document.documentElement.lang==='en' && new URLSearchParams(location.search).get('lang')==='en' && location.hash==='#/projects'`,
    )
    await evaluate(
      `history.pushState(history.state,'','?lang=kk#/projects');window.dispatchEvent(new PopStateEvent('popstate'));true`,
    )
    await until(
      `document.documentElement.lang==='kk' && document.querySelector('.header-language select').value==='kk'`,
    )
    await evaluate(`history.back();true`)
    await until(
      `document.documentElement.lang==='en' && document.querySelector('.header-language select').value==='en'`,
    )
    await rect(390, 844)
    for (const [language, localizedRole, localizedTitle] of [
      ['zh-CN', '训练、检查与运行', '训练你的第一个模型'],
      ['ar', 'درّب واختبر وشغّل', 'درّب نموذجك الأول'],
      ['kk', 'Үйрету, тексеру және іске қосу', 'Алғашқы моделіңізді үйретіңіз'],
    ]) {
      await command('Page.navigate', {
        url: base + '?lang=' + language + '#/projects',
      })
      await until(
        `document.documentElement.lang === '${language}' && !!document.querySelector('#projects .portfolio-panel:not([hidden]) .portfolio-tagline')`,
      )
      assert.ok(
        await evaluate(
          `document.querySelector('#projects .portfolio-panel:not([hidden]) .portfolio-tagline').textContent.includes(${JSON.stringify(localizedRole)})`,
        ),
        'Marketing content is actually translated',
      )
      await checkPage(`Translated project index ${language}`)
      await screenshot(`projects-${language}-390`)
      await evaluate(`location.hash='#/projects/soup-cli';true`)
      await until(`!!document.querySelector('#cli-guide-heading')`)
      assert.ok(
        await evaluate(
          `document.querySelector('#cli-guide-heading').textContent.includes(${JSON.stringify(localizedTitle)})`,
        ),
        'The Quickstart title is translated',
      )
      await checkPage(`Translated CLI ${language}`)
    }
  } else if (process.argv.includes('--portfolio-motion-only')) {
    const selected = () =>
      evaluate(
        `document.querySelector('.portfolio-plane[data-selected=true]').dataset.layerId`,
      )
    const panelMatches = (id) =>
      `document.querySelector('.portfolio-panel:not([hidden]) .portfolio-link')?.getAttribute('href') === '#/projects/${id}'`
    const playing = (state) =>
      `document.querySelector('#projects').dataset.autoplay === '${state}'`
    await rect(1440, 900)
    await command('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: 'dark' },
        { name: 'prefers-reduced-motion', value: 'no-preference' },
      ],
    })
    await open('#/')
    await until(`!!document.querySelector('#projects .portfolio-visual')`)
    await command('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: 10,
      y: 10,
    })
    await evaluate(
      `document.querySelector('#projects .portfolio-visual').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await until(playing('playing'))
    const original = await selected()
    assert.equal(original, real.projects[0].id)
    const height = await evaluate(
      `document.querySelector('.portfolio-layout').getBoundingClientRect().height`,
    )
    for (const project of [...real.projects.slice(1), real.projects[0]]) {
      await until(
        `document.querySelector('.portfolio-plane[data-selected=true]').dataset.layerId === '${project.id}' && ${panelMatches(project.id)}`,
      )
      assert.equal(
        await evaluate(
          `document.querySelector('.portfolio-tabs button[aria-selected=true]').getAttribute('aria-controls').endsWith('-panel-${project.id}')`,
        ),
        true,
      )
      assert.ok(
        Math.abs(
          (await evaluate(
            `document.querySelector('.portfolio-layout').getBoundingClientRect().height`,
          )) - height,
        ) <= 1,
        'Autoplay does not jump the layout',
      )
      await delay(500)
      await screenshot(`portfolio-loop-${project.id}`)
    }
    await evaluate(`document.querySelector('.portfolio-playback').click();true`)
    await until(playing('paused'))
    await evaluate(`document.querySelector('.portfolio-playback').click();true`)
    await until(playing('playing'))
    const tabPoint = await evaluate(
      `(() => { const r=document.querySelector('.portfolio-tabs button[aria-selected=true]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2} })()`,
    )
    await command('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      ...tabPoint,
    })
    await until(playing('paused'))
    await command('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: 10,
      y: 10,
    })
    await until(playing('playing'))
    await evaluate(
      `document.querySelector('.portfolio-tabs button[aria-selected=true]').focus({preventScroll:true});true`,
    )
    await until(playing('paused'))
    await evaluate(
      `document.querySelector('main').focus({preventScroll:true});true`,
    )
    await until(playing('playing'))
    // Manual choice takes priority and stays selected until the explicit resume.
    const manual = real.projects[2]
    await evaluate(
      `document.querySelector('.portfolio-tabs button[aria-controls$="-panel-${manual.id}"]').click();true`,
    )
    await until(playing('paused'))
    await delay(3900)
    assert.equal(await selected(), manual.id)
    await evaluate(`document.querySelector('.portfolio-playback').click();true`)
    await until(playing('playing'))
    await until(
      `document.querySelector('.portfolio-plane[data-selected=true]').dataset.layerId !== '${manual.id}'`,
    )
    // Off-screen work is suspended.
    await evaluate(`window.scrollTo({top:0,behavior:'instant'});true`)
    await until(playing('paused'))
    const offscreen = await selected()
    await delay(3900)
    assert.equal(await selected(), offscreen)
    await command('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })
    await evaluate(
      `document.querySelector('#projects .portfolio-visual').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await until(
      `${playing('paused')} && !document.querySelector('.portfolio-playback')`,
    )
    assert.equal(
      await evaluate(
        `document.querySelector('.portfolio-svg').getAnimations({subtree:true}).length`,
      ),
      0,
    )
    await checkPage('Portfolio autoplay reduced motion')
    // Responsive layout maintains the panel's height across an automatic change.
    await rect(390, 844)
    await command('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }],
    })
    await command('Page.navigate', { url: 'about:blank' })
    await open('#/')
    await until(`!!document.querySelector('#projects .portfolio-visual')`)
    await evaluate(
      `document.querySelector('#projects .portfolio-visual').scrollIntoView({block:'start',behavior:'instant'});true`,
    )
    await until(playing('playing'))
    await evaluate(
      `document.querySelector('#projects .portfolio-panels').scrollIntoView({block:'start',behavior:'instant'});true`,
    )
    assert.ok(
      await evaluate(
        `document.querySelector('.portfolio-visual').getBoundingClientRect().bottom < 100`,
      ),
      'The preview can be the only visible part of the stack on mobile',
    )
    await until(playing('playing'))
    const mobileStart = await selected()
    const mobileHeight = await evaluate(
      `document.querySelector('.portfolio-layout').getBoundingClientRect().height`,
    )
    await until(
      `document.querySelector('.portfolio-plane[data-selected=true]').dataset.layerId !== '${mobileStart}'`,
    )
    assert.ok(
      Math.abs(
        (await evaluate(
          `document.querySelector('.portfolio-layout').getBoundingClientRect().height`,
        )) - mobileHeight,
      ) <= 1,
    )
    await checkPage('Portfolio mobile autoplay')
    await screenshot('portfolio-loop-mobile')
    console.log(
      'Portfolio autoplay wraps, synchronizes, pauses on manual selection, resumes, and respects visibility and reduced motion',
    )
  } else if (process.argv.includes('--home-story-only')) {
    for (const theme of ['light', 'dark']) {
      for (const [width, height] of [
        [1920, 980],
        [1720, 715],
        [1285, 906],
        [360, 800],
      ]) {
        await rect(width, height)
        await command('Page.navigate', { url: 'about:blank' })
        await command('Page.navigate', { url: base + '#/' })
        await until(`!!document.querySelector('.resource-track')`)
        await evaluate(
          `if(document.documentElement.dataset.theme !== '${theme}') document.querySelector('.theme-control').click();true`,
        )
        await until(`document.documentElement.dataset.theme === '${theme}'`)
        await evaluate('document.fonts.ready.then(() => true)')
        await delay(120)
        await checkPage(`Home story ${theme} ${width}`)
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.footer-socials .community-platform-icon').length`,
          ),
          real.company.links.length,
          'Every footer social link has a platform icon',
        )
        assert.equal(
          await evaluate(
            `new Set([...document.querySelectorAll('.footer-socials .community-platform-icon path')].map(path=>path.getAttribute('d'))).size`,
          ),
          real.company.links.length,
          'Footer icons match distinct platforms',
        )
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.mission-section, .mission-community').length`,
          ),
          0,
          'Removed mission block stays off the homepage',
        )
        assert.ok(
          await evaluate(
            `!document.querySelector('.classic-hero-lead') && !!document.querySelector('.hero-headline') && !!document.querySelector('.hero-actions .primary') && !!document.querySelector('.hero-install')`,
          ),
          'Soup hero omits the long lead while keeping the headline, command and actions',
        )
        const firstScreen = await evaluate(`(() => {
          const bounds = (selector) => document.querySelector(selector).getBoundingClientRect();
          return {
            header: bounds('.site-header').bottom,
            heroTop: bounds('.original-hero').top,
            heroBottom: bounds('.original-hero').bottom,
            actionsBottom: bounds('.hero-actions').bottom,
            metricsTop: bounds('#ecosystem').top,
            viewport: innerHeight,
          };
        })()`)
        assert.ok(
          Math.abs(firstScreen.heroTop - firstScreen.header) <= 1 &&
            Math.abs(firstScreen.heroBottom - firstScreen.viewport) <= 1 &&
            firstScreen.metricsTop >= firstScreen.viewport - 1 &&
            firstScreen.actionsBottom < firstScreen.viewport,
          `Hero fills the first screen at ${width}×${height}: ${JSON.stringify(firstScreen)}`,
        )
        const heroGaps = await evaluate(`(() => {
          const bounds = (selector) => document.querySelector(selector).getBoundingClientRect();
          const headline = bounds('.hero-headline');
          const install = bounds('.hero-install');
          return [
            headline.top - bounds('.hero-mark').bottom,
            install.top - headline.bottom,
            bounds('.hero-actions').top - install.bottom,
          ];
        })()`)
        const minimumGap = width >= 1600 ? 56 : width >= 768 ? 44 : 36
        assert.ok(
          Math.min(...heroGaps) >= minimumGap &&
            Math.max(...heroGaps) - Math.min(...heroGaps) <= 1,
          `Hero gaps should be large and even at ${width}px, measured: ${heroGaps.join(', ')}`,
        )
        assert.ok(
          await evaluate(
            `(() => { const links=[...document.querySelectorAll('.company-teaser-community .data-link')]; return links.length===${real.company.links.length} && links.every(link=>{const icon=link.querySelector('.community-platform-icon'), label=link.querySelector('.data-link-identity > span');const a=icon?.getBoundingClientRect(),b=label?.getBoundingClientRect();return icon?.getAttribute('viewBox') !== '0 0 16 16' && !!a && !!b && a.width>=18 && b.left-a.right>=8 && Math.abs((a.top+a.bottom-b.top-b.bottom)/2)<=2}) })()`,
          ),
          'Connect uses recognizable vector brand marks with a real, centered icon-to-label gap',
        )
        await screenshot(`story-hero-${theme}-${width}`)
        assert.ok(
          await evaluate(
            `document.querySelector('.classic-hero.original-hero')?.nextElementSibling?.id === 'ecosystem' && !!document.querySelector('#projects.portfolio-section') && !document.querySelector('.workflow-stage, .catalogue')`,
          ),
          'Public metrics immediately follow the hero; the portfolio replaces the redundant catalogue',
        )
        assert.ok(
          await evaluate(
            `(() => {const mark = document.querySelector('.hero-mark').getBoundingClientRect();return mark.width >= (innerWidth >= 768 ? 500 : 250)})()`,
          ),
          'Original large product wordmark restored',
        )
        for (const section of [
          '.ecosystem-dashboard',
          '.portfolio-section',
          '.home-evidence',
          '.platform-section',
          '.resources-section',
          '.company-teaser',
        ]) {
          await evaluate(
            `document.querySelector('${section}').scrollIntoView({block:'start',behavior:'instant'});true`,
          )
          await delay(100)
          await screenshot(`story-${section.slice(1)}-${theme}-${width}`)
        }
        await evaluate(
          `document.querySelector('.resource-arrows button:last-child').click();true`,
        )
        await until(
          `document.querySelector('.resource-dots button:nth-child(2)').getAttribute('aria-current') === 'true'`,
        )
        await evaluate(
          `document.querySelector('.resource-dots button:last-child').click();true`,
        )
        await until(
          `document.querySelector('.resource-dots button:last-child').getAttribute('aria-current') === 'true' && document.querySelector('.resource-arrows button:last-child').disabled`,
        )
        assert.ok(
          await evaluate(
            `(() => {const root = document.querySelector('.resource-track'); const last = root.lastElementChild.getBoundingClientRect();const track = root.getBoundingClientRect();return Math.abs(last.left+last.width/2-track.left-track.width/2)<3})()`,
          ),
          'Last slide centers in viewport',
        )
        await evaluate(
          `document.querySelector('.resource-dots button:first-child').click();true`,
        )
        await until(
          `document.querySelector('.resource-dots button:first-child').getAttribute('aria-current') === 'true'`,
        )
        console.log(
          `Home story: ${theme} ${width}px; ecosystem, carousel controls and frame passed`,
        )
      }
    }
    await command('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: 'dark' },
        { name: 'prefers-reduced-motion', value: 'no-preference' },
      ],
    })
    await rect(1285, 906)
    await command('Page.navigate', { url: 'about:blank' })
    await command('Page.navigate', { url: base + '#/' })
    await until(
      `!document.querySelector('.intro-greeting-field') && !!document.querySelector('.soup-hero-field canvas') && !!document.querySelector('.portfolio-section')`,
    )
    await evaluate('document.fonts.ready.then(() => true)')
    await delay(300)
    await command('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: 5,
      y: 5,
    })
    await evaluate(
      `document.querySelector('.resources-section').scrollIntoView({block:'center',behavior:'instant'});document.querySelector('.resource-track').focus({preventScroll:true});true`,
    )
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'ArrowRight',
      code: 'ArrowRight',
      windowsVirtualKeyCode: 39,
    })
    await until(
      `document.querySelector('.resource-dots button:nth-child(2)').getAttribute('aria-current') === 'true'`,
    )
    await delay(500)
    assert.equal(
      await evaluate(
        `document.querySelector('.resource-dots button:nth-child(2)').getAttribute('aria-current')`,
      ),
      'true',
    )
    console.log('Home story: normal-motion smooth carousel passed')
  } else if (process.argv.includes('--footer-only')) {
    const routes = [
      '#/',
      '#/about',
      ...real.projects.map((p) => '#/projects/' + p.id),
      '#/docs',
      '#/docs/layer-streaming',
    ]
    await rect(1440, 900)
    await command('Page.navigate', { url: 'about:blank' })
    for (const route of routes) {
      await command('Page.navigate', { url: base + route })
      await until(
        `!!document.querySelector('.footer-sandbox') && location.hash===${JSON.stringify(route)}`,
      )
      await delay(180)
      await evaluate(
        `document.querySelector('.footer-sandbox').scrollIntoView({block:'center',behavior:'instant'});true`,
      )
      assert.equal(
        await evaluate(`document.querySelectorAll('.world-screen').length`),
        0,
        'World is not initialized before Play',
      )
      await evaluate(`document.querySelector('.world-play').click();true`)
      await until(
        `document.querySelector('.world-screen')?.dataset.ready==='true'`,
      )
      assert.equal(
        await evaluate(`document.querySelectorAll('.world-screen').length`),
        1,
      )
      assert.ok(
        await evaluate(
          `!!document.querySelector('.world-hotbar') && !document.querySelector('.world-start, .world-preview') && getComputedStyle(document.querySelector('.world-screen')).position === 'relative'`,
        ),
        'The world and HUD are available inline without opening a separate screen',
      )
      assert.ok(
        await evaluate(
          `(()=>{const r=document.querySelector('.footer-sandbox').getBoundingClientRect();return Math.abs(r.width-document.documentElement.clientWidth)<1.5&&Math.abs(r.left)<1})()`,
        ),
        `Full-width game footer ${route}`,
      )
    }
    await evaluate(
      `document.querySelector('.world-screen').scrollIntoView({block:'center',behavior:'instant'});document.querySelector('.world-canvas').focus({preventScroll:true});true`,
    )
    await until(
      `document.querySelector('.world-screen').dataset.active==='true' && !!document.querySelector('.world-screen').dataset.player`,
    )
    const worldRect = await evaluate(
      `(()=>{const r=document.querySelector('.world-screen').getBoundingClientRect();return {x:r.left,y:r.top,width:r.width,height:r.height,vw:innerWidth,vh:innerHeight,clientWidth:document.documentElement.clientWidth,position:getComputedStyle(document.querySelector('.world-screen')).position}})()`,
    )
    await screenshot('world-play')
    assert.ok(
      worldRect.position === 'relative' &&
        worldRect.height < worldRect.vh &&
        worldRect.width < worldRect.clientWidth,
      JSON.stringify(worldRect),
    )
    assert.equal(
      await evaluate(`document.body.style.overflow`),
      '',
      'The page remains scrollable',
    )
    const center = {
      x: Math.round(worldRect.x + worldRect.width / 2),
      y: Math.round(worldRect.y + worldRect.height / 2),
    }
    const pos = await evaluate(
      `document.querySelector('.world-screen').dataset.player.split(',').map(Number)`,
    )
    const key = (code, key, type = 'keyDown') =>
      command('Input.dispatchKeyEvent', {
        type,
        code,
        key,
        windowsVirtualKeyCode:
          key === ' '
            ? 32
            : key.length === 1
              ? key.toUpperCase().charCodeAt(0)
              : {
                  ArrowDown: 40,
                  ArrowUp: 38,
                  ArrowLeft: 37,
                  ArrowRight: 39,
                  Escape: 27,
                }[key],
      })
    // Drag-to-look is tested when browser pointer capture is unavailable.
    if (
      !(await evaluate(
        `document.pointerLockElement===document.querySelector('.world-canvas')`,
      ))
    ) {
      const yaw = await evaluate(
        `Number(document.querySelector('.world-screen').dataset.yaw)`,
      )
      await command('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        button: 'left',
        buttons: 1,
        clickCount: 1,
        x: center.x - 20,
        y: center.y,
      })
      await command('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        button: 'left',
        buttons: 1,
        x: center.x + 95,
        y: center.y,
      })
      await command('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        button: 'left',
        clickCount: 1,
        x: center.x + 95,
        y: center.y,
      })
      await until(
        `Math.abs(Number(document.querySelector('.world-screen').dataset.yaw)-${yaw})>.1`,
      )
      await key('KeyR', 'r')
      await key('KeyR', 'r', 'keyUp')
      await until(
        `Math.abs(Number(document.querySelector('.world-screen').dataset.yaw))<.01`,
      )
    }
    await key('KeyW', 'w')
    await until(
      `Number(document.querySelector('.world-screen').dataset.player.split(',')[2]) < ${pos[2] - 0.4}`,
    )
    await key('KeyW', 'w', 'keyUp')
    await key('Space', ' ')
    await until(
      `Number(document.querySelector('.world-screen').dataset.player.split(',')[1])>${pos[1] + 0.3}`,
    )
    await key('Space', ' ', 'keyUp')
    await until(
      `Number(document.querySelector('.world-screen').dataset.player.split(',')[1])<${pos[1] + 0.15}`,
    )
    await key('ArrowDown', 'ArrowDown')
    await until(
      `Number(document.querySelector('.world-screen').dataset.pitch)<-.65`,
    )
    await key('ArrowDown', 'ArrowDown', 'keyUp')
    const mined = await evaluate(
      `Number(document.querySelector('.world-screen').dataset.mined)`,
    )
    await command('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      button: 'left',
      buttons: 1,
      clickCount: 1,
      x: center.x,
      y: center.y,
    })
    await command('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      button: 'left',
      clickCount: 1,
      x: center.x,
      y: center.y,
    })
    await until(
      `Number(document.querySelector('.world-screen').dataset.mined)===${mined + 1}`,
    )
    const placed = await evaluate(
      `Number(document.querySelector('.world-screen').dataset.placed)`,
    )
    await key('Digit5', '5')
    await key('Digit5', '5', 'keyUp')
    await key('KeyE', 'e')
    await key('KeyE', 'e', 'keyUp')
    await until(
      `document.querySelector('.world-screen').dataset.inventory==='true' && !!document.querySelector('.world-inventory-grid')`,
    )
    assert.ok(
      await evaluate(
        `document.querySelectorAll('[data-inventory-block]').length>=12`,
      ),
    )
    await evaluate(
      `document.querySelector('[data-inventory-block="12"]').click();true`,
    )
    await until(
      `document.querySelector('.world-bottom-hud [data-slot="4"]').getAttribute('aria-label').includes('Qoshqar')`,
    )
    assert.ok(
      await evaluate(
        `!!document.querySelector('.world-game-controls[inert]') && document.querySelector('.world-inventory-overlay').contains(document.activeElement)`,
      ),
      'Inventory owns keyboard focus and background controls are inert',
    )
    await screenshot('world-inventory')
    await key('KeyE', 'e')
    await key('KeyE', 'e', 'keyUp')
    await until(
      `document.querySelector('.world-screen').dataset.inventory==='false'`,
    )
    await command('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      button: 'right',
      buttons: 2,
      clickCount: 1,
      x: center.x,
      y: center.y,
    })
    await command('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      button: 'right',
      clickCount: 1,
      x: center.x,
      y: center.y,
    })
    await until(
      `Number(document.querySelector('.world-screen').dataset.placed)===${placed + 1}`,
    )
    await screenshot('world-mining')
    await key('KeyF', 'f')
    await key('KeyF', 'f', 'keyUp')
    await until(
      `document.querySelector('.world-screen').dataset.flying==='true'`,
    )
    const flightHeight = await evaluate(
      `Number(document.querySelector('.world-screen').dataset.player.split(',')[1])`,
    )
    await key('Space', ' ')
    await until(
      `Number(document.querySelector('.world-screen').dataset.player.split(',')[1])>${flightHeight + 1}`,
    )
    await key('Space', ' ', 'keyUp')
    await key('KeyF', 'f')
    await key('KeyF', 'f', 'keyUp')
    await until(
      `document.querySelector('.world-screen').dataset.flying==='false'`,
    )
    await key('Escape', 'Escape')
    await key('Escape', 'Escape', 'keyUp')
    await until(
      `document.querySelector('.world-screen').dataset.active==='true' && !document.querySelector('.world-screen').contains(document.activeElement) && !document.pointerLockElement`,
    )
    const outsidePosition = await evaluate(
      `document.querySelector('.world-screen').dataset.player.split(',').map(Number)`,
    )
    await key('KeyW', 'w')
    await delay(250)
    await key('KeyW', 'w', 'keyUp')
    assert.equal(
      await evaluate(
        `Number(document.querySelector('.world-screen').dataset.player.split(',')[2])`,
      ),
      outsidePosition[2],
      'Keyboard movement is released outside the game',
    )
    await evaluate(`location.hash='#/about';true`)
    await until(`!!document.querySelector('.company-page')`)
    await delay(180)
    await evaluate(
      `document.querySelector('.footer-sandbox').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await until(`!!document.querySelector('.world-play')`)
    await evaluate(`document.querySelector('.world-play').click();true`)
    await until(
      `document.querySelector('.world-screen')?.dataset.ready==='true'`,
    )
    assert.equal(
      await evaluate(
        `Number(document.querySelector('.world-screen').dataset.mined)`,
      ),
      mined + 1,
      'World edits survive route changes',
    )
    assert.equal(
      await evaluate(
        `Number(document.querySelector('.world-screen').dataset.placed)`,
      ),
      placed + 1,
      'Placed blocks are saved',
    )
    await rect(360, 800)
    await command('Emulation.setTouchEmulationEnabled', { enabled: true })
    await evaluate(
      `document.querySelector('.footer-sandbox').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await delay(150)
    await screenshot('world-inline-mobile')
    await until(
      `document.querySelector('.world-screen').dataset.active==='true'`,
    )
    assert.ok(
      await evaluate(
        `getComputedStyle(document.querySelector('.world-touch-controls')).display==='flex'`,
      ),
    )
    await evaluate(
      `document.querySelector('.world-top-actions button').textContent.includes('Inventory') ? document.querySelector('.world-top-actions button').click() : [...document.querySelectorAll('.world-top-actions button')].find(b=>b.textContent.includes('Inventory')).click();true`,
    )
    await until(
      `document.querySelector('.world-screen').dataset.inventory==='true'`,
    )
    await screenshot('world-inventory-mobile')
    await evaluate(
      `document.querySelector('[aria-label="Close inventory"]').click();true`,
    )
    await until(
      `document.querySelector('.world-screen').dataset.inventory==='false'`,
    )
    await screenshot('world-play-mobile')
    assert.ok(
      await evaluate(
        `!!document.querySelector('.world-hotbar') && !document.querySelector('.world-start') && getComputedStyle(document.querySelector('.world-screen')).position==='relative'`,
      ),
    )
    await evaluate(`window.scrollTo({top:0,behavior:'instant'});true`)
    await until(
      `document.querySelector('.world-screen').dataset.active==='false'`,
    )
    await evaluate(`document.querySelector('.world-exit').click();true`)
    await until(
      `!!document.querySelector('.world-play') && !document.querySelector('.world-screen')`,
    )
    assert.equal(
      await evaluate(
        `document.activeElement?.classList.contains('world-play')`,
      ),
      true,
      'Exit restores Play focus',
    )
    await command('Emulation.setTouchEmulationEnabled', { enabled: false })
    data = stress
    await command('Page.navigate', { url: 'about:blank' })
    await command('Page.navigate', { url: base + '#/' })
    await until(`!!document.querySelector('.footer-pixel-wordmark')`)
    assert.equal(
      await evaluate(`document.querySelectorAll('.footer-sandbox').length`),
      0,
    )
    console.log(
      'Soup World inline on all routes, mouse look, walk, jump, flight, mine, build, inventory, focus release and mobile controls: passed',
    )
  } else if (process.argv.includes('--memory-board-motion-only')) {
    const scene = "document.querySelector('.memory-board-scene')"
    for (const [width, height, theme, motion] of [
      [1440, 900, 'dark', 'no-preference'],
      [360, 800, 'light', 'no-preference'],
      [606, 900, 'light', 'reduce'],
    ]) {
      await rect(width, height)
      await command('Emulation.setEmulatedMedia', {
        features: [
          { name: 'prefers-color-scheme', value: theme },
          { name: 'prefers-reduced-motion', value: motion },
        ],
      })
      await command('Page.navigate', { url: 'about:blank' })
      await open('#/projects/layer-streaming')
      await checkProductSnapshot(
        real.projects.find((p) => p.id === 'layer-streaming'),
        width,
      )
      await evaluate(
        `${scene}.scrollIntoView({block:'center',behavior:'instant'});true`,
      )
      assert.equal(
        await evaluate(
          `${scene}.querySelector('.layer-active-label').textContent`,
        ),
        'Layer 03',
        'The active layer is visible immediately',
      )
      if (motion === 'no-preference') {
        assert.ok(
          await evaluate(`!!${scene}.querySelector('.layer-moving-packet')`),
          'The memory board includes an animated data transfer',
        )
        await until(
          `${scene}.querySelector('.layer-moving-packet').getAnimations()[0]?.playState==='running'`,
        )
        const travel = await evaluate(
          `(()=>{const el=${scene}.querySelector('.layer-moving-packet');const a=el.getAnimations()[0];const old=a.currentTime;const position=()=>{const r=el.getBoundingClientRect();return [r.x,r.y]};a.currentTime=250;const p=position();a.currentTime=1400;const q=position();a.currentTime=old;return Math.hypot(q[0]-p[0],q[1]-p[1])})()`,
        )
        assert.ok(
          travel > 14,
          'Memory packets actually travel from RAM to VRAM',
        )
        assert.ok(
          await evaluate(
            `${scene}.querySelector('.layer-ram-flash').getAnimations().length>0 && ${scene}.querySelector('.layer-gpu-flash').getAnimations().length>0`,
          ),
        )
        await evaluate(
          'window.scrollTo({top:document.body.scrollHeight,behavior:"instant"});true',
        )
        await until(`!${scene}.hasAttribute('data-moving')`)
        assert.ok(
          await evaluate(
            `${scene}.getAnimations({subtree:true}).every(a=>a.playState!=='running')`,
          ),
        )
        await evaluate(
          `${scene}.scrollIntoView({block:'center',behavior:'instant'});true`,
        )
        await until(
          `${scene}.querySelector('.layer-moving-packet').getAnimations()[0]?.playState==='running'`,
        )
      } else {
        assert.equal(
          await evaluate(`${scene}.getAnimations({subtree:true}).length`),
          0,
        )
      }
      await screenshot(`memory-board-${theme}-${width}`)
      console.log(
        `Layer Streaming ${theme} ${width}px / ${motion}: memory transfer and layout passed`,
      )
    }
  } else if (process.argv.includes('--zero-studio-only')) {
    const studio = "document.querySelector('.zero-studio')"
    for (const [width, height, theme, motion] of [
      [1440, 900, 'dark', 'no-preference'],
      [606, 900, 'light', 'no-preference'],
      [360, 800, 'light', 'reduce'],
    ]) {
      await rect(width, height)
      await command('Emulation.setEmulatedMedia', {
        features: [
          { name: 'prefers-color-scheme', value: theme },
          { name: 'prefers-reduced-motion', value: motion },
        ],
      })
      await command('Page.navigate', { url: 'about:blank' })
      await open('#/projects/soup-zero')
      await until(
        `!!document.querySelector('.product-snapshot[data-kind="workspace"]')`,
      )
      assert.ok(await evaluate(`!!${studio}`), 'Zero has an isometric scene')
      await checkProductSnapshot(
        real.projects.find((p) => p.id === 'soup-zero'),
        width,
      )
      await evaluate(
        `${studio}.scrollIntoView({block:'center',behavior:'instant'});true`,
      )
      assert.ok(
        await evaluate(
          `${studio}.querySelector('.zero-station[data-step="run"]').getBoundingClientRect().height>0`,
        ),
        'The result is visible immediately',
      )
      if (motion === 'no-preference') {
        assert.ok(
          await evaluate(`!!${studio}.querySelector('.zero-moving-packet')`),
          'The static workstation now has a visible moving packet layer',
        )
        await until(
          `${studio}.querySelector('.zero-moving-packet').getAnimations()[0]?.playState === 'running'`,
        )
        const travel = await evaluate(
          `(()=>{const el=${studio}.querySelector('.zero-moving-packet');const a=el.getAnimations()[0];const old=a.currentTime;const position=()=>{const r=el.getBoundingClientRect();return [r.x,r.y]};a.currentTime=200;const p=position();a.currentTime=1200;const q=position();a.currentTime=old;return Math.hypot(q[0]-p[0],q[1]-p[1])})()`,
        )
        assert.ok(travel > 8, 'Data packets actually move along the Zero scene')
        assert.ok(
          await evaluate(
            `${studio}.querySelector('.zero-screen-scan').getAnimations().length>0 && ${studio}.querySelector('.zero-check-flash').getAnimations().length>0`,
          ),
        )
        await screenshot(`zero-motion-${theme}-${width}`)
        await evaluate(
          'window.scrollTo({top:document.body.scrollHeight,behavior:"instant"});true',
        )
        await until(`!${studio}.hasAttribute('data-moving')`)
        assert.ok(
          await evaluate(
            `${studio}.getAnimations({subtree:true}).every(a=>a.playState!=='running')`,
          ),
        )
        await evaluate(
          `${studio}.scrollIntoView({block:'center',behavior:'instant'});true`,
        )
        await until(
          `${studio}.querySelector('.zero-moving-packet').getAnimations()[0]?.playState === 'running'`,
        )
      } else {
        assert.equal(
          await evaluate(`${studio}.getAnimations({subtree:true}).length`),
          0,
          'Reduced motion keeps the finished scene static',
        )
      }
      await screenshot(`zero-isometric-${theme}-${width}`)
      console.log(
        `Soup Zero ${theme} ${width}px / ${motion}: studio and layout passed`,
      )
    }
  } else if (process.argv.includes('--wall-motion-only')) {
    const scene = "document.querySelector('.wall-traffic-scene')"
    for (const [width, height, theme, motion] of [
      [1440, 900, 'dark', 'no-preference'],
      [360, 800, 'light', 'no-preference'],
      [900, 950, 'light', 'reduce'],
    ]) {
      await rect(width, height)
      await command('Emulation.setEmulatedMedia', {
        features: [
          { name: 'prefers-color-scheme', value: theme },
          { name: 'prefers-reduced-motion', value: motion },
        ],
      })
      await command('Page.navigate', { url: 'about:blank' })
      await open('#/projects/soup-wall')
      await until(
        `!!document.querySelector('.product-snapshot[data-kind="shield"]')`,
      )
      assert.ok(
        await evaluate(`!!${scene}`),
        'Wall has an original traffic scene',
      )
      await evaluate(
        `${scene}.scrollIntoView({block:'center',behavior:'instant'});true`,
      )
      assert.equal(
        await evaluate(
          `${scene}.querySelectorAll('.wall-route[data-outcome="allow"]').length`,
        ),
        1,
      )
      assert.equal(
        await evaluate(
          `${scene}.querySelectorAll('.wall-route[data-outcome="block"]').length`,
        ),
        1,
      )
      assert.equal(
        await evaluate(`${scene}.querySelectorAll('.wall-outcome').length`),
        2,
        'Both decisions are visible before animation',
      )
      if (motion === 'no-preference') {
        await until(
          `${scene}.querySelector('.wall-packet').getAnimations()[0]?.playState === 'running'`,
        )
        const travel = await evaluate(
          `(()=>{const e=${scene}.querySelector('.wall-packet');const a=e.getAnimations()[0];const old=a.currentTime;const pos=()=>{const r=e.getBoundingClientRect();return [r.x,r.y]};a.currentTime=400;const from=pos();a.currentTime=1100;const to=pos();a.currentTime=old;return Math.hypot(to[0]-from[0],to[1]-from[1])})()`,
        )
        assert.ok(travel > 12, 'Request packets travel along the route')
        await screenshot(`wall-motion-${theme}-${width}`)
        await evaluate(
          'window.scrollTo({top:document.body.scrollHeight,behavior:"instant"});true',
        )
        await until(`!${scene}.hasAttribute('data-moving')`)
        assert.ok(
          await evaluate(
            `${scene}.getAnimations({subtree:true}).every(a=>a.playState !== 'running')`,
          ),
        )
      } else {
        assert.equal(
          await evaluate(`${scene}.getAnimations({subtree:true}).length`),
          0,
        )
        await screenshot(`wall-static-${theme}-${width}`)
      }
      await checkProductSnapshot(
        real.projects.find((p) => p.id === 'soup-wall'),
        width,
      )
      console.log(
        `Soup Wall ${theme} ${width}px / ${motion}: traffic, cases and layout passed`,
      )
    }
  } else if (process.argv.includes('--project-visual-only')) {
    await rect(1440, 900)
    await command('Page.navigate', { url: base })
    await until(`!!document.querySelector('.hero-headline')`)
    assert.equal(
      await evaluate(`document.querySelectorAll('.hero-replay').length`),
      0,
      'Replay logo effect button is removed',
    )

    for (const [width, height] of [
      [1920, 980],
      [1440, 900],
      [900, 950],
      [768, 1024],
      [606, 900],
      [360, 800],
    ]) {
      await rect(width, height)
      await command('Emulation.setEmulatedMedia', {
        features: [
          {
            name: 'prefers-color-scheme',
            value: width === 606 ? 'light' : 'dark',
          },
          { name: 'prefers-reduced-motion', value: 'reduce' },
        ],
      })
      await command('Page.navigate', { url: 'about:blank' })
      for (const project of real.projects) {
        await command('Page.navigate', {
          url: base + '#/projects/' + project.id,
        })
        await until(
          `document.querySelector('.product-page h1')?.textContent.includes(${JSON.stringify(project.name)})`,
        )
        await until(
          `!document.querySelector('.hero-lab-placeholder, .memory-placeholder')`,
        )
        await checkPage(`${project.id} ${width}`)
        if (project.id === 'soup-cli') {
          await checkCliCommandPicker()
          assert.ok(
            await evaluate(
              `[...document.querySelectorAll('.product-actions button')].some(button => button.textContent.trim() === 'Get started')`,
            ),
            'CLI keeps its install action',
          )
          assert.equal(
            await evaluate(
              `[...document.querySelectorAll('.product-actions button')].some(button => button.textContent.includes('View features'))`,
            ),
            false,
            'CLI has no redundant features jump',
          )
          assert.ok(
            await evaluate(
              `!!document.querySelector('#product-features-heading')`,
            ),
            'The features section itself remains',
          )
        } else {
          assert.ok(
            await evaluate(
              `[...document.querySelectorAll('.product-actions button')].some(button => button.textContent.includes('View features'))`,
            ),
            'Other project pages keep their features jump',
          )
        }
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.product-actions a[href^="http"]').length`,
          ),
          0,
          'Product hero actions stay on this site',
        )
        if (project.id === 'soup-zero') {
          assert.deepEqual(
            await evaluate(
              `[...document.querySelectorAll('.product-actions .data-link')].map(link=>({label:link.textContent.trim(),href:link.href,border:getComputedStyle(link).borderTopWidth}))`,
            ),
            [
              {
                label: 'Guide',
                href: base + '#/docs/soup-zero-guide',
                border: '0px',
              },
            ],
          )
          await screenshot(`soup-zero-text-links-${width}`)
          await evaluate(
            `document.querySelector('.product-actions a[href="#/docs/soup-zero-guide"]').click(); true`,
          )
          await until(
            `document.querySelector('.docs-article h1')?.textContent === 'Soup Zero guide'`,
          )
          await contains('Your first model', 'Soup Zero guide')
          await contains('Known limits', 'Soup Zero guide')
          await checkPage(`Soup Zero guide ${width}`)
          assert.equal(
            await evaluate(
              `document.querySelector('.docs-article-date').textContent.trim()`,
            ),
            'Desktop app · closed testing',
          )
          assert.equal(
            await evaluate(
              `document.querySelector('.docs-article a[href="#/docs/getting-started"]')?.getAttribute('target')`,
            ),
            null,
            'CLI links in the local guide stay local',
          )
          await screenshot(`soup-zero-guide-${width}`)
          await evaluate(
            `document.querySelector('.docs-reader-meta a[href="#/projects/soup-zero"]').click(); true`,
          )
          await until(`!!document.querySelector('.product-page h1')`)
        }
        if (project.id !== 'soup-cli')
          await checkProductSnapshot(project, width)
      }
      console.log(`Project pages and memory visual: ${width}px passed`)
    }
  } else if (process.argv.includes('--frame-only')) {
    for (const [width, height] of [
      [1920, 980],
      [1440, 900],
      [1285, 906],
      [1024, 768],
      [768, 1024],
      [360, 800],
    ]) {
      await rect(width, height)
      await command('Page.navigate', { url: 'about:blank' })
      await command('Page.navigate', { url: base + '#/' })
      await until(`!!document.querySelector('.hero-headline')`)
      await checkPage(`home ${width}`)
      await screenshot(`frame-home-${width}`)
      if (width < 768) {
        await checkMobileMenu(`frame-${width}`, real.projects.length)
      } else {
        await evaluate(
          `document.querySelector('.products-trigger').click();true`,
        )
        await until(`!!document.querySelector('.mega-menu')`)
        await checkPage(`navigation ${width}`)
        await evaluate(
          `document.querySelector('.products-trigger').click();true`,
        )
        await until(`!document.querySelector('.mega-menu')`)
      }
      await evaluate(`location.hash='#/projects';true`)
      await until(`!!document.querySelector('#projects') && scrollY > 0`)
      await checkPage(`catalogue ${width}`)
      await screenshot(`frame-catalogue-${width}`)
      await evaluate(`location.hash='#/about';true`)
      await until(
        `!!document.querySelector('.company-page h1') && !!document.querySelector('.about-emblem')`,
      )
      await checkPage(`about ${width}`)
      await screenshot(`frame-about-${width}`)
      for (const project of real.projects) {
        await evaluate(`location.hash='#/projects/${project.id}';true`)
        await until(
          `document.querySelector('.product-page h1')?.textContent.includes(${JSON.stringify(project.name)})`,
        )
        await until(
          `!document.querySelector('.hero-lab-placeholder, .memory-placeholder')`,
        )
        await checkPage(`${project.id} ${width}`)
        await screenshot(`frame-${project.id}-${width}`)
      }
      await evaluate(`location.hash='#/docs';true`)
      await until(`!!document.querySelector('.documentation-center')`)
      await checkPage(`docs ${width}`)
      await evaluate(`location.hash='#/docs/layer-streaming';true`)
      await until(`!!document.querySelector('.docs-article h1')`)
      await checkPage(`docs reader ${width}`)
      await screenshot(`frame-docs-${width}`)
      await evaluate(`document.documentElement.dataset.theme='light';true`)
      await checkPage(`light reader ${width}`)
      await evaluate(`location.hash='#/';true`)
      await until(`!!document.querySelector('.hero-headline')`)
      await checkPage(`light home ${width}`)
      await screenshot(`frame-light-home-${width}`)
      console.log(
        `Shared frame: ${width}px, home, menu, catalogue, about, products and docs passed`,
      )
    }
  } else if (process.argv.includes('--particle-surfaces-only')) {
    await command('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }],
    })
    for (const [width, height, touch, route, selector] of [
      [1440, 900, false, '#/', '.oyu-band'],
      [360, 800, true, '#/', '.oyu-band'],
      [1440, 900, false, '#/projects/soup-cli', '.product-stage-art'],
      [1440, 900, false, '#/projects/layer-streaming', '.product-stage-art'],
      [1440, 900, false, '#/projects/soup-wall', '.product-stage-art'],
      [1440, 900, false, '#/projects/soup-zero', '.product-stage-art'],
      [360, 800, true, '#/projects/soup-wall', '.product-stage-art'],
      [360, 800, true, '#/projects/layer-streaming', '.product-stage-art'],
    ]) {
      await rect(width, height)
      await command('Emulation.setTouchEmulationEnabled', {
        enabled: touch,
        maxTouchPoints: 1,
      })
      await command('Page.navigate', { url: 'about:blank' })
      await open(route)
      const surface = `document.querySelector('${selector}')`
      const allPaths = `[...${surface}.querySelectorAll('path[data-particle-group]')].map(p=>p.getAttribute('d'))`
      await until(`!!${surface}`)
      await evaluate(
        `document.documentElement.dataset.theme='${touch ? 'light' : 'dark'}';true`,
      )
      await evaluate(
        `${surface}.scrollIntoView({block:'center',behavior:'instant'});true`,
      )
      await delay(200)
      if (selector === '.oyu-band') {
        await until(
          `${surface}.querySelector('.oyu-band-track').getAnimations()[0]?.playState === 'running'`,
        )
        const position = await evaluate(
          `${surface}.querySelector('.oyu-band-track').getBoundingClientRect().left`,
        )
        await delay(240)
        assert.notEqual(
          await evaluate(
            `${surface}.querySelector('.oyu-band-track').getBoundingClientRect().left`,
          ),
          position,
          'The ornament band moves automatically',
        )
        const loop = await evaluate(
          `(()=>{const band=${surface};const track=band.querySelector('.oyu-band-track');const a=track.getAnimations()[0];const time=a.currentTime;const duration=a.effect.getTiming().duration;const [first,next]=track.querySelectorAll('path[data-particle-group]');a.currentTime=0;const start=first.getBoundingClientRect().left;a.currentTime=duration-0.001;const end=next.getBoundingClientRect().left;const covered=track.getBoundingClientRect().right>=band.getBoundingClientRect().right;a.currentTime=time;return {seam:Math.abs(start-end),covered,iterations:a.effect.getTiming().iterations===Infinity}})()`,
        )
        assert.ok(
          loop.seam < 1 && loop.covered && loop.iterations,
          'The ornament loop repeats at exactly one ornament pitch without gaps',
        )
      }
      const initial = await evaluate(allPaths)
      assert.ok(initial.length > 3, `${route}: discrete particle groups`)
      const point = await evaluate(
        selector === '.oyu-band'
          ? `(()=>{const band=${surface};const center=band.getBoundingClientRect().width/2;const rects=[...band.querySelectorAll('path[data-particle-group]')].map(p=>p.getBoundingClientRect());const r=rects.sort((a,b)=>Math.abs(a.left+a.width/2-center)-Math.abs(b.left+b.width/2-center))[0];return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height*.7)}})()`
          : `(()=>{const r=${surface}.getBoundingClientRect();const y=Math.min(innerHeight-35,Math.max(90,r.top+r.height*.52));return {x:Math.round(r.left+r.width*.16),y:Math.round(y)}})()`,
      )
      if (touch)
        await command('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ ...point, id: 1 }],
        })
      else
        await command('Input.dispatchMouseEvent', {
          type: 'mouseMoved',
          ...point,
        })
      await until(
        `JSON.stringify(${allPaths}) !== ${JSON.stringify(JSON.stringify(initial))}`,
      )
      await delay(260)
      if (selector === '.oyu-band')
        assert.equal(
          await evaluate(
            `getComputedStyle(${surface}.querySelector('.oyu-band-track')).animationPlayState`,
          ),
          'paused',
          'The ornament band pauses during interaction',
        )
      const moved = await evaluate(allPaths)
      assert.ok(
        moved.some((d, i) => d !== initial[i]) &&
          moved.some((d, i) => d === initial[i]),
        'only nearby groups change',
      )
      await screenshot(
        `particles-${route.replace(/[^a-z0-9]+/g, '-')}-${width}-${selector.includes('oyu') ? 'oyu' : 'stage'}`,
      )
      if (touch)
        await command('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        })
      else
        await command('Input.dispatchMouseEvent', {
          type: 'mouseMoved',
          x: 8,
          y: 8,
        })
      await until(
        `JSON.stringify(${allPaths}) === ${JSON.stringify(JSON.stringify(initial))} && ${surface}.dataset.particleState === 'idle'`,
      )
      if (selector === '.oyu-band')
        await until(
          `getComputedStyle(${surface}.querySelector('.oyu-band-track')).animationPlayState === 'running'`,
        )
      await screenshot(
        `particles-rest-${route.replace(/[^a-z0-9]+/g, '-')}-${width}-${selector.includes('oyu') ? 'oyu' : 'stage'}`,
      )
      if (selector === '.oyu-band') {
        if (!touch) {
          const toggle = "document.querySelector('.oyu-band-toggle')"
          const key = {
            key: ' ',
            code: 'Space',
            windowsVirtualKeyCode: 32,
          }
          await evaluate(`${toggle}.focus();true`)
          await until(`document.activeElement===${toggle}`)
          await command('Input.dispatchKeyEvent', { type: 'keyDown', ...key })
          await command('Input.dispatchKeyEvent', { type: 'keyUp', ...key })
          await until(
            `${surface}.dataset.scrollPaused==='true' && getComputedStyle(${surface}.querySelector('.oyu-band-track')).animationPlayState==='paused'`,
          )
          assert.equal(
            await evaluate(
              `localStorage.getItem('soup-ornament-scroll-paused')`,
            ),
            'true',
            'The keyboard pause persists',
          )
          await command('Page.navigate', { url: 'about:blank' })
          await open(route)
          await until(`${surface}?.dataset.scrollPaused==='true'`)
          await evaluate(
            `${surface}.scrollIntoView({block:'center',behavior:'instant'});true`,
          )
          await until(
            `${toggle} && getComputedStyle(${surface}.querySelector('.oyu-band-track')).animationPlayState==='paused'`,
          )
          await evaluate(`${toggle}.focus();true`)
          await command('Input.dispatchKeyEvent', { type: 'keyDown', ...key })
          await command('Input.dispatchKeyEvent', { type: 'keyUp', ...key })
          await until(
            `${surface}.dataset.scrollPaused!=='true' && getComputedStyle(${surface}.querySelector('.oyu-band-track')).animationPlayState==='running'`,
          )
        }
        await evaluate(`window.scrollTo({top:0,behavior:'instant'});true`)
        await until(
          `getComputedStyle(${surface}.querySelector('.oyu-band-track')).animationPlayState === 'paused'`,
        )
        await command('Emulation.setEmulatedMedia', {
          features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
        })
        assert.equal(
          await evaluate(
            `${surface}.querySelector('.oyu-band-track').getAnimations().length`,
          ),
          0,
          'Reduced motion keeps the ornament band static',
        )
        await command('Emulation.setEmulatedMedia', {
          features: [
            { name: 'prefers-reduced-motion', value: 'no-preference' },
          ],
        })
      }
      await checkPage(`Particles ${route} ${width}`)
      console.log(
        `Particles ${route} ${selector} ${width}: local response and exact recovery`,
      )
    }
    await command('Emulation.setTouchEmulationEnabled', { enabled: false })
    await command('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })
    await until(
      `document.querySelector('.product-stage-art').dataset.particleState === 'idle'`,
    )
  } else if (process.argv.includes('--about-wave-only')) {
    const wave = "document.querySelector('.about-mission-wave')"
    const path = "document.querySelector('.about-wave-glyphs')"
    await command('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }],
    })
    for (const [width, height, touch] of [
      [1440, 900, false],
      [360, 800, true],
    ]) {
      await rect(width, height)
      await command('Emulation.setTouchEmulationEnabled', {
        enabled: touch,
        maxTouchPoints: 1,
      })
      await command('Page.navigate', { url: 'about:blank' })
      await open('#/about')
      await until(`!!${wave}`)
      await evaluate(
        `${wave}.scrollIntoView({block:'center',behavior:'instant'});true`,
      )
      await delay(250)
      const initial = await evaluate(`${path}.getAttribute('d')`)
      const point = await evaluate(
        `(()=>{const r=${wave}.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height*0.55)}})()`,
      )
      assert.ok(
        await evaluate(
          `${wave}.contains(document.elementFromPoint(${point.x},${point.y}))`,
        ),
        'The ASCII wave receives pointer input',
      )
      const moved = { x: point.x + 45, y: point.y }
      if (touch) {
        await command('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ ...point, id: 1 }],
        })
      } else {
        await command('Input.dispatchMouseEvent', {
          type: 'mouseMoved',
          ...point,
        })
      }
      await until(`${path}.getAttribute('d') !== ${JSON.stringify(initial)}`)
      const disturbed = await evaluate(`${path}.getAttribute('d')`)
      if (touch) {
        await command('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ ...moved, id: 1 }],
        })
      } else {
        await command('Input.dispatchMouseEvent', {
          type: 'mousePressed',
          ...point,
          button: 'left',
          buttons: 1,
          clickCount: 1,
        })
        await command('Input.dispatchMouseEvent', {
          type: 'mouseMoved',
          ...moved,
          button: 'left',
          buttons: 1,
        })
      }
      await until(`${path}.getAttribute('d') !== ${JSON.stringify(disturbed)}`)
      await screenshot(`about-wave-interactive-${width}`)
      if (touch) {
        await command('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        })
      } else {
        await command('Input.dispatchMouseEvent', {
          type: 'mouseReleased',
          ...moved,
          button: 'left',
          buttons: 0,
          clickCount: 1,
        })
        await command('Input.dispatchMouseEvent', {
          type: 'mouseMoved',
          x: 10,
          y: 10,
        })
      }
      await until(
        `${path}.getAttribute('d') === ${JSON.stringify(initial)} && ${wave}.dataset.waveState === 'idle'`,
      )
      await screenshot(`about-wave-restored-${width}`)
      if (touch) {
        const scrollStart = await evaluate('scrollY')
        await command('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ ...point, id: 2 }],
        })
        for (const distance of [25, 55, 90]) {
          await command('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x: point.x, y: point.y - distance, id: 2 }],
          })
          await delay(40)
        }
        await command('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        })
        await until(`scrollY > ${scrollStart} + 20`)
        await until(
          `${path}.getAttribute('d') === ${JSON.stringify(initial)} && ${wave}.dataset.waveState === 'idle'`,
        )
      } else {
        await command('Input.dispatchMouseEvent', {
          type: 'mouseMoved',
          ...point,
        })
        await until(`${path}.getAttribute('d') !== ${JSON.stringify(initial)}`)
        await evaluate(`window.scrollTo({top:0,behavior:'instant'});true`)
        await until(
          `${path}.getAttribute('d') === ${JSON.stringify(initial)} && ${wave}.dataset.waveState === 'idle'`,
        )
      }
      await checkPage(`About wave ${width}`)
      console.log(
        `About ASCII wave ${width}: reacts, moves, and restores exact glyph geometry`,
      )
    }
    await command('Emulation.setTouchEmulationEnabled', { enabled: false })
    await rect(1440, 900)
    await command('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })
    await until(
      `getComputedStyle(${wave}).pointerEvents === 'none' && getComputedStyle(${path}).transform === 'none'`,
    )
    assert.equal(await evaluate(`${wave}.dataset.waveState`), 'idle')
    console.log('About ASCII wave: reduced motion is static')
  } else if (process.argv.includes('--about-drag-only')) {
    await command('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }],
    })
    for (const [width, height, touch] of [
      [1440, 900, false],
      [360, 800, true],
    ]) {
      await rect(width, height)
      await command('Emulation.setTouchEmulationEnabled', {
        enabled: touch,
        maxTouchPoints: 1,
      })
      await command('Page.navigate', { url: 'about:blank' })
      await open('#/about')
      await until(`!!document.querySelector('.about-emblem')`)
      assert.ok(
        await evaluate(`!!document.querySelector('.about-emblem-drag')`),
        'About logo exposes a draggable surface',
      )
      await evaluate(
        `document.querySelector('.about-emblem-drag').scrollIntoView({block:'center',behavior:'instant'});true`,
      )
      await until(
        `document.querySelector('.about-emblem').dataset.playing==='true'`,
      )
      await delay(150)
      const point = await evaluate(
        `(()=>{const r=document.querySelector('.about-emblem-drag').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`,
      )
      const rest = await evaluate(
        `getComputedStyle(document.querySelector('.about-emblem-tilt')).transform`,
      )
      const scroll = await evaluate('scrollY')
      if (touch) {
        await command('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ ...point, id: 1 }],
        })
      } else {
        await command('Input.dispatchMouseEvent', {
          type: 'mousePressed',
          ...point,
          button: 'left',
          buttons: 1,
          clickCount: 1,
        })
      }
      await until(
        `document.querySelector('.about-emblem').dataset.dragging==='true' && document.querySelector('.about-emblem').dataset.playing==='false'`,
      )
      const moved = { x: point.x + 55, y: point.y + 28 }
      if (touch)
        await command('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ ...moved, id: 1 }],
        })
      else
        await command('Input.dispatchMouseEvent', {
          type: 'mouseMoved',
          ...moved,
          button: 'left',
          buttons: 1,
        })
      await until(
        `getComputedStyle(document.querySelector('.about-emblem-tilt')).transform !== ${JSON.stringify(rest)}`,
      )
      assert.equal(
        await evaluate('scrollY'),
        scroll,
        'Dragging the logo does not scroll the page',
      )
      await screenshot(`about-drag-${width}`)
      if (touch)
        await command('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        })
      else
        await command('Input.dispatchMouseEvent', {
          type: 'mouseReleased',
          ...moved,
          button: 'left',
          buttons: 0,
          clickCount: 1,
        })
      await until(
        `document.querySelector('.about-emblem').dataset.dragging==='false' && document.querySelector('.about-emblem').dataset.playing==='true'`,
      )
      await until(
        `getComputedStyle(document.querySelector('.about-emblem-tilt')).transform === ${JSON.stringify(rest)}`,
      )
      if (!touch) {
        await evaluate(
          `document.querySelector('.about-emblem-drag').focus();true`,
        )
        await command('Input.dispatchKeyEvent', {
          type: 'keyDown',
          key: 'ArrowRight',
          code: 'ArrowRight',
          windowsVirtualKeyCode: 39,
        })
        await until(
          `getComputedStyle(document.querySelector('.about-emblem-tilt')).transform !== ${JSON.stringify(rest)}`,
        )
        await command('Input.dispatchKeyEvent', {
          type: 'keyUp',
          key: 'ArrowRight',
          code: 'ArrowRight',
          windowsVirtualKeyCode: 39,
        })
        await until(
          `getComputedStyle(document.querySelector('.about-emblem-tilt')).transform === ${JSON.stringify(rest)}`,
        )
      }
      // A tap can turn the logo without having to perform a drag.
      if (touch) {
        await command('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ ...point, id: 1 }],
        })
        await command('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        })
      } else {
        await command('Input.dispatchMouseEvent', {
          type: 'mousePressed',
          ...point,
          button: 'left',
          buttons: 1,
          clickCount: 1,
        })
        await command('Input.dispatchMouseEvent', {
          type: 'mouseReleased',
          ...point,
          button: 'left',
          buttons: 0,
          clickCount: 1,
        })
      }
      await until(
        `getComputedStyle(document.querySelector('.about-emblem-tilt')).transform !== ${JSON.stringify(rest)}`,
      )
      await until(
        `getComputedStyle(document.querySelector('.about-emblem-tilt')).transform === ${JSON.stringify(rest)}`,
      )
      await until(
        `document.querySelector('.about-emblem').dataset.playing==='false' && document.querySelector('.about-emblem-drag').getAttribute('aria-label')==='Play logo animation'`,
      )
      if (!touch) {
        await evaluate(
          `document.querySelector('.about-emblem-drag').focus();true`,
        )
        await command('Input.dispatchKeyEvent', {
          type: 'keyDown',
          key: ' ',
          code: 'Space',
          windowsVirtualKeyCode: 32,
        })
        await command('Input.dispatchKeyEvent', {
          type: 'keyUp',
          key: ' ',
          code: 'Space',
          windowsVirtualKeyCode: 32,
        })
        await until(
          `document.querySelector('.about-emblem').dataset.playing==='true'`,
        )
      }
      await checkPage(`About logo interaction ${width}`)
      console.log(
        `About logo ${touch ? 'touch' : 'pointer and keyboard'}: ${width}px passed`,
      )
    }
    await command('Emulation.setTouchEmulationEnabled', { enabled: false })
  } else if (process.argv.includes('--about-only')) {
    for (const theme of ['dark', 'light']) {
      for (const [width, height] of [
        [1440, 900],
        [768, 1024],
        [360, 800],
      ]) {
        await rect(width, height)
        await command('Page.navigate', { url: base + '#/about' })
        await until(`!!document.querySelector('.company-page h1')`)
        await evaluate(
          `document.documentElement.dataset.theme = '${theme}'; true`,
        )
        await checkAboutSections(`${theme}-${width}`)
      }
    }
    await rect(1440, 900)
    await command('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }],
    })
    await command('Page.navigate', { url: 'about:blank' })
    await open('#/about')
    assert.ok(
      await evaluate(
        `[...document.querySelectorAll('.company-cover-heading > h1, .company-cover-tagline, .company-cover-actions')].every(el=>getComputedStyle(el).opacity==='1' && getComputedStyle(el).animationName==='none')`,
      ),
      'About copy and actions are present immediately, without a reveal delay',
    )
    await until(
      `document.querySelector('.about-emblem')?.dataset.playing === 'true'`,
    )
    assert.equal(
      await evaluate(
        `document.querySelectorAll('.about-emblem button').length`,
      ),
      1,
      'In normal motion, only the interactive logo remains',
    )
    const firstTile = "document.querySelector('.about-logo-tile')"
    const initialTileTransform = await evaluate(
      `getComputedStyle(${firstTile}).transform`,
    )
    await until(
      `getComputedStyle(${firstTile}).transform !== ${JSON.stringify(initialTileTransform)}`,
    )
    // Verify the complete, recognizable mark as well as the separated geometry.
    await delay(850)
    await evaluate(
      `[...document.querySelectorAll('.about-logo-tile, .about-logo-complete')].forEach(el=>el.getAnimations().forEach(a=>a.currentTime=2600));true`,
    )
    await until(
      `getComputedStyle(${firstTile}).transform === 'matrix(1, 0, 0, 1, 0, 0)'`,
    )
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('.about-logo-complete')).opacity`,
      ),
      '1',
    )
    await screenshot('about-logo-assembled')
    await evaluate(
      `[...document.querySelectorAll('.about-logo-tile, .about-logo-complete')].forEach(el=>el.getAnimations().forEach(a=>a.currentTime=5690));true`,
    )
    await screenshot('about-logo-folded')
    await evaluate(
      `[...document.querySelectorAll('.about-logo-tile, .about-logo-complete')].forEach(el=>el.getAnimations().forEach(a=>a.currentTime=6850));true`,
    )
    await screenshot('about-logo-expanded')
    await evaluate(`document.querySelector('.about-emblem-drag').click();true`)
    await until(
      `document.querySelector('.about-emblem').dataset.playing === 'false'`,
    )
    const pausedTransform = await evaluate(
      `getComputedStyle(${firstTile}).transform`,
    )
    await delay(250)
    assert.equal(
      await evaluate(`getComputedStyle(${firstTile}).transform`),
      pausedTransform,
    )
    await evaluate(`document.querySelector('.about-emblem-drag').click();true`)
    await until(
      `document.querySelector('.about-emblem').dataset.playing === 'true'`,
    )
    await until(
      `document.querySelector('.team-heading').dataset.soupReveal === 'pending'`,
    )
    assert.equal(
      await evaluate(
        `document.querySelectorAll('.team-person[data-soup-reveal="pending"]').length`,
      ),
      real.showcase.team.founders.length +
        real.showcase.team.contributors.length,
    )
    assert.equal(
      await evaluate(
        `document.querySelector('.join-details').dataset.soupReveal`,
      ),
      'pending',
    )
    const initial = await evaluate(
      `getComputedStyle(document.querySelector('.about-emblem-logo')).transform`,
    )
    const wave = await evaluate(
      `getComputedStyle(document.querySelector('.about-wave-glyphs')).transform`,
    )
    await evaluate(`window.scrollTo({top:400,behavior:'instant'});true`)
    await until(
      `getComputedStyle(document.querySelector('.about-emblem-logo')).transform !== ${JSON.stringify(initial)}`,
    )
    await until(
      `getComputedStyle(document.querySelector('.about-wave-glyphs')).transform !== ${JSON.stringify(wave)}`,
    )
    await evaluate(
      `document.querySelector('.team-heading').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await until(
      `document.querySelector('.team-heading').dataset.soupReveal === 'done'`,
    )
    await until(
      `document.querySelector('.about-emblem').dataset.playing === 'false'`,
    )
    await evaluate(
      `document.querySelector('.team-founders').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await until(
      `[...document.querySelectorAll('.team-founders .team-person')].every(el=>el.dataset.soupReveal === 'done')`,
    )
    await evaluate(
      `document.querySelector('.join-details').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await until(
      `document.querySelector('.join-details').dataset.soupReveal === 'done'`,
    )
    await until(
      `document.querySelector('.join-bowl .soup-bowl').hasAttribute('data-steaming') &&
      getComputedStyle(document.querySelector('.join-bowl .soup-steam-trail')).animationPlayState === 'running'`,
    )
    await screenshot('about-join-revealed')
    await evaluate(`window.scrollTo({top:0,behavior:'instant'});true`)
    await until(
      `!document.querySelector('.join-bowl .soup-bowl').hasAttribute('data-steaming') &&
      getComputedStyle(document.querySelector('.join-bowl .soup-steam-trail')).animationPlayState === 'paused'`,
    )
    await evaluate(`document.querySelector('.about-team-cta').click();true`)
    await until(
      `document.activeElement.id === 'team-title' && document.querySelector('#about-team').getBoundingClientRect().top < 150`,
    )
    await screenshot('about-team-cta')
    await command('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    })
    await until(
      `document.querySelector('.about-emblem')?.dataset.motion === 'static' && getComputedStyle(document.querySelector('.about-emblem-logo')).transform === 'none' && getComputedStyle(document.querySelector('.about-wave-glyphs')).transform === 'none'`,
    )
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('.about-emblem-logo')).transform`,
      ),
      'none',
    )
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('.about-logo-tile')).animationName`,
      ),
      'none',
    )
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('.about-wave-glyphs')).transform`,
      ),
      'none',
    )
    assert.equal(
      await evaluate(
        `document.querySelectorAll('.company-page [data-soup-reveal="pending"], .company-page [data-soup-reveal="running"]').length`,
      ),
      0,
    )
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('.join-bowl .soup-steam-trail')).animationName`,
      ),
      'none',
      'About bowl respects reduced motion',
    )
    console.log(
      'About kinetic logo, pause/resume, animated shared bowl, scroll-driven field, staggered sections, team CTA and reduced motion passed',
    )
    data = stress
    await command('Page.navigate', { url: 'about:blank' })
    await command('Page.navigate', { url: base + '#/about' })
    await until(`!!document.querySelector('.company-page h1')`)
    await contains(stress.company.name, 'replacement company')
    await contains(stress.company.about, 'replacement company description')
    assert.equal(
      await evaluate(
        `document.querySelectorAll('.company-team, .company-join, .about-mission-wave, .about-emblem').length`,
      ),
      0,
      'No Soup-specific people or artwork on unrelated catalogues',
    )
    await checkPage('replacement catalogue About')
    console.log(
      'About mission, team, contribution, local portraits, responsive layout and replacement catalogue: passed',
    )
    data = real
    await rect(360, 800)
    for (const [locale, country] of [
      ['en', 'Kazakhstan'],
      ['zh-CN', '哈萨克斯坦'],
      ['ar', 'كازاخستان'],
      ['kk', 'Қазақстан'],
    ]) {
      await command('Page.navigate', { url: 'about:blank' })
      await command('Page.navigate', { url: `${base}?lang=${locale}#/about` })
      await until(
        `document.documentElement.lang === '${locale}' && ['.company-page h1', '.company-mission .prose', '.team-heading'].every(selector => document.querySelector(selector)?.textContent.includes('${country}'))`,
      )
      await checkPage(`About Kazakhstan copy in ${locale}`)
    }
    console.log('About Kazakhstan copy appears in all four interface languages')
  } else {
    for (const [name, fixture] of [
      ['real', real],
      ['stress', stress],
      ['40 projects', large],
    ]) {
      data = fixture
      for (const [width, height] of [
        ...(fixture === real
          ? [
              [1920, 980],
              [1285, 906],
            ]
          : []),
        [1440, 900],
        [768, 1024],
        [360, 800],
      ]) {
        await rect(width, height)
        await command('Page.navigate', { url: 'about:blank' })
        if (fixture === real) initialRequests = new Map()
        await open()
        if (fixture === real) {
          await until(
            `document.querySelectorAll('#projects .portfolio-tabs [role=tab]').length === ${fixture.projects.length}`,
          )
          assert.equal(
            await evaluate(
              `new Set([...document.querySelectorAll('.portfolio-tabs [role=tab]')].map(el=>getComputedStyle(el).getPropertyValue('--project-accent'))).size`,
            ),
            4,
            'Each product must have its own accent',
          )
          await delay(300)
          checkTransfer(`Home ${width}, reduced motion`)
        }
        await until(
          fixture === real
            ? `document.querySelectorAll('#projects .portfolio-tabs [role=tab]').length === ${fixture.projects.length}`
            : `document.querySelectorAll('[data-project-id]').length === ${fixture.projects.length}`,
        )
        await contains(fixture.company.name, name)
        if (fixture === real) {
          assert.equal(
            await evaluate(
              `document.querySelector('main h1').textContent.trim()`,
            ),
            fixture.company.tagline,
            'Company-first headline is supplied data',
          )
          assert.ok(
            await evaluate(`!document.querySelector('.classic-hero-lead')`),
            'The curated Soup hero omits the long description',
          )
          assert.ok(
            await evaluate(
              `document.querySelector('.hero-actions .primary').textContent.includes(${JSON.stringify(localeCopy.en.allProjects)})`,
            ),
            'Primary action explores all projects',
          )
          assert.ok(
            await evaluate(
              `document.querySelector('.classic-hero')?.nextElementSibling?.id==='ecosystem' && !document.querySelector('.catalogue') && document.querySelector('#projects')?.classList.contains('portfolio-section')`,
            ),
            'Public metrics immediately follow hero and the stack is the project index',
          )
        } else if (fixture.company.tagline) {
          assert.ok(
            await evaluate(
              `document.querySelector('main h1').textContent.includes(${JSON.stringify(fixture.company.tagline)})`,
            ),
            `${name}: company explanation must be the main headline`,
          )
        }
        assert.ok(
          await evaluate(
            `(() => { const cards=[...document.querySelectorAll('[data-project-id]')], rows=cards.map(e=>e.getBoundingClientRect()); return rows.every((r,i)=>rows.slice(0,i).every(p=>r.top>=p.bottom-1 || r.left>=p.right-1 || r.right<=p.left+1)) && cards.every(c=>!!c.querySelector('h3 a')) })()`,
          ),
          `${name}: cards do not overlap and have real detail destinations`,
        )
        await until('!!document.querySelector(".ecosystem-dashboard")')
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.portfolio-plane').length`,
          ),
          fixture.projects.length >= 2 && fixture.projects.length <= 4
            ? fixture.projects.length
            : 0,
          `${name}: small catalogues have one plane per record`,
        )
        if (fixture.projects.length >= 2 && fixture.projects.length <= 4)
          assert.ok(
            await evaluate(
              `document.querySelector('.portfolio-section .portfolio-heading h2').textContent.includes(${JSON.stringify(fixture.company.name)})`,
            ),
            `${name}: portfolio uses current company identity`,
          )

        if (fixture !== real)
          assert.ok(
            !(await evaluate(
              `document.querySelector('h1').innerText.includes(${JSON.stringify(real.company.name)})`,
            )),
            `${name}: old company in heading`,
          )
        for (const project of fixture.projects)
          await contains(project.name, `${name} home`)
        await checkPage(`${name} home ${width}`)
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.footer-languages a[hreflang]').length`,
          ),
          Object.keys(localeCopy).length,
          'All supported languages in footer',
        )
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.header-language select').length`,
          ),
          1,
          'Header has one language control; theme is a direct toggle',
        )
        assert.equal(
          await evaluate(
            `document.querySelectorAll('select[aria-label="Filter by category"]').length`,
          ),
          fixture.projects.length > 8 ? 1 : 0,
          'Category filter only for large catalogues',
        )
        assert.ok(
          await evaluate(
            `document.querySelector('button.theme-control svg').getBoundingClientRect().width > 0`,
          ),
          'Theme icon is visible',
        )
        assert.ok(
          await evaluate(
            `Math.abs(document.querySelector('.site-shell').getBoundingClientRect().width - document.documentElement.clientWidth) <= 2`,
          ),
          `${name}: full-width shell`,
        )
        if (fixture === real) {
          assert.equal(
            await evaluate(
              `document.querySelector('.popularity-chart')?.dataset.records`,
            ),
            String(download.points.length),
            `${name}: actual daily download records`,
          )
          assert.ok(
            await evaluate(
              `document.querySelector('.timeline-line')?.getAttribute('d').length > 100`,
            ),
          )
          assert.equal(
            await evaluate(
              `Number(document.querySelector('[data-metric="download-total"]').dataset.value)`,
            ),
            totalDownloads,
          )
          assert.equal(
            await evaluate(
              `Number(document.querySelector('[data-metric="weekly-downloads"]').dataset.value)`,
            ),
            download.weekly,
          )
          assert.equal(
            await evaluate(
              `Number(document.querySelector('[data-metric="github-stars"]').dataset.value)`,
            ),
            repository.stars,
          )
          assert.ok(
            await evaluate(
              `parseFloat(getComputedStyle(document.querySelector('[data-metric="github-stars"] > span:first-child')).fontSize) >= 30`,
            ),
            'Headline community statistics must remain large and legible',
          )
          assert.ok(
            await evaluate(
              `document.querySelector('.hero-mark').getBoundingClientRect().bottom <= document.querySelector('main h1').getBoundingClientRect().top && !!document.querySelector('.hero-actions .primary')`,
            ),
            'Original wordmark order and company catalogue action',
          )
        } else {
          assert.ok(
            await evaluate(
              `!!document.querySelector('.metric-rows') && !document.querySelector('.popularity-chart, .project-popularity')`,
            ),
            'Replacement data must not display Soup metrics',
          )
          assert.equal(
            await evaluate(
              `document.querySelector('[data-metric="total"]').textContent`,
            ),
            String(fixture.projects.length),
          )
        }
        await until('!!document.querySelector(".oyu-band")')
        assert.equal(
          await evaluate(`document.querySelectorAll('.oyu-band').length`),
          1,
          `${name}: duplicated ornament bands`,
        )
        if (width < 768) {
          await checkMobileMenu(`${name}-${width}`, fixture.projects.length)
        } else {
          assert.ok(
            await evaluate(
              `(() => {const a=document.querySelector('.products-trigger span').getBoundingClientRect(), b=document.querySelector('.menu-chevron').getBoundingClientRect();return Math.abs((a.top+a.bottom)/2-(b.top+b.bottom)/2)<2})()`,
            ),
            'Chevron must align with label',
          )

          const point = await evaluate(
            `(() => {const r=document.querySelector('.products-trigger').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
          )
          await command('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            x: 1,
            y: height - 1,
            pointerType: 'mouse',
          })
          await command('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            ...point,
            pointerType: 'mouse',
          })
          await until(
            `document.querySelectorAll('.mega-project').length === ${fixture.projects.length}`,
          )
          await checkPage(`${name} menu ${width}`)
          if (fixture === real) await screenshot(`menu-${width}`)
          const tile = await evaluate(
            `(() => {const r=document.querySelector('.mega-project').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
          )
          await command('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            ...tile,
            pointerType: 'mouse',
          })
          await delay(200)
          assert.ok(
            await evaluate(`!!document.querySelector('.mega-menu')`),
            'Menu must stay open between trigger and product tile',
          )
          // A tall menu may fill the viewport. Move to the brand, which is
          // outside both the panel and its trigger at every menu height.
          const brandPoint = await evaluate(
            `(() => {const r=document.querySelector('.header-inner .brand').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
          )
          await command('Input.dispatchMouseEvent', {
            type: 'mouseMoved',
            ...brandPoint,
            pointerType: 'mouse',
          })
          await until(`!document.querySelector('.mega-menu')`)
          await evaluate(
            `document.querySelector('.products-trigger').click(); true`,
          )
          await until(`!!document.querySelector('.mega-menu')`)

          await command('Input.dispatchKeyEvent', {
            type: 'keyDown',
            key: 'Escape',
            code: 'Escape',
            windowsVirtualKeyCode: 27,
          })
          await command('Input.dispatchKeyEvent', {
            type: 'keyUp',
            key: 'Escape',
            code: 'Escape',
            windowsVirtualKeyCode: 27,
          })
          await until(`!document.querySelector('.mega-menu')`)
        }
        if (fixture === real) {
          await evaluate(`document.activeElement?.blur(); true`)
          await screenshot(`home-${width}`)
          await evaluate(
            `document.querySelector('#projects').scrollIntoView(); true`,
          )
          await screenshot(`catalogue-${width}`)
          if (width === 1285) {
            for (const project of fixture.projects) {
              await evaluate(
                `document.querySelector('#projects [role=tab][aria-controls$="-panel-${project.id}"]').click(); document.getElementById('projects').scrollIntoView({block:'start'}); true`,
              )
              await screenshot(`preview-${project.id}-1285`)
            }
          }
          await evaluate(
            `document.querySelector('#ecosystem').scrollIntoView(); true`,
          )
          await screenshot(`metrics-${width}`)
          assert.equal(
            await evaluate(
              `getComputedStyle(document.querySelector('.timeline-line')).strokeDasharray`,
            ),
            'none',
            'Complete graph line, not a partially drawn stroke',
          )
          assert.equal(
            await evaluate(
              `getComputedStyle(document.querySelector('.timeline-series')).clipPath`,
            ),
            'none',
            'Reduced motion: the entire graph is visible',
          )
          assert.equal(
            await evaluate(
              `document.querySelectorAll('#ecosystem select').length`,
            ),
            0,
            'Dashboard has no dropdowns',
          )
          assert.equal(
            await evaluate(
              `document.querySelector('.popularity-chart').dataset.mode`,
            ),
            'cumulative',
          )
          await evaluate(
            `document.querySelector('.timeline-plot').focus(); true`,
          )
          await command('Input.dispatchKeyEvent', {
            type: 'keyDown',
            key: 'End',
            code: 'End',
            windowsVirtualKeyCode: 35,
          })
          await command('Input.dispatchKeyEvent', {
            type: 'keyUp',
            key: 'End',
            code: 'End',
            windowsVirtualKeyCode: 35,
          })
          await until(
            `document.querySelector('.timeline-reading time')?.dateTime === ${JSON.stringify(download.points.at(-1).date)}`,
          )
          await evaluate(
            `document.querySelector('footer').scrollIntoView(); true`,
          )
          await screenshot(`footer-${width}`)
        }
        for (const project of fixture.projects) {
          const hash = `#/projects/${project.id}`
          await evaluate(`location.hash = ${JSON.stringify(hash)}; true`)
          await until(
            `document.querySelector('.detail-hero h1')?.textContent.includes(${JSON.stringify(project.name)})`,
          )
          if (fixture === real && project.id === 'layer-streaming')
            await until(
              `!!document.querySelector('.product-hero-stage .product-snapshot[data-kind="layers"]')`,
            )
          else if (fixture === real && project.id === 'soup-cli')
            await until(`!!document.querySelector('.cli-chat-terminal')`)
          else if (fixture === real)
            await until(`!!document.querySelector('.product-snapshot')`)
          else
            assert.equal(
              await evaluate(
                `document.querySelectorAll('.product-hero-stage').length`,
              ),
              0,
              'No invented illustration for unrelated catalogue data',
            )
          await evaluate('document.fonts.ready.then(() => true)')
          await checkPage(`${name} ${project.id} ${width}`)
          assert.equal(
            await evaluate(
              `document.querySelectorAll('.product-demo, .feature-illustration, .feature-pattern').length`,
            ),
            0,
            'No redundant or decorative feature panels',
          )
          await until('!!document.querySelector(".oyu-band")')
          assert.equal(
            await evaluate(`document.querySelectorAll('.oyu-band').length`),
            1,
            'Product page must only have one ornament band',
          )
          for (const field of [
            'id',
            'name',
            'tagline',
            'summary',
            'description',
            'audience',
            'status_note',
            'category',
            'license',
            'install',
            'updated',
          ])
            await contains(project[field], project.id)
          for (const tag of project.tags ?? []) await contains(tag, project.id)
          for (const highlight of project.highlights ?? []) {
            await contains(highlight.value, project.id)
            await contains(highlight.label, project.id)
          }
          for (const feature of project.features ?? []) {
            await contains(feature.title, project.id)
            await contains(feature.text, project.id)
          }
          if (project.image) await contains(project.image, project.id)
          if (project.parent) await contains(project.parent, project.id)
          for (const link of project.links ?? [])
            await contains(link.label || link.kind || link.url, project.id)
          const expectedStatus =
            {
              released: 'Released',
              beta: 'Beta',
              in_development: 'In development',
              archived: 'Archived',
            }[project.status] ?? project.status
          await contains(expectedStatus, project.id)
          if (fixture === real) {
            assert.equal(
              await evaluate(
                `document.querySelectorAll('.project-content-grid').length`,
              ),
              1,
              'One unified project overview',
            )
            assert.equal(
              await evaluate(
                `document.querySelectorAll('.project-overview-studio, .product-resources, .product-facts, .detail-rich-grid, .product-split, .product-metrics, .detail-pixel-tile, .detail-memory-flow').length`,
              ),
              0,
              'No decorative 3D tiles or duplicate memory diagrams',
            )
            assert.equal(
              await evaluate(
                `document.querySelectorAll('.project-content-capabilities > .project-capability').length`,
              ),
              3,
              'Known projects use the shared three-cell layout',
            )
            assert.ok(
              await evaluate(
                `Array.from(document.querySelectorAll('.project-content-grid button[aria-controls^="feature-"]')).every(button => !!document.getElementById(button.getAttribute('aria-controls')))`,
              ),
              'Grid actions resolve to actual feature sections',
            )
            const expectedActions =
              project.id === 'soup-cli'
                ? 4
                : project.id === 'layer-streaming'
                  ? 0
                  : 3
            assert.equal(
              await evaluate(
                `document.querySelectorAll('.project-content-grid button[aria-controls^="feature-"]').length`,
              ),
              expectedActions,
            )
            assert.equal(
              await evaluate(
                `document.querySelectorAll('.project-inline-links').length`,
              ),
              project.links.length <= 2 && !project.install ? 1 : 0,
            )
            assert.equal(
              await evaluate(
                `document.querySelector('.project-content-grid').getAnimations({subtree:true}).length`,
              ),
              0,
              'Reduced motion: the grid is fully static',
            )
            if (expectedActions && width === 1440) {
              const target = await evaluate(
                `(()=>{const button=document.querySelector('.project-content-grid button[aria-controls^="feature-"]');const target=button.getAttribute('aria-controls');button.click();return target})()`,
              )
              await until(
                `document.activeElement?.closest('.product-feature')?.id === ${JSON.stringify(target)}`,
              )
            }

            if (project.id === 'layer-streaming') {
              await checkProductSnapshot(project, width)
              if (width <= 820)
                assert.ok(
                  await evaluate(
                    `document.querySelector('.product-snapshot[data-kind="layers"]').getBoundingClientRect().bottom < document.querySelector('.project-memory-copy').getBoundingClientRect().top`,
                  ),
                )
            } else {
              assert.equal(
                await evaluate(
                  `document.querySelectorAll('.product-snapshot[data-kind="layers"], .memory-placeholder').length`,
                ),
                0,
                'Decorative model has been removed without an empty placeholder',
              )
            }
            if (width === 1440 || width === 360) {
              await evaluate(
                `document.querySelector('.project-content-grid').scrollIntoView({block:'start',behavior:'instant'});true`,
              )
              await screenshot(`overview-${project.id}-${width}`)
              await evaluate(
                `window.scrollTo({top:0,left:0,behavior:'instant'});true`,
              )
            }
            const expandedSite = parseSite(real)
            const parsedProject = expandedSite.projects.find(
              (p) => p.id === project.id,
            )
            const sections = projectFeatureSections(parsedProject)
            const docScope = accessibleDocs(
              expandedSite.projects,
              expandedSite.company.links,
              expandedSite.showcase?.archive,
            )
            assert.equal(
              await evaluate(
                `document.querySelectorAll('.feature-proof').length`,
              ),
              sections.length,
              'Every supplied feature has relevant supporting content',
            )
            const fallbackSource = ['docs', 'github', 'site']
              .map(
                (kind) =>
                  parsedProject.links.find((link) => link.kind === kind)?.url,
              )
              .find(Boolean)
            const expectedContext = sections.map(({ title }) => {
              const proof = featureEvidence(parsedProject, title)
              if (!proof) return null
              const href = localDocumentationHref(
                proof.source ?? fallbackSource ?? '',
                docScope,
              )
              return proof.detail || proof.items.length || href
                ? {
                    detail: proof.detail ?? null,
                    items: proof.items,
                    href: href ?? null,
                  }
                : null
            })
            assert.deepEqual(
              await evaluate(
                `[...document.querySelectorAll('.product-feature')].map(feature => {
                  const context = feature.querySelector('.feature-context');
                  return context && {
                    detail: context.querySelector('p')?.textContent ?? null,
                    items: [...context.querySelectorAll('li')].map(item => item.textContent),
                    href: context.querySelector('a')?.getAttribute('href') ?? null
                  }
                })`,
              ),
              expectedContext,
              `${project.id}: supplied feature explanations and local documentation`,
            )
            if (width === 1285 || width === 360) {
              let checkedExamples = 0
              for (const [index, feature] of sections.entries()) {
                await selectFeature(index)
                const expected = featureEvidence(
                  parsedProject,
                  feature.title,
                ).examples
                const count = await evaluate(
                  `Number(document.querySelector('#feature-${index} .feature-proof').dataset.exampleCount)`,
                )
                assert.equal(
                  count,
                  expected.length,
                  `${feature.title}: complete example set`,
                )
                for (const [exampleIndex, example] of expected.entries()) {
                  if (count > 1) {
                    const selector = `#feature-${index} .feature-demo-tabs button:nth-child(${exampleIndex + 1})`
                    await evaluate(
                      `document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});true`,
                    )
                    await delay(60)
                    const point = await evaluate(
                      `(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);return {x,y,hit:e.contains(document.elementFromPoint(x,y)),top:r.top,bottom:r.bottom}})()`,
                    )
                    assert.ok(
                      point.hit,
                      `${project.id}: ${feature.title} / ${example.name} reachable by pointer ${JSON.stringify(point)}`,
                    )
                    await command('Input.dispatchMouseEvent', {
                      type: 'mousePressed',
                      x: point.x,
                      y: point.y,
                      button: 'left',
                      clickCount: 1,
                    })
                    await command('Input.dispatchMouseEvent', {
                      type: 'mouseReleased',
                      x: point.x,
                      y: point.y,
                      button: 'left',
                      clickCount: 1,
                    })
                  }
                  await until(
                    `document.querySelector('#feature-${index} .feature-proof').dataset.example===${JSON.stringify(String(exampleIndex))}`,
                  )
                  assert.equal(
                    await evaluate(
                      `document.querySelector('#feature-${index} .feature-demo-title span').textContent`,
                    ),
                    example.title,
                    `${feature.title}: exact example title`,
                  )
                  if (example.code)
                    assert.equal(
                      await evaluate(
                        `document.querySelector('#feature-${index} .feature-demo-code code').textContent`,
                      ),
                      example.code,
                    )
                  if (example.rows)
                    assert.equal(
                      await evaluate(
                        `document.querySelectorAll('#feature-${index} .feature-demo-rows > div').length`,
                      ),
                      example.rows.length,
                    )
                  assert.equal(
                    await evaluate(
                      `document.querySelectorAll('#feature-${index} .feature-demo-note').length`,
                    ),
                    0,
                  )
                  checkedExamples++
                }
                if (count > 1) {
                  await evaluate(
                    `document.querySelector('#feature-${index} .feature-demo-tabs button:first-child').click();true`,
                  )
                  await until(
                    `document.querySelector('#feature-${index} .feature-proof').dataset.example==='0'`,
                  )
                }
                if (width === 1285) {
                  await evaluate(
                    `document.getElementById('feature-${index}').scrollIntoView({block:'start'}); true`,
                  )
                  await screenshot(`${project.id}-feature-${index + 1}-1285`)
                }
              }
              console.log(
                `${project.id} ${width}px: ${checkedExamples} example states verified`,
              )
              await selectFeature(0)
              await evaluate(
                `window.scrollTo({top:0,left:0,behavior:'instant'}); true`,
              )
            }
            if (project.id === 'soup-cli') {
              await checkCliCommandPicker()
              assert.equal(
                await evaluate(
                  `document.querySelectorAll('.hero-lab-controls').length`,
                ),
                0,
              )
            } else if (project.id !== 'layer-streaming') {
              await checkProductSnapshot(project, width)
              if (project.id === 'soup-wall') {
                const markWidth = await evaluate(
                  `document.querySelector('.project-asset-fact img').getBoundingClientRect().width`,
                )
                assert.ok(markWidth <= 64, 'Supplied mark remains compact')
              }
            }
            if (sections.length >= 2) {
              assert.equal(
                await evaluate(
                  `[...document.querySelectorAll('.feature-tabbed .product-feature')].filter(el=>!el.hidden && el.getBoundingClientRect().height>0).length`,
                ),
                sections.length,
                'All feature panels remain in the document flow',
              )
              await selectFeature(0)
              await evaluate(
                `document.getElementById('feature-1').scrollIntoView({block:'start',behavior:'instant'});true`,
              )
              await until(
                `document.getElementById('feature-tab-1').getAttribute('aria-current') === 'location'`,
              )
              assert.ok(
                await evaluate(
                  `Math.abs(document.querySelector('.feature-tabs').getBoundingClientRect().top-document.querySelector('.site-header').getBoundingClientRect().bottom)<3`,
                ),
                'Horizontal feature navigation remains sticky while scrolling',
              )
              await selectFeature(0)
              if (width === 1285) {
                await evaluate(
                  `document.getElementById('feature-tab-0').focus({preventScroll:true}); true`,
                )
                await command('Input.dispatchKeyEvent', {
                  type: 'keyDown',
                  key: 'ArrowRight',
                  code: 'ArrowRight',
                  windowsVirtualKeyCode: 39,
                })
                await command('Input.dispatchKeyEvent', {
                  type: 'keyUp',
                  key: 'ArrowRight',
                  code: 'ArrowRight',
                  windowsVirtualKeyCode: 39,
                })
                await until(
                  `document.getElementById('feature-tab-1').getAttribute('aria-current') === 'location' && document.activeElement.id === 'feature-tab-1'`,
                )
                await selectFeature(0)
              }
              await checkPage(`${project.id} feature navigation ${width}`)
              await evaluate(
                `window.scrollTo({top:0,left:0,behavior:'instant'}); true`,
              )
            }
          }
          if (fixture === real && width === 1440)
            await screenshot(`product-${project.id}`)
          if (fixture === real && project === fixture.projects[0]) {
            await screenshot(`project-${width}`)
            await evaluate(
              `document.querySelector('.product-features').scrollIntoView(); true`,
            )
            await screenshot(`features-${width}`)
          }
        }
        await evaluate(`location.hash = '#/about'; true`)
        await until(`!!document.querySelector('.company-page h1')`)
        await contains(fixture.company.name, name + ' company page')
        const description =
          fixture.showcase?.about?.description ?? fixture.company.about
        if (description)
          await contains(description, name + ' company description')
        await checkPage(`${name} about ${width}`)
        assert.equal(
          await evaluate(
            `document.querySelectorAll('.company-hero-mark').length`,
          ),
          0,
          'No redundant company mark',
        )
        if (fixture === real) {
          await until(
            `!!document.querySelector('.about-emblem') && !!document.querySelector('.company-team')`,
          )
          assert.equal(
            await evaluate(
              `document.querySelectorAll('.company-community .community-platform-icon').length`,
            ),
            real.company.links.length,
          )
          assert.equal(
            await evaluate(
              `new Set([...document.querySelectorAll('.company-community .community-platform-icon path')].map(p=>p.getAttribute('d'))).size`,
            ),
            6,
          )
          if (width === 1440 || width === 360) {
            await evaluate(
              `document.querySelector('.company-contact').scrollIntoView({block:'start',behavior:'instant'});true`,
            )
            await screenshot(`community-icons-${width}`)
            await evaluate(
              `window.scrollTo({top:0,left:0,behavior:'instant'});true`,
            )
          }
          await screenshot(`about-${width}`)
          await checkAboutSections(`real-${width}`)
        }
        if (width === 1440 || width === 360) {
          await evaluate(
            `document.querySelector('.site-header nav a[href="#/docs"]').click(); true`,
          )
          await until(`!!document.querySelector('.documentation-center')`)
          assert.equal(
            await evaluate(`document.querySelectorAll('.docs-project').length`),
            fixture.projects.length,
          )
          await checkPage(`${name} documentation ${width}`)
          if (fixture === real) {
            assert.equal(
              await evaluate(
                `document.querySelectorAll('.docs-library-list .docs-library-group > a').length`,
              ),
              real.showcase.archive.slugs.length + 1,
            )
            await screenshot(`docs-hub-${width}`)
            await evaluate(
              `(()=>{const input=document.querySelector('.docs-search input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'layer streaming');input.dispatchEvent(new Event('input',{bubbles:true}));return true})()`,
            )
            await until(
              `document.querySelectorAll('.docs-library-list .docs-library-group > a').length < ${real.showcase.archive.slugs.length + 1} && !!document.querySelector('.docs-library-list a[href="#/docs/layer-streaming"]')`,
            )
            await evaluate(
              `document.querySelector('.docs-library-list a[href="#/docs/layer-streaming"]').click(); true`,
            )
            await until(`!!document.querySelector('.docs-article h1')`)
            await contains(
              'Read this first if you already trained with streaming',
              'local article',
            )
            await checkPage(`Layer streaming documentation ${width}`)
            await screenshot(`docs-article-${width}`)
            if (width === 360) {
              await evaluate(
                `document.querySelector('.docs-mobile-bar button').click();true`,
              )
              await until(
                `!!document.querySelector('.docs-reader-sidebar.is-open')`,
              )
              await checkPage('Mobile documentation navigation')
              await evaluate(
                `document.querySelector('.docs-mobile-bar button').click();true`,
              )
              await evaluate(
                `document.querySelector('.docs-inline-toc summary').click();true`,
              )
            }
            const anchor =
              '#/docs/layer-streaming#read-this-first-if-you-already-trained-with-streaming'
            await evaluate(
              `document.querySelector(${JSON.stringify((width === 360 ? '.docs-inline-toc' : '.docs-reader-toc') + ' a[href="' + anchor + '"]')}).click();true`,
            )
            await until(
              `location.hash === ${JSON.stringify(anchor)} && document.activeElement?.id === 'read-this-first-if-you-already-trained-with-streaming' && document.activeElement.getBoundingClientRect().top >= document.querySelector('.site-header').getBoundingClientRect().bottom - 1 && document.activeElement.getBoundingClientRect().top < 250`,
            )
            await checkPage('Documentation anchor')
            await evaluate(`location.hash = '#/docs/not-a-guide'; true`)
            await until(
              `document.querySelector('.docs-empty h1')?.innerText === 'Documentation unavailable'`,
            )
          } else {
            assert.equal(
              await evaluate(
                `document.querySelectorAll('.docs-library-list .docs-library-group > a').length`,
              ),
              0,
            )
          }
        }

        console.log(
          `${name} · ${width}×${height} · home, mega menu, metrics, about and ${fixture.projects.length} project routes passed`,
        )
      }
    }
    data = real
    await rect(1440, 900)
    await command('Page.navigate', { url: 'about:blank' })
    await open('#/projects/soup-cli')
    await contains(real.projects[0].name, 'direct route')
    await checkPage('direct route')
    await command('Browser.grantPermissions', {
      origin: new URL(base).origin,
      permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
    })
    await command('Page.bringToFront')
    const point = await evaluate(
      `(() => { const button = document.querySelector('.command-bar button'); button.scrollIntoView({block:'center'}); const r=button.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`,
    )
    await command('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      button: 'left',
      clickCount: 1,
      ...point,
    })
    await command('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      button: 'left',
      clickCount: 1,
      ...point,
    })
    await until(`!!document.querySelector('.copy-feedback')?.textContent`)
    assert.equal(
      await evaluate(`document.querySelector('.copy-feedback').textContent`),
      localeCopy.en.copied,
    )
    assert.equal(
      await evaluate('navigator.clipboard.readText()'),
      real.projects[0].install,
    )
    await evaluate(`document.querySelector('.back-link').focus(); true`)
    await command('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Tab',
      code: 'Tab',
      windowsVirtualKeyCode: 9,
    })
    await command('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Tab',
      code: 'Tab',
      windowsVirtualKeyCode: 9,
    })
    assert.ok(
      await evaluate(
        `document.activeElement.matches('a, button, input, select') && getComputedStyle(document.activeElement).outlineStyle !== 'none'`,
      ),
      'Keyboard focus is visible',
    )
    await evaluate(`location.hash = '#/projects'; true`)
    await until(
      `document.querySelectorAll('#projects .portfolio-tabs [role=tab]').length === ${real.projects.length}`,
    )
    await checkPage('Unfiltered project catalogue')
    assert.equal(
      await evaluate(
        `document.querySelectorAll('#projects .portfolio-tabs [role=tab]').length`,
      ),
      real.projects.length,
    )
    await evaluate(
      `document.querySelector('button.theme-control').click(); true`,
    )
    await until(`document.documentElement.dataset.theme === 'light'`)
    await evaluate(`window.scrollTo(0,0); true`)
    await screenshot('home-light')
    await evaluate(
      `document.querySelector('button.theme-control').click(); true`,
    )
    await until(`document.documentElement.dataset.theme === 'dark'`)
    await evaluate(
      `document.querySelector('.footer-languages a[hreflang="ar"]').click(); true`,
    )
    await until(
      `document.documentElement.lang === 'ar' && document.querySelector('main h1').textContent === ${JSON.stringify(real.company.tagline)}`,
    )
    await checkPage('Arabic locale')
    await open('#/docs')
    await until(`!!document.querySelector('.docs-overview-search input')`)
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('.docs-overview-search input')).direction`,
      ),
      'rtl',
      'Arabic documentation search starts in the interface direction',
    )
    await open('#/')
    await until(
      `!!document.querySelector('.footer-languages a[hreflang="kk"]')`,
    )
    await evaluate(
      `document.querySelector('.footer-languages a[hreflang="kk"]').click(); true`,
    )
    await until(
      `document.documentElement.lang === 'kk' && document.querySelector('main h1').textContent === ${JSON.stringify(real.company.tagline)}`,
    )
    await command('Page.reload')
    await until(
      `document.documentElement.lang === 'kk' && document.querySelector('main h1')?.textContent === ${JSON.stringify(real.company.tagline)}`,
    )
    // The restored language navigation is more than a list: every language must
    // select its original copy, mark its link, and stay inside the mobile viewport.
    await rect(360, 800)
    for (const code of Object.keys(localeCopy)) {
      await evaluate(
        `document.querySelector('.footer-languages a[hreflang="${code}"]').click(); true`,
      )
      await until(
        `document.documentElement.lang === ${JSON.stringify(code)} && document.querySelector('main h1')?.textContent === ${JSON.stringify(real.company.tagline)}`,
      )
      assert.equal(
        await evaluate(
          `document.querySelector('.footer-languages a[aria-current]').hreflang`,
        ),
        code,
      )
      await evaluate('document.fonts.ready.then(() => true)')
      await checkPage(`Language ${code}, mobile`)
    }
    await evaluate(
      `document.querySelector('.footer-languages').scrollIntoView(); true`,
    )
    await screenshot('languages-360')
    console.log(
      'All four interface languages preserve supplied content and fit a 360 px viewport',
    )
    await rect(1440, 900)
    await evaluate(
      `document.querySelector('.footer-languages a[hreflang="en"]').click(); true`,
    )
    await until(
      `document.documentElement.lang === 'en' && document.querySelector('main h1').textContent === ${JSON.stringify(real.company.tagline)}`,
    )
    await evaluate(`location.hash = '#/projects/missing'; true`)
    await until(
      `document.querySelector('main h1')?.textContent === 'Project not found'`,
    )
    await command('Emulation.setEmulatedMedia', {
      features: [
        { name: 'prefers-color-scheme', value: 'dark' },
        { name: 'prefers-reduced-motion', value: 'no-preference' },
      ],
    })
    await command('Page.navigate', { url: 'about:blank' })
    initialRequests = new Map()
    await command('Page.navigate', { url: base })
    await until(
      `!!document.querySelector('main h1') && !!document.querySelector('.soup-hero-field canvas')`,
    )
    assert.ok(
      await evaluate(
        `!document.querySelector('.intro-screen') && document.querySelector('main h1').getBoundingClientRect().height>0`,
      ),
      'The greeting never blocks company content',
    )
    assert.ok(
      await evaluate(
        `[...document.querySelectorAll('.intro-greeting span')].filter(el=>Number(getComputedStyle(el).opacity)>.5).length <= 1`,
      ),
      'Only one greeting may be visible at a time',
    )
    await screenshot('preloader')
    await until(
      `!document.querySelector('.intro-greeting-field') && !!document.querySelector('.soup-hero-field canvas')`,
    )
    await delay(850)
    await evaluate('document.fonts.ready.then(() => true)')
    checkTransfer('Home, normal motion')
    await screenshot('hero-motion')
    await checkPage('normal motion home')
    assert.equal(
      await evaluate(
        `document.querySelector('.timeline-plot').dataset.chartReveal`,
      ),
      'pending',
      'Graph waits below the fold',
    )
    const hiddenClip = await evaluate(
      `getComputedStyle(document.querySelector('.timeline-series')).clipPath`,
    )
    assert.ok(
      hiddenClip.includes('100%'),
      'Graph is clipped before entering the viewport',
    )
    await evaluate(
      `document.querySelector('.timeline-plot').scrollIntoView({block:'center',behavior:'instant'}); true`,
    )
    await until(
      `document.querySelector('.timeline-plot').dataset.chartReveal === 'running' && document.querySelector('.timeline-series').getAnimations().length > 0`,
    )
    await evaluate(
      `(()=>{const a=document.querySelector('.timeline-series').getAnimations()[0];a.pause();a.currentTime=230;return true})()`,
    )
    const midClip = await evaluate(
      `getComputedStyle(document.querySelector('.timeline-series')).clipPath`,
    )
    assert.ok(
      midClip !== hiddenClip && midClip !== 'none',
      'Animated clip advances with the full line and area',
    )
    await screenshot('chart-reveal-mid')
    await evaluate(
      `document.querySelector('.timeline-series').getAnimations()[0].play(); true`,
    )
    await until(
      `document.querySelector('.timeline-plot').dataset.chartReveal === 'done'`,
    )
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('.timeline-series')).clipPath`,
      ),
      'none',
    )
    await evaluate(`window.scrollTo({top:0,behavior:'instant'}); true`)
    await evaluate(
      `document.querySelector('#ecosystem').scrollIntoView({behavior:'instant'});true`,
    )
    assert.equal(
      await evaluate(
        `document.querySelector('.timeline-plot').dataset.chartReveal`,
      ),
      'done',
      'Graph does not replay on scrolling back',
    )
    await evaluate(
      `document.querySelector('#ecosystem').scrollIntoView(); true`,
    )
    await until(
      `document.querySelector('[data-metric="download-total"] > span:first-child').textContent.replace(/[^0-9]/g, '') === '${totalDownloads}'`,
    )
    await rect(1285, 906)
    await evaluate(
      `document.querySelector('#ecosystem').scrollIntoView(); window.scrollTo(10000,scrollY); true`,
    )
    await checkPage('normal motion chart after resizing')
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('.timeline-line')).strokeDasharray`,
      ),
      'none',
    )
    await screenshot('metrics-normal-1285')
    await evaluate(
      `document.querySelector('.portfolio-tabs button:nth-child(2)').click(); true`,
    )
    await until(
      `document.querySelector('.portfolio-tabs button:nth-child(2)').getAttribute('aria-selected') === 'true'`,
    )
    await evaluate(`location.hash='#/projects/soup-cli';true`)
    await until(
      `!!document.querySelector('.product-page .feature-copy[data-soup-reveal="pending"]')`,
    )
    await evaluate(
      `document.querySelector('.project-flow').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await until(
      `document.querySelector('.project-flow').dataset.gridEntered === 'true'`,
    )
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('.project-flow-symbol')).animationName`,
      ),
      'project-flow-pulse',
    )
    const firstFeature = await evaluate(
      `document.querySelector('.product-page .feature-copy[data-soup-reveal="pending"]').closest('.product-feature').id`,
    )
    await evaluate(
      `document.getElementById('${firstFeature}').querySelector('.feature-copy').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await until(
      `document.getElementById('${firstFeature}').querySelector('.feature-copy').dataset.soupReveal === 'running'`,
    )
    await screenshot('project-text-reveal')
    await until(
      `document.getElementById('${firstFeature}').querySelector('.feature-copy').dataset.soupReveal === 'done'`,
    )
    await evaluate(`location.hash='#/projects/layer-streaming';true`)
    await checkProductSnapshot(
      real.projects.find((p) => p.id === 'layer-streaming'),
      1285,
    )
    await screenshot('memory-snapshot-normal')
    await rect(900, 950)
    await evaluate(
      `if(document.documentElement.dataset.theme!=='light')document.querySelector('button.theme-control').click();true`,
    )
    await until(`document.documentElement.dataset.theme === 'light'`)
    await until(
      `!document.documentElement.hasAttribute('data-soup-theme-transition')`,
    )
    await evaluate(
      `document.querySelector('.product-snapshot').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await delay(500)
    await screenshot('memory-snapshot-light')
    await checkPage('Light theme static memory example')
    await evaluate(
      `document.querySelector('button.theme-control').click();true`,
    )
    await until(`document.documentElement.dataset.theme === 'dark'`)
    await rect(1285, 906)
    await evaluate(`location.hash='#/about';true`)
    await until(
      `!!document.querySelector('.about-emblem') && !!document.querySelector('.company-team')`,
    )
    await delay(1200)
    await screenshot('about-motion-desktop')
    const initialEmblemTransform = await evaluate(
      `getComputedStyle(document.querySelector('.about-emblem-logo')).transform`,
    )
    await evaluate(`window.scrollTo({top:400,behavior:'instant'});true`)
    await until(
      `getComputedStyle(document.querySelector('.about-emblem-logo')).transform !== ${JSON.stringify(initialEmblemTransform)}`,
    )
    await evaluate(`document.querySelector('.about-team-cta').click();true`)
    await until(`document.activeElement.id === 'team-title'`)
    await screenshot('about-team-selected')
    await checkAboutSections('motion-desktop')
    await rect(360, 800)
    await checkAboutSections('motion-mobile')
    await evaluate(`location.hash='#/';true`)
    await until(
      `document.querySelector('.timeline-plot')?.dataset.chartReveal === 'pending'`,
    )
    await evaluate(
      `document.querySelector('.timeline-plot').scrollIntoView({block:'center',behavior:'instant'});true`,
    )
    await until(
      `document.querySelector('.timeline-plot').dataset.chartReveal === 'running'`,
    )
    await evaluate(
      `document.querySelector('.timeline-plot').focus({preventScroll:true});true`,
    )
    await until(
      `document.querySelector('.timeline-plot').dataset.chartReveal === 'done'`,
    )
    assert.equal(
      await evaluate(
        `getComputedStyle(document.querySelector('.timeline-series')).clipPath`,
      ),
      'none',
      'Chart interaction interrupts the reveal immediately',
    )
    await checkPage('Mobile chart reveal and interruption')
    console.log(
      'Chart draw, one-time scroll reveal, project mask entrance, About sections and mobile interruption: passed',
    )
  }
  assert.deepEqual(errors, [], 'Uncaught browser exceptions')
  assert.deepEqual(remote, [], 'Requests outside the local server')
  assert.deepEqual(
    failures.filter((url) => {
      const path = new URL(url).pathname
      return (
        !(failFooter && footerPreviewAsset.test(path)) &&
        !(failNavigation && navigationAsset.test(path))
      )
    }),
    [],
    'Failed requests',
  )
  console.log(
    holdStory ||
      process.argv.includes('--local-navigation-only') ||
      process.argv.includes('--overnight-regression-only') ||
      process.argv.includes('--mobile-polish-only') ||
      process.argv.includes('--mobile-audit-only') ||
      process.argv.includes('--mobile-menu-only') ||
      process.argv.includes('--cli-journey-only') ||
      process.argv.includes('--platform-only') ||
      process.argv.includes('--workflow-motion-only') ||
      process.argv.includes('--portfolio-only') ||
      process.argv.includes('--portfolio-motion-only') ||
      process.argv.includes('--home-story-only') ||
      process.argv.includes('--particle-surfaces-only') ||
      process.argv.includes('--about-wave-only') ||
      process.argv.includes('--about-drag-only') ||
      process.argv.includes('--about-only') ||
      process.argv.includes('--frame-only') ||
      process.argv.includes('--project-visual-only') ||
      process.argv.includes('--wall-motion-only') ||
      process.argv.includes('--zero-studio-only') ||
      process.argv.includes('--memory-board-motion-only') ||
      process.argv.includes('--footer-only')
      ? 'Local-only requests and browser errors: passed'
      : 'Direct and missing routes, clipboard, keyboard focus, project navigation, documentation search, theme, local-only requests, and browser errors: passed',
  )
} finally {
  releaseStory()
  socket?.close()
  chrome.kill()
  server.close()
  await delay(500)
  await rm(profile, { recursive: true, force: true }).catch(() => {})
}

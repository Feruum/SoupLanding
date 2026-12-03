/** Functional offline QA using installed Firefox (BiDi) and WebKitGTK (WebDriver).
 * No package installs or remote navigation. WebKitGTK is not iOS Safari. */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const engine = process.argv[2] ?? 'firefox'
assert.ok(['firefox', 'webkit'].includes(engine), 'Use firefox or webkit')
const root = resolve(process.argv[3] ?? 'dist/client')
const screenshots = process.env.CROSS_BROWSER_SCREENSHOTS
if (screenshots) await mkdir(screenshots, { recursive: true })
const original = JSON.parse(await readFile(join(root, 'site.json'), 'utf8'))
const strict = (await readFile(join(root, 'index.html'), 'utf8')).includes(
  'data-catalogue-mode="strict"',
)
const localeCopy = JSON.parse(
  await readFile(
    new URL('../contest/src/locale-copy.json', import.meta.url),
    'utf8',
  ),
)
const presentation = JSON.parse(
  await readFile(
    new URL('../contest/src/presentation-translations.json', import.meta.url),
    'utf8',
  ),
)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
}
const site = original
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://127.0.0.1').pathname
    const file = resolve(root, '.' + (path === '/' ? '/index.html' : path))
    assert.ok(file.startsWith(root + '/'))
    const body =
      path === '/site.json'
        ? Buffer.from(JSON.stringify(site))
        : await readFile(file)
    res.writeHead(200, {
      'content-type': types[extname(file)] ?? 'application/octet-stream',
      'content-length': body.length,
      'cache-control': 'no-store',
    })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
})
await new Promise((res, rej) => {
  server.once('error', rej)
  server.listen(0, '127.0.0.1', res)
})
const base = `http://127.0.0.1:${server.address().port}/`
let browser,
  profile,
  socket,
  closeSession = async () => {}
let adapter,
  exceptions = [],
  remote = []
const poll = async (fn, label, tries = 150) => {
  for (let n = 0; n < tries; n++) {
    const value = await fn()
    if (value) return value
    await delay(70)
  }
  throw Error('Timed out: ' + label)
}
async function firefox() {
  profile = await mkdtemp(join(tmpdir(), 'soup-firefox-'))
  await writeFile(
    join(profile, 'user.js'),
    'user_pref("ui.prefersReducedMotion", 0);\nuser_pref("browser.shell.checkDefaultBrowser", false);\n',
  )
  browser = spawn(
    'firefox',
    [
      ...(process.argv.includes('--headed') ? [] : ['--headless']),
      '--no-remote',
      '--profile',
      profile,
      '--remote-debugging-port=0',
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let log = ''
  browser.stdout.on('data', (x) => (log += x))
  browser.stderr.on('data', (x) => (log += x))
  const address = await poll(() => {
    if (browser.exitCode !== null) throw Error(log)
    return log.match(/WebDriver BiDi listening on (ws:\/\/[^\s]+)/)?.[1]
  }, 'Firefox BiDi address')
  socket = new WebSocket(address + '/session')
  await new Promise((res, rej) => {
    socket.onopen = res
    socket.onerror = rej
  })
  let id = 0
  const pending = new Map()
  socket.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id)
      pending.delete(m.id)
      if (m.type === 'error') rej(Error(JSON.stringify(m)))
      else res(m.result)
    }
    if (
      m.type === 'event' &&
      m.method === 'log.entryAdded' &&
      m.params.level === 'error' &&
      m.params.type === 'javascript'
    )
      exceptions.push(m.params.text)
    if (m.type === 'event' && m.method === 'network.beforeRequestSent') {
      const url = m.params.request.url
      if (/^https?:/.test(url) && !url.startsWith(base)) remote.push(url)
    }
  }
  const call = (method, params = {}) =>
    new Promise((res, rej) => {
      const num = ++id
      pending.set(num, { res, rej })
      socket.send(JSON.stringify({ id: num, method, params }))
    })
  const session = await call('session.new', {
    capabilities: { alwaysMatch: { acceptInsecureCerts: false } },
  })
  console.log('Firefox', session.capabilities.browserVersion)
  const { contexts } = await call('browsingContext.getTree')
  const context = contexts[0].context
  await call('browsingContext.activate', { context })
  await call('session.subscribe', {
    events: ['log.entryAdded', 'network.beforeRequestSent'],
    contexts: [context],
  })
  closeSession = () => call('session.end')
  return {
    nav: (url) =>
      call('browsingContext.navigate', { context, url, wait: 'complete' }),
    size: (width, height) =>
      call('browsingContext.setViewport', {
        context,
        viewport: { width, height },
        devicePixelRatio: 1,
      }),
    async eval(expr) {
      const result = await call('script.evaluate', {
        expression: `JSON.stringify((${expr}))`,
        target: { context },
        awaitPromise: true,
        resultOwnership: 'none',
      })
      if (result.type !== 'success') throw Error(JSON.stringify(result))
      return result.result.type === 'string'
        ? JSON.parse(result.result.value)
        : undefined
    },
    actions: (actions) => call('input.performActions', { context, actions }),
    async screenshot() {
      return (await call('browsingContext.captureScreenshot', { context })).data
    },
  }
}
async function webkit() {
  // Let the OS choose an unused loopback port, then launch the driver there.
  const reserve = createServer()
  await new Promise((res) => reserve.listen(0, '127.0.0.1', res))
  const port = reserve.address().port
  await new Promise((res) => reserve.close(res))
  browser = spawn('WebKitWebDriver', [`--port=${port}`], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let log = ''
  browser.stdout.on('data', (x) => (log += x))
  browser.stderr.on('data', (x) => (log += x))
  const url = `http://127.0.0.1:${port}`
  async function call(
    path,
    body,
    method = body === undefined ? 'GET' : 'POST',
  ) {
    const r = await fetch(url + path, {
      method,
      signal: AbortSignal.timeout(30000),
      headers: { 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    const data = await r.json()
    if (!r.ok) throw Error(JSON.stringify(data))
    return data.value
  }
  await poll(async () => {
    if (browser.exitCode !== null) throw Error(log)
    try {
      return await call('/status')
    } catch {
      return false
    }
  }, 'WebKit driver status')
  const session = await call('/session', { capabilities: { alwaysMatch: {} } })
  const sid = '/session/' + session.sessionId
  console.log('WebKitGTK', session.capabilities.browserVersion)
  closeSession = () => call(sid, undefined, 'DELETE')
  return {
    nav: (url) => call(sid + '/url', { url }),
    size: (width, height) =>
      call(sid + '/window/rect', { x: 5, y: 5, width, height: height + 76 }),
    async eval(expr) {
      return call(sid + '/execute/sync', {
        script: `return (${expr});`,
        args: [],
      })
    },
    actions: (actions) => call(sid + '/actions', { actions }),
    screenshot: () => call(sid + '/screenshot'),
  }
}
const quote = JSON.stringify
const E = (expr) => adapter.eval(expr)
const until = (expr, label = expr) => poll(() => E(expr), label)
async function shot(name) {
  if (screenshots)
    await writeFile(
      join(screenshots, `${engine}-${name}.png`),
      Buffer.from(await adapter.screenshot(), 'base64'),
    )
}
async function open(hash, selector, heading) {
  await adapter.nav(base + hash)
  await until(
    `!!document.querySelector(${quote(selector)})${heading ? ` && document.querySelector(${quote(selector)}).textContent.includes(${quote(heading)})` : ''}`,
    hash,
  )
  await until('document.readyState==="complete"')
  // Wait for web fonts instead of testing interim geometry.
  for (let n = 0; n < 50; n++) {
    if (await E('document.fonts.status==="loaded"')) break
    await delay(50)
  }
  const viewport = await E(
    '({width:innerWidth,height:innerHeight,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth})',
  )
  assert.ok(
    viewport.overflow <= 1,
    `${engine} ${hash} overflow ${JSON.stringify(viewport)}`,
  )
}
async function click(selector) {
  const s = quote(selector)
  await until(`!!document.querySelector(${s})`, selector)
  await E(
    `(()=>{document.querySelector(${s}).scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});return true})()`,
  )
  // Native pointer input requires a settled layout. Firefox can update the
  // sticky scroll position following scrollIntoView and after pointer motion.
  const hitPoint = () =>
    E(
      `(()=>{const e=document.querySelector(${s}),r=e.getBoundingClientRect();const l=Math.max(0,r.left),t=Math.max(0,r.top),rt=Math.min(innerWidth,r.right),b=Math.min(innerHeight,r.bottom);if(rt-l<2||b-t<2)return null;const x=Math.round((l+rt)/2),y=Math.round((t+b)/2);return e.contains(document.elementFromPoint(x,y))?{x,y}:null})()`,
    )
  await delay(80)
  let point = await poll(hitPoint, `visible click ${selector}`)
  if (engine === 'webkit') {
    // WebKit's driver treats one combined pointer action as a single gesture.
    await adapter.actions([
      {
        type: 'pointer',
        id: 'mouse',
        parameters: { pointerType: 'mouse' },
        actions: [
          { type: 'pointerMove', duration: 0, origin: 'viewport', ...point },
          { type: 'pointerDown', button: 0 },
          { type: 'pointerUp', button: 0 },
        ],
      },
    ])
    return
  }
  for (let attempt = 0; attempt < 20; attempt++) {
    await adapter.actions([
      {
        type: 'pointer',
        id: 'mouse',
        parameters: { pointerType: 'mouse' },
        actions: [
          { type: 'pointerMove', duration: 0, origin: 'viewport', ...point },
        ],
      },
    ])
    await delay(50)
    const stable = await hitPoint()
    if (
      stable &&
      Math.abs(stable.x - point.x) <= 1 &&
      Math.abs(stable.y - point.y) <= 1
    )
      break
    point = await poll(hitPoint, `settled click ${selector}`)
    if (attempt === 19)
      throw Error(`Pointer target did not settle: ${selector}`)
  }
  await adapter.actions([
    {
      type: 'pointer',
      id: 'mouse',
      parameters: { pointerType: 'mouse' },
      actions: [
        { type: 'pointerDown', button: 0 },
        { type: 'pointerUp', button: 0 },
      ],
    },
  ])
}
async function key(value) {
  await adapter.actions([
    {
      type: 'key',
      id: 'keyboard',
      actions: [
        { type: 'keyDown', value },
        { type: 'keyUp', value },
      ],
    },
  ])
}
async function type(value) {
  const actions = Array.from(value).flatMap((value) => [
    { type: 'keyDown', value },
    { type: 'keyUp', value },
  ])
  await adapter.actions([{ type: 'key', id: 'keyboard', actions }])
}
async function checkFeatureExamples(projectId) {
  await until(`document.querySelectorAll('.feature-proof').length>0`)
  const counts = await E(
    `[...document.querySelectorAll('.feature-proof')].map(e=>Number(e.dataset.exampleCount))`,
  )
  await E(
    `(()=>{window.__featureClickTrace=[];if(!window.__featureTraceListener){window.__featureTraceListener=true;for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>{window.__featureClickTrace.push({type,target:e.target?.closest?.('button')?.textContent??e.target?.className,x:e.clientX,y:e.clientY,scroll:scrollY});if(window.__featureClickTrace.length>18)window.__featureClickTrace.shift()},true)}return true})()`,
  )
  let checked = 0
  for (const [section, count] of counts.entries()) {
    const root = `#feature-${section}`
    for (let i = 0; i < count; i++) {
      if (count > 1)
        await click(`${root} .feature-demo-tabs button:nth-child(${i + 1})`)
      try {
        await until(
          `document.querySelector('${root} .feature-proof').dataset.example===${quote(String(i))} && !!document.querySelector('${root} .feature-demo-content') && !document.querySelector('${root} .feature-demo-note')`,
          `${projectId} example ${section}/${i}`,
        )
      } catch (error) {
        console.log(
          'Feature selection trace',
          await E(
            `({active:document.querySelector('${root} .feature-proof').dataset.example,trace:window.__featureClickTrace,scroll:scrollY,button:document.querySelector('${root} .feature-demo-tabs button:nth-child(${i + 1})')?.getBoundingClientRect().toJSON()})`,
          ),
        )
        throw error
      }
      checked++
    }
  }
  console.log(`${engine} ${projectId}: ${checked} actual example states`)
}
async function checkTitle(name) {
  await until(
    `document.querySelector('.product-page h1')?.textContent.includes(${quote(name)})`,
    name,
  )
}
async function menu() {
  await click('.mobile-menu-toggle')
  await until(`!document.querySelector('.mobile-menu').hidden`)
}
async function run() {
  for (const width of [360, 1440]) {
    await adapter.size(width, 800)
    await open('#/', '.hero-headline')
    const dim = await E('({w:innerWidth,h:innerHeight})')
    console.log('Viewport', dim)
    assert.ok(
      width === 1440 ? dim.w >= 1024 : dim.w <= 767,
      `Wrong viewport for ${width}: ${JSON.stringify(dim)}`,
    )
    const theme = await E('document.documentElement.dataset.theme')
    await click('.theme-control')
    await until(
      `document.documentElement.dataset.theme!==${quote(theme)}`,
      'theme toggle',
    )
    await click('.theme-control')
    await until(
      `document.documentElement.dataset.theme===${quote(theme)}`,
      'theme restore',
    )
    await E(
      `(()=>{const button=document.querySelector('.theme-control');button.click();setTimeout(()=>button.click(),12);return true})()`,
    )
    await delay(950)
    await until(
      `!document.documentElement.hasAttribute('data-soup-theme-transition')`,
      'theme transition settled',
    )
    const themeState = await E(
      `({rendered:document.documentElement.dataset.theme,aria:document.querySelector('.theme-control').getAttribute('aria-pressed'),saved:localStorage.getItem('contest-theme')})`,
    )
    assert.deepEqual(
      themeState,
      { rendered: theme, aria: String(theme === 'dark'), saved: theme },
      'Rapid theme activation preserves rendered, accessible and saved state',
    )
    if (dim.w <= 767) {
      await menu()
      await click('.mobile-projects-toggle')
      await until(`!document.querySelector('#mobile-project-list').hidden`)
      await click('.mobile-project-link[href="#/projects/soup-cli"]')
      await checkTitle('Soup CLI')
      await until(`document.querySelector('.mobile-menu').hidden`)
    } else {
      await click('.products-trigger')
      await until(`!!document.querySelector('.mega-menu')`)
      await click('.mega-project[href="#/projects/soup-cli"]')
      await checkTitle('Soup CLI')
      await until(`!document.querySelector('.mega-menu')`)
    }
    await click('.cli-command-picker button:nth-child(2)')
    await until(
      `document.querySelector('.cli-command-picker button:nth-child(2)').getAttribute('aria-pressed')==='true' && document.querySelector('.cli-chat-terminal code')?.textContent.includes('doctor')`,
      'CLI terminal command',
    )
    await click('.feature-tabs button:nth-child(2)')
    await until(
      `document.querySelector('.feature-tabs button:nth-child(2)').getAttribute('aria-current')==='location'`,
      'feature navigation',
    )
    await shot('cli-' + width)
    if (dim.w <= 767) await checkFeatureExamples('soup-cli')
    await open(
      '#/projects/layer-streaming',
      '.product-page h1',
      'Layer streaming',
    )
    await until(
      `document.querySelector('.layer-vram')?.dataset.layer==='layer-2' && !!document.querySelector('.memory-board-scene .layer-pcb') && !document.querySelector('.product-snapshot button') && getComputedStyle(document.querySelector('.product-snapshot')).animationName==='none'`,
      'Static memory example',
    )
    if (dim.w <= 767) await checkFeatureExamples('layer-streaming')
    await open('#/projects/soup-zero', '.product-page h1', 'Soup Zero')
    await until(
      `document.querySelectorAll('.zero-studio .zero-station').length===3 && !!document.querySelector('.zero-workstation .zero-screen-plane') && !document.querySelector('.product-snapshot button')`,
      'Zero workflow visible together',
    )
    if (dim.w <= 767) await checkFeatureExamples('soup-zero')
    await open('#/projects/soup-wall', '.product-page h1', 'Soup Wall')
    await until(
      `document.querySelectorAll('.wall-outcome[data-outcome="allow"]').length===1 && document.querySelectorAll('.wall-outcome[data-outcome="block"]').length===1 && !document.querySelector('.product-snapshot .snapshot-policy, .product-snapshot button')`,
      'Wall decisions visible together',
    )
    if (dim.w <= 767) await checkFeatureExamples('soup-wall')
    await open('#/about', '.company-page h1')
    if (dim.w > 767) {
      await click('.products-trigger')
      await until(`!!document.querySelector('.mega-menu')`)
      await E(
        `(()=>{document.querySelector('.desktop-navigation a[href="#/about"]').focus();return true})()`,
      )
      await key('\uE007')
      await until(
        `!document.querySelector('.mega-menu') && document.activeElement===document.querySelector('main')`,
        'desktop current-route menu focus',
      )
    }
    await click('.footer-languages a[hreflang="ar"]')
    await until(
      `document.documentElement.lang==='ar' && document.activeElement===document.querySelector('main') && scrollY===0`,
      'locale focus',
    )
    assert.ok(
      await E(
        `['.skip-link','.footer-sandbox'].every(selector=>document.querySelector(selector)?.closest('[lang]')?.lang==='en')`,
      ),
      'Untranslated controls retain English language in Arabic interface',
    )
    for (const [selector, phrase] of [
      ['.about-team-cta', 'Meet the team'],
      ['.company-mission .eyebrow', 'Our mission'],
    ]) {
      assert.equal(
        (
          await E(`document.querySelector(${quote(selector)}).textContent`)
        ).trim(),
        presentation[phrase][1],
        `Arabic interface translation: ${phrase}`,
      )
      assert.equal(
        await E(
          `document.querySelector(${quote(selector)})?.closest('[lang]')?.lang`,
        ),
        'ar',
        `Arabic language metadata: ${phrase}`,
      )
    }
    await click('.footer-languages a[hreflang="en"]')
    await until(`document.documentElement.lang==='en'`)
    await open('#/docs', '.docs-intro h1')
    // The search moved from the archive grid to DocsOverview before this redesign.
    // Search first; the Browse button scrolls to the library rather than opening search.
    await click('.docs-intro .docs-search input')
    await type('zzzznonesuch')
    await until(
      `document.querySelector('.docs-results-count').textContent.includes('0 of')`,
      'no matching docs',
    )
    await shot('docs-no-results-' + width)
    await click('.docs-search-clear')
    await until(
      `document.querySelector('.docs-intro .docs-search input').value===''`,
    )
    await click('.docs-intro-actions button')
    await until(
      `document.activeElement===document.querySelector('#docs-library h2')`,
      'Browse guides focuses archive heading',
    )
    await open('#/docs/getting-started', '.docs-article h1')
    if (dim.w <= 767) {
      await click('.docs-mobile-bar button')
      await until(
        `document.querySelector('.docs-reader-sidebar').classList.contains('is-open')`,
      )
      await click('.docs-reader-sidebar input')
      await key('\uE00C')
      await until(
        `!document.querySelector('.docs-reader-sidebar').classList.contains('is-open') && document.activeElement===document.querySelector('.docs-mobile-bar button')`,
        'Escape dismisses docs guide browser',
      )
      await click('.docs-inline-toc summary')
      await click('.docs-inline-toc a')
    } else await click('.docs-reader-toc a')
    await until(
      `document.activeElement?.closest('.docs-article') && document.activeElement.id`,
      'TOC anchor focus',
    )
    assert.ok(
      await E(
        `(()=>{const el=document.activeElement,r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))})()`,
      ),
      'Focused TOC heading not obscured',
    )
    await shot('docs-anchor-' + width)
    const id = await E('document.activeElement.id')
    await E(`(()=>{window.scrollTo({top:0,behavior:'instant'});return true})()`)
    await click(dim.w <= 767 ? '.docs-inline-toc a' : '.docs-reader-toc a')
    await until(
      `document.activeElement?.id===${quote(id)} && scrollY>0`,
      'repeat anchor navigation',
    )

    await open('#/missing-route', '.state-panel h1', 'Page not found')
    await open('#/', '.hero-headline')
    if (dim.w <= 767) {
      await E(
        `(()=>{document.querySelector('.timeline-plot').scrollIntoView({block:'center',behavior:'instant'});document.querySelector('.timeline-plot').focus({preventScroll:true});return true})()`,
      )
      await key('\uE014')
      await until(
        `document.querySelector('.popularity-chart [role="status"]').textContent.includes('downloads')`,
        'chart keyboard announcement',
      )
      await click('.world-play')
      await until(
        `document.querySelector('.world-screen')?.dataset.ready==='true' || (!!document.querySelector('.world-preview-controls [role="status"]') && /^(Retry|Reload)/.test(document.querySelector('.world-play')?.textContent.trim()??''))`,
        'game ready or deliberate unavailable fallback',
      )
      if (
        await E(
          `document.querySelector('.world-screen')?.dataset.ready==='true'`,
        )
      ) {
        await click('.world-top-actions button:nth-last-child(3)')
        await until(
          `document.querySelector('.world-screen').dataset.inventory==='true' && document.querySelector('.world-inventory').contains(document.activeElement)`,
          'inventory opens and receives focus',
        )
        await E(
          `(()=>{document.querySelector('.theme-control').focus({preventScroll:true});return true})()`,
        )
        await until(
          `document.activeElement===document.querySelector('.theme-control')`,
          'header control receives focus',
        )
        console.log(
          'Inventory focus transfer',
          await E(
            `({inventory:document.querySelector('.world-screen').dataset.inventory,focus:document.activeElement?.className})`,
          ),
        )
        const activeDocument = await E('document.hasFocus()')
        if (activeDocument)
          await until(
            `document.querySelector('.world-screen').dataset.inventory==='false' && !document.querySelector('.world-inventory')`,
            'active-document external focus dismisses inventory before Tab',
          )
        await key('\uE004')
        console.log(
          'Inventory after Tab',
          await E(
            `({inventory:document.querySelector('.world-screen').dataset.inventory,focus:document.activeElement?.className})`,
          ),
        )
        await until(
          `document.querySelector('.world-screen').dataset.inventory==='false' && !document.querySelector('.world-inventory') && (${!activeDocument} || !document.querySelector('.world-screen').contains(document.activeElement))`,
          'inventory closes before native Tab; focused documents keep focus outside',
        )
        await click('.world-top-actions button:nth-last-child(3)')
        await until(
          `document.querySelector('.world-screen').dataset.inventory==='true' && document.querySelector('.world-inventory').contains(document.activeElement)`,
        )
        await key('\uE00C')
        await until(
          `document.querySelector('.world-screen').dataset.inventory==='false' && document.activeElement===document.querySelector('.world-top-actions button:nth-last-child(3)')`,
          'inventory closes by Escape and restores opener',
        )
        await click('.world-top-actions button:nth-last-child(3)')
        await until(
          `document.querySelector('.world-screen').dataset.inventory==='true' && document.querySelector('.world-inventory').contains(document.activeElement)`,
        )
        const beforeOutsideTheme = await E(
          'document.documentElement.dataset.theme',
        )
        await click('.theme-control')
        await until(
          `document.querySelector('.world-screen').dataset.inventory==='false' && document.documentElement.dataset.theme!==${quote(beforeOutsideTheme)}`,
          'outside pointer activates theme and dismisses inventory',
        )
        await click('.world-exit')
        await until(
          `!!document.querySelector('.world-play') && !document.querySelector('.world-screen')`,
          'game exit restores preview',
        )
        console.log(`${engine}: WebGL game and exit passed`)
      } else {
        console.log(`${engine}: deliberate WebGL unavailable fallback`)
        await shot('world-fallback-' + width)
      }
    }
    console.log(
      `PASS ${engine} ${width}: navigation, theme, 4 product examples, About, docs search/anchor, missing route`,
    )
  }
}
/** Cross-browser contract for the unextended submission, without showcase-only UI. */
async function runStrict() {
  const normalize = (value) => value.replace(/\s+/g, ' ').trim()
  const views = [
    [360, 800, 'ar'],
    [768, 1024, 'zh-CN'],
    [1440, 900, 'kk'],
  ]
  for (const [width, height, locale] of views) {
    await adapter.size(width, height)
    await open('#/', '.hero-headline')
    const dim = await E('({w:innerWidth,h:innerHeight})')
    console.log('Viewport', dim)
    assert.equal(dim.w, width, `Wrong viewport width for ${engine}`)
    assert.equal(
      await E('document.documentElement.dataset.catalogueMode'),
      'strict',
    )
    await until(
      `document.querySelectorAll('#projects [data-project-id]').length===${original.projects.length}`,
      'authoritative project catalogue',
    )
    assert.equal(
      normalize(
        await E('document.querySelector(".hero-headline").textContent'),
      ),
      normalize(original.company.tagline ?? original.company.name),
      'Authoritative company headline',
    )
    const theme = await E('document.documentElement.dataset.theme')
    await click('.theme-control')
    await until(
      `document.documentElement.dataset.theme!==${quote(theme)}`,
      'theme toggle',
    )
    await click('.theme-control')
    await until(
      `document.documentElement.dataset.theme===${quote(theme)}`,
      'theme restore',
    )
    await shot('strict-home-' + width)
    // Enter the footer from a stable detail route. Home's deferred panels can
    // insert into the layout after a synthetic scroll directly to the footer.
    await open('#/about', '.company-page h1', original.company.name)
    await click(`.footer-languages a[hreflang="${locale}"]`)
    await until(
      `document.documentElement.lang===${quote(locale)} && document.activeElement===document.querySelector('main') && scrollY===0`,
      'locale focus',
    )
    await open('#/', '.hero-headline')
    await until(
      `document.querySelectorAll('#projects [data-project-id]').length===${original.projects.length}`,
    )
    assert.equal(
      normalize(await E('document.querySelector("#projects h2").textContent')),
      localeCopy[locale].allProjects + '.',
      'Localized catalogue heading',
    )
    assert.equal(
      normalize(
        await E('document.querySelector(".hero-headline").textContent'),
      ),
      normalize(original.company.tagline ?? original.company.name),
      'Locale preserves company supplied text',
    )
    for (const project of original.projects) {
      assert.equal(
        normalize(
          await E(
            `document.querySelector(${quote('#projects [data-project-id="' + project.id + '"] h3 a')}).textContent`,
          ),
        ),
        normalize(project.name),
        'Locale preserves project name',
      )
      await open('#/projects/' + project.id, '.product-page h1', project.name)
      assert.equal(
        await E('document.documentElement.lang'),
        locale,
        'Locale persists on detail route',
      )
      if (project.summary)
        assert.equal(
          normalize(
            await E('document.querySelector(".detail-summary").innerText'),
          ),
          normalize(project.summary),
          project.id + ' literal summary',
        )
      await shot('strict-' + project.id + '-' + width)
      await open('#/', '.hero-headline')
    }
    await open('#/about', '.company-page h1', original.company.name)
    assert.ok(
      normalize(await E('document.querySelector("main").innerText')).includes(
        normalize(original.company.about),
      ),
      'Locale preserves company about',
    )
    await open('#/docs', '.docs-intro h1')
    await click('.footer-languages a[hreflang="en"]')
    await until(`document.documentElement.lang==='en'`, 'English restored')
    await open('#/missing-route', '.state-panel h1', 'Page not found')
    console.log(
      `PASS ${engine} strict ${width}: catalogue, theme, locale ${locale}, literal routes, About, docs and missing route`,
    )
  }
}
async function featureProbe() {
  await adapter.size(360, 800)
  for (const p of original.projects) {
    await open(`#/projects/${p.id}`, '.product-page h1', p.name)
    await checkFeatureExamples(p.id)
  }
}
async function inventoryProbe() {
  await adapter.size(360, 800)
  await open('#/', '.hero-headline')
  await click('.world-play')
  await until(`document.querySelector('.world-screen')?.dataset.ready==='true'`)
  await click('.world-top-actions button:nth-last-child(3)')
  await until(
    `document.querySelector('.world-screen').dataset.inventory==='true' && document.querySelector('.world-inventory').contains(document.activeElement)`,
  )
  await E(
    `(()=>{window.__inventoryLog=[]; for(const type of ['focus','blur','focusin','focusout','keydown']) document.addEventListener(type,e=>{window.__inventoryLog.push({type,key:e.key,target:e.target?.className||e.target?.tagName,active:document.activeElement?.className,related:e.relatedTarget?.className,hasFocus:document.hasFocus()})},true); return true})()`,
  )
  await E(
    `(()=>{document.querySelector('.theme-control').focus({preventScroll:true});return true})()`,
  )
  await delay(120)
  console.log(
    'Before Tab',
    await E(
      `({inventory:document.querySelector('.world-screen').dataset.inventory,focus:document.activeElement?.className,hasFocus:document.hasFocus(),events:window.__inventoryLog})`,
    ),
  )
  const activeDocument = await E('document.hasFocus()')
  if (activeDocument)
    await until(
      `document.querySelector('.world-screen').dataset.inventory==='false' && !document.querySelector('.world-inventory')`,
      'active focus dismissal precedes Tab',
    )
  await key('\uE004')
  await delay(120)
  console.log(
    'After Tab',
    await E(
      `({inventory:document.querySelector('.world-screen').dataset.inventory,focus:document.activeElement?.className,hasFocus:document.hasFocus(),events:window.__inventoryLog})`,
    ),
  )
  assert.ok(
    await E(
      `document.querySelector('.world-screen').dataset.inventory==='false' && !document.querySelector('.world-inventory') && (${!activeDocument} || !document.querySelector('.world-screen').contains(document.activeElement))`,
    ),
  )
}
try {
  adapter = await (engine === 'firefox' ? firefox() : webkit())
  if (process.argv.includes('--inventory-probe')) await inventoryProbe()
  else if (process.argv.includes('--features-only')) await featureProbe()
  else if (strict) await runStrict()
  else await run()
  assert.deepEqual(exceptions, [], 'Uncaught Firefox JavaScript errors')
  assert.deepEqual(remote, [], 'External Firefox requests')
  console.log(`${engine}: functional cross-browser checks passed`)
} catch (error) {
  console.error(error)
  if (adapter) await shot('failure').catch(() => {})
  process.exitCode = 1
} finally {
  await closeSession().catch(() => {})
  socket?.close()
  browser?.kill()
  server.close()
  if (profile) {
    await delay(500)
    await rm(profile, { recursive: true, force: true }).catch(() => {})
  }
}

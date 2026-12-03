/** Local-only Lighthouse audit of either built frontend.
 * Usage: npm run test:lighthouse (after npm run build), or
 * npm run test:lighthouse -- --strict (after npm run build:submission).
 * Reports stay in dist/.
 * Pin the version used in the preceding audits; no runtime dependency is added. */
import { createServer } from 'node:http'
import { readFile, mkdir, writeFile, readdir } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { gzipSync, brotliCompressSync, constants } from 'node:zlib'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const strict = process.argv.includes('--strict')
const root = resolve(strict ? 'dist/submission' : 'dist/client')
const output = resolve(
  process.env.LIGHTHOUSE_OUTPUT ||
    (strict ? 'dist/lighthouse-strict' : 'dist/lighthouse'),
)
await mkdir(output, { recursive: true })
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
}
const compressible = new Set(['.html', '.js', '.json', '.css', '.svg'])
// Precompress before starting Chrome, so the measurement doesn't include a
// local compressor on the same CPU. Immutable hashed assets match vercel.json.
const files = new Map()
for (const entry of await readdir(root, {
  recursive: true,
  withFileTypes: true,
})) {
  if (!entry.isFile()) continue
  const path = join(entry.parentPath, entry.name)
  const extension = extname(path)
  const body = await readFile(path)
  files.set(path, {
    body,
    type: types[extension] ?? 'application/octet-stream',
    gzip: !strict && compressible.has(extension) ? gzipSync(body) : undefined,
    br:
      !strict && compressible.has(extension)
        ? brotliCompressSync(body, {
            params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
          })
        : undefined,
  })
}
const server = createServer((request, response) => {
  try {
    const pathname = decodeURIComponent(
      new URL(request.url, 'http://127.0.0.1').pathname,
    )
    const path = resolve(
      root,
      `.${pathname === '/' ? '/index.html' : pathname}`,
    )
    const file = path.startsWith(root + sep) && files.get(path)
    if (!file) {
      response.writeHead(404)
      response.end('Not found')
      return
    }
    const enc = String(request.headers['accept-encoding'] ?? '')
    const encoding =
      file.br && /\bbr\b/.test(enc)
        ? 'br'
        : file.gzip && /\bgzip\b/.test(enc)
          ? 'gzip'
          : undefined
    const body = encoding ? file[encoding] : file.body
    response.writeHead(200, {
      'Content-Type': file.type,
      'Content-Length': body.length,
      'Cache-Control': pathname.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
      ...(encoding
        ? { 'Content-Encoding': encoding, Vary: 'Accept-Encoding' }
        : {}),
    })
    response.end(body)
  } catch {
    response.writeHead(400)
    response.end('Bad request')
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = `http://127.0.0.1:${server.address().port}/`
const summary = {
  lighthouseVersion: '13.6.0',
  server: strict
    ? 'local strict submission, no compression'
    : 'local static Brotli/gzip, immutable hashed assets',
  results: {},
}
try {
  for (const [name, hash, preset] of [
    ['mobile-home', '', ''],
    ...(strict ? [] : [['desktop-home', '', 'desktop']]),
    ['mobile-cli', '#/projects/soup-cli', ''],
  ]) {
    const path = join(output, `${name}.json`)
    const args = [
      '--yes',
      'lighthouse@13.6.0',
      base + hash,
      ...(preset ? [`--preset=${preset}`] : []),
      '--only-categories=performance,accessibility,best-practices,seo',
      '--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage',
      '--output=json',
      `--output-path=${path}`,
      '--quiet',
    ]
    const child = spawn('npx', args, { stdio: 'inherit', env: process.env })
    const [code] = await once(child, 'exit')
    if (code !== 0) throw Error(`Lighthouse ${name} failed with ${code}`)
    const report = JSON.parse(await readFile(path, 'utf8'))
    summary.results[name] = {
      scores: Object.fromEntries(
        Object.entries(report.categories).map(([key, value]) => [
          key,
          Math.round(value.score * 100),
        ]),
      ),
      metrics: Object.fromEntries(
        [
          'first-contentful-paint',
          'largest-contentful-paint',
          'total-blocking-time',
          'cumulative-layout-shift',
          'speed-index',
        ].map((key) => [key, report.audits[key].numericValue]),
      ),
    }
    console.log(name, summary.results[name])
  }
  await writeFile(
    join(output, 'summary.json'),
    JSON.stringify(summary, null, 2) + '\n',
  )
} finally {
  server.close()
}

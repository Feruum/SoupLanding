import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const args = process.argv.slice(2)
assert.ok(
  args.length === 0 || (args.length === 2 && args[0] === '--root'),
  'Usage: node scripts/verify-submission.mjs [--root DIR]',
)
const client = fileURLToPath(new URL('../dist/client/', import.meta.url))
const root = resolve(args[1] ?? client)
const files = readdirSync(root, {
  recursive: true,
  withFileTypes: true,
}).filter((entry) => entry.isFile())
const bytes = files.reduce(
  (sum, entry) => sum + statSync(join(entry.parentPath, entry.name)).size,
  0,
)
assert.ok(bytes <= 15_000_000, `Build is ${bytes} bytes, above 15 MB`)
const html = readFileSync(join(root, 'index.html'), 'utf8')
const data = readFileSync(join(root, 'site.json'))
const site = JSON.parse(data)
assert.ok(
  site.company?.name && Array.isArray(site.projects),
  'No site data next to index.html',
)
assert.ok(html.includes('type="module"'), 'Missing application script')

if (root !== resolve(client)) {
  assert.ok(
    html.includes('data-catalogue-mode="strict"'),
    'Missing strict schema mode',
  )
  const original = readFileSync(
    new URL('../contest/public/site.json', import.meta.url),
  )
  assert.equal(
    createHash('sha256').update(original).digest('hex'),
    '92e92947bbb25287078056efe1f70ce3189ddaf14440d6ccfba26d35ec795e7a',
    'Preserved original site.json differs from frontend kit',
  )
  assert.deepEqual(
    data,
    original,
    'Submission site.json must match the exact original bytes',
  )
} else {
  assert.ok(
    html.includes('data-catalogue-mode="expanded"'),
    'Missing expanded schema mode',
  )
  assert.equal(site.showcase?.version, 1, 'Extended runtime catalogue missing')
}
const nonImageBytes = files
  .filter((file) => !/\.(svg|png|jpe?g|webp|gif|avif)$/i.test(file.name))
  .reduce(
    (sum, entry) => sum + statSync(join(entry.parentPath, entry.name)).size,
    0,
  )
console.log(
  `${root === resolve(client) ? 'Extended build' : 'Submission'}: ${files.length} files · ${(bytes / 1000).toFixed(1)} KB total · ${(nonImageBytes / 1000).toFixed(1)} KB non-image upper bound`,
)

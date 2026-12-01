import assert from 'node:assert/strict'
import test from 'node:test'
import { communityIcon } from './community-icons.ts'
import { readFileSync } from 'node:fs'
const site = JSON.parse(
  readFileSync(new URL('../public/site.json', import.meta.url), 'utf8'),
)

test('all supplied platforms get distinct recognizable glyphs', () => {
  assert.deepEqual(
    site.company.links.map((link) => communityIcon(link.url)),
    ['github', 'discord', 'telegram', 'youtube', 'linkedin', 'x'],
  )
})
test('unknown hosts keep a generic resource icon', () => {
  assert.equal(communityIcon('https://github.com.example.org'), 'globe')
  assert.equal(communityIcon('https://example.org/docs'), 'globe')
  assert.equal(communityIcon('not a url'), 'globe')
  assert.equal(communityIcon('mailto:team@example.org'), 'chat')
})

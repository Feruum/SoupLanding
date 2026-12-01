import { writeFileSync } from 'node:fs'
import { readShowcaseSite } from '../contest/data/compose.ts'

const destination = new URL('../dist/client/site.json', import.meta.url)
writeFileSync(destination, readShowcaseSite())
console.log('Extended runtime site.json composed from local sources')

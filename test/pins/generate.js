// Rewrites baseline.json from the current code. Run only on purpose, when an
// existing level is meant to change: `node test/pins/generate.js`.
import { writeFileSync } from 'node:fs'
import { differences, recordAll } from './record.js'

const first = recordAll()
const second = recordAll()
const drift = differences(first, second)
if (drift.length) {
  console.error('The recording is not repeatable:\n' + drift.join('\n'))
  process.exit(1)
}
writeFileSync(new URL('./baseline.json', import.meta.url), JSON.stringify(first) + '\n')
console.log('baseline.json written')

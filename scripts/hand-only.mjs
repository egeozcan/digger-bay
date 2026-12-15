// Follow the hand until a picture order interrupts the job. Check that the
// usual shortcuts stop there, then match the visible clue and carry on.
//
//   npx vite --port 5173            (in another terminal)
//   PW=/path/to/playwright-core node scripts/hand-only.mjs [--level firehouse] [--misbehave] [--shots dir]
//
// Playwright is not a dependency of the game. Point PW at any playwright-core
// install (and CHROME at a Chromium binary if Playwright has none of its own).
// Exits non-zero if the level is not finished within 300 s (--limit), if 60 s
// (--stall) pass with no progress, or if the page logs an error.
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const i = args.indexOf('--' + name)
  return i < 0 ? fallback : args[i + 1]
}
const level = option('level', 'firehouse')
const url = option('url', 'http://localhost:5173/')
const shots = option('shots', null)
const misbehave = args.includes('--misbehave')
// Software rendering can run far below real time: allow more with --limit.
const limit = Number(option('limit', 300))
const stall = Number(option('stall', 60))

let chromium
try {
  ;({ chromium } = await import(process.env.PW ? process.env.PW + '/index.mjs' : 'playwright-core'))
} catch {
  console.log('Playwright not installed, skipped')
  process.exit(0)
}
if (shots) mkdirSync(shots, { recursive: true })

const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const viewport = { width: Number(option('width', 1024)), height: Number(option('height', 768)) }
const page = await browser.newPage({ viewport, hasTouch: true, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (error) => errors.push(String(error)))
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
await page.goto(url, { waitUntil: 'networkidle' })
// Software rendering can take a while to load the level; don't wait on it here.
await page.click(`[data-level="${level}"]`, { noWaitAfter: true, timeout: 300000 })

const started = Date.now()
const seconds = () => (Date.now() - started) / 1000
let finaleStart = 0
let puzzles = 0
const finaleShots = new Set()
let step = -1, lastProgress = Date.now(), lastMischief = 0, finished = false, finishedAt = 0
const read = () => page.evaluate(() => {
  const hand = document.querySelector('.tap-hint')
  const target = hand?.parentElement?.closest('button')
  const work = document.querySelector('.work-button')
  const order = document.querySelector('.site-puzzle[open]')
  return {
    step: document.querySelectorAll('.job-progress i.done').length,
    total: document.querySelectorAll('.job-progress i').length,
    hand: Boolean(target && hand.isConnected && target.offsetParent),
    handTarget: target ? (target.dataset.machine ? `[data-machine="${target.dataset.machine}"]` : '.work-button') : null,
    workEnabled: Boolean(work && !work.disabled && !work.hidden),
    next: Boolean(work?.title?.startsWith('Play ')),
    busy: Boolean(work?.classList.contains('working')),
    order: order?.querySelector('.puzzle-sample').getAttribute('aria-label'),
  }
})

async function solveOrder(state) {
  const panel = page.locator('.site-puzzle[open]')
  const buttons = panel.locator('.puzzle-choices button')
  const count = await panel.locator('.count-item').count()
  const target = state.order.split(' ')[0]
  if (level === 'pond' || (level === 'firehouse' && state.step === 5)) assert.equal(String(count), target)
  const labels = await buttons.evaluateAll(items => items.map(b => b.getAttribute('aria-label')))
  assert.equal(labels.length, 3)
  assert.equal(new Set(labels).size, 3)
  assert.ok(labels.includes(target))
  const match = buttons.nth(labels.indexOf(target))
  assert.ok(!state.hand && !state.workEnabled)
  assert.equal(await panel.locator('button:focus').count(), 0)
  const work = await page.locator('.work-button').boundingBox()
  for (const rect of await buttons.evaluateAll(items => items.map(b => b.getBoundingClientRect().toJSON()))) {
    assert.ok(rect.width >= 60 && rect.height >= 60, 'answer too small')
    assert.ok(rect.right <= work.x || rect.bottom <= work.y, 'answer over the Work button')
  }
  for (let i = 0; i < 3; i++) {
    await page.touchscreen.tap(work.x + work.width / 2, work.y + work.height / 2)
    await page.keyboard.press('Space')
  }
  if (shots) await page.screenshot({ path: `${shots}/order-${state.step}.png` })
  await buttons.nth(labels.findIndex(label => label !== target)).tap()
  await panel.locator('.retry').waitFor()
  await panel.locator('.puzzle-pause').tap()
  await page.locator('.dialog-play').tap()
  assert.equal((await read()).order, state.order)
  assert.equal(await panel.locator('.retry').count(), 1)
  // Even a tile reached with Tab must not accept the work shortcut.
  for (let i = 0; i <= labels.indexOf(target); i++) await page.keyboard.press('Tab')
  assert.ok(await match.evaluate(button => button === document.activeElement))
  await page.keyboard.press('Space')
  assert.ok(await match.isEnabled())
  await match.tap()
  await panel.waitFor({ state: 'hidden', timeout: 60000 })
  puzzles++
  console.log(`${seconds().toFixed(1)} s  matched ${state.order}`)
}

while (seconds() < limit) {
  const state = await read()
  // Don't try to capture a frame while the WebGL yard is still loading.
  if (state.total && state.step !== step) {
    step = state.step
    lastProgress = Date.now()
    console.log(`${seconds().toFixed(1)} s  step ${step} of ${state.total}`)
    if (shots) await page.screenshot({ path: `${shots}/step-${step}.png` })
  }
  if (shots && state.total && state.step === state.total) {
    finaleStart ||= Date.now()
    const t = (Date.now() - finaleStart) / 1000
    for (const mark of [0.5, 2.2, 3.6]) {
      if (t >= mark && !finaleShots.has(mark)) {
        finaleShots.add(mark)
        await page.screenshot({ path: `${shots}/finale-${mark}.png` })
      }
    }
  }
  if (state.next && !state.busy) {
    if (!finished) {
      finished = true
      finishedAt = seconds()
      console.log(`${finishedAt.toFixed(1)} s  finished, Next is showing`)
      if (shots) await page.screenshot({ path: `${shots}/finish.png` })
    }
    break
  }
  if (Date.now() - lastProgress > stall * 1000) break
  if (state.order) {
    await solveOrder(state)
    lastProgress = Date.now()
  } else if (misbehave && seconds() - lastMischief > 3) {
    lastMischief = seconds()
    const roll = Math.random()
    if (roll < 0.5) {
      const tiles = await page.$$('[data-machine]')
      await tiles[Math.floor(Math.random() * tiles.length)]?.click().catch(() => {})
    } else {
      const key = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'][Math.floor(Math.random() * 4)]
      await page.keyboard.down(key)
      await page.waitForTimeout(2000)
      await page.keyboard.up(key)
    }
  } else if (state.hand && state.handTarget) await page.click(state.handTarget).catch(() => {})
  else if (state.workEnabled) await page.keyboard.press('Space')
  await page.waitForTimeout(250)
}
if (shots && finished) {
  // The finale keeps playing; picture it at its high points.
  await page.screenshot({ path: `${shots}/after.png` })
}
await browser.close()
if (errors.length) console.log('Page errors:\n  ' + errors.join('\n  '))
if (!finished || errors.length) {
  console.log(finished ? 'FAILED: page errors' : `FAILED: not finished after ${seconds().toFixed(0)} s (step ${step})`)
  process.exit(1)
}
assert.equal(puzzles, level === 'firehouse' ? 2 : 1)
console.log(`PASSED in ${finishedAt.toFixed(1)} s`)

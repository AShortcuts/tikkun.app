// Records each update moment in the demo, side by side, as one video plus a list of cuts.
// Start the demo server first, then: node prototypes/auto-update-demo/record.mjs
// Cut each moment out of the video with ffmpeg, using the start and end times in cuts.json.

import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 900, height: 1080 }, recordVideo: { dir: '/tmp/tikkun-demo-video', size: { width: 900, height: 1080 } } })
const page = await context.newPage()
const t0 = Date.now()
const cuts = []
const cut = (name, start) => cuts.push({ name, start: (start - t0) / 1000, end: (Date.now() - t0) / 1000 })
const click = (command) => page.click('[data-command=' + command + ']')
const phones = () => page.frames().filter((frame) => /:431[78]\//.test(frame.url()))
const inPhones = (action) => Promise.all(phones().map((frame) => frame.evaluate(action)))
const pills = () => inPhones(() => document.querySelector('.service-worker-update')?.textContent?.replace(/\s+/g, ' ').trim() ?? null)
const hashes = () => inPhones(() => location.hash)
const loads = () => inPhones(() => sessionStorage.getItem('demo-loads'))
await page.goto('http://127.0.0.1:4319/')
await page.waitForTimeout(6000)

let s = Date.now() - 500
await click('launch'); await page.waitForTimeout(5500)
cut('1-opening-the-app', s)
console.log('after launch: pills', await pills())

await click('publish'); await page.waitForTimeout(2500)
console.log('published while open: pills', await pills())
s = Date.now() - 300
await inPhones(() => document.querySelector('[aria-label="Dismiss update"]')?.click())
await page.waitForTimeout(1200)
console.log('after Later: pills', await pills())
const before = await loads()
await click('break'); await page.waitForTimeout(3500)
cut('2-return-after-break', s)
console.log('after break: pills', await pills(), 'reloaded', JSON.stringify(before) !== JSON.stringify(await loads()))

s = Date.now() - 300
await click('reading'); await page.waitForTimeout(3500)
cut('3-open-another-reading', s)
console.log('after another reading: pills', await pills(), 'hashes', await hashes(), 'reloaded', JSON.stringify(before) !== JSON.stringify(await loads()))

s = Date.now() - 300
await inPhones(() => document.querySelector('.service-worker-update-action')?.click())
await page.waitForTimeout(5000)
cut('4-tapping-apply', s)
console.log('after Apply: pills', await pills())

await page.check('[data-network]'); await page.waitForTimeout(300)
s = Date.now() - 300
await click('launch'); await page.waitForTimeout(9000)
cut('5-opening-on-a-slow-network', s)
console.log('slow launch: pills', await pills())
await page.uncheck('[data-network]'); await page.waitForTimeout(500)
await context.close(); await browser.close()
writeFileSync('/tmp/tikkun-demo-video/cuts.json', JSON.stringify(cuts, null, 1))

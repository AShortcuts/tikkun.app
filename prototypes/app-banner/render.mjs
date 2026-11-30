// Renders each App Store banner direction on the live homepage and saves PNG mockups.
// Run with the dev server on 5176: node prototypes/app-banner/render.mjs
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, devices } from 'playwright'

const folder = fileURLToPath(new URL('.', import.meta.url))
const css = await readFile(folder + 'variants.css', 'utf8')
const origin = process.env.HOME_URL ?? 'http://127.0.0.1:5176/'

// Markup changes each direction needs on top of the shipped banner.
function adjustMarkup(variant) {
  const banner = document.querySelector('.scroll-app-banner')
  const name = banner.querySelector('.scroll-app-banner-copy strong')
  const line = banner.querySelector('.scroll-app-banner-copy span')
  if (variant === 'a') {
    const mark = document.createElement('span')
    mark.className = 'mock-mark'
    mark.innerHTML = '<img src="/assets/images/safari-pinned-tab.svg" alt="" width="24" height="24">'
    banner.querySelector('.scroll-app-banner-icon').replaceWith(mark)
    line.textContent = 'For iPhone and iPad'
  }
  if (variant === 'b') {
    name.textContent = 'Practice offline on your iPhone.'
    line.textContent = 'Tikkun Reader \u00b7 Free'
  }
  if (['c', 'e', 'f'].includes(variant)) {
    name.textContent = 'Tikkun Reader'
    line.textContent = 'Free on iPhone & iPad'
  }
  if (variant === 'd') {
    name.textContent = 'Tikkun Reader'
    const link = document.createElement('span')
    link.className = 'mock-link'
    link.innerHTML = 'Download on the App Store <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 14 14 6M8 6h6v6"/></svg>'
    banner.querySelector('.scroll-app-banner-badge').replaceWith(link)
  }
}

const scenes = [
  ['desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }],
  ['phone', { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }],
]
const browser = await chromium.launch()
const variants = process.argv.slice(2)
for (const variant of variants.length > 0 ? variants : ['a', 'b', 'c', 'd', 'e', 'f']) {
  for (const [scene, options] of scenes) {
    const context = await browser.newContext(options)
    await context.addInitScript(() => localStorage.removeItem('tikkun.home-app-banner-dismissed'))
    const page = await context.newPage()
    await page.goto(origin, { waitUntil: 'networkidle' })
    await page.waitForSelector('.scroll-app-banner')
    await page.waitForTimeout(1600)
    await page.evaluate(adjustMarkup, variant)
    await page.addStyleTag({ content: css })
    await page.evaluate((value) => (document.documentElement.dataset.bannerVariant = value), variant)
    if (scene === 'desktop') await page.hover('.scroll-app-banner-copy')
    await page.waitForTimeout(500)
    await page.screenshot({ path: `${folder}mockup-${variant}-${scene}.png` })
    const box = await page.locator('.scroll-app-banner').boundingBox()
    await page.screenshot({
      path: `${folder}mockup-${variant}-${scene}-detail.png`,
      clip: { x: Math.max(box.x - 40, 0), y: box.y - 48, width: Math.min(box.width + 80, options.viewport.width), height: box.height + 88 },
    })
    await context.close()
  }
}
await browser.close()

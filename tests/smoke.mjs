import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  for (const width of [390, 1440, 320]) {
    const page = await browser.newPage({ viewport: { width, height: width > 500 ? 960 : 844 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    for (const path of (process.env.ROUTES || '/,/metas,/calendario,/perfil,/logros').split(',')) {
      const res = await page.goto('http://localhost:' + (process.env.PORT || 3100) + '' + path, {
        waitUntil: 'networkidle',
      })
      assert.equal(res.status(), 200)
      assert.ok(await page.locator('h1').isVisible())
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + width + ' ' + path,
      )
      await page.screenshot({
        path: '../check' + width + path.replaceAll('/', '_') + '.png',
        fullPage: true,
      })
      console.log(width, path, await page.locator('h1').innerText())
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}

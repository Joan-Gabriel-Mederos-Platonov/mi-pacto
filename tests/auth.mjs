import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.setDefaultTimeout(16000)
  let sent = ''
  await page.route('http://localhost:55432/**', async (route) => {
    const request = route.request()
    if (request.method() === 'POST') sent = request.postDataJSON().email
    await route.fulfill({ status: 200, json: {} })
  })
  await page.goto('http://localhost:3101')
  await page.locator('input[type=email]').fill('prueba@example.invalid')
  await page.locator('form button').click()
  await page.getByText('Revisa tu correo para entrar en Mi Pacto.').waitFor()
  assert.equal(sent, 'prueba@example.invalid')
  assert.deepEqual(errors, [])
  console.log('intercepted OTP request OK')
} finally {
  await browser.close()
}

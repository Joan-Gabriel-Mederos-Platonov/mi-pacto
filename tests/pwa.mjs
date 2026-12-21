import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const errors = []
  page.setDefaultTimeout(6000)
  page.on('pageerror', (e) => errors.push(String(e)))
  const url = 'http://localhost:3100'
  const manifest = await (await page.request.get(url + '/manifest.webmanifest')).json()
  assert.equal(manifest.display, 'standalone')
  for (const icon of manifest.icons) assert.equal((await page.request.get(url + icon.src)).status(), 200)
  await page.goto(url)
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await page.reload({ waitUntil: 'networkidle' })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  await click('Guardar consejo')
  await click('Añadir nota')
  await page.getByLabel('Nota', { exact: true }).fill('Un paso más')
  await click('Guardar nota')
  await page.getByRole('link', { name: 'Perfil' }).click()
  await page.getByText('Un paso más').waitFor()
  await page.locator('textarea').fill('Mi propósito de prueba')
  await click('Guardar perfil')
  await page.getByLabel('Pausa para jugar con amigos').selectOption('1')
  await click('Iniciar sesión de juego')
  await page.evaluate(() => {
    localStorage.setItem('break-local', String(Date.now() - 1000))
    window.dispatchEvent(new Event('focus'))
  })
  await page.getByText(/Pausa de juego/).waitFor()
  await click('Descartar aviso')
  await page.getByRole('link', { name: 'Mi semana' }).click()
  await page.getByText('Mi propósito de prueba').waitFor()
  await page.context().setOffline(true)
  await page.reload()
  await page.getByText('Un paso más').waitFor()
  await page.context().setOffline(false)
  await page.goto(url + '/perfil')
  page.on('dialog', (dialog) => dialog.accept())
  await click('Borrar datos locales y empezar de cero')
  await page.getByText('Empieza con un hábito').waitFor()
  assert.equal(await page.locator('.habit').count(), 0)
  assert.deepEqual(errors, [])
  console.log('manifest, notes, profile, timer, offline and empty account OK')
} finally {
  await browser.close()
}

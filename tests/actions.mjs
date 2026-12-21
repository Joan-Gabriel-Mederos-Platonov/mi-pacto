import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, hasTouch: true })
  const errors = []
  page.setDefaultTimeout(4500)
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const base = 'http://localhost:' + (process.env.PORT || 3100)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const load = async (path) => {
    await page.goto(base + path)
    await page.locator('.app').waitFor()
  }
  await load('/')
  await click('Nuevo hábito')
  await page.getByLabel('Nombre del hábito').fill('Paseo de prueba')
  await page.getByLabel('Días / sem.').selectOption('1')
  await page.getByLabel('Tope').selectOption('1')
  await click('Crear hábito')
  const row = page.locator('.habit').filter({ hasText: 'Paseo de prueba' })
  await row.locator('.now').tap()
  await row.locator('[aria-pressed=true]').waitFor()
  await page.reload()
  await row.locator('[aria-pressed=true]').waitFor()
  await click('Editar Paseo de prueba')
  await click('Archivar')
  await page.getByText(/Archivados \(/).click()
  await page.getByText('Paseo de prueba').click()
  await click('Restaurar')
  await row.waitFor()
  await click('Noche y estrellas')
  await page.locator('.dark').waitFor()
  await page.screenshot({ path: '../noche.png' })
  await load('/perfil')
  await page.getByRole('switch', { name: 'Sistema de puntos' }).click()
  await load('/metas')
  await click('Nueva meta')
  await page.getByLabel('Meta', { exact: true }).fill('Completar el paseo')
  await page.getByLabel('Fecha objetivo').fill('2026-01-01')
  await page.getByLabel('Prórroga o revisión opcional').fill('2028-01-02')
  await page.getByRole('switch', { name: 'Meta cumplida' }).click()
  await page.getByRole('switch', { name: /Añadir a mis/ }).click()
  await click('Crear meta')
  await page.getByText(/2028 · Cumplido/).waitFor()
  await click('Crear ciclo')
  await page.getByLabel('Nombre del ciclo').fill('Doce semanas')
  await click('Guardar ciclo')
  await page.getByText('12 semanas').waitFor()
  await page.getByText(/pts/).waitFor()
  await load('/calendario')
  await page.getByText('Paseo de prueba').waitFor()
  assert.deepEqual(errors, [])
  console.log('mobile actions OK')
} finally {
  await browser.close()
}

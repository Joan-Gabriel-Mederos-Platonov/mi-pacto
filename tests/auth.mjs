import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { require } from 'tsx/cjs/api'

const { empty } = require('../lib/domain.ts', import.meta.url)
const base = 'http://localhost:3101'
const email = 'prueba@example.invalid'
const password = 'Prueba-1234'
const user = { id: 'test-user', email, identities: [{ provider: 'email' }] }
const tokens = {
  access_token: 'test-token',
  refresh_token: 'test-refresh',
  token_type: 'bearer',
  expires_in: 3600,
}
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.setDefaultTimeout(16000)
  const requests = []
  let reply
  await page.route('http://localhost:55432/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.pathname === '/rest/v1/rpc/open_pact') return route.fulfill({ json: empty() })
    if (request.method() === 'GET' && url.pathname === '/auth/v1/user')
      return route.fulfill({ json: user })
    requests.push({ url, method: request.method(), body: request.postDataJSON() })
    await route.fulfill(reply)
  })
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const submit = async (json, status = 200) => {
    reply = { status, json }
    await page.locator('form button[type=submit]').click()
  }
  const visible = (text) => page.getByText(text).waitFor()
  const fits = async () =>
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  const pass = page.locator('[name=password]')
  const confirm = page.locator('[name=confirmPassword]')
  await page.goto(base)
  await page.locator('[name=email][autocomplete=email]').fill(email)
  assert.equal(await pass.getAttribute('autocomplete'), 'current-password')
  await pass.fill(password)
  await click('Mostrar contraseña')
  assert.equal(await pass.getAttribute('type'), 'text')
  await click('Ocultar contraseña')
  assert.equal(await pass.getAttribute('type'), 'password')
  await submit({ error_code: 'invalid_credentials' }, 400)
  await visible(/son incorrectos/)
  assert.equal(requests[0].url.pathname, '/auth/v1/token')
  assert.equal(requests[0].url.searchParams.get('grant_type'), 'password')
  assert.equal(requests[0].body.email, email)
  assert.equal(requests[0].body.password, password)
  await submit({ error_code: 'email_not_confirmed' }, 400)
  await visible(/Confirma tu correo/)
  await fits()

  await click('Crear cuenta')
  await click('Activar tema oscuro')
  await page.locator('.app.dark').waitFor()
  assert.equal(await page.locator('input[autocomplete=new-password]').count(), 2)
  assert.equal(await pass.inputValue(), '')
  await pass.fill('123')
  await confirm.fill('123')
  await submit({})
  await visible(/Usa al menos 6/)
  await pass.fill(password)
  await submit({})
  await visible(/no coinciden/)
  assert.equal(requests.length, 2)
  await fits()
  await confirm.fill(password)
  await submit({ error_code: 'user_already_exists' }, 422)
  await visible(/ya está registrado/)
  await submit(user)
  await visible(/Revisa tu correo para confirmar/)
  assert.equal(requests.at(-1).url.pathname, '/auth/v1/signup')
  assert.equal(requests.at(-1).body.password, password)
  assert.equal(requests.at(-1).body.confirmPassword, undefined)

  await click('Volver a iniciar sesión')
  await click('Olvidé mi contraseña')
  assert.equal(await pass.count(), 0)
  await submit({ error_code: 'over_email_send_rate_limit' }, 429)
  await visible(/límite de correos/)
  await submit({})
  await visible(/recibirás un enlace/)
  const recovery = requests.at(-1)
  assert.equal(recovery.url.pathname, '/auth/v1/recover')
  assert.equal(recovery.url.searchParams.get('redirect_to'), base + '/reset-password')
  assert.equal(recovery.body.email, email)
  assert.equal(recovery.body.password, undefined)

  await click('Volver a iniciar sesión')
  await pass.fill(password)
  await submit({ ...tokens, user })
  await page.locator('header').waitFor()
  await page.goto(base + '/reset-password#error=access_denied&error_code=otp_expired')
  await visible(/ha caducado/)
  assert.equal(await pass.count(), 0)
  await page.getByRole('link', { name: 'Volver al inicio' }).click()
  await page.locator('header').waitFor()
  await page.goto(
    base +
      '/reset-password#' +
      new URLSearchParams({ ...tokens, access_token: 'reset-token', type: 'recovery' }),
  )
  await pass.fill(password)
  await confirm.fill(password + 'x')
  await submit({})
  await visible(/no coinciden/)
  assert.equal(requests.filter((r) => r.method === 'PUT').length, 0)
  await confirm.fill(password)
  await submit({ error_code: 'same_password' }, 422)
  await visible(/diferente de la anterior/)
  await fits()
  await submit(user)
  await visible(/Contraseña actualizada/)
  assert.equal(requests.at(-1).url.pathname, '/auth/v1/user')
  assert.equal(requests.at(-1).method, 'PUT')
  assert.equal(requests.at(-1).body.password, password)
  await page.waitForURL(base + '/')
  await page.locator('header').waitFor()
  assert.deepEqual(errors, [])
  console.log('Acceso, registro y recuperación con Supabase simulado OK')
} finally {
  await browser.close()
}

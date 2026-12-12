const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')

async function main() {
  const browser = await chromium.launch({ headless: true })
  const folder = path.join(process.env.RUNNER_TEMP, 'auth-screenshots')
  const baseline = 'http://127.0.0.1:18088'
  const patched = 'http://127.0.0.1:18089'
  const password = process.env.AUTH_TEST_PASSWORD
  assert.ok(password)
  try {
    const context = await browser.newContext({ locale: 'de-AT', viewport: { width: 1280, height: 900 }, colorScheme: 'light' })
    const page = await context.newPage()
    page.setDefaultTimeout(25000)
    const heading = async text => page.getByRole('heading', { name: text, exact: true }).waitFor()
    const language = async code => page.waitForFunction(value => document.documentElement.lang === value, code)
    const snap = async name => page.screenshot({ path: path.join(folder, name), fullPage: true, animations: 'disabled' })

    await page.goto(baseline + '/login')
    await heading('Welcome back')
    assert.equal(await page.locator('#auth-language').count(), 0)
    await snap('01-before-german-browser-english-login.png')
    console.log('PASS: baseline shows English despite German browser')

    await page.goto(patched + '/login')
    await heading('Willkommen zurück')
    await language('de')
    await page.getByRole('button', { name: 'Anmelden', exact: true }).waitFor()
    await snap('02-after-german-browser-german-login.png')
    console.log('PASS: patched login chooses German before sign-in')

    await page.locator('#auth-language').selectOption('en')
    await heading('Welcome back')
    await language('en')
    await snap('03-after-manual-language-selection-english.png')
    await page.reload()
    await heading('Welcome back')
    await language('en')
    console.log('PASS: manual language selection persists on reload')

    await page.locator('#auth-language').selectOption('de')
    await heading('Willkommen zurück')
    await page.goto(patched + '/forgot-password')
    await heading('Passwort vergessen?')
    await language('de')
    await snap('04-after-german-password-recovery.png')
    console.log('PASS: password recovery headings localized')

    await page.goto(patched + '/register')
    await heading('Ungültige Einladung')
    console.log('PASS: invitation error localized')

    await page.goto(patched + '/login')
    await heading('Willkommen zurück')
    await page.locator('input[name="email"]').fill('smoke@example.com')
    await page.locator('input[name="password"]').fill(password)
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
    await page.waitForURL(/\/admin\/dashboard/)
    await language('en')
    console.log('PASS: real password login, account language takes precedence')
    await context.close()

    const english = await browser.newContext({ locale: 'en-US' })
    const other = await english.newPage()
    await other.goto(patched + '/login')
    await other.getByRole('heading', { name: 'Welcome back', exact: true }).waitFor()
    console.log('PASS: fresh English browser sees English')
    await english.close()
  } finally {
    await browser.close()
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })

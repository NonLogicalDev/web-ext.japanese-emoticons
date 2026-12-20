import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { realpathSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { launch } from 'puppeteer-core'
import { archive, firefoxId } from '../build/targets'
import manifest from '../../assets/public/manifest.json'
import library from '../../assets/public/data/emoticons.json'
import { welcomeV2Id } from '../store/notices'
import { displayName } from '../store/emoji'

const output = process.env.OUT_DIR ?? 'result'
const dist = realpathSync(resolve(output, 'dist'))
// Chromium assigns unpacked IDs from the canonical path using the alphabet a-p.
const chromeId = createHash('sha256')
  .update(dist)
  .digest('hex')
  .slice(0, 32)
  .replace(/./g, (digit) => String.fromCharCode(97 + parseInt(digit, 16)))
for (const browser of ['chrome', 'firefox'] as const) {
  const firefox = browser === 'firefox'
  const uuid = crypto.randomUUID()
  const executablePath = firefox
    ? (process.env.FIREFOX ?? Bun.which('firefox'))
    : (process.env.CHROMIUM ?? Bun.which('chromium'))
  assert(
    executablePath,
    'Set ' + (firefox ? 'FIREFOX' : 'CHROMIUM') + ' to the browser executable',
  )
  const instance = await launch({
    browser,
    executablePath,
    enableExtensions: true,
    headless: true,
    defaultViewport: null,
    ...(firefox
      ? {
          // Only the new disposable Firefox process may inspect extension pages.
          env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' },
          extraPrefsFirefox: {
            'extensions.webextensions.uuids': JSON.stringify({ [firefoxId]: uuid }),
          },
        }
      : {
          pipe: true,
          args: ['--load-extension=' + dist, '--disable-extensions-except=' + dist],
        }),
  })

  try {
    if (firefox) {
      const extension = await instance.installExtension(
        resolve(output, archive('firefox')),
      )
      assert.equal(extension.id, firefoxId)
    }
    const origin = firefox ? 'moz-extension://' + uuid : 'chrome-extension://' + chromeId
    const url = origin + '/' + manifest.action.default_popup
    const page = await instance.newPage()
    page.setDefaultTimeout(5000)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(String(error)))
    page.on('request', (request) => {
      if (/^https?:/.test(request.url())) errors.push(request.url())
    })
    async function navigate(target = page) {
      const frame = target.mainFrame()
      if ('browsingContext' in frame) {
        // Firefox skips navigation events for extension URLs. Wait for BiDi's
        // own document completion instead of the network event used by goto.
        const context = frame.browsingContext as {
          navigate(url: string, wait: 'complete'): Promise<void>
        }
        await context.navigate(url, 'complete')
      } else {
        await target.goto(url)
      }
      assert.equal(await target.evaluate(() => location.href), url)
    }
    await navigate()
    const link = '.widget-nav-list a'
    const back = '[title="Go to the previous page"]'
    const settings = '[title="Extension settings"]'
    async function click(selector: string) {
      await page.waitForSelector(selector, { visible: true })
      await page.click(selector)
    }
    await page.waitForSelector(link)
    assert.equal(await page.$$eval(link, (links) => links.length), 7)
    const welcome = '.version-welcome'
    const dismiss = '.version-welcome button'
    const reset = '[data-reset-notice="' + welcomeV2Id + '"]'
    const otherId = '856f2979-0825-44ae-8a5b-333c16a9e249'
    assert.equal(await page.$(welcome), null)
    const icons = '.category-icon'
    const iconToggle = '[name=showCategoryIcons]'
    const menuHeights = () =>
      page.$$eval(link, (links) => links.map((el) => el.getBoundingClientRect().height))
    const originalHeights = await menuHeights()
    assert.equal(await page.$(icons), null)
    // A malformed preference must not leave the popup blank.
    await page.evaluate(() => localStorage.setItem('settings', '{'))
    await navigate()
    await click(settings)
    const theme = 'select[name=theme]'
    const variant = 'select[name=themeVariant]'
    const hints = 'input[role=switch][name=disableTooltipHints]'
    async function checkSettings(version: 'modern' | 'original', disabled: boolean) {
      await page.waitForSelector(theme)
      assert.deepEqual(
        await page.$eval(theme, (select) => {
          const menu = select as HTMLSelectElement
          return [menu.value, ...Array.from(menu.options, (option) => option.text)]
        }),
        [version, 'Version 1 (original)', 'Version 2 (modern)'],
      )
      assert.deepEqual(
        await page.$eval(hints, (input) => {
          const row = input.closest('label')!.getBoundingClientRect()
          const bounds = input.getBoundingClientRect()
          return [
            (input as HTMLInputElement).checked,
            input.getAttribute('aria-checked'),
            bounds.width,
            bounds.height,
            row.right - bounds.right,
          ]
        }),
        [disabled, String(disabled), 26, 16, 10],
      )
    }
    async function checkVariant(choice: string) {
      const system = await page.evaluate(() =>
        matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
      )
      const expected = choice === 'system' ? system : choice
      await page.waitForFunction(
        (mode) => getComputedStyle(document.documentElement).colorScheme === mode,
        {},
        expected,
      )
      assert.equal(
        await page.$eval(variant, (menu) => (menu as HTMLSelectElement).value),
        choice,
      )
      const background = await page.$eval(
        '.page-nav',
        (nav) => getComputedStyle(nav).backgroundColor,
      )
      assert.equal(Number(background.match(/\d+/)?.[0]) < 128, expected === 'dark')
    }
    await checkSettings('modern', true)
    assert.equal(await page.$(reset), null)
    await page.evaluate((id) => {
      localStorage.setItem('settings', JSON.stringify({ dismissedNoticeIds: [id] }))
      localStorage.setItem('currentVersion', '1.2')
    }, otherId)
    async function checkWelcome() {
      await page.waitForSelector('.version-welcome + nav')
      assert.ok(
        await page.$eval(welcome, (el) => {
          const nav = document.querySelector('nav')!
          return (
            getComputedStyle(el).position === 'static' &&
            el.getBoundingClientRect().bottom <= nav.getBoundingClientRect().top &&
            el.scrollWidth <= el.clientWidth &&
            el.querySelector('code')?.textContent?.includes('ﾉ') &&
            el.textContent.includes('2013')
          )
        }),
      )
    }
    await navigate()
    await checkWelcome()
    await click(link)
    await page.waitForSelector(back)
    assert.equal(await page.$(icons), null)
    await checkWelcome()
    await click('.version-welcome a')
    await checkSettings('original', true)
    await checkWelcome()
    await page.select(theme, 'modern')
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('settings') ?? '{}').oldStyle === false,
    )
    await navigate()
    await checkWelcome()
    const other = await instance.newPage()
    other.setDefaultTimeout(5000)
    await navigate(other)
    await other.waitForSelector(dismiss)
    await other.click(dismiss)
    await other.waitForFunction(
      (id) =>
        JSON.parse(localStorage.getItem('settings') ?? '{}').dismissedNoticeIds?.includes(
          id,
        ),
      {},
      welcomeV2Id,
    )
    await other.close()
    await page.waitForSelector(dismiss, { hidden: true })
    await navigate()
    await page.waitForSelector(link)
    assert.equal(await page.$(welcome), null)
    await click(settings)
    await checkSettings('modern', true)
    await click(reset)
    await checkWelcome()
    await page.waitForFunction(
      (id) =>
        JSON.stringify(
          JSON.parse(localStorage.getItem('settings') ?? '{}').dismissedNoticeIds,
        ) === JSON.stringify([id]),
      {},
      otherId,
    )
    await checkSettings('modern', true)
    await click(dismiss)
    await page.waitForSelector(reset)
    await checkVariant('system')
    if (!firefox) {
      for (const value of ['dark', 'light']) {
        await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value }])
        await checkVariant('system')
      }
    }
    await page.select(variant, 'light')
    await checkVariant('light')
    await page.select(variant, 'dark')
    await checkVariant('dark')
    await click('.view-settings-page label:first-of-type')
    await checkSettings('modern', false)
    await click(iconToggle)
    await page.select(theme, 'original')
    await page.waitForFunction(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--color-base-bg00'),
    )
    await navigate()
    await page.waitForSelector(link)
    await click(settings)
    await checkSettings('original', false)
    assert.equal(await page.$(iconToggle), null)
    await checkVariant('dark')
    await page.focus(hints)
    await page.keyboard.press('Space')
    await checkSettings('original', true)
    await page.select(variant, 'light')
    await checkVariant('light')
    await page.select(variant, 'system')
    await checkVariant('system')
    await click(hints)
    await page.select(theme, 'modern')
    await checkSettings('modern', false)
    await click(back)
    await page.waitForSelector(icons)
    const shapes = new Set<string>()
    async function checkIcons(count: number) {
      const faces = await page.$$eval(icons, (items) =>
        items.map((icon) => {
          const { width, height } = icon.getBoundingClientRect()
          const anchor = icon.closest('a')!
          return {
            width,
            height,
            hidden: icon.getAttribute('aria-hidden'),
            shape: icon.innerHTML,
            overflow: anchor.scrollWidth - anchor.clientWidth,
          }
        }),
      )
      assert.equal(faces.length, count)
      for (const face of faces) {
        assert.equal(face.width, 32)
        assert.equal(face.height, 14)
        assert.equal(face.hidden, 'true')
        assert.equal(face.overflow, 0)
        assert.ok(!shapes.has(face.shape), 'each menu item has a distinct icon')
        shapes.add(face.shape)
      }
    }
    await checkIcons(7)
    assert.deepEqual(await menuHeights(), originalHeights)
    await click('[title="About this extension"]')
    await page.waitForSelector('footer')
    assert.ok(
      (await page.$eval('footer', (el) => el.textContent)).includes(manifest.version),
    )
    await click('footer .notices-link')
    await page.waitForSelector('.view-notices article')
    assert.equal(
      await page.$eval('.view-notices article', (el) =>
        el.getAttribute('data-notice-id'),
      ),
      welcomeV2Id,
    )
    assert.match(
      await page.$eval('.view-notices article', (el) => el.textContent),
      /original developer from 2013/,
    )
    assert.equal(await page.$(welcome), null)
    await click(back)
    await page.waitForSelector('footer .notices-link')
    await click(back)
    await click(link)
    await page.waitForSelector('a[href$="/smile"]')
    await click('a[href$="/smile"]')
    const button = '.widget-smile-table button'
    await page.waitForSelector(button)
    await page.mouse.move(1, 1)
    await page.hover(button)
    async function checkTooltip(type: 'hint' | 'success' | 'error', target: string) {
      const selector = '.widget-tooltip-' + type
      await page.waitForSelector(selector, { visible: true })
      await page.waitForFunction(
        (tooltipSelector, cellSelector) => {
          const tip = document.querySelector(tooltipSelector)!.getBoundingClientRect()
          const cell = document.querySelector(cellSelector)!.getBoundingClientRect()
          const bounds = document.querySelector('main')!.getBoundingClientRect()
          return (
            tip.left >= bounds.left &&
            tip.right <= bounds.right &&
            tip.top >= bounds.top &&
            tip.bottom <= bounds.bottom &&
            (tip.bottom <= cell.top || tip.top >= cell.bottom)
          )
        },
        {},
        selector,
        target,
      )
    }
    await checkTooltip('hint', button)
    // Reject exactly one write and forward subsequent calls to the native API.
    const selected = await page.$eval(button, (el) => el.textContent)
    await page.evaluate(() => {
      const clipboard = navigator.clipboard
      const write = clipboard.writeText.bind(clipboard)
      let refuse = true
      clipboard.writeText = async (text) => {
        if (refuse) {
          refuse = false
          throw new DOMException('Clipboard blocked', 'NotAllowedError')
        }
        await write(text)
        document.body.dataset.copied = text
      }
    })
    await click(button)
    await checkTooltip('error', button)
    assert.equal(await page.evaluate(() => document.body.dataset.copied ?? null), null)
    await click(button)
    await checkTooltip('success', button)
    assert.equal(await page.evaluate(() => document.body.dataset.copied), selected)
    await click(back)
    await page.waitForSelector(link)
    await click(back)
    await page.waitForFunction(
      () => document.querySelector('h1')?.textContent === 'Categories:',
    )
    // Follow the actual links. Use their order to cover Japanese and ampersand keys
    // without reproducing the router's URL encoding in the test.
    for (const version of ['original', 'modern']) {
      await click(settings)
      await page.waitForSelector(theme)
      await page.select(theme, version)
      await click(back)
      await page.waitForSelector(link)
      assert.equal(
        await page.$$eval(icons, (items) => items.length),
        version === 'modern' ? 7 : 0,
      )
      let checked = 0
      for (const [categoryIndex, [category, groups]] of Object.entries(
        library,
      ).entries()) {
        const categoryLink =
          '.widget-nav-list li:nth-child(' + (categoryIndex + 1) + ') a'
        await click(categoryLink)
        await page.waitForFunction(
          (title) => document.querySelector('h1')?.textContent === title,
          {},
          displayName(category) + ':',
        )
        assert.equal(
          await page.$$eval(link, (links) => links.length),
          Object.keys(groups).length,
        )
        await checkIcons(version === 'modern' ? Object.keys(groups).length : 0)
        for (const [groupIndex, [name, group]] of Object.entries(groups).entries()) {
          await click('.widget-nav-list li:nth-child(' + (groupIndex + 1) + ') a')
          await page.waitForSelector(button)
          if (categoryIndex === 0 && groupIndex === 0) {
            const last = '.widget-smile-table tr:last-child td:last-child button'
            await page.hover(last)
            await checkTooltip('hint', last)
            await page.$eval('main', (el) => {
              el.scrollTop = 0
            })
            await page.waitForSelector('.widget-tooltip-hint', { hidden: true })
          }
          const { rendered, overflow, clipped } = await page.$$eval(button, (buttons) => {
            const main = document.querySelector('main')!
            return {
              rendered: buttons.map((el) => el.textContent),
              overflow: main.scrollWidth - main.clientWidth,
              clipped: buttons
                .filter(
                  (el) =>
                    el.scrollWidth > el.clientWidth + 1 ||
                    el.scrollHeight > el.clientHeight + 1,
                )
                .map((el) => el.textContent),
            }
          })
          const location = version + '/' + category + '/' + name
          assert.ok(overflow <= 1, location + ' overflows by ' + overflow + 'px')
          assert.deepEqual(clipped, [], location)

          assert.deepEqual(
            rendered.toSorted(),
            (version === 'original' ? group.list : [...new Set(group.list)]).toSorted(),
            category + '/' + name,
          )
          checked++
          await click(back)
          await page.waitForSelector(link)
        }
        await click(back)
        await page.waitForFunction(
          () => document.querySelector('h1')?.textContent === 'Categories:',
        )
      }
      console.log(browser, version, 'verified', checked, 'groups and their kaomoji')
    }
    const count = (await instance.pages()).length
    await click('[title="Detach the extension"]')
    for (let i = 0; i < 50 && (await instance.pages()).length === count; i++)
      await Bun.sleep(80)
    assert.equal((await instance.pages()).length, count + 1)
    assert.deepEqual(errors, [])
    console.log(
      await instance.version(),
      'passed navigation, switch, theme variants and persistence, About, hover, copy and detach',
    )
  } finally {
    await instance.close()
  }
}

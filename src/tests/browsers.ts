import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { realpathSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { launch } from 'puppeteer-core'
import { archive, firefoxId } from '../build/targets'
import manifest from '../../assets/public/manifest.json'
import library from '../../assets/public/data/emoticons.json'
import { welcomeV2Id } from '../store/notices'
import { messages } from '../i18n'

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
            'intl.locale.requested': 'en-US',
            'intl.accept_languages': 'ja, en-US',
            'extensions.webextensions.uuids': JSON.stringify({ [firefoxId]: uuid }),
          },
        }
      : {
          pipe: true,
          env: { ...process.env, LANG: 'en_US.UTF-8', LANGUAGE: 'en' },
          args: [
            '--lang=en-US',
            '--load-extension=' + dist,
            '--disable-extensions-except=' + dist,
          ],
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
    const link = '.library-categories a'
    const favorites = '.personal-categories a[href="/favorites"]'
    const custom = '.library-categories a[href="/list/custom"]'
    const customList = '.library-categories a[href^="/list/custom/"]'
    const enableFavorites = 'input[name=enableFavorites]'
    const listSettings = 'section[aria-labelledby="lists-heading"]'
    const customLists = listSettings + ' a[href="/settings/lists"]'
    const backupButtons = listSettings + ' .favorite-backup button'
    const back = '[aria-label="Back"]'
    const more = '[aria-label="More actions"]'
    const settings = '#page-actions button[aria-label="Settings"]'
    async function click(selector: string) {
      await page.waitForSelector(selector, { visible: true })
      await page.click(selector)
    }
    async function selectAction(selector: string) {
      await click(more)
      await click(selector)
    }
    await page.waitForSelector(link)
    assert.deepEqual(
      await page.$$eval('.page-nav-widget > button', (buttons) =>
        buttons.map((button) => button.getAttribute('aria-label')),
      ),
      ['More actions'],
    )
    assert.deepEqual(
      await page.$$eval('#page-actions button', (buttons) =>
        buttons.map((button) => button.getAttribute('aria-label')),
      ),
      ['Settings', 'Detach', 'About'],
    )
    assert.ok(await page.$(more + ' .codicon-three-bars'))
    await click(more)
    await page.waitForSelector('#page-actions:popover-open')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#page-actions', { hidden: true })
    assert.equal(await page.$$eval(link, (links) => links.length), 7)
    assert.equal(await page.$(favorites), null)
    assert.equal(await page.$(custom), null)
    const welcome = '.version-welcome'
    const dismiss = '.version-welcome button'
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
    await selectAction(settings)
    const theme = 'select[name=theme]'
    const variant = 'select[name=themeVariant]'
    async function navStyle() {
      return page.$eval('.page-nav', (nav) => {
        const title = nav.querySelector('h1')!
        const bar = getComputedStyle(nav)
        return [
          nav.getBoundingClientRect().height,
          title.offsetTop,
          getComputedStyle(title).font,
          bar.backgroundColor,
          bar.color,
          bar.borderBottom,
          bar.boxShadow,
        ]
      })
    }
    async function checkSettings(version: 'modern' | 'original', enabled: boolean) {
      await page.waitForSelector(theme)
      assert.deepEqual(
        await page.$$eval('.view-settings-page h2', (items) =>
          items.map((el) => (el as HTMLElement).innerText.trim()),
        ),
        ['Appearance', 'Features', 'Favorites', 'Custom Lists'],
      )
      assert.deepEqual(
        await page.$$eval(
          '.view-settings-page section:first-of-type :is(input,select)',
          (items) => items.map((el) => el.getAttribute('name')),
        ),
        ['theme', 'themeVariant', 'language'],
      )
      assert.deepEqual(
        await page.$$eval('select[name=language] option', (options) =>
          options.map((option) => [option.getAttribute('value'), option.textContent]),
        ),
        [
          ['auto', 'Browser language'],
          ['en', 'English'],
          ['ja', '日本語'],
        ],
      )
      assert.deepEqual(
        await page.$eval(theme, (select) => {
          const menu = select as HTMLSelectElement
          return [menu.value, ...Array.from(menu.options, (option) => option.text)]
        }),
        [version, 'Version 1 (2013)', 'Version 2 (2026)'],
      )
      assert.deepEqual(
        await page.$$eval('.feature-presets button', (buttons) =>
          buttons.map((button) => button.textContent),
        ),
        ['2013', '2026'],
      )
      const hints = await page.$$eval('.feature-switch', (rows) =>
        rows.map((row) => {
          const icon = row.querySelector<HTMLElement>('.codicon-info')!
          const input = row.querySelector('input')!
          return Boolean(
            icon.title &&
            icon.title ===
              document.getElementById(input.getAttribute('aria-describedby')!)
                ?.textContent,
          )
        }),
      )
      assert.deepEqual(hints, Array(enabled ? 5 : 3).fill(true))
      assert.deepEqual(
        await page.$eval(enableFavorites, (input) => {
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
        [enabled, String(enabled), 26, 16, 10],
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
    const originalPreset = '.feature-presets button:first-child'
    const modernPreset = '.feature-presets button:last-child'
    const chosenPreset = '.feature-presets button[aria-pressed=true]'
    async function applyPreset(selector: string) {
      await click(selector)
      await page.waitForSelector(selector + '[aria-pressed=true]')
    }
    await page.waitForSelector(originalPreset + '[aria-pressed=true]')
    if (firefox) assert.equal(await page.evaluate(() => navigator.languages[0]), 'ja')
    assert.equal(
      await page.$eval('select[name=language]', (el) => (el as HTMLSelectElement).value),
      'auto',
    )
    assert.equal(await page.$eval('html', (el) => el.lang), 'en')
    await applyPreset(modernPreset)
    assert.deepEqual(
      await page.$$eval('.feature-switch input', (inputs) =>
        inputs.map((input) => (input as HTMLInputElement).checked),
      ),
      [true, true, false, true, true],
    )
    await click(iconToggle)
    assert.equal(await page.$(chosenPreset), null)
    await applyPreset(originalPreset)
    await navigate()
    await page.waitForSelector(link)
    assert.equal(await page.$(favorites), null)
    assert.equal(await page.$(icons), null)
    await selectAction(settings)
    await checkSettings('modern', false)
    await click('#favorites-heading .codicon-info')
    await checkSettings('modern', false)
    const listLink = '.favorite-row .favorite-link'
    const newList = 'nav [aria-label="New list"]'
    assert.equal(
      await page.$eval(customLists, (el) => el.firstChild?.textContent?.trim()),
      'Edit Custom Lists',
    )
    async function checkOriginalEditor() {
      await click(customLists)
      await page.waitForSelector(newList)
      const popupHeight = () =>
        page.$eval('#app', (app) => app.getBoundingClientRect().height)
      assert.equal(await popupHeight(), 496)
      await click(newList)
      await page.waitForSelector('dialog[open]')
      assert.equal(await popupHeight(), 496)
      assert.ok(
        await page.$eval(
          'dialog',
          (dialog) => dialog.scrollHeight <= dialog.clientHeight,
        ),
      )
      await page.keyboard.press('Escape')
      await page.waitForSelector('dialog', { hidden: true })
      await click(back)
      await page.waitForSelector(theme)
    }
    await click(customLists)
    await page.waitForSelector(newList)
    await click(back)
    await click(enableFavorites)
    await page.waitForSelector('[name=startup]')
    assert.deepEqual(
      await page.$$eval(backupButtons, (buttons) =>
        buttons.map((el) => el.textContent.trim()),
      ),
      ['Backup', 'Import'],
    )
    // Headless browsers cannot interact with the system dialog. Substitute only
    // the chooser, then inspect the actual file or Firefox download payload.
    await page.evaluate((isFirefox) => {
      const state = document.body.dataset
      if (isFirefox) {
        Object.defineProperty(window, 'browser', {
          configurable: true,
          value: {
            permissions: {
              request({ permissions }: { permissions: string[] }) {
                state.requested = permissions.join(',')
                return state.allow === 'yes'
              },
            },
            downloads: {
              async download(options: {
                saveAs: boolean
                filename: string
                url: string
              }) {
                state.saveAs = String(options.saveAs)
                state.filename = options.filename
                state.exported = await (await fetch(options.url)).text()
              },
            },
          },
        })
      } else {
        Object.assign(window, {
          async showSaveFilePicker({ suggestedName }: { suggestedName: string }) {
            state.requested = 'picker'
            if (state.allow !== 'yes') throw new DOMException('Canceled', 'AbortError')
            state.filename = suggestedName
            const folder = await navigator.storage.getDirectory()
            return folder.getFileHandle('selected.json', { create: true })
          },
        })
      }
    }, firefox)
    const exportButton = backupButtons + ':first-child'
    await click(exportButton)
    await page.waitForFunction(() => document.body.dataset.requested)
    assert.equal(
      await page.evaluate(() => document.body.dataset.requested),
      firefox ? 'downloads' : 'picker',
    )
    assert.equal(await page.evaluate(() => document.body.dataset.filename ?? null), null)
    await page.evaluate(() => {
      document.body.dataset.allow = 'yes'
    })
    await click(exportButton)
    await page.waitForFunction(
      async (isFirefox) => {
        if (isFirefox) return Boolean(document.body.dataset.exported)
        const folder = await navigator.storage.getDirectory()
        const handle = await folder.getFileHandle('selected.json', { create: true })
        document.body.dataset.exported = await (await handle.getFile()).text()
        return Boolean(document.body.dataset.exported)
      },
      {},
      firefox,
    )
    const exported = await page.evaluate(() => {
      const { filename, saveAs, exported: json } = document.body.dataset
      return { filename, saveAs, json }
    })
    assert.equal(exported.filename, 'JapaneseEmoticons-favorites.json')
    if (firefox) assert.equal(exported.saveAs, 'true')
    assert.deepEqual(JSON.parse(exported.json!), {
      version: 1,
      pinned: [],
      lists: [],
    })
    await page.evaluate((id) => {
      localStorage.setItem('settings', JSON.stringify({ dismissedNoticeIds: [id] }))
      localStorage.setItem('currentVersion', '1.2')
    }, otherId)
    async function checkNoticeDate(container: string) {
      assert.deepEqual(
        await page.$eval(container + ' time', (el) => [
          el.getAttribute('datetime'),
          el.textContent.includes('2026'),
        ]),
        ['2026-12-21', true],
      )
    }
    async function checkWelcome() {
      await page.waitForSelector('.version-welcome + nav')
      await checkNoticeDate(welcome)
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
    await checkOriginalEditor()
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
    await selectAction(settings)
    await checkSettings('modern', true)
    assert.equal(await page.$('[data-reset-notice]'), null)
    assert.deepEqual(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem('settings')!).dismissedNoticeIds,
      ),
      [otherId, welcomeV2Id],
    )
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
    await click(iconToggle)
    await page.select(theme, 'original')
    await page.waitForFunction(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--color-base-bg00'),
    )
    await navigate()
    await page.waitForSelector(link)
    await selectAction(settings)
    await checkSettings('original', true)
    await checkOriginalEditor()
    assert.equal(
      await page.$eval(iconToggle, (el) => el.getAttribute('aria-checked')),
      'true',
    )
    await click(iconToggle)
    await click(back)
    await page.waitForSelector(link)
    assert.equal(await page.$(icons), null)
    const legacyHeights = await menuHeights()
    await selectAction(settings)
    await click(iconToggle)
    await click(back)
    await page.waitForSelector(icons)
    assert.deepEqual(await menuHeights(), legacyHeights)
    await selectAction(settings)
    await page.waitForSelector(variant)
    await checkVariant('dark')
    await page.focus(enableFavorites)
    await page.keyboard.press('Space')
    await page.waitForSelector('[name=startup]', { hidden: true })
    await checkSettings('original', false)
    await page.select(variant, 'light')
    await checkVariant('light')
    await page.select(variant, 'system')
    await checkVariant('system')
    await click(enableFavorites)
    await page.waitForSelector('[name=startup]')
    await page.select(theme, 'modern')
    await checkSettings('modern', true)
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
    await selectAction('[aria-label="About"]')
    await page.waitForSelector('footer')
    assert.ok(
      (await page.$eval('footer', (el) => el.textContent)).includes(manifest.version),
    )
    await click('footer .notices-link')
    await page.waitForSelector('.view-notices article')
    await checkNoticeDate('.view-notices article')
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
    assert.equal(await page.$('[title], [role=tooltip]'), null)
    async function checkFeedback(text: string, target: string) {
      await page.waitForFunction(
        (selector, expected) => {
          const cell = document.querySelector(selector)!
          const feedback = cell.querySelector('.copy-feedback')
          if (feedback?.textContent !== expected) return false
          const label = feedback.getBoundingClientRect()
          const bounds = cell.getBoundingClientRect()
          return (
            Math.abs(label.left - bounds.left) < 1 &&
            Math.abs(label.right - bounds.right) < 1 &&
            Math.abs(label.top - bounds.top) < 1 &&
            Math.abs(label.bottom - bounds.bottom) < 1
          )
        },
        {},
        target,
        text,
      )
    }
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
    await checkFeedback('Failed', button)
    assert.equal(await page.evaluate(() => document.body.dataset.copied ?? null), null)
    await click(button)
    await checkFeedback('Copied', button)
    assert.equal(await page.evaluate(() => document.body.dataset.copied), selected)
    await click(back)
    await page.waitForSelector(link)
    await click(back)
    await page.waitForFunction(
      () => document.querySelector('h1')?.textContent === 'Categories:',
    )
    // Follow the actual links. Use their order to cover Japanese and ampersand keys
    // without reproducing the router's URL encoding in the test.
    const favoriteHeadings = () =>
      page.$$eval('.favorites header strong', (items) =>
        items.map((el) => el.textContent),
      )
    const originalCells = new Map<string, unknown>()
    const languageSelect = 'select[name=language]'
    for (const [language, version] of [
      ['en', 'original'],
      ['en', 'modern'],
      ['ja', 'original'],
      ['ja', 'modern'],
    ] as const) {
      const t = messages[language]
      const names: Record<string, string> = t.library
      const goBack = '[aria-label="' + t.back + '"]'
      await click('button[popovertarget="page-actions"]')
      await click('#page-actions button:has(.codicon-gear)')
      await page.waitForSelector(theme)
      await page.select(theme, version)
      await page.select(languageSelect, language)
      await page.waitForSelector('html[lang="' + language + '"]')
      assert.equal(await page.$eval('h1', (el) => el.textContent), t.settings)
      await page.waitForFunction(
        (original) =>
          Boolean(
            getComputedStyle(document.documentElement).getPropertyValue(
              '--color-base-bg00',
            ),
          ) === original,
        {},
        version === 'original',
      )
      const settingsNav = await navStyle()
      await click(goBack)
      await page.waitForSelector(link)
      assert.deepEqual(
        await navStyle(),
        settingsNav,
        version + ' Settings and Categories navigation',
      )
      shapes.clear()
      await checkIcons(7)
      await page.waitForSelector(favorites)
      assert.ok(
        await page.$eval(
          '.personal-categories',
          (section) =>
            section.getBoundingClientRect().bottom <
            section.nextElementSibling!.getBoundingClientRect().top,
        ),
      )
      await click(favorites)
      await page.waitForSelector('.favorites')
      assert.deepEqual(await favoriteHeadings(), [t.pinned])
      await click(goBack)
      await page.waitForSelector(link)
      let checked = 0
      for (const [categoryIndex, [category, groups]] of Object.entries(
        library,
      ).entries()) {
        const categoryLink =
          '.library-categories li:nth-child(' + (categoryIndex + 1) + ') a'
        await click(categoryLink)
        await page.waitForFunction(
          (title) => document.querySelector('h1')?.textContent === title,
          {},
          t.heading(names[category]!),
        )
        assert.equal(
          await page.$$eval(link, (links) => links.length),
          Object.keys(groups).length,
        )
        await checkIcons(Object.keys(groups).length)
        for (const [groupIndex, [name, group]] of Object.entries(groups).entries()) {
          await click('.library-categories li:nth-child(' + (groupIndex + 1) + ') a')
          await page.waitForSelector(button)
          const { rendered, cells, overflow, clipped } = await page.$$eval(
            button,
            (buttons) => {
              const main = document.querySelector('main')!
              return {
                rendered: buttons.map((el) => el.textContent),
                cells: buttons.map((el) => {
                  const cell = el.closest('td')!
                  return [
                    el.textContent,
                    cell.colSpan,
                    cell.offsetLeft,
                    cell.offsetTop,
                    cell.offsetWidth,
                    cell.offsetHeight,
                    getComputedStyle(el).fontSize,
                  ]
                }),
                overflow: main.scrollWidth - main.clientWidth,
                clipped: buttons
                  .filter(
                    (el) =>
                      el.scrollWidth > el.clientWidth + 1 ||
                      el.scrollHeight > el.clientHeight + 1,
                  )
                  .map((el) => el.textContent),
              }
            },
          )
          assert.equal(
            await page.$eval('h1', (el) => el.textContent),
            t.heading(names[name]!),
          )
          const location = language + '/' + version + '/' + category + '/' + name
          assert.ok(overflow <= 1, location + ' overflows by ' + overflow + 'px')
          assert.deepEqual(clipped, [], location)

          assert.deepEqual(rendered.toSorted(), group.list.toSorted(), location)
          const key = category + '/' + name
          if (language === 'en' && version === 'original') originalCells.set(key, cells)
          else assert.deepEqual(cells, originalCells.get(key), location)
          checked++
          await click(goBack)
          await page.waitForSelector(link)
        }
        await click(goBack)
        await page.waitForFunction(
          (title) => document.querySelector('h1')?.textContent === title,
          {},
          t.heading(t.categories),
        )
      }
      console.log(
        browser,
        language,
        version,
        'verified',
        checked,
        'groups and their kaomoji',
      )
    }
    await click(link)
    await click('a[href$="/smile"]')
    await page.evaluate(() => delete document.body.dataset.copied)
    await click(button)
    await checkFeedback('コピー済み', button)
    assert.equal(await page.evaluate(() => document.body.dataset.copied), selected)
    await click('[aria-label="戻る"]')
    await page.waitForSelector(link)
    await click('[aria-label="戻る"]')
    await page.waitForSelector(favorites)
    await click('[aria-label="その他の操作"]')
    await click('[aria-label="設定"]')
    await page.waitForSelector(languageSelect)
    await page.select(languageSelect, 'en')
    await click(back)
    const grid = '.favorite-grid > button'
    const star = '.codicon-star-full'
    const pinnedFace = button + ' ' + star
    const option = '.favorite-options button'
    await click(link)
    await click('a[href$="/smile"]')
    await page.waitForSelector(button)
    const cellBounds = () =>
      page.$$eval(button, (items) =>
        items.map((item) => {
          const { x, y, width, height } = item.getBoundingClientRect()
          return [x, y, width, height]
        }),
      )
    const beforePin = await cellBounds()
    await page.click(button, { button: 'right' })
    await click(option)
    await page.waitForSelector('dialog', { hidden: true })
    await page.waitForSelector(pinnedFace, { visible: true })
    assert.deepEqual(await cellBounds(), beforePin)
    assert.ok(
      await page.$$eval(
        button,
        (items, face, selector) =>
          items.every(
            (item) =>
              Boolean(item.querySelector(selector)) === (item.textContent === face),
          ),
        selected,
        star,
      ),
    )
    await click(back)
    await page.waitForSelector(link)
    assert.equal(await page.$(favorites), null)
    await click(back)
    await click(favorites)
    await page.waitForSelector(grid)
    assert.equal(await page.$eval(grid, (el) => el.textContent), selected)
    assert.equal(await page.$(grid + ' ' + star), null)
    await click(grid)
    await checkFeedback('Copied', grid)
    await page.evaluate(() => delete document.body.dataset.copied)
    await click(grid)
    await page.waitForFunction(() => document.body.dataset.copied !== undefined)
    assert.equal(await page.evaluate(() => document.body.dataset.copied), selected)
    assert.deepEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem('favorites')!).usage),
      [],
    )
    assert.equal(await page.$(newList), null)
    await selectAction(settings)
    await click('[name=remember]')
    await click('[name=startup]')
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('favorites')!).startup,
    )
    await click(customLists)
    await click(newList)
    await page.type('dialog input', 'Draft')
    await page.type('dialog textarea', 'hello\nworld\nhello')
    const submit = 'dialog button[type=submit]'
    const editor = 'dialog[aria-label="Edit list"]'
    await click(submit)
    await click(listLink)
    await page.waitForSelector(editor)
    assert.equal(await page.$eval('h1', (el) => el.textContent), 'Custom Lists')
    assert.equal(await page.$eval('dialog input', (el) => el.value), 'Draft')
    assert.equal(await page.$eval('dialog textarea', (el) => el.value), 'hello\nworld')
    await page.type('dialog input', ' discarded')
    await page.keyboard.press('Escape')
    await page.waitForSelector(editor, { hidden: true })
    await click(listLink)
    await page.waitForSelector(editor)
    assert.equal(await page.$eval('dialog input', (el) => el.value), 'Draft')
    await page.$eval('dialog input', (el) => el.select())
    await page.keyboard.type('Faces')
    await page.$eval('dialog textarea', (el) => el.select())
    await page.keyboard.type('world\nhello')
    await click(submit)
    await page.waitForSelector(editor, { hidden: true })
    assert.equal(await page.$eval(listLink + ' span', (el) => el.textContent), 'Faces')
    await click(back)
    await page.waitForSelector(customLists)
    await click(back)
    await page.waitForSelector(grid)
    await click(back)
    await click(custom)
    await click(customList)
    await page.waitForSelector(button)
    await page.keyboard.down('Shift')
    await click(button)
    await page.waitForSelector(pinnedFace, { visible: true })
    await click(button)
    await page.keyboard.up('Shift')
    await page.waitForSelector(pinnedFace, { hidden: true })
    await click(button)
    await checkFeedback('Copied', button)
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('favorites')!).usage.length === 1,
    )
    await click(back)
    await page.waitForSelector(customList)
    await click(back)
    await click(favorites)
    await page.waitForSelector('.favorite-grid:nth-of-type(2) > button')
    assert.deepEqual(await favoriteHeadings(), ['Pinned', 'Frequently used'])
    assert.deepEqual(await page.$$eval(grid, (els) => els.map((el) => el.textContent)), [
      selected,
      'world',
    ])
    await navigate()
    await page.waitForFunction(
      () => document.querySelector('h1')?.textContent === 'Favorites',
    )
    await selectAction(settings)
    await page.waitForSelector('.favorite-usage')
    await click(enableFavorites)
    await page.waitForSelector('[name=startup]', { hidden: true })
    await click(customLists)
    await page.waitForSelector(listLink)
    assert.equal(
      await page.$eval('.favorite-row .favorite-link span', (el) => el.textContent),
      'Faces',
    )
    await click(back)
    await page.waitForSelector(backupButtons)
    await click(back)
    await page.waitForSelector(link)
    assert.equal(await page.$(favorites), null)
    await navigate()
    await page.waitForSelector(link)
    assert.equal(await page.$(favorites), null)
    await click(custom)
    await page.waitForSelector(customList)
    assert.equal(await page.$eval(customList, (el) => el.textContent), 'Faces')
    assert.equal(await page.$(newList), null)
    await click(customList)
    await page.waitForSelector(button)
    assert.equal(await page.$eval('h1', (el) => el.textContent), 'Faces:')
    assert.equal(
      await page.$(
        '.favorite-row, [aria-label="Rename list"], [aria-label="Add kaomoji"]',
      ),
      null,
    )
    assert.deepEqual(
      await page.$$eval(button, (els) => els.map((el) => el.textContent)),
      ['world', 'hello'],
    )
    await click(button)
    await checkFeedback('Copied', button)
    await click(back)
    await page.waitForSelector(customList)
    await click(back)
    await page.waitForSelector(custom)
    await click(link)
    await click('a[href$="/smile"]')
    await page.waitForSelector(button)
    assert.equal(await page.$(button + '[aria-haspopup]'), null)
    assert.equal(await page.$(pinnedFace), null)
    await click(button)
    await checkFeedback('Copied', button)
    await selectAction(settings)
    await click(enableFavorites)
    await page.waitForSelector('[name=startup]')
    await navigate()
    await page.waitForSelector(grid)
    assert.deepEqual(await page.$$eval(grid, (els) => els.map((el) => el.textContent)), [
      selected,
      'world',
    ])
    assert.equal(await page.$(listLink), null)
    assert.equal(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem('favorites')!).usage.length,
      ),
      1,
    )
    await selectAction(settings)
    await applyPreset(originalPreset)
    await checkSettings('modern', false)
    await navigate()
    await page.waitForSelector(link)
    assert.equal(await page.$(favorites), null)
    assert.equal(await page.$(custom), null)
    assert.equal(await page.$(icons), null)
    await selectAction(settings)
    await applyPreset(modernPreset)
    await checkSettings('modern', true)
    const startup = '[name=startup]'
    assert.equal(
      await page.$eval(startup, (el) => (el as HTMLInputElement).checked),
      false,
    )
    await click(startup)
    await page.waitForSelector(startup + ':checked')
    assert.equal(await page.$(chosenPreset), null)
    await applyPreset(modernPreset)
    assert.equal(
      await page.$eval(startup, (el) => (el as HTMLInputElement).checked),
      false,
    )
    await page.waitForSelector('.favorite-usage')
    await click(back)
    await click(favorites)
    await page.waitForSelector('.favorite-grid:nth-of-type(2) > button')
    await selectAction(settings)
    const usage = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('favorites')!).usage)
    const savedUsage = await usage()
    const pause = async () => {
      await click('[name=remember]')
      await page.waitForSelector('[name=remember]:not(:checked)')
    }
    await pause()
    await navigate()
    await click(favorites)
    await page.waitForSelector(grid)
    assert.deepEqual(await favoriteHeadings(), ['Pinned'])
    await click(grid)
    await checkFeedback('Copied', grid)
    assert.deepEqual(await usage(), savedUsage)
    await selectAction(settings)
    await click('[name=remember]')
    await page.waitForSelector('[name=remember]:checked')
    await click(back)
    await page.waitForSelector('.favorite-grid:nth-of-type(2) > button')
    assert.deepEqual(await page.$$eval(grid, (els) => els.map((el) => el.textContent)), [
      selected,
      'world',
    ])
    await selectAction(settings)
    await pause()
    await click('.favorite-usage button')
    await page.waitForSelector('.favorite-usage', { hidden: true })
    assert.deepEqual(await usage(), [])
    await click(back)
    await page.waitForSelector('.favorites')
    assert.deepEqual(await favoriteHeadings(), ['Pinned'])
    assert.deepEqual(await page.$$eval(grid, (els) => els.map((el) => el.textContent)), [
      selected,
    ])
    await click(back)
    await page.waitForSelector(favorites)
    await page.waitForSelector(link)
    assert.deepEqual(
      await page.$$eval('.personal-categories a', (els) =>
        els.map((el) => el.textContent),
      ),
      ['Favorites'],
    )
    assert.equal(
      await page.$eval('.library-categories li:last-child a', (el) => el.textContent),
      'Custom',
    )
    assert.equal(
      await page.$$eval('.library-categories .category-icon', (els) => els.length),
      8,
    )
    console.log(
      browser,
      'verified pinning, custom lists, ordering, copy feedback, usage and startup',
    )
    const existing = await instance.pages()
    const count = existing.length
    await selectAction('[aria-label="Detach"]')
    for (let i = 0; i < 50 && (await instance.pages()).length === count; i++)
      await Bun.sleep(80)
    assert.equal((await instance.pages()).length, count + 1)
    const detached = (await instance.pages()).find((p) => !existing.includes(p))!
    await detached.waitForSelector(link)
    await selectAction(settings)
    await page.waitForSelector(languageSelect)
    await page.select(languageSelect, 'ja')
    await detached.waitForSelector('html[lang="ja"]')
    assert.equal(
      await detached.$eval(favorites, (el) => el.textContent.trim()),
      'お気に入り',
    )
    await click(customLists)
    await page.waitForSelector(listLink)
    assert.equal(
      await page.$eval('.favorite-row .favorite-link span', (el) => el.textContent),
      'Faces',
    )
    await click('[aria-label="新しいリスト"]')
    await click('dialog button[type=submit]')
    await page.waitForSelector('dialog [role=alert]')
    assert.equal(
      await page.$eval('dialog [role=alert]', (el) => el.textContent),
      'リスト名を入力してください。',
    )
    await navigate()
    await page.waitForSelector('html[lang="ja"] .library-categories')
    assert.equal(await page.$eval('h1', (el) => el.textContent), 'カテゴリー')
    await click('[aria-label="その他の操作"]')
    await click('[aria-label="この拡張機能について"]')
    await click('footer .notices-link')
    await page.waitForSelector('.view-notices')
    assert.match(
      await page.$eval('article', (el) => el.textContent),
      /2013 年にこの拡張機能を作った本人です/,
    )
    await click('article a[href="/settings"]')
    await page.waitForSelector(languageSelect)
    await page.select(languageSelect, 'en')
    await navigate()
    await page.waitForSelector('html[lang="en"] .library-categories')
    await detached.waitForSelector('html[lang="en"]')
    await selectAction(settings)
    await page.waitForSelector(languageSelect)
    assert.equal(
      await page.$eval(languageSelect, (el) => (el as HTMLSelectElement).value),
      'en',
    )
    await page.select(languageSelect, 'auto')
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('settings')!).language === 'auto',
    )
    assert.equal(await page.$eval('html', (el) => el.lang), 'en')
    assert.deepEqual(errors, [])
    console.log(
      await instance.version(),
      'passed navigation, switch, theme variants and persistence, About, copy and detach',
    )
  } finally {
    await instance.close()
  }
}

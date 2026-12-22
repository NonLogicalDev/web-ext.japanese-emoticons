import { archive, firefoxManifest } from '../build/targets'
import { afterAll, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { packageExtensions } from '../build/package'
import { unzipSync } from 'fflate'
import manifest from '../../assets/public/manifest.json'

// Nix checks the actual release artifacts. Local tests use temporary ZIPs.
const directory =
  process.env.ARCHIVE_DIR ?? mkdtempSync(join(tmpdir(), 'emoticons-test-'))
if (process.env.ARCHIVE_DIR === undefined) {
  afterAll(() => rmSync(directory, { recursive: true, force: true }))
  packageExtensions(directory)
}
const zip = unzipSync(readFileSync(join(directory, archive('chrome'))))
function zipEntry(files: ReturnType<typeof unzipSync>, name: string) {
  const contents = files[name]
  if (!contents) throw new Error('Missing ZIP entry: ' + name)
  return contents
}
const text = (name: string) => new TextDecoder().decode(zipEntry(zip, name))

test('the ZIP matches the unpacked build byte for byte', () => {
  const files = readdirSync('dist', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.slice('dist/'.length))
  expect(Object.keys(zip)).toEqual(files.toSorted())
  for (const file of files)
    expect(Buffer.from(zipEntry(zip, file)).equals(readFileSync('dist/' + file))).toBe(
      true,
    )
})

test('Chrome can resolve the popup, local scripts, icons and fonts', () => {
  expect(JSON.parse(text('manifest.json'))).toEqual(manifest)
  expect(manifest.manifest_version).toBe(3)
  const popup = text(manifest.action.default_popup)
  const scripts = Array.from(
    popup.matchAll(/<script[^>]*src="([^"]+)"/g),
    (match) => match[1] ?? '',
  )
  expect(scripts.length).toBeGreaterThan(0)
  for (const path of [
    ...scripts,
    ...Object.values(manifest.icons),
    ...Object.values(manifest.action.default_icon),
    'fonts/codicon.css',
    'fonts/codicon.ttf',
  ]) {
    expect(zip[path.replace(/^\//, '')]?.length).toBeGreaterThan(0)
  }
  expect(popup).not.toMatch(/<script[^>]*>\s*[^<\s]/)
})

test('both browser packages contain English and Japanese toolbar text', () => {
  expect(manifest.default_locale).toBe('en')
  const firefox = unzipSync(readFileSync(join(directory, archive('firefox'))))
  for (const language of ['en', 'ja']) {
    const path = '_locales/' + language + '/messages.json'
    expect(zipEntry(firefox, path)).toEqual(zipEntry(zip, path))
    const labels = JSON.parse(text(path))
    for (const token of [manifest.description, manifest.action.default_title]) {
      const key = token.match(/^__MSG_(.+)__$/)?.[1] ?? ''
      expect(labels[key].message).toMatch(
        language === 'ja' ? /[ぁ-んァ-ン一-龯]/ : /[a-z]/,
      )
    }
  }
})

test('no analytics or host permissions ship in the production bundle', () => {
  expect(manifest).not.toHaveProperty('host_permissions')
  expect(manifest).not.toHaveProperty('permissions')
  for (const path of Object.keys(zip).filter((name) => /\.(js|html|css)$/.test(name))) {
    expect(text(path)).not.toMatch(/google-analytics\.com|UA-42243080-3|react-ga/)
  }
})

test('all categories and their kaomoji survive packaging', () => {
  const data = text('data/emoticons.json')
  expect(data).toEqual(readFileSync('assets/public/data/emoticons.json', 'utf8'))
  const groups = Object.values(
    JSON.parse(data) as Record<string, Record<string, { list: string[] }>>,
  )
  expect(groups.length).toBeGreaterThan(0)
  for (const category of groups) {
    expect(Object.keys(category).length).toBeGreaterThan(0)
    for (const group of Object.values(category)) {
      expect(group.list.length).toBeGreaterThan(0)
      expect(
        group.list.every((entry) => typeof entry === 'string' && entry.length > 0),
      ).toBe(true)
    }
  }
})

test('only Firefox requests optional downloads access for Save As', () => {
  const firefox = unzipSync(readFileSync(join(directory, archive('firefox'))))
  expect(Object.keys(firefox)).toEqual(Object.keys(zip))
  const { browser_specific_settings, optional_permissions, ...shared } = JSON.parse(
    new TextDecoder().decode(zipEntry(firefox, 'manifest.json')),
  )
  expect(shared).toEqual(manifest)
  expect(manifest).not.toHaveProperty('optional_permissions')
  expect(optional_permissions).toEqual(['downloads'])
  expect(browser_specific_settings).toEqual(firefoxManifest.browser_specific_settings)
  for (const file in firefox) {
    if (file !== 'manifest.json')
      expect(Buffer.from(zipEntry(firefox, file)).equals(zipEntry(zip, file))).toBe(true)
  }
})

test('design originals and screenshots stay outside the extension', () => {
  const runtime = readdirSync('assets/public', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.slice('assets/public/'.length))
  const entries = Object.keys(zip).filter(
    (name) => name !== 'index.html' && !/^assets\/index-[\w-]+\.js$/.test(name),
  )
  expect(entries.toSorted()).toEqual(runtime.toSorted())
})

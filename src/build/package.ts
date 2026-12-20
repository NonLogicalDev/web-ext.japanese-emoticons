import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { zipSync, strToU8 } from 'fflate'
import { archive, firefoxManifest } from './targets'

export function packageExtensions(directory: string) {
  const files = readdirSync('dist', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.slice('dist/'.length))
    .toSorted()
  const contents = Object.fromEntries(
    files.map((file) => [file, readFileSync('dist/' + file)]),
  )

  // ZIP timestamps use local calendar fields. Keep them fixed across build machines.
  mkdirSync(directory, { recursive: true })
  for (const target of ['chrome', 'firefox'] as const) {
    const payload =
      target === 'chrome'
        ? contents
        : {
            ...contents,
            'manifest.json': strToU8(JSON.stringify(firefoxManifest, null, 2) + '\n'),
          }
    writeFileSync(
      join(directory, archive(target)),
      zipSync(payload, { mtime: new Date(1980, 0, 1) }),
    )
  }
}

if (import.meta.main) {
  const directory = process.argv[2]
  if (!directory) throw new Error('Provide an archive destination')
  packageExtensions(directory)
}

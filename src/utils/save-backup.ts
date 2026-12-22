const filename = 'JapaneseEmoticons-favorites.json'

type SaveWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName: string
    types: { description: string; accept: Record<string, string[]> }[]
  }) => Promise<FileSystemFileHandle>
  browser?: Pick<typeof chrome, 'permissions' | 'downloads'>
}

export async function saveBackup(json: string) {
  const host: SaveWindow = window
  if (host.showSaveFilePicker) {
    const file = await host.showSaveFilePicker({
      suggestedName: filename,
      types: [
        { description: 'Favorites backup', accept: { 'application/json': ['.json'] } },
      ],
    })
    const stream = await file.createWritable()
    await stream.write(json)
    await stream.close()
    return
  }

  // Firefox exposes Save As through its downloads API.
  const { browser } = host
  if (!browser) throw new Error('No file picker available')
  if (!(await browser.permissions.request({ permissions: ['downloads'] }))) return

  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  try {
    await browser.downloads.download({ url, filename, saveAs: true })
  } finally {
    URL.revokeObjectURL(url)
  }
}

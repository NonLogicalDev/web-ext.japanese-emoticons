import manifest from '../../assets/public/manifest.json'

export const firefoxId = 'japanese-emoticons@nonlogical.dev'
export const firefoxManifest = {
  ...manifest,
  optional_permissions: ['downloads'],
  browser_specific_settings: {
    gecko: {
      id: firefoxId,
      strict_min_version: '140.0',
      data_collection_permissions: { required: ['none'] },
    },
  },
}

export function archive(target: 'chrome' | 'firefox') {
  return `${manifest.name.toLowerCase()}-${manifest.version}-${target}.zip`
}

# JapaneseEmoticons 2.1.0 reviewer instructions

Use Linux x86-64 with Bun 1.5.0. Extract the source ZIP into an empty directory and run these commands from the directory containing package.json. The install needs access to the npm registry. The build uses the checked-in lockfile and runs Vite and TypeScript through Bun.

```sh
bun install --frozen-lockfile --ignore-scripts
bun run build
bun src/build/package.ts out
bun test
```

Compare `out/japaneseemoticons-2.1.0-firefox.zip` with the submitted Firefox package. The Chrome ZIP contains the same files with a different manifest. The build needs no credentials or signing keys.

Alternatively, with Nix and flakes enabled, run `nix build 'path:.'` from the extracted directory. The ZIPs appear under `result/`. The flake pins Bun, installs the locked dependencies and runs the tests.

## Review the extension

1. Open the toolbar popup and choose Animal Emoticons → Cats. Click a face and paste it into a text editor. The picker writes only the selected text and never reads the clipboard.
2. Open Settings. Switch between Version 1 and Version 2, change the color scheme and reopen the popup to check persistence. Both themes support category icons.
3. Use the windows button to keep the picker open in a separate window. No account or site permission is needed.
4. Enable Favorites in Settings. Shift-click a face to pin it. Turn on **Remember frequently used kaomoji** and copy an unpinned face. Turning the switch off hides the list and pauses tracking. **Clear list** deletes the usage scores.
5. Under **Settings → Custom Lists**, create a list and choose **Backup**. Firefox requests the optional `downloads` permission to open its Save As dialog. The JSON file includes pins and lists only.

## Source and validation notes

- The code starts in src/index.ts. The picker loads only its packaged assets, including assets/public/data/emoticons.json. The About page opens external credits only when clicked.
- src/views/App.tsx uses React Router with a fixed MemoryRouter route list. The minified React Router bundle includes a dynamic import helper. The picker uses local components and has no remote route modules.
- React DOM includes two innerHTML assignments in its rendering code. The picker renders kaomoji as text and does not use dangerouslySetInnerHTML.
- This submission targets desktop Firefox 140 and later. The Android compatibility warning concerns data_collection_permissions on older Android versions. The desktop manifest declares no data collection.

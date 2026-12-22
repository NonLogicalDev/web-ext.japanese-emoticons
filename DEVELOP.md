# Developing [Japanese Emoticons](README.md)

## Install from source

With Nix flakes enabled, run this in the checkout on Apple Silicon macOS or on x86-64 or ARM64 Linux.

```sh
nix run .#run-webext-build ./dist
```

Nix builds and tests the extension, copies the unpacked Chrome files into `./dist` and prints the Firefox ZIP path. You can pass a different destination. Use a dedicated directory because each update replaces its contents. The command accepts an empty directory or a previous build and refuses symlinks.

| Browser | How to load the build |
| --- | --- |
| Chrome or Chromium | Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select `dist/`. Click **Reload** after rebuilding. |
| Firefox | Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and select the Firefox ZIP printed by the command. Repeat after restarting Firefox. |

Both archives are unsigned. Only the Firefox manifest includes Gecko settings.

## Build and test

The [flake](flake.nix) pins the build tools for `aarch64-darwin`, `aarch64-linux` and `x86_64-linux`. Nix provides Python for the build and installer scripts embedded in [default.nix](default.nix). The build fetches the [locked dependencies](bun.lock) into a fixed-output cache, installs them offline with lifecycle scripts disabled, checks TypeScript and runs Vite. [Packaging](src/build/package.ts) sorts the ZIP entries and normalizes their timestamps.

```sh
nix build .
nix flake check
nix build . --rebuild
nix fmt -- --check default.nix flake.nix
```

`nix build .` creates a `result` link to the Nix package. It contains the unpacked extension in `result/dist/` and the archives `result/japaneseemoticons-2.1.0-chrome.zip` and `result/japaneseemoticons-2.1.0-firefox.zip`. The flake checks cover first installation, updates, custom destinations, stale file cleanup and rejection of unrelated files and symlinks.

## Develop with Bun

```sh
nix develop
bun install --frozen-lockfile --ignore-scripts
bun run dev
```

Use `bun run watch` for a continuous unpacked build. Run `bun run test` to build and test locally, or `bun test` to check existing output. Local builds write to `dist/`. The tests create temporary ZIPs and remove them afterward. Reload the extension after changes.

### Lint and formatting

After installing the locked dependencies, run `nix develop -c bun run lint` from the checkout. The command runs both TypeScript projects, Prettier, Oxlint with React and accessibility checks, Statix, deadnix and Alejandra. Run `bun run fmt` inside the development shell to format the source files.

### Styles

Vite loads [shared CSS](src/theme.css) and the selected [Version 1 (2013)](src/styles-old.css) or [Version 2 (2026)](src/styles.css) stylesheet as inline text. [Settings](src/views/pages/ViewSettings.css) has its own styles. Native nesting groups related selectors. The shared stylesheet sets the color scheme and each theme uses `light-dark()` for its palette. The [archived Less file](assets/design/reference.less) preserves the original artwork reference and stays outside the build.

### Languages

**Settings → Language** switches the popup and detached picker between English and 日本語. **Browser language** is the default. It selects Japanese only when the browser interface is in Japanese. Other interfaces use English. Explicit language choices take precedence. Both translations ship with the extension.

To add a language, copy the [English catalog](src/i18n/en.tsx), follow the [Japanese example](src/i18n/ja.tsx) and register the catalog in [messages](src/i18n/index.ts). Use the language’s own name for `nativeName`. Keep library keys unchanged so translated labels open the same groups. The catalog functions accept React elements for links, so each translation can put them in the right place.

The browser chooses the toolbar title and extension description from [the manifest translations](assets/public/_locales/) using its own language. Add a matching `messages.json` there.

### Browser tests

To exercise the [browser tests](src/tests/browsers.ts), put Chromium and Firefox on PATH or set `CHROMIUM` and `FIREFOX` to their executable paths. Run `nix build .` followed by `bun run test:browser` to test the package in `result/`. Set `OUT_DIR` to test another package directory. Each browser starts with a temporary profile. The test enables WebDriver system access only for the Firefox child process.

The [tests](src/tests/) cover settings migration, malformed settings, row layout, packaging and Firefox manifest differences. Both browser suites simulate an upgrade from Version 1.2, check the welcome banner and category icons, and visit every group in both themes and languages. They compare the displayed entries to the source collection and check for clipping. They also check theme persistence, clipboard failure and retry, the About page and the detached window.

### Checking a Version 1 upgrade

An in-place upgrade keeps the extension’s local storage. The [settings loader](src/store/settings.ts) recognizes a Version 1 `currentVersion` or, on older installs, a tutorial flag. It selects Version 1 (2013) unless the user has already chosen a theme. The Version 2.0 welcome stays above navigation until dismissed. You can reread it under **☰ → About → Notices**. Loading an unpacked copy under a different extension ID starts with a fresh profile.

Both themes use the [Version 1.2 table layout](src/utils/table-layout.ts). Repeated entries keep their original slots so other kaomoji stay in place. The picker appends entries that Version 1.2 skipped. The browser tests compare each cell’s position, dimensions and font size across themes. Use the same browser and fonts when comparing builds because glyph widths affect column spans.

The **2013** preset turns off category icons, Favorites, frequently used kaomoji and the Custom category. The **2026** preset turns them on. Both turn off **Open Favorites on startup**. Each switch remains editable. Neither preset changes the theme, pins or list contents. Turning off **Remember frequently used kaomoji** pauses tracking and hides the list. **Clear list** deletes the saved counts even when tracking is paused.

### Custom lists and backups

In **Settings → Custom Lists → Edit Custom Lists**, choose **+** to create a list or click a list to edit its name and kaomoji. Each line is one entry. Creating or importing the first list turns on the Custom category. Open **Categories → Custom** to pick a list and copy its kaomoji. Custom works even when Favorites is off. **Settings → Custom Lists → Backup** opens a file chooser for a JSON file containing pins and lists. Usage and settings stay out of the backup. Chrome uses `showSaveFilePicker`. Firefox requests the optional `downloads` permission when you export and passes `saveAs: true` to `downloads.download`. Canceling the chooser or denying access leaves the collection unchanged.

### Adding notices

Give each [notice](src/views/Notices.tsx) a permanent UUID in [notices.ts](src/store/notices.ts). Set its publication date in YYYY-MM-DD format. Keep the ID and date when editing an existing message. The popup shows the first eligible notice whose ID is absent from `dismissedNoticeIds`. **About → Notices** lists every message without changing dismissal state.

## Update dependencies

After changing dependencies, commit the updated Bun lockfile. For each system, set `depsHash` in [default.nix](default.nix) to `lib.fakeHash`, run `nix build .` on that system, review the changed packages and replace the placeholder with the reported hash. The [Bun runtime](default.nix) follows the package manager version in [package.json](package.json). Update each system’s `runtimeHash` when changing that version.

## Assets

- [Public files](assets/public/) ship with the extension. This includes the manifest, icons, fonts, images and emoticon collection.
- [Design files](assets/design/) include the original layered artwork, promotional graphics, icon archive and reference stylesheet.
- [Screenshots](assets/screenshots/) include the current README images and the original 2013 captures. Each current view has a light and dark PNG captured at twice the popup’s display resolution.

Vite copies only the public files. The Nix package excludes the design and screenshot directories from its source inputs.

### Extension icons

The [grayscale SVG](assets/design/icons/appicon-gray.svg) supplies the 16 and 19 px toolbar icons. The [red SVG](assets/design/icons/appicon-red.svg) supplies the larger sizes. Both use paths for the face so the rendering is independent of installed fonts.

After editing either SVG, run `nix shell --inputs-from . nixpkgs#librsvg` from the project root. In that shell, regenerate the packaged PNGs with the following commands.

```sh
for size in 16 19 32 48 98 128; do
  variant=red
  if [ "$size" -lt 32 ]; then variant=gray; fi
  rsvg-convert -w "$size" -h "$size" -o "assets/public/icons/appicon$size.png" "assets/design/icons/appicon-$variant.svg"
done
```

For the 64 px Firefox listing icon, run `rsvg-convert -w 64 -h 64 -o release/2.1.0/store/icon-64.png assets/design/icons/appicon-red.svg` with the store kit in place. Review the icons against light and dark backgrounds before rebuilding.

## Publishing

See the [store checklist](docs/publish/README.md) for Chrome upload signing, Firefox source review, privacy disclosures and store listings.

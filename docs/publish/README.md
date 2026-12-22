# Publish JapaneseEmoticons 2.1.0

Keep the existing [Chrome Web Store item](https://chromewebstore.google.com/detail/japaneseemoticons/fomablkkbmbjodfinocpjfakdieacgji) so installed copies receive the update.

## Before uploading

- Run `nix build .`, `nix flake check`, `nix develop -c bun run lint` and the browser tests described in DEVELOP.md. The unsigned archives are in result/.
- Publish the [privacy policy](privacy.md) at a stable public URL. Check that it opens while signed out. [Chrome requires disclosure of local data handling](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq).
- Review the [listing text](listing.md), credits, distribution rights for the collection and artwork, and account declarations. Keep the current Chrome listing’s audience and visibility unless you intend to change them.
- Use the four numbered 1280 × 800 screenshots in order. Use the 128 px icon and the original 440 × 280 promo tile for Chrome. Leave the optional marquee empty. Firefox can use the 64 px icon. See [Chrome image requirements](https://developer.chrome.com/docs/webstore/images) and [Firefox listing guidance](https://extensionworkshop.com/documentation/develop/create-an-appealing-listing/).

## Chrome upload key

[Verified CRX Uploads](https://developer.chrome.com/docs/webstore/update) protects updates even if someone gains access to the developer account. After enrollment, every package update needs a CRX signed with the enrolled upload key. Replacing a lost key through store support can take up to a week.

1. Save the private PEM as a [1Password Document](https://support.1password.com/files/) in a private vault. Keep it separate from the Google account. Never put the private file in the checkout, a Nix input, an upload or an issue.
2. Download the saved document into a private directory outside the checkout. Set its mode to 0600. Set `key` to the absolute path of this restored file. From the repository root, compare its public key to the one used for the signed package.

   ```sh
   chmod 600 "$key"
   openssl pkey -in "$key" -pubout | cmp - release/2.0.1/chrome/upload-public.pem
   ```

3. A successful comparison prints nothing and exits with status zero. Resolve any mismatch before enrollment. Keep the vault copy and remove temporary private copies after checking recovery.
4. In the [Chrome developer dashboard](https://chrome.google.com/webstore/devconsole), select JapaneseEmoticons → Package → Verified CRX Uploads → Opt In. Paste the entire **public** PEM including both boundary lines. Enroll once.
5. Choose Upload New Package and upload the signed Chrome CRX. Until enrollment the existing listing also accepts the Chrome ZIP. Keep the store item ID `fomablkkbmbjodfinocpjfakdieacgji`.

For later releases, bump the manifest version, restore the same private key, and run the command below from the checkout. Supply a fresh output path each time. Set CHROME to the full browser executable path if Chrome or Chromium is outside the default search paths.

```sh
mkdir -p release
nix run .#sign-crx -- "$key" ./release/update.crx
```

The signing command runs locally after the Nix build. Chromium signs a temporary copy of the packaged extension. The command checks the CRX3 header and compares each packaged file with the Nix output before writing the result.

## Chrome privacy fields

- **Single purpose** — Browse a bundled library of Japanese text emoticons and copy the selected kaomoji to the clipboard.
- **Permissions** — No host permissions or optional permissions. The picker writes the clicked text to the clipboard in response to a user action.
- **Remote code** — No. Scripts, styles, fonts, icons and the kaomoji collection ship in the extension.
- **Data use** — Preferences, dismissed notices, pins, custom lists and optional usage scores stay in the browser profile. Users can save pins and lists to a JSON file. The extension sends no user data to the developer or third parties. Disclose local storage in the policy. Review and certify the dashboard statements against the actual release.

## Firefox desktop

1. In the [Mozilla developer hub](https://addons.mozilla.org/developers/), check for an existing listing with ID `japanese-emoticons@nonlogical.dev`. Update that entry if present. Otherwise choose a new listed desktop add-on. The minimum Firefox version is 140.
2. Submit the Firefox package ZIP. Provide the separate source ZIP for [source review](https://extensionworkshop.com/documentation/publish/source-code-submission/). The [reviewer instructions](review.md) are also in the source ZIP as README.md.
3. Use the listing copy and privacy policy above. Choose a suitable category such as Social & Communication. Confirm the project’s GPLv3 license and the manifest’s no-data-collection declaration. Check distribution regions, trader status and support details.
4. Review the validation results and [submission steps](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/). Mozilla signs the Firefox package. Save the approved XPI and check installation after review.

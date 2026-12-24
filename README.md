# Receipts: build, deploy, set up

## What it is
A phone web app (PWA) that photographs receipts, straightens and cleans the image so the paper can be thrown away, reads merchant, date, total, GST and category with Claude, and files each receipt under a category plus any number of tags (sections). Data lives on the phone in IndexedDB. Backup is a zip export, or automatic Google Drive sync through the App Data relay. Hosted on GitHub Pages at https://jules1342.github.io/receipts/.

## Files
- `receipts.html` is the only source file. Edit this.
- `_build/build.js` compiles it into `app/index.html` with React inlined. Never edit `app/index.html` by hand.
- `_build/icons.js` regenerates the two icons. `_build/serve.js` is a local test server.
- `app/` is the folder that deploys. It holds `index.html`, `manifest.webmanifest`, `sw.js`, two icons, and `pdf/`.
- `app/pdf/` is pdf.js 6.5.438 (the legacy build of `pdfjs-dist`, `.mjs` renamed to `.js`), its fonts and its image decoders. It loads only when a PDF is added. The service worker caches it, so to upgrade it, use a new folder name.

## Build
```bash
node "C:\Users\julia\⚡Claude Cowork\Projects\Personal\App Development\Receipts\_build\build.js"
```
Bump `BUILD_VERSION` in `receipts.html` before every ship. Settings, Diagnostics shows the running build string on the phone, so you can tell what is live. The build refuses to write if the compiled code fails to parse, if a CDN reference survives, or if an em dash is in the source.

## Test locally
```bash
node "C:\Users\julia\⚡Claude Cowork\Projects\Personal\App Development\Receipts\_build\serve.js" 5178
```
Then open http://localhost:5178 on this PC. The camera only works on https or localhost, so on the phone use the live site.

## Deploy: GitHub Pages
The project is a git repo pushed to `github.com/jules1342/receipts`. A GitHub Actions workflow (`.github/workflows/pages.yml`) publishes the `app/` folder on every push to `main`. The fixed address is:

    https://jules1342.github.io/receipts/

To ship a change: edit `receipts.html`, bump `BUILD_VERSION`, build, then commit and push. `_build/deploy.cmd` does the build, commit and push in one go. The site updates about a minute after the push; the phone picks it up on the next open (the service worker fetches the page network-first).

## Install on the phone
Open the site in Chrome on Android, tap the menu, Add to Home screen, Install. It opens full screen and works offline. Allow the camera when asked.

## Background reading
The + button opens the camera. Each photo is saved at once as its own receipt with `readState: 'queued'`. The `reader` in `receipts.html` then crops and reads it. A receipt stays queued while the phone is offline, Claude is busy, or the key is missing, and the reader tries again on the next open. Android can pause the app in the background, so a read can finish only when the app opens again.

The uncropped photo stays on the phone (`originals`) until the receipt is checked, or for 30 days if it read cleanly. It never goes to Drive or into an export. **Fix crop** on the receipt uses it.

## PDFs and sharing
A PDF becomes one page image for each page, to a maximum of 20. Claude reads the first 8. The PDF itself is not kept. Android offers Receipts in the share sheet for PDFs and images, through `share_target` in the manifest and `takeShare` in `sw.js`. An installed app can take a day or more to show a manifest change.

## Claude API key
Settings, paste the key from console.anthropic.com. It stays in the browser storage on the phone and calls go straight to Anthropic. Extraction uses `claude-opus-5-6` at low effort with a JSON schema, at an estimated two to four cents a receipt. Anthropic keeps Opus 5.6 requests for 30 days.

## Google Drive sync
Sync goes through the **App Data relay**, a small Google Apps Script in Julian's Google account that does the Drive work, so the phone never signs in to Google and nothing expires. The script and its setup steps live in the Macro repo (`drive-relay/Code.gs`, and the Drive section of its README). One relay serves both apps, and the link is shared between them, so linking in either app links both.

Settings, Google Drive sync, paste the relay link, **Link Google Drive**. From then on every new or edited receipt, deleted receipt, and category or tag change is pushed about 10 seconds later: new images and a fresh `receipts.json` in `My Drive/App Data/Receipts`. **Sync now** forces a push. **Restore from Drive** (two taps) pulls anything missing on this phone, so a new phone can be set up from Drive. A new phone that has never synced does not auto-push until you restore or sync once, so it cannot overwrite the Drive copy with a near-empty list. A phone with no receipts at all never overwrites a Drive folder that holds receipt images: the sync stops and asks for a restore.

Why not the old in-app Google sign-in: a browser-only app can keep a Drive token for an hour at most and needs a tap on a Google pop-up for another, so it could not sync in the background and asked for sign-in after every restart.

Tested against a mock of the relay (link, first upload, auto-push after a change, restore with images on a fresh phone). The live script needs Julian's account, so the first run on the phone is the real test.

## Export and import
Settings, Export everything (zip). On the phone the share sheet opens, so you can send the zip straight to Google Drive, email, or Files. The zip holds `receipts.json`, `receipts.csv`, and `images/`. Import accepts that zip, a bare `receipts.json`, or the `App Data/Receipts` folder downloaded from Google Drive as a zip, and merges by receipt id, keeping the newer copy. Images are named `date item merchant total pN [pageid].jpg`; the id in brackets is what import and restore match on, so the rest of the name can be anything.

## Migrating from Smart Receipts
`_build/smart-receipts-convert.py` turns a Smart Receipts "report with images" zip into a zip this app imports. Run it on the PC with your API key in the environment so every image is read by Claude, which pins the ambiguous matches (Fuel, Gas, Water) by invoice date and total, fills merchant and a concise item name, and prefers the invoice when the hand-typed row disagrees. Reads are cached in `reads.json`, so a re-run is free. The output folder gets `smart-receipts-import.zip` and a `report.md` listing anything matched by order only or left unmatched. Import the zip on the phone through Settings.

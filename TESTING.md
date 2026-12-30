# Validation

## What was actually tested before delivery

| Check | Result |
| --- | --- |
| Node.js engine tests (normalization, version math, incomplete evidence, paths, supplied hash, malformed import) | Passed |
| App-controller tests with a simulated DOM (demo, filters, import, builder, assets, merge, export, reset, CSP bundle hashes) | Passed |
| Combined Node test suite | 60 passed, 0 failed |
| Blender 4.3.2 integration with generated project | Passed |
| Blender missing, packed and outside-root assets; inventory export and overwrite refusal | Passed |
| Actual Chromium UI rendering, drag/drop and download on a real browser | Not executed: local browser binary unavailable and cloud browser blocked local-file navigation |
| Windows BAT app-mode launcher and Windows PowerShell inventory scan | Not executed on Windows |
| Adobe After Effects / FL Studio native project parsing | Not implemented; manual manifests only |

The included browser smoke test is ready for a compatible environment, but its presence is not proof that it passed. A stable release should require the real-browser and Windows tests to pass.

## Commands

Node.js 18+ is needed for development tests, not for running the prebuilt HTML.

```sh
node build.js
npm test
```

Optional real-browser smoke test (developer-only dependencies, internet required to install):

```sh
npm install
npx playwright install chromium
npm run test:browser
```

Optional actual Blender integration fixture (Python 3.10+ and Blender on PATH):

```sh
python tests/test_blender.py
```

GitHub Actions runs the core/browser suite and Windows inventory check. Check actual workflow logs after upload; do not assume a passing result.

## Manual Windows smoke checklist

- [ ] Double-click Launch-ProjectPassport.bat from a directory containing spaces; verify an Edge or Chrome window.
- [ ] If the launcher fails, open ProjectPassport.html directly in Edge/Chrome.
- [ ] Load the synthetic demo: 4 matched, 2 missing, 1 mismatch, 1 unknown.
- [ ] Filter Mismatch and export JSON; verify the exported report still contains all 8 rows.
- [ ] Build a project manually, add an application and asset, save/download and re-import.
- [ ] Import the provided example JSON files via file picker and drag/drop.
- [ ] Merge two inventories from the same test computer and verify coverage resets to partial.
- [ ] Run Windows-Inventory.bat without elevation; review its generated JSON before importing.
- [ ] Disconnect from the internet and repeat demo, import and export.
- [ ] Test at a narrow window width and with keyboard navigation.

No zero-bug guarantee is made. Report exact reproducible failures through GitHub Issues.

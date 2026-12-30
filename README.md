<div align="center">

<img src="./assets/brand-banner.png" alt="ProjectPassport by GRIEFFITH — Check compatibility before sharing a project" width="100%">

# ProjectPassport

**A local-first compatibility workspace for creative handoffs.**

[![Preview version](https://img.shields.io/badge/version-0.1.0%20preview-E3A008?style=flat-square)](./CHANGELOG.md)
![Offline](https://img.shields.io/badge/runtime-offline-D8FF68?style=flat-square&labelColor=202820&color=D8FF68)
![Dependencies](https://img.shields.io/badge/app-zero%20install%20dependencies-56664C?style=flat-square)
![Validation](https://img.shields.io/badge/test%20suite-60%20local%20checks%20passed-2EA44F?style=flat-square)
[![License](https://img.shields.io/badge/license-MIT-2EA44F?style=flat-square)](./LICENSE)

[![Download source and app](https://img.shields.io/badge/DOWNLOAD-PROJECTPASSPORT-238636?style=for-the-badge&logo=github&logoColor=white)](https://github.com/grieffith/projectpassport/archive/HEAD.zip)

[Quick Start](#quick-start) · [How It Works](#how-it-works) · [Exporters](#exporters) · [Testing](#testing) · [JSON Schema](./SCHEMA.md)

</div>

---

## Why ProjectPassport?

Sending a creative project to another workstation can be expensive and frustrating when the receiver is missing the software version, fonts, effects, plug-ins, or external media needed to open it.

ProjectPassport compares a sender's **project passport** with the receiver's **inventory passport** before the full project is transferred. The results show what is recorded as matching, what is not listed, and what still requires manual verification.

> [!IMPORTANT]
> ProjectPassport compares **metadata**, not actual application behavior. A match does not prove a project will open, render, license correctly, or produce identical output. Use a small test render or an actual project-open test before a critical handoff.

## Quick Start

### 01 · Launch the workspace

Download the complete ZIP using the badge above after this repository is published, or select **Code → Download ZIP**.

Extract the archive and open:

- **Windows desktop-style window:** double-click [Launch-ProjectPassport.bat](./Launch-ProjectPassport.bat). It opens the local application in Edge or Chrome app mode when available.
- **Any supported desktop browser:** double-click [ProjectPassport.html](./ProjectPassport.html) or open it in a current Chromium-based browser manually.

The prebuilt HTML is fully self-contained. **No server, account, Python, Node.js, or internet connection is needed for the core workspace.** This is a browser-based desktop-style application, not a compiled native EXE.

Select **Load example** to try the synthetic demonstration before using real data.

### 02 · Create the sender passport

1. Click **Project passport → Build / edit**.
2. Enter a meaningful project title.
3. Add the actual requirements:

   - application names and versions;
   - font family names or exact PostScript names;
   - confirmed plugin names / Blender add-on module IDs;
   - expected relative media asset paths.

4. Choose a version rule for each applicable requirement: **Presence only**, **Exact version**, or **Minimum version**.
5. Select **Save & download JSON**.

Send the small passport JSON to your collaborator first. Do not include passwords, serial numbers, license keys or private absolute paths in notes.

### 03 · Build the receiver inventory

On the receiving computer:

1. Open ProjectPassport and select **Receiver inventory → Build / edit**.
2. Record installed applications, fonts, plugins and any relevant file paths. You can use the optional Windows or Blender inventory exporter below.
3. Check a category's **complete** box only if you have intentionally verified the relevant list is complete. Otherwise it remains partial.
4. Save/export the inventory JSON.

If you generate separate application/font and Blender inventories on the **same computer**, use **Merge JSON** in the receiver card. Duplicate records are deduplicated and completeness is reset to partial until reviewed.

### 04 · Compare

Drag each JSON file onto the corresponding project or receiver card, or choose **Import JSON**. The report updates as soon as both valid passports are loaded.

| Status | Meaning |
| :--- | :--- |
| 🟢 **Matched** | The recorded name/path or version/hash meets the requirement. |
| 🔴 **Missing** | A requirement is not listed in a receiver category explicitly marked complete. |
| 🟠 **Mismatch** | The recorded version, path case or supplied hash differs. |
| ⚪ **Unknown** | Inventory is incomplete, version/hash information is unavailable, or the version cannot safely be compared. |

Example result from the bundled synthetic demo:

| Requirement | Expected | Receiver | Result |
| :--- | :--- | :--- | :--- |
| After Effects | 25.0 or newer | 25.2 | 🟢 Matched |
| Blender | 4.3.2 exactly | 4.3.2 | 🟢 Matched |
| Helvetica | Present | Partial font inventory | ⚪ Unknown |
| Element 3D | 2.2 or newer | 2.1 | 🟠 Mismatch |
| Example Color Tool | Present | Not listed; complete plugin list | 🔴 Missing |
| footage/shot01.mov | Relative path | Listed | 🟢 Matched |
| textures/logo.png | Relative path | Listed | 🟢 Matched |
| textures/roughness.png | Relative path | Not listed; complete asset list | 🔴 Missing |

Use the status filter or search to inspect issues. **Export TXT** creates a readable checklist; **Export JSON** creates a structured report containing every result, even when the table is filtered.

---

## How It Works

```mermaid
flowchart LR
    A["Sender project"] --> B["Project passport JSON"]
    C["Receiver computer"] --> D["Inventory passport JSON"]
    B --> E["Offline comparison"]
    D --> E
    E --> F["Matched / Missing / Mismatch / Unknown"]
    F --> G["Resolve issues, transfer assets and test project"]
```

### Features

| Function | V0.1.0 |
| :--- | :--- |
| Drag-and-drop JSON and manual passport builders | Included |
| App, font, plugin/add-on and relative asset checks | Included |
| Exact and minimum numeric version rules | Included |
| Coverage-aware reporting | Included |
| Merge inventories from the same receiver | Included |
| Import asset file paths from a selected folder | Included |
| Compare SHA-256 values supplied in JSON | Included; does not calculate file hashes |
| TXT / JSON report export | Included |
| Automatic Blender project and inventory metadata export | Included (tested with Blender 4.3.2) |
| Windows app registration / visible font family inventory | Included; Windows runtime validation pending |
| Native After Effects and FL Studio project parsing | Not implemented; manual entry only |
| Automatic license validation, plugin execution or rendering | Not included |

### File folders and hashes

Click **Add asset folder** in either builder. This records relative file paths from the selected directory; the selected directory's own name is excluded. It does not copy, read, hash or upload the files.

Both sides must select directories that represent the same logical root. Asset path matching is case-sensitive to prevent overlooking case-sensitive delivery problems. For a pre-transfer inventory, assets not yet received should remain unknown (partial coverage) or be treated as transfer requirements, not application failures.

The schema optionally accepts an externally computed `sha256` for an asset. If both passports provide a hash, it is compared. A matching path by itself does **not** establish file integrity.

## Exporters

### Windows receiver inventory

The optional exporter reads registered creative application entries and visible Windows font families. It does not scan the whole filesystem, install anything, modify the registry, or inspect license/serial data.

1. Open the `exporters` folder.
2. Double-click [Windows-Inventory.bat](./exporters/Windows-Inventory.bat).
3. Review the generated `receiver-*.json` in that folder.
4. Import it into **Receiver inventory**.

The helper uses Windows PowerShell 5.1 with a process-only execution-policy override. No administrator elevation is intended. The Windows helper has not yet been executed in the authoring environment, so use the manual builder if it is unavailable.

Registered entries and font family names are **partial** metadata. Unregistered applications, application-specific fonts, plugin names/versions and PostScript identifiers may be absent. Add confirmed information manually.

### Blender project exporter

The included [blender_export.py](./exporters/blender_export.py) reads saved Blender data blocks. It records the exporter's Blender version and candidate relative paths for external images, sounds, clips, fonts and linked libraries under the project directory. Missing references are noted; external references outside the project folder are identified for manual review without exposing the absolute directory path.

**Windows command example, from an extracted repository folder:**

```cmd
"C:\Program Files\Blender Foundation\Blender 4.3\blender.exe" --background --disable-autoexec "D:\Projects\scene.blend" --python-exit-code 1 --python "exporters\blender_export.py" -- --output "scene.passport.json"
```

Replace the Blender executable and project paths with the actual paths on your computer. Use a new output filename; the exporter refuses to overwrite an existing file. Open only Blender projects you trust.

Alternatively, with a saved project open in Blender, open the exporter in Blender's Text Editor and run it. It will create `<project>.passport.json` next to the saved project when no CLI arguments are provided. Review the output before sharing.

**Receiver inventory for Blender:**

```cmd
"C:\Program Files\Blender Foundation\Blender 4.3\blender.exe" --background --python-exit-code 1 --python "exporters\blender_export.py" -- --inventory --output "blender-receiver.json"
```

This records the runtime version and enabled add-on module IDs. It does not infer add-on versions or prove a project needs all enabled add-ons. Add confirmed project add-on requirements manually using the same identifiers on both sides.

Packed data, built-in fonts, image sequences, UDIM tiles, external simulation caches, unused data and transitive dependencies need manual review. The exporter is not a full asset packer.

### After Effects and FL Studio

Build their passports manually in the workspace: record the application version, confirmed effect/plugin identifiers, fonts, sample or footage paths, and project notes. V0.1.0 does **not** decode proprietary AEP or FLP files and does not install plugins, fonts, or licensed content.

---

## Privacy and data model

- Core app uses local file input, local memory, and explicit download/export; it makes no network requests.
- No account, telemetry, analytics, server, or persistent browser storage is included.
- Closing or refreshing the app clears the workspace. Export your passports before closing.
- The comparison engine validates JSON type, schema, item count, versions and asset paths. User-provided strings are rendered as text, not executable markup.
- The Windows and Blender exporters avoid recording machine names, user names, system paths or licensing keys intentionally. Manually entered labels, filenames, plugin identifiers and notes can still contain sensitive information. **Review exports before sharing.**
- Complete coverage is a human assertion, not an automatically certified inventory.
- The app does not read the contents of assets or transfer projects.

The [JSON schema guide](./SCHEMA.md) documents the supported format for integration with other creative workflows.

## Testing

| Validation | Result at authoring |
| :--- | :--- |
| Core and DOM fixture suite | **60 passed / 0 failed** |
| Actual Blender 4.3.2 exporter fixture | **Passed** |
| Standalone build integrity and CSP hash checks | **Passed** |
| Real-browser UI and drag/drop smoke test | Pending |
| Windows launcher and PowerShell exporter | Pending |

The real-browser smoke test could not be executed in the authoring environment; the local browser binary was unavailable and cloud browser navigation to local files was blocked. The test suite includes a real-browser script for later validation. **This is a source preview, not a guaranteed bug-free release.**

Development:

```sh
node build.js
npm test
```

Node is needed only for rebuilding/testing the source, not running the included standalone file.

See [TESTING.md](./TESTING.md) for actual browser, Windows and Blender test commands. The included GitHub Actions workflow can run further checks after upload; check its real result before marking the project stable.

## Repository layout

```text
projectpassport/
├── ProjectPassport.html          # standalone application
├── Launch-ProjectPassport.bat    # Windows desktop-style launch
├── index.html / style.css        # editable UI sources
├── engine.js / app.js / demo.js  # comparison, interaction and demo
├── build.js                      # deterministic standalone build
├── exporters/                    # Blender & Windows helpers
├── examples/                     # synthetic sender & receiver JSON
├── tests/                        # core, DOM, browser & Blender checks
├── assets/brand-banner.png       # original GRIEFFITH banner
├── SCHEMA.md / TESTING.md
├── CHANGELOG.md
└── LICENSE
```

## Contributing

Open an issue with the app/browser version, operating system, steps to reproduce and a **redacted, minimal synthetic passport** if possible. Do not attach private client assets, licensed fonts or plugins, account credentials, or machine-specific data.

This project is independent and not affiliated with Adobe, Blender Foundation or Image-Line. Software names are used only to describe compatibility workflows.

## License

Released under the [MIT License](./LICENSE).

<div align="center">

**GRIEFFITH** · Open source utilities for creative workflows

[![GitHub](https://img.shields.io/badge/GitHub-grieffith-24292F?style=flat-square&logo=github&logoColor=white)](https://github.com/grieffith)

</div>

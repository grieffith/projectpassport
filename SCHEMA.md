# ProjectPassport JSON v1

A passport is a UTF-8 JSON document. Import limits: 2 MiB, 10,000 entries, 100 notes. Unknown fields are ignored by the comparison engine. No project files are embedded.

## Project (sender)

```json
{
  "schemaVersion": 1,
  "type": "project",
  "title": "My project",
  "notes": ["A human-readable limitation."],
  "requirements": [
    {"kind":"application","name":"Blender","version":"4.3.2","rule":"exact"},
    {"kind":"plugin","name":"my_addon","version":"","rule":"any"},
    {"kind":"font","name":"Helvetica","version":"","rule":"any"},
    {"kind":"asset","name":"textures/logo.png","version":"","rule":"any"}
  ]
}
```

## Inventory (receiver)

```json
{
  "schemaVersion": 1,
  "type": "inventory",
  "title": "Receiver computer",
  "coverage": {
    "application":"partial",
    "font":"partial",
    "plugin":"partial",
    "asset":"complete"
  },
  "items": [
    {"kind":"application","name":"Blender","version":"4.3.2"},
    {"kind":"asset","name":"textures/logo.png","version":""}
  ]
}
```

| Field | Meaning |
| --- | --- |
| `kind` | `application`, `font`, `plugin` or `asset`. |
| `name` | Same canonical name on both sides. Apps/fonts/plugins compare names case-insensitively; assets compare exact relative path case. |
| `version` | Optional string. Do not guess missing versions. |
| `rule` | Project only: `any` (presence), `exact` or `minimum` (dot-separated numeric components). Assets use `any`. |
| `sha256` | Optional asset-only 64-hex hash provided by the manifest creator. Both sides must supply it for a hash match; the app does not compute file hashes. |
| `note` | Optional per-entry note. |
| `coverage` | Receiver-only per-category completeness assertion. Defaults to `partial`. Merge resets every category to partial. |

No absolute paths, dot segments, UNC paths, Windows reserved names or unsafe path punctuation are accepted in asset paths. Whitespace at path boundaries is rejected. Directory import records paths relative to the selected root; it does not read or hash file contents.

Numeric exact versions ignore trailing zero components. Textual exact versions compare case-insensitively; minimum versions require numeric components on both sides. Multiple recorded receiver versions are allowed. If one matches, the requirement matches.

A name/path match is metadata evidence, not a guarantee of runtime compatibility. A declared complete inventory is a user assertion, not proof. Review the report and manually test the target project.

/* ProjectPassport 0.1.0 — pure offline comparison engine (MIT). */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Passport = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const TYPES = Object.freeze(["application", "font", "plugin", "asset"]);
  const RULES = Object.freeze(["any", "exact", "minimum"]);
  const STATES = Object.freeze(["matched", "missing", "mismatch", "unknown"]);
  const MAX_ITEMS = 10000, MAX_JSON = 2 * 1024 * 1024;
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  function fail(message) { throw new Error(message); }
  function record(value, label) {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(label + " must be an object.");
    return value;
  }
  function str(value, label, max = 300, optional = false) {
    if (optional && (value === undefined || value === null || value === "")) return "";
    if (typeof value !== "string") fail(label + " must be text.");
    const s = value.trim().normalize("NFC");
    if ((!s && !optional) || s.length > max || /[\u0000-\u001f\u007f]/.test(s)) fail(label + " is empty, too long or contains control characters.");
    return s;
  }
  function assetPath(value) {
    if (typeof value === "string" && value !== value.trim()) fail("Asset path cannot start or end with whitespace.");
    const s = str(value, "Asset path", 600).replace(/\\/g, "/");
    // Only portable relative paths. No drive letters, UNC, traversal, streams,
    // Windows device names or trailing dots/spaces.
    const segments = s.split("/");
    if (segments.some(p => !p || p === "." || p === ".." || /[<>:"|?*]/.test(p) ||
        /[. ]$/.test(p) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p))) {
      fail("Asset must be a portable relative path, e.g. footage/shot01.mov.");
    }
    return s;
  }
  function key(kind, name) {
    // Names compare case-insensitively; asset paths compare exact case to avoid
    // passing an incorrectly cased path on case-sensitive systems.
    return kind + "\u0000" + (kind === "asset" ? name : name.toLowerCase());
  }
  function numericVersion(s) {
    if (!/^\d+(?:\.\d+){0,7}$/.test(s)) return null;
    const parts = s.split(".").map(Number);
    if (parts.some(n => !Number.isSafeInteger(n))) return null;
    return parts;
  }
  function cmpNumeric(a, b) {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const x = a[i] || 0, y = b[i] || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }
  function normalizeItem(raw, project) {
    const obj = record(raw, "Item");
    const kind = str(obj.kind, "Category", 20);
    if (!TYPES.includes(kind)) fail("Unknown category: " + kind);
    const name = kind === "asset" ? assetPath(obj.name) : str(obj.name, "Name", 300);
    const version = str(obj.version, "Version", 80, true);
    const note = str(obj.note, "Note", 500, true);
    let rule = project ? (obj.rule === undefined ? (version ? "exact" : "any") : str(obj.rule, "Version rule", 20)) : "any";
    if (!RULES.includes(rule)) fail("Unknown version rule: " + rule);
    if (kind === "asset" && (version || rule !== "any")) fail("Assets use relative paths, not software version rules.");
    if (project && rule !== "any" && !version) fail("A version is required for " + rule + " matching.");
    if (project && rule === "minimum" && !numericVersion(version)) fail("Minimum version must be numeric, e.g. 4.3.2.");
    if (project && rule === "any" && version) fail("Choose exact/minimum or clear the version for presence-only matching.");
    const hash = str(obj.sha256, "SHA-256", 64, true).toLowerCase();
    if (hash && (kind !== "asset" || !/^[a-f0-9]{64}$/.test(hash))) fail("Only assets may have a 64-character SHA-256.");
    const item = {kind, name, version};
    if (project) item.rule = rule;
    if (hash) item.sha256 = hash;
    if (note) item.note = note;
    return item;
  }
  function normalize(raw, expected) {
    const obj = record(raw, "Passport");
    if (obj.schemaVersion !== 1) fail("Unsupported schemaVersion. Use version 1.");
    if (!["project", "inventory"].includes(obj.type)) fail("Unknown passport type.");
    if (expected && obj.type !== expected) fail("Expected a " + expected + " passport, got " + obj.type + ".");
    const project = obj.type === "project";
    const arr = project ? obj.requirements : obj.items;
    if (!Array.isArray(arr) || arr.length > MAX_ITEMS) fail("Items must be an array of at most " + MAX_ITEMS + " entries.");
    const seen = new Set(), items = [];
    for (const candidate of arr) {
      const item = normalizeItem(candidate, project);
      const id = key(item.kind, item.name) + (project ? "" : "\u0000" + item.version.toLowerCase() + "\u0000" + (item.sha256 || ""));
      if (seen.has(id)) {
        if (project) fail("Duplicate project requirement: " + item.name);
        continue;
      }
      seen.add(id); items.push(item);
    }
    const title = str(obj.title, "Title", 120);
    const notes = obj.notes === undefined ? [] : obj.notes;
    if (!Array.isArray(notes) || notes.length > 100) fail("Notes must contain at most 100 entries.");
    const result = {schemaVersion: 1, type: obj.type, title, notes: notes.map(n => str(n, "Passport note", 600))};
    if (project) result.requirements = items;
    else {
      const coverage = obj.coverage === undefined ? {} : record(obj.coverage, "Coverage");
      result.coverage = {};
      for (const type of TYPES) {
        const value = own(coverage, type) ? coverage[type] : "partial";
        if (!["partial", "complete"].includes(value)) fail("Coverage must be partial or complete.");
        result.coverage[type] = value;
      }
      result.items = items;
    }
    return result;
  }
  function empty(type, title) {
    return normalize(type === "project" ? {schemaVersion:1,type,title,requirements:[]} : {schemaVersion:1,type,title,items:[],coverage:{}}, type);
  }
  function parse(text, expected) {
    if (typeof text !== "string" || new TextEncoder().encode(text).length > MAX_JSON) fail("Passport exceeds the 2 MiB import limit.");
    // Windows PowerShell 5 writes UTF-8 with a leading BOM.
    let decoded;
    try { decoded = JSON.parse(text.replace(/^\uFEFF/, "")); }
    catch (_) { fail("Invalid JSON. Import a ProjectPassport JSON file."); }
    return normalize(decoded, expected);
  }
  function checkCandidate(req, item) {
    if (req.sha256) {
      if (!item.sha256) return "unknown";
      return req.sha256 === item.sha256 ? "matched" : "mismatch";
    }
    if (req.rule === "any") return "matched";
    if (!item.version) return "unknown";
    const a = numericVersion(item.version), b = numericVersion(req.version);
    if (req.rule === "exact") {
      return (a && b ? cmpNumeric(a,b) === 0 : item.version.toLowerCase() === req.version.toLowerCase()) ? "matched" : "mismatch";
    }
    return a && b ? (cmpNumeric(a,b) >= 0 ? "matched" : "mismatch") : "unknown";
  }
  function mergeInventory(baseRaw, extraRaw) {
    const base = normalize(baseRaw,"inventory"), extra = normalize(extraRaw,"inventory");
    const notes = [...new Set([...base.notes,...extra.notes,"Merged inventory; coverage reset to partial. Verify all entries belong to the same receiver."])];
    return normalize({schemaVersion:1,type:"inventory",title:base.title,items:[...base.items,...extra.items],coverage:{},notes},"inventory");
  }
  function compare(projectRaw, inventoryRaw) {
    const project = normalize(projectRaw, "project"), inventory = normalize(inventoryRaw, "inventory");
    const index = new Map(), caseAssets = new Map();
    for (const item of inventory.items) {
      const k = key(item.kind, item.name);
      if (!index.has(k)) index.set(k, []);
      index.get(k).push(item);
      if (item.kind === "asset") {
        const lower = item.name.toLowerCase();
        if (!caseAssets.has(lower)) caseAssets.set(lower, []);
        caseAssets.get(lower).push(item.name);
      }
    }
    const rows = project.requirements.map(req => {
      const candidates = index.get(key(req.kind, req.name)) || [];
      const detected = candidates.map(x => req.sha256 ? (x.sha256 || "Hash not recorded") : (x.version || "Present; version not recorded"));
      let status, reason;
      if (!candidates.length) {
        const alternatives = req.kind === "asset" ? (caseAssets.get(req.name.toLowerCase()) || []) : [];
        if (alternatives.length) { status = "mismatch"; reason = "Asset path case differs: " + alternatives.join(", "); }
        else if (inventory.coverage[req.kind] === "complete") { status = "missing"; reason = req.kind === "asset" ? "Not present in declared complete file inventory; transfer or relink required." : "Not listed in declared complete inventory."; }
        else { status = "unknown"; reason = "Not listed in partial inventory; verify manually."; }
      } else {
        const outcomes = candidates.map(x => checkCandidate(req,x));
        if (outcomes.includes("matched")) { status = "matched"; reason = req.sha256 ? "SHA-256 matches." : req.rule === "any" ? "Name/path listed." : "Recorded version satisfies the rule."; }
        else if (outcomes.includes("unknown")) { status = "unknown"; reason = req.sha256 ? "Receiver hash unavailable." : "Receiver version missing or not safely comparable."; }
        else { status = "mismatch"; reason = req.sha256 ? "Recorded SHA-256 differs." : "Recorded versions do not satisfy the requirement."; }
      }
      return {kind:req.kind,name:req.name,expected:req.sha256 ? "SHA-256: " + req.sha256 : req.rule === "any" ? "Presence" : (req.rule === "minimum" ? "≥ " : "= ") + req.version,detected,status,reason,note:req.note || ""};
    });
    const counts = Object.fromEntries(STATES.map(s => [s,0]));
    for (const row of rows) counts[row.status]++;
    return {schemaVersion:1,type:"report",project:project.title,inventory:inventory.title,total:rows.length,counts,rows,notes:[...project.notes,...inventory.notes],disclaimer:"Metadata comparison only. Does not prove a project opens, renders or is licensed."};
  }
  function asText(report) {
    const r = record(report,"Report");
    return [
      "PROJECTPASSPORT — COMPATIBILITY REPORT", "",
      "Project: " + r.project, "Receiver: " + r.inventory, "",
      "Matched: " + r.counts.matched + " | Missing: " + r.counts.missing + " | Version/path/hash mismatch: " + r.counts.mismatch + " | Unknown: " + r.counts.unknown,
      "", ...r.rows.map(x => "[" + x.status.toUpperCase() + "] " + x.kind + " / " + x.name + "\n  Expected: " + x.expected + "\n  Detected: " + (x.detected.join(", ") || "(not listed)") + "\n  " + x.reason + (x.note ? "\n  Note: " + x.note : "")),
      "", ...r.notes.map(n => "Note: " + n), "", r.disclaimer
    ].join("\n");
  }
  return Object.freeze({TYPES,RULES,STATES,MAX_ITEMS,MAX_JSON,assetPath,normalize,parse,empty,mergeInventory,compare,asText,numericVersion,cmpNumeric});
});

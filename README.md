# Device Alert Hub (DAH) — Phase 1.0.3

**[Launch Device Alert Hub — Live Dashboard](https://cyberjay717.github.io/device-alert-hub/)**

No installation or account required. Open the live dashboard and select **Demo** to explore it with fictional alerts.

A dependency-free, organization-neutral, single-page dashboard for network and device alert snapshots. Default: Obsidian Dark, Balanced effects. It is not a live monitor, an AI assistant, or a root-cause engine.

## Run and publish

1. Extract the archive. Keep `index.html` and `assets/` together. Open `index.html` in a browser for small datasets, or serve the directory: `python -m http.server 8000` and open `http://localhost:8000`.
2. Choose **Demo** to load 30 fictional alerts, or **Submit alerts** to paste a JSON array or choose a local JSON file. A successful submission replaces the entire previous snapshot. **Clear all** discards the loaded dataset and inspector. Invalid submissions leave the previous dataset intact.
3. For GitHub Pages, create a separate repository named `device-alert-hub` (public if you intend public access), upload the extracted contents to the root of `main`, including hidden files, and enable Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`. The included QA workflow is separate from Pages deployment. Use only synthetic fixtures in the repository. Do not upload operational snapshots. Wait for GitHub's published Pages URL and verify the app there before using operational data.

## Views and functions

- Overview: counts, site severity, alert frequency, radar, parent tickets, recent alerts.
- Correlations: site-grouped device or component nodes, shared parent ticket, PagerDuty incident, optional IP and temporal relationships, explicit matching `link_id` or `circuit_id` fields if present. The graph uses shared-ID hubs rather than a full pairwise mesh. No physical topology is inferred. Focus Lens dims unrelated graph nodes and filters other views.
- Geographic: locally bundled Natural Earth world and regional boundaries, lakes and place labels; coordinates come exclusively from `lat` and `long`. Missing/conflicting coordinates are excluded and reported. Map marker clusters, zoom/pan, and shared-ticket/explicit-ID lines are not network routes. Drag to pan without selecting map text; text outside the map remains selectable.
- Site explorer: expandable site → device → component → alert hierarchy, with inspector and focus.
- Timeline: event frequency and replay of creation timestamps; replay affects other views too. Records with missing timestamps are excluded while replay is active. Replay is not a historical state reconstruction.
- Alert explorer: global search and severity/state/site filters, chronological sorting, pagination, raw JSON inspector. Alert tables use predictable column widths and a pinned Status column during horizontal scrolling.
- Settings: five themes × light/dark, system mode, three effects presets, UTC/local time. All preferences are non-sensitive; wallboard and fullscreen controls are available.

## Input contract

Top-level JSON array of objects; recognized fields: `id`, `site_name`, `site_key`, `device_id`, `device_name`, `component_id`, `component_name`, `created`, `updated`, `is_active`, `pager_duty_alert_severity`, `pager_duty_incident_id`, `parent_ticket_ids`, `status`, `subject`, `lat`, `long`, optional `link_id`/`circuit_id`. All original object fields remain inspectable while loaded, including `history` if supplied; no historical records are written. ISO 8601 timestamp with explicit timezone expected. Exact trimmed `site_name` groups sites; device and component IDs are scoped to the parent hierarchy. Missing names use explicit fallback IDs where available. Duplicate IDs with identical canonical JSON are removed; conflicting variants retained and counted. Missing/null fields and unparseable records are counted; malformed JSON is rejected. Only trailing commas and a missing final array bracket after a complete object can be repaired. No eval or HTML interpretation. Temporal grouping uses non-overlapping windows anchored on the first event in each group. IPv6 normalized using the browser URL parser without making requests. Severity labels and status remain distinct.

## Privacy and security

No runtime third-party dependencies, external APIs, map tiles, telemetry, database, network submissions or operational data in URLs. Restrictive CSP (`connect-src 'none'`), text rendering with DOM text nodes, and local-only processing. LocalStorage stores only `theme`, `appearance`, `effects`, `timezone`; no alert history. Refresh/clear/replace discard the application's data; this is not secure memory erasure, nor does it control OS clipboard, browser extensions, snapshots/crash recovery, or compromised hosting/code. GitHub receives normal static asset requests when hosted, not alert payloads. Get organizational approval before submitting internal data to a publicly hosted app.

## Performance and limits

Parser hard limit: 40 million characters / 100,000 array entries. This is a guardrail, not a certified maximum. Inputs above 250,000 characters use a same-origin worker on HTTP(S); native synchronous parsing is used for small inputs and file URLs. For more than 3,000 accepted records, performance visuals are automatically enabled. Graph entity limits: 50–500 (default 100), relationship nodes capped at 150, map sites capped at 1,000, table paginated, detail lists capped with notices. Filters allow exploration of other records. Native SVG and JS replaced the proposed external visualization libraries; this eliminates runtime dependency downloads. Large graph layouts, high-density maps, cross-browser performance and hosted CSP/storage still need verification. No external dependency is installed at runtime.

## Tests

`node --test tests/engine.test.cjs`

For a hosted browser test, install Python Playwright and its Chromium browser (`python -m pip install playwright==1.51.0`, `python -m playwright install chromium`) then run `python tests/browser_test.py`. This starts a local test server, uses synthetic data only, and checks UI, CSP, worker, persistent storage, reload, and network destinations. An optional `--in-memory` test injects local assets into Chromium without hosting; it does not validate CSP, actual storage, HTTP or worker behavior. QA workflow runs these hosted checks on GitHub Actions. See TEST-REPORT.md for actual execution results.

## Map data and licensing

World overview paths derived from Natural Earth 1:110m admin country boundaries; the lazily loaded regional basemap uses Natural Earth 1:50m countries, administrative lines, lakes and region label points, and 1:10m populated places. The exact upstream source blob hashes are recorded in assets/map-detail.js. The map includes screen-space association strokes and label collision avoidance. It is not a street-level basemap. All public map assets are hosted with the application; the detailed asset is loaded only when opening Geographic view. Public domain: https://www.naturalearthdata.com/about/terms-of-use/. Boundaries are low-resolution reference geography, not authoritative political claims. Application license is pending owner confirmation; an MIT license template is included for adoption before public release. No organizational identifiers or supplied operational examples are included.

# Phase 1.0 QA report

- PASS: 8/8 Node unit tests (parser, repair, malformed rejection, deduplication, grouping, coordinates, IP normalization, time/ID correlation, synthetic data).
- PASS: in-memory Chromium integration test: all dashboard views, graph focus/dimming, geographic markers, replay, filters, raw inspector, ten theme combinations, effects, malformed input, XSS text rendering, replacement, clear, and mobile horizontal overflow check.
- BLOCKED: normal HTTP/file browser navigation was denied by the execution environment administrator policy. The in-memory UI harness does not certify hosted CSP, browser storage behavior, reload, workers, or outbound requests. The full hosted test is included and configured in the QA workflow; it has not been executed on GitHub.
- PENDING: real GitHub Pages deployment; repository creation/Pages enablement unavailable to the connected GitHub tool. Cross-browser testing, full-screen and wallboard behavior, accessibility audit, browser performance limits, and production approval remain to be verified.
- Implementation deviation: native SVG and vanilla JS in lieu of Cytoscape/Chart.js/Leaflet; package registry unavailable. Local Natural Earth map data is included; no runtime libraries to download.
- Licensing: MIT template pending owner approval.

## Phase 1.0.1 map polish

Regression checks added for local detailed basemap, map labels, constant-width SVG association strokes, zoom, fit/world views and association visibility. New browser checks require execution in CI; do not treat the 1.0.0 results above as verification of the update.

## Phase 1.0.1 acceptance — 2026-12-15

- PASS: GitHub Actions run [49609130225](https://github.com/CyberJay717/device-alert-hub/actions/runs/49609130225), commit `67dfe7a1b2867338a4b2b19676cd017ce0ff41b4`, all steps successful, 8/8 engine tests and Chromium browser integration suite passed.
- PASS: map detail asset, regional map labels, constant-width associations, fit/world and visibility controls.
- PASS: HTTP-served test environment CSP, worker, storage preferences, reload clearing and network destinations with synthetic data, including 5,000 records. This supersedes earlier hosted-test blockers above; the test server was local to the CI runner, not the production Pages URL.
- User accepted the map polish after testing the deployed app. Public Pages site not independently browser-tested by the assistant. Cross-browser, full accessibility and production organizational approval remain outside the verified scope. MIT license remains a template pending owner approval.

## Phase 1.0.2 map pan hotfix

Map label text selection is disabled only within the geographic SVG. Non-interactive map drag suppresses the native selection gesture, tracks the active pointer, and restores the cursor on release/cancel/lost capture. Regression test covers map panning without text selection, cursor cleanup, marker inspection and selectable inspector text. CI results pending at commit time.

## Phase 1.0.3 alert table layout hotfix

- Previous v1.0.2 GitHub Actions run [49630326247](https://github.com/CyberJay717/device-alert-hub/actions/runs/49630326247) completed successfully.
- Fixed alert-table column sizing and pinned Status at the right of its scroll container. Added synthetic long-subject regression checks at 1440, 1024, 768 and 390 CSS-pixel viewport widths, including horizontal scrolling. CI results pending at commit time.

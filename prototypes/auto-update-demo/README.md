# Update demo

A page that shows two builds of the app side by side, each in a phone frame with a real service worker, and buttons that fake new releases. It was made on 2026-11-30 to compare update handling before and after automatic updates while the Reader opens, and can be pointed at any two builds to compare other behavior.

## Run it

1. Build the "before" version in a separate copy of the project, for example an older commit exported with `git archive`, then run `npm run build` there. Link `node_modules` and `audio` from this project instead of copying them.
2. Run `npm run build` here.
3. Run `node prototypes/auto-update-demo/server.mjs <path-to-before>/dist dist` and open `http://127.0.0.1:4319/`.

The server serves the first build on port 4317 and the second on 4318. It adds `agent.js` to every page, so the demo page can see each phone's state and act inside it. Publishing a release appends a comment to that build's `service-worker.js` in memory, which the browser treats as a new version.

## Pieces

- `index.html`: the page with the phones, buttons and per-phone event log. The phones render at a real 390 x 760 viewport, scaled to 90% so three fit in a row.
- `agent.js`: runs inside each phone. It reports page loads, the update prompt and the service worker state, and carries out the buttons: fake a 31-minute break, open another reading or aliyah, start over.
- `server.mjs`: serves the builds, fakes releases and simulates a slow network.
- `record.mjs`: records each moment with Playwright into `/tmp/tikkun-demo-video`.

To compare something else, change the buttons in `index.html` and the commands they send in `agent.js`. To show a third build, add another phone section and pass its `dist` to `serveBuild` on a new port.

# Release checklist

The canonical app is built from a reviewed commit pinned by F1 Stories. This repository’s Pages workflow publishes the compatibility redirects. See [Deployment](deployment.md) for both builds.

## Automated checks

From the repository root, run:

```sh
npm ci
npm run lint
npm run format:check
npm test
npm run build
npm run test:e2e
npm audit --audit-level=moderate
```

The build recreates ignored `dist/` output; do not commit it. `npm run check:site` is optional and requires network access.

## Smoke checks

Start the preview with `npm run preview -- --host 127.0.0.1 --port 4173`, then open http://127.0.0.1:4173/ghostcar/ on desktop. Load a supported comparison and check playback in 2D and 3D, that the faster lap reaches the line first, readable theme, and no console errors or horizontal overflow. Click a chart to seek and close dialogs with Escape.

On a narrow mobile viewport, check no horizontal page overflow, the replay and play control are visible, tabs work, and touch scrubbing does not scroll the page unexpectedly.

Open a shared link in a clean browser profile and confirm it restores event, session, drivers, laps, theme, view, speed, loop and tab. Open the same URL with `embed=1` and confirm the embedded comparison and controls fit without clipping. Open a link with invalid or stale values and confirm a clear Greek message; an embed with unavailable data shows a Greek message.

## Release gate

Do not release if an automated check fails, replay loading produces uncaught console errors, or desktop, mobile, embed, or share-link restore checks show broken navigation, unreadable UI, or silent restore failures.

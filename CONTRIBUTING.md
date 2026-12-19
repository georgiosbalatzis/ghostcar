# Contributing to Ghost Car

Install the locked dependencies with `npm ci`. Start Vite with `npm run dev` and open `/ghostcar/`.

Run the checks for your change:

```sh
npm run lint
npm run format:check
npm test
npm run test:e2e
npm run build
```

If Chromium is missing, install it with `npx playwright install chromium`. Browser tests use recorded and synthetic OpenF1 fixtures. The deployment checklist describes how to verify the live app.

- `src/` holds the app, timing calculations, and Three.js scene.
- `public/` holds static assets, including the car model. The prebuild step optimizes the model and checks design tokens.
- `tests/unit/` covers timing and data loading. `tests/e2e/` covers shared links and browser behavior. Both use fixtures in `tests/fixtures/`.
- `scripts/` holds the build, fixture, and screenshot tools.

Read the [replay architecture](docs/architecture/replay.md), [3D performance record](docs/architecture/3d-performance.md), and [publishing checklist](docs/publishing/checklist.md). Keep generated builds, browser reports, and local captures out of commits.

Use `npm run preview` to preview a production build. The fixture recorder (`scripts/record-openf1-fixture.mjs`) uses live network access and is rarely needed; `scripts/capture-screens.mjs <dir> [full|3d]` captures screenshots. The model optimizer runs before each build; changes to `public/f1car.glb` need review.

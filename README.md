# Momentum

Momentum is a local-first CTDP discipline cockpit. It tracks a main chain, a 15-minute auxiliary appointment chain, precedent-law decisions, hierarchy roll-ups, and local history.

## Local Development

```bash
npm install
npm run dev
```

Build and verify:

```bash
npm test
npm run build
```

## Data Privacy

Momentum has no backend. Data is stored in the current browser's `localStorage`. Use the in-app JSON export before changing devices, clearing browser data, or switching browsers.

## GitHub Pages

This repo includes `.github/workflows/deploy.yml`. To publish:

1. Push the repository to GitHub.
2. Open `Settings` -> `Pages` in the GitHub repository.
3. Under `Build and deployment`, set `Source` to `GitHub Actions`.
4. Push to `main` or run `Deploy GitHub Pages` manually from the `Actions` tab.

The Vite base path is derived from `GITHUB_REPOSITORY`, so project pages like `https://USER.github.io/Momentum/` work after deployment.

If the workflow fails at `Configure Pages` with `Get Pages site failed` / `Not Found`, Pages has not been enabled for the repository yet. Complete steps 2-3 above once, then rerun the workflow. The Node 20 deprecation message is an action-runtime warning; the workflow uses Node 24-compatible action versions.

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
2. Open the repository settings.
3. Go to **Pages**.
4. Set **Build and deployment** to **GitHub Actions**.
5. Push to `main` or run the workflow manually.

The Vite base path is derived from `GITHUB_REPOSITORY`, so project pages like `https://USER.github.io/Momentum/` work after deployment.

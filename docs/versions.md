# Verified dependency versions

Checked against the [npm registry](https://registry.npmjs.org/), [PyPI](https://pypi.org/), [Node.js releases](https://nodejs.org/dist/index.json), [Python releases](https://www.python.org/downloads/) and the upstream GitHub Actions repositories on 1 January 2027. The tables list the stable direct releases used for this update. The two lockfiles record transitive versions, including platform-specific packages.

## Frontend

| Package | Version |
| --- | --- |
| Node.js | 26.15.1 |
| npm | 12.2.3 |
| Astro | 7.5.8 |
| @astrojs/node | 11.2.3 |
| @astrojs/react | 7.1.13 |
| @astrojs/check | 0.9.12 |
| React and React DOM | 19.3.1 |
| @types/react | 19.3.4 |
| @types/react-dom | 19.3.0 |
| @types/node | 26.6.12 |
| Lucide React | 1.98.0 |
| Sharp | 0.35.6 |
| DM Sans Variable | 6.0.2 |
| Manrope Variable | 6.0.1 |
| Playwright | 1.66.1 |
| Prettier | 3.10.3 |
| Prettier Astro plugin | 1.1.2 |
| TypeScript native compiler | 7.1.2 |
| TypeScript 6 compatibility API | 6.0.2 |

The Node version is pinned in `.node-version` and both Docker stages. CI and the image builder install the npm version recorded in `package.json`. Use `npm ci` to reproduce the lockfile, `npm outdated` to check direct dependencies and `npm audit` to check advisories.

Astro Check still requires the TypeScript 5 or 6 compiler API. Following the [TypeScript compatibility guide](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/), the package named `typescript` supplies the compatibility API and `@typescript/native` supplies the native compiler for `npm run typecheck`.

[SVGO 4.1.0](https://registry.npmjs.org/svgo/4.1.0) requires older selector libraries. Two overrides scoped to this release select css-select 7.0.0 and css-what 8.1.0, which allow the lockfile to resolve domutils 4.2.0. Recheck the overrides when SVGO updates. Verify CSS selector matching and compare rasterized pixels before and after optimization when changing this chain.

## Backend

| Package | Version |
| --- | --- |
| Python | 3.15.3 |
| uv | 0.14.0 |
| Hatchling | 1.33.0 |
| FastAPI | 0.170.9 |
| Pydantic | 2.14.4 |
| Pydantic Settings | 2.17.0 |
| Pydantic AI slim with OpenAI | 2.85.0 |
| HTTPX | 0.29.0 |
| Uvicorn with standard extras | 0.58.0 |
| pytest | 9.2.0 |
| pytest-asyncio | 1.5.0 |
| Ruff | 0.17.8 |

Use `uv sync --locked` in the backend directory, then run `uv audit --locked`. The production architecture can also be checked with `uv audit --locked --python-platform aarch64-unknown-linux-gnu`.

## Advisory checks

The 30 original Dependabot alerts covered ten packages. Both the manifest and lockfile entries for Astro and the Node adapter are included in that count.

| Package | Resolved version | Alert numbers |
| --- | --- | --- |
| @astrojs/node | 11.2.3 | 295, 296 |
| astro | 7.5.8 | 297, 298, 300, 301 |
| certifi | 2026.11.20 | 293 |
| css-what | 8.1.0 | 302, 303, 305 |
| domutils | 4.2.0 | 306, 307, 309, 310, 311, 312 |
| fast-uri | 3.1.9 | 285, 286, 287, 288 |
| opentelemetry-api | 1.46.2 | 299 |
| semver | 7.8.6 | 308 |
| undici | 8.14.1 | 283, 284, 289, 290, 291, 292, 294 |
| vite | 8.4.6 | 304 |

The [Astro advisory](https://github.com/advisories/GHSA-r3h5-4585-7x3w) lists affected adapter versions through 11.1.11. Both the adapter and Astro core are outside their affected ranges.

## CI and release tooling

The workflows pin each action by commit. The current tags are checkout v7.0.1, setup-node v7.2.0, upload-artifact v7.0.2, setup-uv v10.4.2, setup-buildx-action v4.4.1, login-action v4.8.0 and build-push-action v7.4.0. The verification workflow checks both dependency audits alongside the tests. The release workflow publishes ARM64 images. Argo CD deploys changes to the chart pins on the default branch.

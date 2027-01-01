# CryptoPatro web

Astro 7 server rendering with React 19 interactive views. See the [root README](../README.md) for the complete application setup.

```sh
npm ci
npm run dev
```

The development server runs at `http://localhost:4321`. Start the FastAPI backend on port 8000 first. Browsers request `/api` on the frontend origin. Both development and production use the same Astro proxy endpoint. Set `BACKEND_URL` in the server environment to change the upstream server.

## Routes

- `/` introduces the product. Returning visitors can go straight to their portfolio.
- `/app` opens the portfolio overview. The other tabs use `/app#holdings`, `/app#markets`, and `/app#alerts`.
- `/app?start=1` opens the holding editor. The amount is required and the average buy price is optional.
- `/app?demo=1` opens a separate sample portfolio, even for returning visitors.
- `/app?share=1` opens a postcard preview. Publishing requires an explicit action.
- `/share/{slug}` displays a public postcard. Append `.png` for its downloadable image.
- `/about` explains pricing, calculations, and privacy.

Legacy home links with `start` or `share` redirect to `/app` with their query parameters intact.

## Production build

```sh
npm run check
npm run typecheck
npm run build
HOST=0.0.0.0 PORT=4321 npm start
```

`astro check` uses Microsoft's TypeScript 6 compatibility API; `typecheck` uses the latest TypeScript 7 native compiler. This follows the official side-by-side migration while Astro's checker requires the JavaScript compiler API. Package versions and migration notes live in [docs/versions.md](../docs/versions.md).

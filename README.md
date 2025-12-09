# Nuxt Minimal Starter

Look at the [Nuxt documentation](https://nuxt.com/docs/getting-started/introduction) to learn more.

## Setup

Make sure to install dependencies:

```bash
# npm
npm install

# pnpm
pnpm install

# yarn
yarn install

# bun
bun install
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
# npm
npm run dev

# pnpm
pnpm dev

# yarn
yarn dev

# bun
bun run dev
```

## Production

Build the application for production:

```bash
# npm
npm run build

# pnpm
pnpm build

# yarn
yarn build

# bun
bun run build
```

Locally preview production build:

```bash
# npm
npm run preview

# pnpm
pnpm preview

# yarn
yarn preview

# bun
bun run preview
```

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.
# pulse

## Vercel Blob Snapshots

Jira, Asana, and UXI data snapshots are written to Vercel Blob storage. These writes need a read/write token.

1. In the Vercel dashboard, open the Blob store for this project and create a token with read/write scope.
2. Add the token to your Nuxt environment as `BLOB_READ_WRITE_TOKEN`.
   - **Local dev:** create a `.env` file and add `BLOB_READ_WRITE_TOKEN=...`, then restart `npm run dev`.
   - **Production (Vercel):** add the same variable under Project Settings → Environment Variables and redeploy.

If the token is missing, the server logs will show `BLOB_READ_WRITE_TOKEN is not configured` and the `jiraData.json` / `asanaData.json` snapshots will not update.

# Deploy to Vercel

The site is plain static files in `dist/`, so there is nothing to build on Vercel.

## Option A: Vercel dashboard (no CLI)

1. Go to https://vercel.com → **Add New… → Project** → import `QuditWolf/exp-cache-write-stride-coa`.
2. Set **Framework Preset** to *Other*.
3. The repo's `vercel.json` already tells Vercel to skip the build and serve `dist/`, so leave the build settings empty.
4. Press **Deploy**. Every later `git push` to `main` redeploys automatically.

## Option B: CLI

```
npm i -g vercel        # once
vercel login           # once
cd dist
vercel --prod          # answer the prompts; the printed URL is the live link
```

## Deploy the official vlabs-format build instead

In Vercel, open Project Settings → Build & Deployment and set **Output Directory** to `vlabs-build`. Alternatively, change `"outputDirectory"` in `vercel.json`.

## Even simpler alternatives (if Vercel is not required)

- **One file:** share `standalone/cache-lab.html`. It opens offline with a double-click.

- **GitHub Pages:** go to repo Settings → Pages → Deploy from branch `main`, folder `/` (root). The site is then at `…github.io/exp-cache-write-stride-coa/dist/`.
- **Netlify Drop:** drag the `dist` folder onto https://app.netlify.com/drop.

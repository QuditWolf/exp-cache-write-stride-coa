# Deploy to Vercel

The site is plain static files in `vlabs-build/` (Virtual Labs format), so there is nothing to build on Vercel.

## Option A: Vercel dashboard (no CLI)

1. Go to https://vercel.com → **Add New… → Project** → import `QuditWolf/exp-cache-write-stride-coa`.
2. Set **Framework Preset** to *Other*.
3. The repo's `vercel.json` already tells Vercel to skip the build and serve `vlabs-build/`, so leave the build settings empty.
4. Press **Deploy**. Every later `git push` to `main` redeploys automatically.

## Option B: CLI

```
npm i -g vercel        # once
vercel login           # once
cd vlabs-build
vercel --prod          # answer the prompts; the printed URL is the live link
```

## Deploy the lightweight `dist/` site instead

Set **Output Directory** to `dist`, either in Project Settings or in `vercel.json`.

## Even simpler alternatives (if Vercel is not required)

- **One file:** share `standalone/cache-lab.html`. It opens offline with a double-click.

- **GitHub Pages:** go to repo Settings → Pages → Deploy from branch `main`, folder `/` (root). The root `index.html` redirects to `vlabs-build/`.
- **Netlify Drop:** drag the `vlabs-build` folder onto https://app.netlify.com/drop.

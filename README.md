# GoodPoint website

Static site for goodpoint.nyc. No build step: Netlify serves this folder as it is.

- `index.html` is the homepage, and holds the case study content.
- `work/*.html` are generated from `index.html`. After changing the homepage, run `node tools/build-pages.js .`
- `ideas/*.html` are long-form Ideas pages.
- `media/`, `logos/` and `fonts/` hold assets.

Pushes to `main` deploy to https://goodpoint-site-preview.netlify.app. Other branches get their own preview link.

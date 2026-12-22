# GoodPoint website

Static site for goodpoint.nyc. Netlify serves this folder as it is, with no build step on Netlify.

## Editing

Open `/admin` on the draft preview (https://draft--goodpoint-site-preview.netlify.app/admin) and sign in with a GitHub fine-grained token that has Contents read and write on this repo.

- Click text on the page to change it, or use the fields in the sidebar.
- Case studies: add, hide, reorder (drag in the list), edit details, recognition, story and gallery captions and order.
- Ideas essays: write on the page. Return starts a paragraph, and the bar above the page sets headings, lists, bold, italic and links.
- Save commits to the `draft` branch, and Netlify deploys the draft preview.
- Publish merges `draft` into `main`.

New photos, films, logos and essay figures are added through chat with Claude, then arranged in the editor.

## How it fits together

- `content/site.json` holds the homepage copy, the order of the work, the Ideas cards and the Get in touch form.
- `content/cases/<key>.json` is one case study. `hidden: true` keeps it off the site.
- `content/ideas/<slug>.json` is an essay's details, `<slug>.html` its body, and optional `<slug>.css` and `<slug>.js` hold its charts and animations.
- `index.html` is the design. The build fills its marked regions (`<!--cms:…-->` in the markup, `/*cms:…*/` in the script) from content/.
- `tools/site-build.js` is the build. It runs in node and in the editor, so both make the same pages.
- `tools/templates/idea.html` is the frame for an essay.
- `admin/` is the editor.

## The changing word in the headline

Write a word group in braces in the homepage headline, like `A {creative|technology} company`. On the site the word changes into the next one (`headline.js`): the letters both words share step to their new places, the others break into tiny pixels that cross over in colours taken from the clips on screen and land as the new letters. Screen readers and search engines read "creative and technology". The editor shows the braces so the words can be changed as text.

The letters are drawn from `fonts/reckless-m-outlines.json` and `fonts/saans-outlines.json`. If a font changes, remake its file with `python3 tools/saans-outlines.py <font.ttf> <out.json>` (needs fonttools and uharfbuzz; decompress a woff2 to ttf first). They cover a–z, A–Z, 0–9 and a few marks; a word with any other character stays still.

The hero's layout is `.field-arch` in index.html: `--peek` is how much of the clips shows at the foot of the first screen, `--clip` their height, `--drop` how far the arch falls by the sides (the script next to `carousel()` uses the same figure).

Three other ways of changing the word are up for comparison in `word.js`: `?word=fold`, `?word=serif` and `?word=window` (`?word=now` is the earlier `morph.js`). `serif` uses `fonts/reckless-saans.json`, made by `python3 tools/serif-sans.py fonts/reckless-m-outlines.json fonts/saans-outlines.json fonts/reckless-saans.json`. `window` borrows a clip from the band through the handle `carousel()` returns.

`?letters=film` and `?letters=click` compare the pixels with a plainer version, where the letters just step in and out.

## The signature button

`<button class="sigb" type="button" data-open="start">Make anything</button>` (`button.js`, styles beside `.field-arch` in index.html). A flat black pill that turns into one flat shape after another while you hover or focus it, in colours from the clips on screen. Add a shape by adding a line to `SHAPES`. The label is "Button" on the homepage in the editor, and it opens the Get in touch form.

## Changing things by hand

1. Change copy in `content/`, or the design in `index.html` outside the marked regions.
2. Run `node tools/build.js` to rebuild `index.html`, `work/*.html`, `ideas/*.html`, `sitemap.xml` and `robots.txt`.
3. Commit the content and the built pages together.

Never edit `work/*.html` or `ideas/*.html` directly. They are rebuilt from content.

Media naming: a case study's homepage film is `media/work-<key>.mp4` with `media/work-<key>-sm.mp4` and a `media/work-<key>.webp` poster. Gallery media lives in `media/st/` (`<name>.webp`, and for films `<name>.mp4` and `<name>-sm.mp4`).

Pushes to `main` deploy to https://goodpoint-site-preview.netlify.app. `draft` deploys to https://draft--goodpoint-site-preview.netlify.app.

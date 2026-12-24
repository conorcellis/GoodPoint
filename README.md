# GoodPoint website

Static site for goodpoint.nyc. Netlify serves this folder as it is, with no build step on Netlify.

The site is one board of flat square tiles on white. It opens with two tiles, the logo and "GoodPoint is a creative company". A small sheen crosses the second one once, and it says Click. The first click changes the word and nothing else, then it says Click again. After the second change the board opens by itself, a few tiles at a time.

The site before the tiles (footage hero, morphing headline, signature button) is on the `old-draft` branch.

## Editing

Open `/admin` on the draft preview (https://draft--goodpoint-site-preview.netlify.app/admin) and sign in with a GitHub fine-grained token that has Contents read and write on this repo.

- Click words on any tile to change them, or use the fields in the sidebar.
- Case studies: add, hide, reorder (drag in the list), edit details, recognition, story, tile color, and gallery captions and order.
- Essays: write on the page. Return starts a paragraph, and the bar above the page sets headings, lists, bold, italic, and links. Each heading starts a new tile.
- A tile with more words than it can hold gets a red outline.
- Save commits to the `draft` branch, and Netlify deploys the draft preview.
- Publish merges `draft` into `main`.

New photos, films, logos, and essay figures are added through chat with Claude, then arranged in the editor.

## How it fits together

- `content/site.json` holds the words on the main pages, the order of the work, the Ideas tiles, and the Get in touch questions.
- `content/cases/<key>.json` is one case study. `hidden: true` keeps it off the site. `tile` is its color. In `gallery`, `with` is the number of the paragraph a picture goes with, counting from one. A picture without it stays off the page. `size` names its shape (`film`, `square`, `tall`, `slim`, `small`, `strip`); without one, its own shape (`ar`) decides. `pos` says which part to keep when it's cropped, and `mat` is a color that shows it whole. `mini` is the one square that stands for the project on Work and the homepage, and `filmMat` puts the main film on a color.
- `content/ideas/<slug>.json` is an essay's details, `<slug>.html` its body, and optional `<slug>.css` and `<slug>.js` hold its charts and animations.
- `js/boards.js` says where every tile sits on every page, in squares: twelve across on a wide screen, four on a phone or tablet (under 1160 pixels wide). Change the layout here.
- `js/app.js` lays the tiles, slides them between pages, and sets the text size from the tile size. A tile that keeps its id from one page to the next travels there.
- `js/headline.js` is the changing word (below).
- `fonts/` holds Gelasio and Arimo, the stand-ins for Georgia and Arial (below).
- `tools/templates/page.html` is the frame of every page, and `tools/site-build.js` fills it from content/. It runs in node and in the editor, so both make the same pages. Each page also carries a plain version of itself for search engines and anyone without JavaScript.
- `admin/` is the editor.

## The rules

- Every tile is the square, doubled: 1x1, 2x1, 1x2, 2x2, 4x2, 2x4, 4x4. Film gets 7x4, which is within 2% of 1920x1080, and 4x7 for 1080x1920. Essays are four or eight wide and an even number of squares tall.
- Every picture on a case study sits with the paragraph it's about, beside or under it. `SETS` in `js/boards.js` has one arrangement for each mix of shapes, and every other one is mirrored. Don't add a picture that repeats the one before it.
- Photos and film fill their tile. Anything that would lose its edges is shown whole on a color from the project, with half a square on either side: white websites, covers, spreads, sketches.
- If the interesting part of a recording is a square, cut the recording to that square. The Drape House ticket and the NAIHC post were made this way.
- A long picture can cross five slim tiles as one strip, like the App Store screenshots.
- Motion follows the same rule on one beat (`BEAT` in `js/app.js`, 110 ms) and one curve. A tile opens as one square and doubles until it's whole. It closes the same way backwards. It travels along its row, then its column.
- Tiles always touch at least one other tile, with no gaps and no rounded corners. The outline is never a full rectangle.
- Two typefaces with two jobs, and both are already on nearly every computer. Georgia says things: names, statements, questions, and running text, with its italic for the line under a name and for essay headings. Arial labels things: navigation, captions, and form labels. Android has neither, so it loads Gelasio and Arimo, which have the same widths.
- Type doubles like the tiles do. There are three sizes and nothing in between: the text size, twice that, and four times that. That's 16, 32 and 64 on a laptop and 18, 36 and 72 on most phones, and it steps up in whole pixels on bigger screens. `SIZES` and `fit` in `js/app.js` pick the size, and a tile's `fit` in `js/boards.js` is the largest it may use.
  - 64 is only for the closing tile. 32 is for names, questions, statements, and in case studies the first and every third paragraph and any lifted sentence. Running text is a little over 16 (see How reading text is set). Everything else is 16.
  - When words don't fit, the tile doubles (`hold` in `js/boards.js`). Don't shrink the words. If a tile can't double, the words drop to the next size, which is a sign to cut them.
  - On a phone every name tile is four wide, so names are all the same size, and case study paragraphs are all reading text, apart from the lede and the lifted sentences.
- Whatever is active changes from Arial to Georgia: the page you're on, and the answers you've picked.
- On a wide screen the first two tiles start large, type and all, and shrink into the grid as the board opens (`zoom` in `js/app.js`).
- Bright color comes from the work and from the moving mark. Our own tiles are wood browns, light to dark (see the neutrals below), except the ones with running text, which are white.
- Motion is flat. Tiles open from the one beside them.
- Client logos stay together in one even grid with the Trusted by label first, four across on a wide screen and two on a phone.

## How reading text is set

Running text, in essays and case studies, is set the way a book is. It's the text size with 1.56 lines, on white in a soft black. Paragraphs run on with no gap and an indented first line, except after a heading or a large sentence, where they start flush. An essay opens on a capital three lines tall. A name long enough to push itself down a size takes the whole tile, and the line under it is only read aloud.

Two settings at the top of `style.css` name the typefaces. `--reading` sets every paragraph of running text, and `--display` sets names, statements, and large sentences. Both are Georgia now.

In an essay, some sentences stand on their own at the middle size. The first of each section does if it's short, in black. Others are listed as `lift` in the essay's `.json`, word for word, and take the essay's tile color. If one is reworded in the essay, change it there too, or it goes back into its paragraph. One a section is enough.

A case study's paragraphs are set the same way (`reading` in `js/boards.js`, `.tale` in `style.css`).

- On a wide screen the first and every third paragraph are large all the way through. On a phone the lede is large and shares a tile with the first paragraph, and paragraphs with no picture between them share one too.
- `lift` in the case's `.json` lists sentences that stand on their own, word for word, one or two a project. They take the project's tile color when it's dark enough to read on white (4.5 to 1), and black when it isn't. In a paragraph that's already large, a lift only shows on a phone. Don't lift a sentence that leaves one short line behind.
- A long paragraph starts level with its pictures if there's room beside them. If it still doesn't fit, the pictures under it move down.
- The editor shows each paragraph whole, without the lifts.

## The closing tile

Every page but Get in touch ends with "Make anything" (`talk` in `js/boards.js`). It's flat, and the whole tile is the link. The words are `hero.button` and `hero.action` in `content/site.json`.

It's black, and its letters roll (`js/closing.js`). They play once when the tile comes into view, then under a mouse or on keyboard focus. Touch never plays it, so it stays still while someone scrolls.

The answers in Get in touch are brown until they're picked. Then one of the mark's gradients glows in from the corner (`.lit` in `style.css`), a different one for each question, and it stays with the answer as the next question opens. The pictures are stills of the mark in `media/gradient`, picked so black words read well on them. Black is for the next step: Continue, Book a call, and Make anything.

Our own tiles use the wood browns from the mark's color sets. The lightest is `--wash` in `style.css`, for the menu, the logo, headlines, and questions. `STONE`, `TAN`, `TAUPE`, and `BROWN` in `js/boards.js` are for tiles that hold something, like the logos on About and the ideas still to come. A client's project keeps its own colors.

## The logo

The G on its own, filling its tile to the same margins as the menu's words. On home it's black. On every other page it's filled with the moving mark: the letter is a hole in the logo's tile, with a black tile behind it, and the mark slides in between the two. Coming home, it slides back out. The outline is in `tools/templates/page.html` (`#markup`), and as a file at `logos/goodpoint-g.svg`.

The full word it replaced, GoodPoint in Saans Medium with hand-set spacing, is kept at `logos/goodpoint-wordmark.svg`. The editor still uses it.

Earlier versions are on GitHub: the nine sliding letter boxes on the branch `logo-letter-boxes`, and the first Reckless logo on `draft-before-doubling`.

## The moving mark

`js/mark.js` draws the squares that keep growing out of the middle. It has its own tile on home, and fills the logo everywhere else. Its three color sets are `COLORS`, each made of five colors. Two come from Poetic Palettes captures: screen (blue) and ceiling (cream and stone with a teal edge). The third, periwinkle with warm brown, was worked out from them: it sits on the other side of the blue from ceiling's teal. Blue is the main one, and the first anyone sees. In the opening it's blue until the line arrives, which brings ceiling. The next press goes to periwinkle, and the last comes back to blue. After that, each press on home moves to the next of the three, and the color carries over to the other pages. On a first visit there's only the logo, filled with blue. The first press slides the mark out from behind it, the second opens the line, the third changes its word, and the fourth brings back the first word and the blue and opens the board. It's the essay's generator drawn small, and it moves a little faster under the pointer. If nobody presses it for five seconds, a line beside it says to (under the logo on a phone).

## The opening and the changing word

First the logo on its own, in the middle of the window, filled with blue by the moving mark behind it. Each press does one thing: the first slides the mark out from behind the logo, and the sound square follows. The second opens the line, the third changes its word, and the fourth changes it back and opens the board. Add `?new=1` to the address to see it again.

Write a word group in braces in the opening line, like `GoodPoint is a {creative|technology} company`. The letters both words share slide to their new places. The rest step out of the line, some up and some down, and the new ones step in the same way (`js/headline.js`). The line is in Georgia and the changing word in Arial, a touch smaller so the lowercase letters match. The changing word always starts a line of its own.

## Home remembers

Home is kept short: the logo, the moving mark, the line, the sound square, the menu, two projects, one clip of our own, and "Make anything". It's the same for everyone.

## A name that steps down the page

Every case study opens this way. Each word of the project's name gets a tile of its own, stepping down beside the film, or above it on a phone. The first paragraph starts straight under the last word. A name of more than five words stays in one tile. The places are `STEPS_AT` in `js/boards.js`. The editor shows the name in one tile, so it can be typed in.

## On a phone

Phone pages are kept simple. The menu is one row of squares on every page, on plain white. The moving mark is only on home, where it starts beside the logo and joins the pictures when the board opens. Pictures and names run the full width, or pair up in halves, with no gaps between them. A tile of words is as tall as its words need, in whole squares. Every colored tile holds a picture or words, on every screen size.

## Motion and headings

There's no pause button, by choice. For anyone whose device asks for less motion, nothing plays by itself.

Every page needs one main heading. If none of a page's tiles is an `h1`, `lay` in `js/app.js` adds one that's only read aloud.

## Sound

`js/sound.js` plays the site's few sounds. It's silent until someone turns it on, and their browser remembers the choice.

The switch is a square with a speaker on it, on home only. It's the one tile smaller than the grid, half a square each way, because it's a control and not content. It arrives on the first press, about a second after the moving mark comes out from behind the logo, and it always sits in the corner between two other tiles.

Conor picked every sound, and each has one job:

- `start`: the first press, when the mark comes out from behind the logo. It's the first note of `board`, on its own.
- `line`: the second press, when the opening line comes out. It's the second note of `board`.
- `word`: the word in the opening line changes.
- `board`: the board opens. Two soft notes, once a visit. The word changes back at the same moment, so `word` plays along with it. It's the only time two sounds play together.
- `menu`: a word in the menu.
- `home`: the logo.
- `page`: a picture or a name opens its page. It's the same recording as `go-hover`, an octave lower and half the speed.
- `scroll`: the page moving. One soft speck, a few thousandths of a second of `hover`, that repeats, faster or slower with the speed of the scroll. Change how quiet it is with `scroll` in `KIT`, and how fast it can get with `MOST`.
- `go`: "Make anything".
- `hover`, `menu-hover`, and `go-hover`: the pointer reaches a tile, the menu or logo, and "Make anything". These are tiny and very high, and only a mouse plays them.
- `pick` and `next`: an answer on the contact form, and Continue. `next` also plays when the email address is copied.
- `on`: the sound is turned on. A faint touch. Turning it off is silent.

No sound does two jobs, one action makes one sound, and only one plays at a time. Scrolling is the exception: it's a soft speck that steps back while anything else plays. Sounds with a clear note are tuned to the key of D, so keep new ones to that. `KIT` in `js/sound.js` sets how loud each one is, in steps: "Make anything" and the board opening on top, then the clicks, then the small details, then the hovers. There's no reverb, by choice. `VOLUME` sets them all. They're all licensed from Splice (Epic Stock Media). Nothing downloads until someone turns the sound on.

## Loading

Nothing waits for a scroll. When a page opens, every tile below the window is already in place, and all of its pictures start loading at once. A page opened directly shows everything straight away. Moving between pages still slides out the tiles that are in view. Once a page has loaded, the site quietly fetches the essays and the top of each case study, and reaching for a tile fetches the rest of its page. It skips this for anyone whose browser is set to save data.

## Changing things by hand

1. Change words in `content/`, or the design in `js/`, `style.css`, and `tools/templates/page.html`.
2. Run `node tools/build.js` to rebuild the pages, `sitemap.xml`, and `robots.txt`.
3. Commit the content and the built pages together.

Never edit the `.html` pages directly. They are rebuilt from content.

`?new=1` on the homepage starts from the two tiles again.

Our own footage (New York, the studio, the dog, Poetic Palettes on the street) is made from the phone originals with `python3 tools/film.py <folder of originals>`. It scales each clip down from 4K, gives them all the same color (`tools/look.py`), and saves a big and a small file with stills. The originals aren't in the repo: Jack's are in the Selects folder on Drive. The grain is laid over the film by the site, not saved in the files. Add `?grain=0` to `?grain=3` to an address to compare amounts, and change the default where `js/app.js` sets `GRAIN`. A gallery clip gets the grain with `"footage": true`.

Media naming: a case study's main film is `media/work-<key>.mp4` with `media/work-<key>-sm.mp4` and a `media/work-<key>.webp` still, or another name given as `film` in its content file. Browsers keep films for a week, so give a changed film a new name. Gallery media lives in `media/st/` (`<name>.webp`, and for films `<name>.mp4` and `<name>-sm.mp4`). After adding pictures or stills, run `python3 tools/small.py` to make the small versions phones use.

Pushes to `main` deploy to https://goodpoint-site-preview.netlify.app. `draft` deploys to https://draft--goodpoint-site-preview.netlify.app.

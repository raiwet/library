# Library

Books and poems worth keeping, easy to read and free of clutter. Each one is a plain text file; one page reads them all.

Live at **[raiwet.ca/library](https://raiwet.ca/library/)**, served by GitHub Pages from `docs/`.

## Why it exists

I get upset on the bus over reckless driving and people hopping the line. These are silly things to be upset about, and a passage from the *Meditations* helps. This began as an iOS Shortcut that showed a random one, and grew into a place for writing I love. The web is the best place to read, without advertising, DRM or an app.

It began with [Simon Vreeman's](https://vreeman.com/) beautiful web editions. Thank you, Simon.

## Adding a book or poem

1. Save its text as `docs/texts/poems/ID.txt` for a poem, or `docs/texts/books/ID.txt` for anything else.
2. Add a block for it to the list in `docs/assets/js/library.js`. Its `category` is the heading it goes under: philosophy, politics, history, epics, novels or poems.

A poem is just its lines, typed the way they should look: a blank line between verses, and spaces at the start of a line to indent it. A book adds headings and notes:

```
# Book 1

## 1.1 Of progress

He who is making progress[^1] has learned *something*. See also [the next one](1.2).

> A quotation

[^1]: What the note says.
```

`#` starts a part, which gets its own page. `##` starts a passage, and its number is its address (`?r=ID#1.1`). The top of `library.js` has the rest. The tests check every file for notes and links that go nowhere.

**Only add what's free to share.** In Canada that's most writing whose author *and translator* died before 1972. Newer translations of old books are still under copyright.

## Addresses

| Address | What it opens |
| --- | --- |
| `/library/?r=meditations` | A book's contents |
| `/library/?r=meditations#2.5` | A passage |
| `/library/?r=meditations&random` | A random passage from one book (for Shortcuts) |
| `/library/?random` | A random passage from anything here |

## Highlights

Select some words while reading and tap Highlight. They save in the browser first (`localStorage`, key `library-highlights`), then to a Google Sheet of your own, or a file, in a tab called "Highlights". Tap Note instead, or a highlight you've made, to write something about it; the note is part of the highlight. This is the same saving every tracker uses; the Guide shows how to set it up.

Where you left off in each book (key `library`) goes to a "Reading places" tab, every half minute while you read and when you leave the page. Each place has the time you got there, and the latest wins on every device. Opening an old tab again doesn't count as reading.

Each highlight remembers its paragraph, where its words start and end, and the words themselves. A small correction within a paragraph doesn't lose it. **Adding or taking out a whole paragraph in the middle of a passage does**, for highlights after it in that passage, since paragraphs are counted: they stay in the list, but aren't drawn on the page.

## Files

| File | What it is |
| --- | --- |
| `docs/texts/` | The books and poems |
| `docs/assets/js/library.js` | The list of them |
| `docs/assets/js/text.js` | Reads a text file |
| `docs/assets/js/highlights.js` | Which words are highlighted, where they are, and drawing them |
| `docs/assets/js/sheet.js` | Highlights as rows for the Sheet, and back |
| `docs/assets/js/app.js` | The pages |
| `docs/assets/css/style.css` | This tool's own styles |
| `docs/index.html` | The page, with the Guide |

## Where the texts came from

Most are from [Standard Ebooks](https://standardebooks.org/), whose work on them is released under CC0; the rest are from Project Gutenberg and Wikisource. Each one's source is in `library.js` and shown on its page. "Auguries of Innocence" keeps the spelling of Blake's own manuscript, and long introductions and appendices by translators and editors are left out. Passage numbers in the *Meditations* follow the printed editions of Long's translation.

## Tests

They run on GitHub after every push. To run them on your own computer (needs Node):

```
cd tests
git clone https://github.com/raiwet/raiwet.github.io .site
npm ci
npx playwright install chromium
npx playwright test
```

## Shared files

It loads files shared by all the tools from the main site (raiwet.github.io), by dated release. This one uses **2026-12-25-2**. To move it to a newer one, change the date in `docs/index.html` and `docs/sw.js`. It doesn't use `remember.js`, because each part of each book keeps its own place (see `app.js`).

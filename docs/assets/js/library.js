// ─────────────────────────────────────────────
// LIBRARY: the list of what's on raiwet.ca/library
// ─────────────────────────────────────────────
// Each book or poem is one plain text file, in the folder named for its category:
//   texts/books/meditations.txt
//   texts/poems/ID.txt
// (They end in .txt because GitHub Pages turns .md files into web pages.)
//
// TO ADD ONE: put its text file in the right folder, then copy a { … } block below.
//
//   id          its file's name without .txt, also used in its address: raiwet.ca/library/?r=ID
//   category    an id from `categories`: which folder it's in, and which heading it's under
//   title       its name
//   author      who wrote it
//   translator  optional
//   year        optional: when it was written, or translated
//   about       optional: a sentence or two shown above its contents
//   source      optional: where the text came from, { name, link }
//
// Works show A to Z by title. Text goes in "double quotes" and every entry ends with a comma.
//
// THE TEXT FILE (the README has an example)
//   # Book 1                  a part: it gets its own page and a line in the contents
//   ## 1.1 Of progress        a passage in it. The number, or the title if there's no number,
//                             is its address: raiwet.ca/library/?r=ID#1.1
//   A blank line starts a new paragraph (or verse). A new line in the file is a new line on
//   the page, and spaces at the start of a line are kept, so a poem looks the way it's typed.
//   > a quotation             *italics*
//   [^1]                      a note's number, in the text
//   [^1]: What it says.       the note, anywhere in the file (more paragraphs: 4 spaces first)
//   [words](2.5)              a link to a passage; [words](^3) to a note; or a web address
//   A short poem needs none of these: just its lines.

// The headings on the list, in order. They show once two of these have something in them.
const categories = [
	{ id: "books", name: "Books" },
	{ id: "poems", name: "Poems" },
];

const works = [
	{
		id: "discourses",
		category: "books",
		title: "Discourses",
		author: "Epictetus",
		translator: "George Long",
		year: "1877",
		about: "Conversations with the Stoic teacher Epictetus, written down by his student Arrian.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/epictetus/discourses/george-long" },
	},
	{
		id: "meditations",
		category: "books",
		title: "Meditations",
		author: "Marcus Aurelius",
		translator: "George Long",
		year: "1862",
		about: "Notes the Roman emperor wrote to himself, on living well and keeping calm.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/marcus-aurelius/meditations/george-long" },
	},
];

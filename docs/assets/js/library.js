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
// Works show A to Z by title, leaving out a first "The" or "A". Text goes in "double quotes" and every entry ends with a comma.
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
	// Books
	{
		id: "consolation-of-philosophy",
		category: "books",
		title: "The Consolation of Philosophy",
		author: "Boethius",
		translator: "H. R. James",
		year: "1897",
		about: "Written in prison, awaiting death: Philosophy visits Boethius to talk about fortune, happiness and what can’t be taken from him. Songs run between the chapters.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/boethius/the-consolation-of-philosophy/h-r-james" },
	},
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
		id: "enchiridion",
		category: "books",
		title: "Enchiridion",
		author: "Epictetus",
		translator: "George Long",
		year: "1877",
		about: "A short handbook of the main ideas in the Discourses, made to keep close by.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/epictetus/short-works/george-long" },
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
	{
		id: "moral-letters",
		category: "books",
		title: "Moral Letters to Lucilius",
		author: "Seneca",
		translator: "Richard M. Gummere",
		year: "1917–1925",
		about: "124 letters from the Stoic Seneca to a friend, on time, fear, friendship, money and growing old.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/seneca/moral-letters-to-lucilius/richard-m-gummere" },
	},
	{
		id: "the-prophet",
		category: "books",
		title: "The Prophet",
		author: "Kahlil Gibran",
		year: "1923",
		about: "A wise man about to sail home is asked to speak of love, work, sorrow, freedom and the rest of life.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/khalil-gibran/the-prophet" },
	},
	{
		id: "tao-te-ching",
		category: "books",
		title: "Tao Te Ching",
		author: "Laozi",
		translator: "James Legge",
		year: "1891",
		about: "81 short chapters on the Way: patience, humility and not forcing things.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/laozi/tao-te-ching/james-legge" },
	},
	{
		id: "walden",
		category: "books",
		title: "Walden",
		author: "Henry David Thoreau",
		year: "1854",
		about: "Two years in a cabin by a pond, living simply and paying attention.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/henry-david-thoreau/walden" },
	},

	// Poems
	{
		id: "a-psalm-of-life",
		category: "poems",
		title: "A Psalm of Life",
		author: "Henry Wadsworth Longfellow",
		year: "1838",
		source: { name: "Project Gutenberg", link: "https://www.gutenberg.org/ebooks/1365" },
	},
	{
		id: "auguries-of-innocence",
		category: "poems",
		title: "Auguries of Innocence",
		author: "William Blake",
		year: "about 1803",
		source: { name: "Wikisource", link: "https://en.wikisource.org/wiki/The_Pickering_Manuscript/Auguries_of_Innocence" },
	},
	{
		id: "desiderata",
		category: "poems",
		title: "Desiderata",
		author: "Max Ehrmann",
		year: "1927",
		source: { name: "Wikisource", link: "https://en.wikisource.org/wiki/Desiderata" },
	},
	{
		id: "hope",
		category: "poems",
		title: "“Hope” Is the Thing with Feathers",
		author: "Emily Dickinson",
		year: "1891",
		source: { name: "Project Gutenberg", link: "https://www.gutenberg.org/ebooks/12242" },
	},
	{
		id: "if",
		category: "poems",
		title: "If—",
		author: "Rudyard Kipling",
		year: "1910",
		source: { name: "Project Gutenberg", link: "https://www.gutenberg.org/ebooks/556" },
	},
	{
		id: "invictus",
		category: "poems",
		title: "Invictus",
		author: "William Ernest Henley",
		year: "1875",
		source: { name: "Project Gutenberg", link: "https://www.gutenberg.org/ebooks/1568" },
	},
	{
		id: "ozymandias",
		category: "poems",
		title: "Ozymandias",
		author: "Percy Bysshe Shelley",
		year: "1818",
		source: { name: "Project Gutenberg", link: "https://www.gutenberg.org/ebooks/4798" },
	},
	{
		id: "the-quitter",
		category: "poems",
		title: "The Quitter",
		author: "Robert W. Service",
		year: "1912",
		source: { name: "Project Gutenberg", link: "https://www.gutenberg.org/ebooks/309" },
	},
	{
		id: "the-road-not-taken",
		category: "poems",
		title: "The Road Not Taken",
		author: "Robert Frost",
		year: "1916",
		source: { name: "Project Gutenberg", link: "https://www.gutenberg.org/ebooks/29345" },
	},
	{
		id: "ulysses",
		category: "poems",
		title: "Ulysses",
		author: "Alfred, Lord Tennyson",
		year: "1842",
		source: { name: "Project Gutenberg", link: "https://www.gutenberg.org/ebooks/8601" },
	},
];

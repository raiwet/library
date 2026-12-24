// ─────────────────────────────────────────────
// LIBRARY: the list of what's on raiwet.ca/library
// ─────────────────────────────────────────────
// Each book or poem is one plain text file, in the folder for its category:
//   texts/books/meditations.txt
//   texts/poems/ID.txt
// (They end in .txt because GitHub Pages turns .md files into web pages.)
//
// TO ADD ONE: put its text file in the right folder, then copy a { … } block below.
//
//   id          its file's name without .txt, also used in its address: raiwet.ca/library/?r=ID
//   category    an id from `categories`: which heading it's under, and which folder its file is in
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

// The headings on the list, in order. One shows once it has something in it.
// `folder` is where its texts are, so a book can move to another heading without moving its file.
const categories = [
	{ id: "classical", name: "Classical philosophy", folder: "books" },
	{ id: "political", name: "Political philosophy", folder: "books" },
	{ id: "books", name: "More books", folder: "books" },
	{ id: "poems", name: "Poems", folder: "poems" },
];

const works = [
	// Classical philosophy
	{
		id: "consolation-of-philosophy",
		category: "classical",
		title: "The Consolation of Philosophy",
		author: "Boethius",
		translator: "H. R. James",
		year: "1897",
		about: "Written in prison, awaiting death: Philosophy visits Boethius to talk about fortune, happiness and what can’t be taken from him. Songs run between the chapters.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/boethius/the-consolation-of-philosophy/h-r-james" },
	},
	{
		id: "discourses",
		category: "classical",
		title: "Discourses",
		author: "Epictetus",
		translator: "George Long",
		year: "1877",
		about: "Conversations with the Stoic teacher Epictetus, written down by his student Arrian.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/epictetus/discourses/george-long" },
	},
	{
		id: "enchiridion",
		category: "classical",
		title: "Enchiridion",
		author: "Epictetus",
		translator: "George Long",
		year: "1877",
		about: "A short handbook of the main ideas in the Discourses, made to keep close by.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/epictetus/short-works/george-long" },
	},
	{
		id: "meditations",
		category: "classical",
		title: "Meditations",
		author: "Marcus Aurelius",
		translator: "George Long",
		year: "1862",
		about: "Notes the Roman emperor wrote to himself, on living well and keeping calm.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/marcus-aurelius/meditations/george-long" },
	},
	{
		id: "moral-letters",
		category: "classical",
		title: "Moral Letters to Lucilius",
		author: "Seneca",
		translator: "Richard M. Gummere",
		year: "1917–1925",
		about: "124 letters from the Stoic Seneca to a friend, on time, fear, friendship, money and growing old.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/seneca/moral-letters-to-lucilius/richard-m-gummere" },
	},
	{
		id: "nicomachean-ethics",
		category: "classical",
		title: "Nicomachean Ethics",
		author: "Aristotle",
		translator: "F. H. Peters",
		year: "1906",
		about: "What a good life is, and how character, habit and friendship make one.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/aristotle/nicomachean-ethics/f-h-peters" },
	},
	{
		id: "republic",
		category: "classical",
		title: "Republic",
		author: "Plato",
		translator: "Benjamin Jowett",
		year: "1892",
		about: "Socrates and friends ask what justice is, in a person and in a city. Includes the allegory of the cave (Book 7).",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/plato/dialogues/benjamin-jowett" },
	},
	{
		id: "trial-and-death-of-socrates",
		category: "classical",
		title: "The Trial and Death of Socrates",
		author: "Plato",
		translator: "Benjamin Jowett",
		year: "1892",
		about: "Four dialogues: Euthyphro, Apology, Crito and Phaedo. The Apology, his speech in court, is a good place to start.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/plato/dialogues/benjamin-jowett" },
	},
	{
		id: "tusculan-disputations",
		category: "classical",
		title: "Tusculan Disputations",
		author: "Cicero",
		translator: "C. D. Yonge",
		year: "1853",
		about: "Five conversations on facing death, bearing pain, easing grief, and whether virtue is enough for a happy life.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/cicero/tusculan-disputations/c-d-yonge" },
	},

	// Political philosophy
	{
		id: "civil-disobedience",
		category: "political",
		title: "Civil Disobedience and Other Essays",
		author: "Henry David Thoreau",
		year: "1849–1863",
		about: "On following your conscience over the law, with Slavery in Massachusetts and Life Without Principle.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/henry-david-thoreau/essays" },
	},
	{
		id: "the-communist-manifesto",
		category: "political",
		title: "The Communist Manifesto",
		author: "Karl Marx and Friedrich Engels",
		translator: "Samuel Moore",
		year: "1888",
		about: "History as a struggle between classes, and a call to end private ownership of industry. Written in 1848.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/karl-marx_friedrich-engels/the-communist-manifesto/samuel-moore" },
	},
	{
		id: "on-liberty",
		category: "political",
		title: "On Liberty",
		author: "John Stuart Mill",
		year: "1859",
		about: "How far society may go in controlling a person, and why free speech and individuality matter.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/john-stuart-mill/on-liberty" },
	},
	{
		id: "the-prince",
		category: "political",
		title: "The Prince",
		author: "Niccolò Machiavelli",
		translator: "W. K. Marriott",
		year: "1908",
		about: "A blunt guide to winning and keeping power, written in 1513.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/niccolo-machiavelli/the-prince/w-k-marriott" },
	},
	{
		id: "reflections-on-the-revolution-in-france",
		category: "political",
		title: "Reflections on the Revolution in France",
		author: "Edmund Burke",
		year: "1790",
		about: "The case for gradual reform and inherited institutions over tearing down and starting again.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/edmund-burke/reflections-on-the-revolution-in-france" },
	},
	{
		id: "second-treatise-of-government",
		category: "political",
		title: "Second Treatise of Government",
		author: "John Locke",
		year: "1689",
		about: "Natural rights, property, and government that rests on consent.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/john-locke/two-treatises-of-government" },
	},
	{
		id: "the-social-contract",
		category: "political",
		title: "The Social Contract",
		author: "Jean-Jacques Rousseau",
		translator: "G. D. H. Cole",
		year: "1913",
		about: "How people can be ruled and still be free: laws made by the people as a whole. Written in 1762.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/jean-jacques-rousseau/the-social-contract/g-d-h-cole" },
	},
	{
		id: "a-vindication-of-the-rights-of-woman",
		category: "political",
		title: "A Vindication of the Rights of Woman",
		author: "Mary Wollstonecraft",
		year: "1792",
		about: "An early and forceful case for educating women as equals.",
		source: { name: "Standard Ebooks", link: "https://standardebooks.org/ebooks/mary-wollstonecraft/a-vindication-of-the-rights-of-woman" },
	},

	// More books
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

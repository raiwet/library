// Highlights, and where you are in each book, as rows for the Google Sheet, and back. Nothing here touches the page.
// Date, Title, Author and Passage are there to read in the Sheet; the rest is what the Library needs.
//   Place   which paragraphs, and where the words start and end in each: "economy/12 0-55; economy/13 0-20"
//   Words   the words themselves, with a blank line between paragraphs
const HighlightSheet = (() => {
	'use strict';
	const TABLE = 'Highlights';
	const COLUMNS = [
		['Highlight ID', '@'], ['Date', 'yyyy-mm-dd'], ['Title', '@'], ['Author', '@'], ['Passage', '@'], ['Words', '@'], ['Note', '@'],
		['Text ID', '@'], ['Place', '@'], ['Made', '@'],
	];
	const LONGEST = 40000;  // letters in one highlight: a Sheet's cell holds 50,000

	const words = highlight => highlight.pieces.map(piece => piece.text).join('\n\n');
	function row(highlight) {
		const { title = '', author = '' } = works.find(each => each.id === highlight.work) || {};
		return [highlight.id, new Date(highlight.made).toLocaleDateString('en-CA'), title, author, highlight.passage, words(highlight), highlight.note || '',
			highlight.work, highlight.pieces.map(({ at, from, to }) => `${at} ${from}-${to}`).join('; '), highlight.made];
	}

	// What comes back, by ID. A row that's been changed so it can't be read is left out here, and left alone in the Sheet.
	function fromTable({ headers, rows }) {
		const all = {}, column = Object.fromEntries(headers.map((name, i) => [name, i]));
		for (const cells of rows) {
			const cell = name => String(cells[column[name]] ?? ''), id = cell('Highlight ID'), text = cell('Words');
			let start = 0;
			const pieces = cell('Place').split(/;\s*/).map(place => {
				const found = place.match(/^(\S+\/\d+) (\d+)-(\d+)$/);
				if (!found) return null;
				const [from, to] = [Number(found[2]), Number(found[3])], piece = { at: found[1], from, to, text: text.slice(start, start + to - from) };
				start += to - from + 2;
				return piece.text ? piece : null;
			});
			if (id && cell('Text ID') && pieces.every(Boolean)) all[id] = { id, work: cell('Text ID'), made: cell('Made') || new Date().toISOString(), passage: cell('Passage'), note: cell('Note'), pieces };
		}
		return all;
	}

	return { TABLE, COLUMNS, LONGEST, words, row, fromTable };
})();

// Where you are in each book: { [book]: { id, label, updated } }, the place, its name, and when you got there
const PlaceSheet = (() => {
	'use strict';
	const TABLE = 'Reading places';
	const COLUMNS = [['Text ID', '@'], ['Title', '@'], ['Author', '@'], ['Passage', '@'], ['Place', '@'], ['Updated', '@']];
	function row(book, place) {
		const { title = '', author = '' } = works.find(each => each.id === book) || {};
		return [book, title, author, place.label, place.id, place.updated || ''];
	}
	function fromTable({ headers, rows }) {
		const all = {}, column = Object.fromEntries(headers.map((name, i) => [name, i]));
		for (const cells of rows) {
			const cell = name => String(cells[column[name]] ?? '');
			if (cell('Text ID') && cell('Place')) all[cell('Text ID')] = { id: cell('Place'), label: cell('Passage'), updated: cell('Updated') };
		}
		return all;
	}
	return { TABLE, COLUMNS, row, fromTable };
})();

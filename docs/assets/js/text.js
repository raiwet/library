// Reads a text file from texts/ (how one is written is in library.js). Nothing here touches the page.
//   Text.read(file)     { parts: [{ id, title, sections: [{ id, number, title, blocks }] }], notes: { 1: blocks } }
//                       a block is one paragraph or quotation: { quote, text }
//   Text.pieces(text)   the words of a block, in pieces: { text }, { italic: pieces }, { note } or { link, words: pieces }
//   Text.plain(text)    the words alone
//   Text.count(read)    how many words a file has, without its notes
const Text = (() => {
	'use strict';
	const NUMBER = /^\d+(\.\d+)*[a-z]?$/;
	const slug = title => plain(title).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'text';

	function toBlocks(lines) {
		return lines.join('\n').split(/\n[ \t]*\n/).map(block => block.replace(/^\n+|\s+$/g, '')).filter(block => block.trim()).map(block => {
			const quote = block.split('\n').every(line => line.startsWith('>'));
			return { quote, text: quote ? block.replace(/^> ?/gm, '') : block };
		});
	}

	function read(file) {
		const parts = [], notes = {}, taken = new Set();
		let part = null, section = null, note = null;
		const own = id => { let name = id, i = 2; while (taken.has(name)) name = `${id}-${i++}`; taken.add(name); return name; };
		const addPart = title => { part = { id: own(slug(title || 'text')), title, sections: [] }; parts.push(part); section = null; };
		const addSection = heading => {
			if (!part) addPart('');
			const [first, ...rest] = heading.split(' '), numbered = NUMBER.test(first);
			section = { id: heading ? own(numbered ? first : slug(heading)) : part.id, number: numbered ? first : '', title: numbered ? rest.join(' ') : heading, lines: [] };
			part.sections.push(section);
		};

		for (const line of file.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').split('\n')) {
			const heading = line.match(/^(##?) +(.+?)\s*$/), starts = line.match(/^\[\^([\w-]+)\]: ?(.*)$/);
			if (heading) {
				note = null;
				if (heading[1] === '#') addPart(heading[2]); else addSection(heading[2]);
			} else if (starts) {
				note = notes[starts[1]] = [starts[2]];
			} else if (note && (!line.trim() || line.startsWith('    '))) {
				note.push(line.slice(4));
			} else if (line.trim() || section) {
				note = null;
				if (!section) addSection('');  // words before the first passage
				section.lines.push(line);
			}
		}
		for (const each of parts) each.sections = each.sections.map(({ lines, ...rest }) => ({ ...rest, blocks: toBlocks(lines) }));
		for (const id in notes) notes[id] = toBlocks(notes[id]);
		return { parts: parts.filter(each => each.sections.length), notes };  // a heading over the notes isn't a part
	}

	function pieces(text) {
		const list = [], mark = /\\([\\*[\]])|\*([^*]+)\*|\[\^([\w-]+)\]|\[((?:\\.|[^\]\\])+)\]\(([^)\s]+)\)/g;
		let from = 0;
		for (const found of text.matchAll(mark)) {
			if (found.index > from) list.push({ text: text.slice(from, found.index) });
			const [whole, escaped, italic, note, words, link] = found;
			if (escaped) list.push({ text: escaped });
			else if (italic) list.push({ italic: pieces(italic) });
			else if (note) list.push({ note });
			else list.push({ link, words: pieces(words) });
			from = found.index + whole.length;
		}
		if (from < text.length) list.push({ text: text.slice(from) });
		return list;
	}
	const words = list => list.map(piece => piece.text || words(piece.italic || piece.words || [])).join('');
	function plain(text) { return words(pieces(text)); }

	const count = ({ parts }) => parts.flatMap(part => part.sections).flatMap(section => section.blocks).reduce((sum, block) => sum + (plain(block.text).match(/[^\s—]+/g) || []).length, 0);

	return { read, pieces, plain, count };
})();
if (typeof module !== 'undefined') module.exports = Text;  // for the tests

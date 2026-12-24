// Works out highlights: which words are picked, where they are, and how they're drawn. app.js saves them.
//   { id, work, made, passage, note, pieces: [{ at, from, to, text }] }
//       work, passage   which book, and its passage's number or name
//       note   what you wrote about it, or nothing
//       made   when, as an ISO date and time
//       at     the paragraph, like economy/12: its passage, and which paragraph of it (0 is the first)
//       from   where the words start and end in that paragraph, counted in letters without the note numbers
//       text   the words themselves, so they can be found again if the text file is corrected later
//   A highlight that runs over several paragraphs has a piece for each.
const Highlights = (() => {
	'use strict';
	const paragraphsOf = section => section.querySelectorAll('p, blockquote');

	// A paragraph's words on the page, and where each starts. A new line of verse counts as one letter.
	function lettersOf(paragraph) {
		const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT, node => node.parentElement.closest('.note-number') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
		const nodes = [];
		let text = '', line = null;
		while (walker.nextNode()) {
			const node = walker.currentNode, own = node.parentElement.closest('.line');
			if (nodes.length && own !== line) text += '\n';
			line = own;
			nodes.push({ node, start: text.length });
			text += node.data;
		}
		return { nodes, text };
	}

	// The part of a piece of text that's inside the selection, or null
	function inside(range, node) {
		const before = range.comparePoint(node, 0), after = range.comparePoint(node, node.length);
		if (before > 0 || after < 0) return null;
		const from = before < 0 ? range.startOffset : 0, to = after > 0 ? range.endOffset : node.length;
		return to > from ? { from, to } : null;
	}

	// What's selected in the reading page, as pieces
	function selected(reading) {
		const selection = getSelection();
		if (!reading || !selection.rangeCount || selection.isCollapsed) return [];
		const range = selection.getRangeAt(0), pieces = [];
		if (!range.intersectsNode(reading)) return [];
		for (const section of reading.querySelectorAll('section')) {
			if (!range.intersectsNode(section)) continue;
			paragraphsOf(section).forEach((paragraph, i) => {
				if (!range.intersectsNode(paragraph)) return;
				const { nodes, text } = lettersOf(paragraph);
				let from = -1, to = -1;
				for (const { node, start } of nodes) {
					const part = inside(range, node);
					if (!part) continue;
					if (from < 0) from = start + part.from;
					to = start + part.to;
				}
				while (from < to && /\s/.test(text[from])) from++;
				while (to > from && /\s/.test(text[to - 1])) to--;
				if (from >= 0 && to > from) pieces.push({ at: `${section.id}/${i}`, from, to, text: text.slice(from, to) });
			});
		}
		return pieces;
	}

	const overlap = (one, other) => one.at === other.at && one.from < other.to && other.from < one.to;
	const touches = (one, other) => one.pieces.some(piece => other.pieces.some(each => overlap(piece, each)));
	const covers = (one, pieces) => pieces.every(piece => one.pieces.some(each => each.at === piece.at && each.from <= piece.from && each.to >= piece.to));

	// Adds one to a list. Any it overlaps become part of it, with their notes.
	function add(list, made) {
		const pieces = made.pieces.map(piece => ({ ...piece })), joined = list.filter(each => touches(each, made));
		for (const piece of joined.flatMap(each => each.pieces)) {
			const same = pieces.find(each => overlap(each, piece));
			if (!same) { pieces.push(piece); continue; }
			if (piece.from < same.from) { same.text = piece.text.slice(0, same.from - piece.from) + same.text; same.from = piece.from; }
			if (piece.to > same.to) { same.text += piece.text.slice(same.to - piece.from); same.to = piece.to; }
		}
		return [...list.filter(each => !joined.includes(each)), { ...made, note: [...joined, made].map(each => each.note).filter(Boolean).join('\n\n'), pieces }];
	}

	// Draws one on the page. Words that have moved since are looked for in the same paragraph; if they're gone, nothing is drawn.
	function draw(reading, highlight) {
		let end = null;
		for (const piece of highlight.pieces) {
			const slash = piece.at.lastIndexOf('/'), section = document.getElementById(piece.at.slice(0, slash));
			const paragraph = section && reading.contains(section) && paragraphsOf(section)[piece.at.slice(slash + 1)];
			if (!paragraph) continue;
			const { nodes, text } = lettersOf(paragraph);
			const from = text.slice(piece.from, piece.to) === piece.text ? piece.from : text.indexOf(piece.text), to = from + piece.text.length;
			if (from < 0) continue;
			for (const { node, start } of nodes) {
				const first = Math.max(from - start, 0), last = Math.min(to - start, node.length);
				if (last <= first) continue;
				const words = node.splitText(first), mark = document.createElement('mark');
				words.splitText(last - first);
				mark.dataset.highlight = highlight.id;
				words.replaceWith(mark);
				mark.append(words);
				end = mark;  // the last of it, where a note's sign goes
			}
			paragraph.normalize();  // no empty bits left behind
		}
		if (end && highlight.note) end.classList.add('has-note');
	}
	function erase(reading) {
		for (const mark of reading.querySelectorAll('mark[data-highlight]')) mark.replaceWith(...mark.childNodes);
		reading.normalize();
	}

	return { selected, covers, add, draw, erase };
})();

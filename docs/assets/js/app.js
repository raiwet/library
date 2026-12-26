// The Library's pages, built from library.js (the list) and the text files in texts/.
//   raiwet.ca/library/                       everything here
//   raiwet.ca/library/?r=meditations         one book's contents (a short poem opens straight away)
//   raiwet.ca/library/?r=meditations#book-2  a part of it
//   raiwet.ca/library/?r=meditations#2.5     a passage
//   raiwet.ca/library/?r=walden#economy/12    a paragraph, in a long passage (0 is the first)
//   raiwet.ca/library/?r=meditations&random  a passage picked at random (for a Shortcut, say)
//   raiwet.ca/library/?random                the same, from any book or poem
Tracker.start(function () {
	'use strict';
	const { $, saved, savedConnection, saveRows, deleteRows, say, askDelete, connectionSettings, downloadCsv, keepSyncing, today } = Tracker;  // the parts every tracker shares
	const PLACES_KEY = 'library', HIGHLIGHTS_KEY = 'library-highlights', CONNECTION_KEY = 'library-sheet';
	const el = (tag, attributes = {}, ...children) => {
		const made = document.createElement(tag);
		for (const [name, value] of Object.entries(attributes)) if (value !== undefined && value !== false) made.setAttribute(name, value === true ? '' : value);
		made.append(...children.filter(child => child || child === 0));
		return made;
	};
	const siteName = document.title.replace(/^Library/, '');  // look.js adds the site's name when opened from there
	const pickOne = list => list[Math.floor(Math.random() * list.length)];

	// ── Where you left off: kept on this device, then in the Sheet ──
	const readPlaces = () => { try { return JSON.parse(localStorage.getItem(PLACES_KEY)) || {}; } catch (e) { return {}; } };
	let places = readPlaces().places || {};
	function keepPlaces(changed) {
		places = { ...readPlaces().places, ...changed };  // starts from what's saved now: another tab may have moved on in its own book
		try { localStorage.setItem(PLACES_KEY, JSON.stringify({ v: 1, places })); } catch (e) {}
	}
	// Reading on moves your place all the time, so it's sent every half minute, and when you leave the page
	const unsent = new Set();
	let sending = 0;
	function keepPlace(book, left) {
		if (places[book]?.id === left.id) return;  // only opened again (an old tab, say): that's not reading on
		keepPlaces({ [book]: { ...left, updated: new Date().toISOString() } });
		unsent.add(book);
		if (!sending) sending = setTimeout(sendPlaces, 30000);
	}
	function sendPlaces() {
		clearTimeout(sending);
		sending = 0;
		if (!unsent.size || !syncer.connected()) return;
		catchUp();
		for (const book of unsent) queuePlace(book);
		unsent.clear();
		keep();
		syncer.run();
	}
	const queuePlace = book => syncer.queue({ type: 'place', id: book, queued: Date.now() }, true);
	// What came back, beside what's here: whichever you got to last is where you are
	const movedOn = new Set();  // books you've since read somewhere else, until they're next on the page
	function comparePlaces(there) {
		const newer = {};
		places = readPlaces().places || {};
		for (const [book, place] of Object.entries(there)) if (!places[book] || place.updated > (places[book].updated || '')) newer[book] = place;
		for (const [book, place] of Object.entries(places)) if (!newer[book] && (!there[book] || (place.updated || '') > there[book].updated)) { queuePlace(book); unsent.delete(book); }
		for (const [book, place] of Object.entries(newer)) if (place.id !== places[book]?.id) movedOn.add(book);
		if (Object.keys(newer).length) keepPlaces(newer);
	}

	// ── Highlights: kept on this device, then in the Sheet ──
	// { [id]: { id, work, made, passage, note, pieces } }: which book, when, its passage's number or name, your note, and the words (see highlights.js)
	const { data, keep } = saved(HIGHLIGHTS_KEY, { highlights: firstHighlights(), queue: [], lastSync: 0 });
	// Before there was a Sheet, they were kept with the places, a list for each book
	function firstHighlights() {
		const all = {};
		for (const [work, list] of Object.entries(readPlaces().highlights || {}))
			for (const each of list) all[each.id] = { ...each, work, passage: each.pieces[0].at.split('/')[0] };
		return all;
	}
	if (Object.keys(data.highlights).length && !ToolStore.get(HIGHLIGHTS_KEY)) keep();

	// The Library can be open in two tabs, so an old one first takes in what the other saved (tracker.js)
	const catchUp = () => Tracker.catchUp(data);
	document.addEventListener('visibilitychange', () => { if (document.hidden) { keepNote(); sendPlaces(); } else { catchUp(); redraw(); } });

	const connection = savedConnection(CONNECTION_KEY);
	const syncer = ToolSync({
		tool: 'library', name: 'Library',
		data: () => data, keep,
		conn: connection,
		toOps(op) {
			if (op.type === 'save') return data.highlights[op.id] && saveRows(HighlightSheet.TABLE, HighlightSheet.COLUMNS, [HighlightSheet.row(data.highlights[op.id])]);
			// One that couldn't be sent at the time (offline) may be behind by now: comparePlaces decides, once it's seen the Sheet's
			if (op.type === 'place') return places[op.id] && Date.now() - op.queued < 60000 && saveRows(PlaceSheet.TABLE, PlaceSheet.COLUMNS, [PlaceSheet.row(op.id, places[op.id])]);
			if (op.type === 'delete') return deleteRows(HighlightSheet.TABLE, 'Highlight ID', [op.id]);
		},
		pull: () => [HighlightSheet.TABLE, PlaceSheet.TABLE],
		apply(tables) {
			data.highlights = syncer.merge(HighlightSheet.fromTable(tables[HighlightSheet.TABLE]), data.highlights);
			comparePlaces(PlaceSheet.fromTable(tables[PlaceSheet.TABLE]));
		},
		everything: () => Object.keys(data.highlights).map(id => ({ type: 'save', id })),
		render() { redraw(); showMovedOn(); },
		shown() {
			$('sync-bar').hidden = !syncer.connected() && !syncer.problem;  // nothing to say to someone who only reads
			settings.showNudge();
			if (!Object.keys(data.highlights).length || document.querySelector('.safety-banner')) $('nudge').hidden = true;  // nothing to keep yet, or the backup reminder already says it
		},
	});
	const settings = connectionSettings({ syncer, ...connection, syncing: 'Your highlights and places are syncing', staying: 'Your highlights and places stay here' });

	// ── What's showing ──
	const texts = {};       // text files already read
	let work = null;        // the book or poem, from library.js
	let text = null;        // its text file, read
	let part = null;        // the part of it on the page, or null for its contents
	let place = '';         // the passage at the top of the screen, and which paragraph of it
	let wandering = false;  // looking at a random passage, which doesn't change where you left off
	let aim = '';           // the highlight to go to, from the contents
	let turn = 0;           // so a slow file can't show up over a newer page

	async function load(wanted) {
		if (!texts[wanted.id]) {
			const reply = await fetch(`texts/${categories.find(each => each.id === wanted.category).folder}/${wanted.id}.txt`);
			if (!reply.ok) throw new Error(reply.status);
			texts[wanted.id] = Text.read(await reply.text());
		}
		return texts[wanted.id];
	}
	const passages = of => of.parts.flatMap(each => each.sections);
	// What Random picks from: the numbered passages, in a book that's mostly numbered (so not its introduction)
	const numbered = of => { const all = passages(of), list = all.filter(section => section.number); return list.length * 2 > all.length ? list : all; };
	const split = id => { const [passage, paragraph] = id.split('/'); return { passage, paragraph: Number(paragraph) || 0 }; };
	const partWith = id => { const { passage } = split(id); return text.parts.find(each => each.id === passage || each.sections.some(section => section.id === passage)); };
	const address = (id, passage) => `?r=${encodeURIComponent(id)}${passage ? '#' + passage.split('/').map(encodeURIComponent).join('/') : ''}`;
	const label = section => section.number || Text.plain(section.title) || part.title || work.title;

	// ── Going from page to page ──
	const rememberScroll = () => history.replaceState({ y: Math.round(scrollY), search: $('search')?.value }, '');  // and what was searched for, on the list
	function go(to) {
		rememberScroll();
		history.pushState(null, '', to);
		show();
	}
	document.addEventListener('click', e => {
		const link = e.target.closest('a[href]');
		if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target) return;
		const to = new URL(link.href);
		if (to.origin !== location.origin || to.pathname !== location.pathname) return;
		e.preventDefault();
		document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
		aim = link.dataset.highlight || '';
		go(to.href);
	});
	addEventListener('popstate', () => show());
	addEventListener('pagehide', rememberScroll);
	if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

	async function show() {
		offer();
		places = readPlaces().places || {};
		const mine = ++turn, params = new URLSearchParams(location.search), random = params.has('random');
		const wanted = works.find(each => each.id === params.get('r')) || (random ? pickOne(works) : null);
		if (!wanted) return showLibrary();
		let read;
		const slow = setTimeout(() => { if (mine === turn) $('page').replaceChildren(el('p', { class: 'muted', role: 'status' }, `Opening ${wanted.title}…`)); }, 400);  // a long book on a slow connection
		try { read = await load(wanted); } catch (e) { if (mine === turn) showProblem(wanted); return; } finally { clearTimeout(slow); }
		if (mine !== turn) return;
		work = wanted;
		text = read;

		if (random) {
			// Its own address takes the place of ?random, so it can be shared and a refresh keeps it
			const others = numbered(text).filter(section => section.id !== place), picked = pickOne(others.length ? others : passages(text));
			const id = picked.id + pickParagraph(picked);
			history.replaceState(null, '', address(work.id, passages(text).length > 1 ? id : ''));
			showPart(partWith(id), id, true);
			return;
		}
		let id = '';
		try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
		const wantedPart = partWith(id) || (text.parts.length === 1 && passages(text).length === 1 ? text.parts[0] : null);
		if (wantedPart) showPart(wantedPart, id, false); else showContents();
		showMovedOn();  // in case the Sheet answered before the book opened
	}

	// A very long passage (a chapter of Walden) isn't something to read on the bus: one good-sized paragraph of it instead
	function pickParagraph({ blocks }) {
		if (blocks.reduce((sum, block) => sum + block.text.length, 0) < 12000) return '';
		const good = blocks.map((block, i) => block.text.length > 200 ? i : -1).filter(i => i >= 0);
		return good.length ? '/' + pickOne(good) : '';
	}

	// Puts a page up. up: { text, to } for the link above the title
	function page({ title, up, bar = false }, ...content) {
		document.title = (up ? `${title} • ${work && work.title !== title ? work.title + ' • ' : ''}Library` : 'Library') + siteName;
		$('title').textContent = title;
		$('up').hidden = !up;
		if (up) { $('up-text').textContent = up.text; $('up').href = up.to; }
		$('reading-bar').hidden = !bar;
		$('page').replaceChildren(...content.filter(Boolean));
		scrollTo(0, history.state?.y ?? 0);  // coming back, or a refresh: where it was
	}

	// ── Everything here ──
	function showLibrary() {
		work = text = part = null;
		place = '';
		const search = el('input', { id: 'search', type: 'text', placeholder: 'Search by title or author', 'aria-label': 'Search by title or author', autocomplete: 'off', enterkeyhint: 'search' });
		const list = el('div'), none = el('p', { class: 'muted', role: 'status' });
		search.value = history.state?.search || '';  // coming back from a book, or a refresh
		const showFound = () => {
			const wanted = plainly(search.value).split(' ').filter(Boolean);
			const found = works.filter(one => { const words = plainly(`${one.title} ${one.author} ${one.translator || ''}`); return wanted.every(word => words.includes(word)); });
			list.replaceChildren(...categories.filter(each => found.some(one => one.category === each.id)).sort((a, b) => a.name.localeCompare(b.name, 'en')).map(each => el('section', { class: 'shelf' },
				el('h2', {}, each.name),
				el('ul', { class: 'work-list' }, ...found
					.filter(one => one.category === each.id)
					.sort((a, b) => sortName(a).localeCompare(sortName(b), 'en'))
					.map(one => el('li', { class: 'work' }, el('h3', {}, el('a', { href: address(one.id) }, one.title)), el('p', { class: 'muted' }, credit(one))))))));
			none.textContent = found.length ? '' : 'Nothing here by that name.';
		};
		search.addEventListener('input', showFound);
		search.addEventListener('keydown', e => { if (e.key === 'Enter') { search.blur(); const only = list.querySelectorAll('.work a'); if (only.length === 1) go(only[0].href); } });
		showFound();
		page({ title: 'Library' }, el('div', { class: 'search-row', role: 'search' }, search), none, list);
	}
	// Words with no capitals, accents or punctuation, so “les miserables” finds Les Misérables
	const plainly = words => words.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’'.]/g, '').replace(/[^\p{L}\d]+/gu, ' ').toLowerCase().trim();
	const sortName = one => one.title.replace(/^[^\p{L}\d]+|^(The|An?) /u, '');
	const sourceOf = one => one.source && el('p', { class: 'muted source' }, 'Text from ', el('a', { href: one.source.link, target: '_blank', rel: 'noopener' }, one.source.name), '.');
	const credit = one => [one.author, one.translator && `translated by ${one.translator}`, one.year].filter(Boolean).join(', ');

	function showProblem(wanted) {
		work = wanted;
		text = part = null;
		const again = el('button', { type: 'button' }, 'Try again');
		again.addEventListener('click', show);
		page({ title: wanted.title, up: { text: 'Library', to: './' } }, el('p', {}, navigator.onLine ? 'This one couldn’t be opened.' : 'You’re offline, and this one hasn’t been opened on this device before.'), el('div', { class: 'row' }, again));
	}

	// How long it takes to read, at 240 words a minute
	function length(of) {
		const words = Text.count(of), minutes = words / 240, hours = minutes / 60;
		const time = minutes < 1 ? 'Under a minute' : minutes < 1.5 ? 'About a minute' : minutes < 55 ? `About ${Math.round(minutes)} minutes`
			: hours < 1.25 ? 'About an hour' : `About ${hours < 10 ? String(Math.round(hours * 2) / 2).replace('.5', '½') : Math.round(hours)} hours`;
		const rough = 10 ** Math.max(0, String(words).length - 2);
		return `${time} to read${words < 1000 ? '' : ` (${(Math.round(words / rough) * rough).toLocaleString('en-CA')} words)`}`;
	}

	// ── A book's contents, on its own page and in the pop-up while reading ──
	function contents() {
		return [highlightList(), ...text.parts.map(each => {
			const numbers = each.sections.some(section => section.number);
			const here = text.parts.length === 1 || each === part || (!part && places[work.id] && each === partWith(places[work.id].id));
			if (each.sections.length === 1) return el('a', { class: 'contents-part', href: address(work.id, each.id), 'aria-current': here && 'true' }, each.title || work.title);
			const list = el('ol', { class: 'contents-list' }, ...each.sections.map(section => el('li', {},
				el('a', { href: address(work.id, section.id), 'aria-current': section.id === split(place).passage && 'true' },
					numbers && el('span', { class: 'contents-number' }, section.number),
					el('span', { class: 'contents-words' }, Text.plain(section.title) || Text.plain((section.blocks[0] || { text: '' }).text).slice(0, 120))))));
			return el('details', { open: here || undefined },
				el('summary', { class: 'contents-part' }, el('span', {}, each.title), el('span', { class: 'muted' }, String(each.sections.length))), list);
		})].filter(Boolean);
	}
	// Your highlights, in the order they come in the book
	function highlightList() {
		const all = passages(text), order = at => { const { passage, paragraph } = split(at); return all.findIndex(section => section.id === passage) * 1e5 + paragraph; };
		const list = highlights().map(each => ({ id: each.id, note: each.note, pieces: [...each.pieces].sort((a, b) => order(a.at) - order(b.at) || a.from - b.from) }))
			.sort((a, b) => order(a.pieces[0].at) - order(b.pieces[0].at) || a.pieces[0].from - b.pieces[0].from);
		if (!list.length) return null;
		const numberOf = at => all.find(section => section.id === split(at).passage)?.number;
		return el('details', { class: 'contents-highlights' },
			el('summary', { class: 'contents-part' }, el('span', {}, 'Highlights'), el('span', { class: 'muted' }, String(list.length))),
			el('ol', { class: 'contents-list' }, ...list.map(({ id, note, pieces }) => el('li', {}, el('a', { href: address(work.id, pieces[0].at), 'data-highlight': id },
				numberOf(pieces[0].at) && el('span', { class: 'contents-number' }, numberOf(pieces[0].at)),
				el('span', {}, el('span', { class: 'highlight-words' }, pieces.map(piece => piece.text).join(' ')), note && el('span', { class: 'highlight-note' }, note)))))));
	}
	function startButton() {
		const left = places[work.id];
		return el('a', { class: 'button start', href: address(work.id, left ? left.id : text.parts[0].sections[0].id) }, left ? `Continue at ${left.label}` : 'Start reading');
	}
	// You've read further on another device: the contents page just says so; a page being read offers to go there
	function showMovedOn() {
		if (!work || !text || !movedOn.delete(work.id)) return;
		const start = document.querySelector('.start'), left = places[work.id];
		if (!part) { if (start) start.replaceWith(startButton()); return; }
		if (!wandering && left.id !== place) offer({ 'go-on': () => { offer(); go(address(work.id, left.id)); } }, `On another device, you’re at ${left.label}`);
	}
	function showContents() {
		part = null;
		place = '';
		page({ title: work.title, up: { text: 'Library', to: './' } },
			el('p', { class: 'muted' }, credit(work), el('br'), length(text)),
			work.about && el('p', {}, work.about),
			el('div', { class: 'row' },
				startButton(),
				el('a', { class: 'button', href: `?r=${encodeURIComponent(work.id)}&random` }, 'Random passage')),
			el('div', { class: 'contents' }, ...contents()),
			sourceOf(work));
	}
	$('open-contents').addEventListener('click', () => {
		$('contents-body').replaceChildren(...contents());
		$('contents-title').textContent = work.title;
		$('contents').showModal();
		const here = $('contents-body').querySelector('a[aria-current]');
		if (here) here.scrollIntoView({ block: 'center' });
	});

	// ── The text itself ──
	const inline = list => list.reduce((made, piece) => {
		if (!piece.note) return [...made, inlinePiece(piece)];
		// A note's number stays on the same line as the word before it
		const before = typeof made.at(-1) === 'string' ? made.pop() : '', word = before.match(/\S*$/)[0];
		return [...made, before.slice(0, before.length - word.length), el('span', { class: 'noted' }, word, noteNumber(piece.note))];
	}, []);
	const noteNumber = id => el('button', { type: 'button', class: 'note-number', 'data-note': id, 'aria-label': `Note ${id}` }, id);
	const inlinePiece = piece => {
		if (piece.italic) return el('em', {}, ...inline(piece.italic));
		if (!piece.link) return piece.text;
		if (piece.link.startsWith('^')) return el('button', { type: 'button', class: 'link', 'data-note': piece.link.slice(1) }, ...inline(piece.words));
		if (/^https?:/.test(piece.link)) return el('a', { href: piece.link, target: '_blank', rel: 'noopener' }, ...inline(piece.words));
		return el('a', { href: address(work.id, piece.link) }, ...inline(piece.words));
	};
	// Verse: each line on its own, so one too long for the screen carries on further in, not at the edge
	const verse = text => text.split('\n').map(line => {
		const spaces = line.match(/^ */)[0].length;
		return el('span', { class: 'line', style: spaces && `--spaces: ${spaces}` }, ...inline(Text.pieces(line.trim())));
	});
	const paragraphs = blocks => blocks.map(block => el(block.quote ? 'blockquote' : 'p', {}, ...(block.text.includes('\n') ? verse(block.text) : inline(Text.pieces(block.text)))));

	function showPart(wanted, id, random) {
		part = wanted;
		wandering = random;
		const index = text.parts.indexOf(part), whole = text.parts.length === 1, { passage, paragraph } = split(id), oneParagraph = random && id.includes('/');  // even its first, 0
		const sections = part.sections.map(section => el('section', { id: section.id, class: section.id === passage && random ? 'picked' : undefined },
			(section.number || section.title) && el('h2', {},
				section.number && el('a', { class: 'passage-number', href: address(work.id, section.id), 'aria-label': `${section.number}, link to this passage` }, section.number),
				section.title && el('span', {}, ...inline(Text.pieces(section.title)))),
			...paragraphs(section.blocks)));
		const beside = (other, words) => other && el('a', { class: 'button', href: address(work.id, other.id) }, `${words}: ${other.title}`);
		page({ title: part.title || work.title, up: whole && passages(text).length === 1 ? { text: 'Library', to: './' } : { text: work.title, to: address(work.id) }, bar: passages(text).length > 1 },
			whole && el('p', { class: 'muted' }, credit(work), el('br'), length(text)),
			el('article', { class: random && (part.sections.length > 1 || oneParagraph) ? 'reading spotlight' : 'reading' }, ...sections),
			whole && passages(text).length === 1 && sourceOf(work),
			!whole && el('div', { class: 'row part-links' }, beside(text.parts[index - 1], 'Back'), beside(text.parts[index + 1], 'Next')));
		$('random').href = `?r=${encodeURIComponent(work.id)}&random`;

		drawn = '';
		redraw();

		const section = passage && $(passage);
		const words = section && section.querySelectorAll('p, blockquote')[paragraph];
		if (oneParagraph && words) { section.classList.add('partly'); words.classList.add('picked'); }
		const target = (aim && document.querySelector(`mark[data-highlight="${aim}"]`)) || (paragraph ? words : passage !== part.id && section);
		aim = '';
		const returning = history.state?.y != null;
		if (target && !returning) scrollTo(0, target.getBoundingClientRect().top + scrollY - $('reading-bar').offsetHeight - 8);  // clear of the bar
		place = returning ? placeOnScreen() : target ? id : part.sections[0].id;
		showPlace(returning);
	}

	// The rest is faded around a random passage, until a tap or Esc
	const clearSpotlight = () => { const faded = document.querySelector('.spotlight'); if (faded) faded.classList.remove('spotlight'); };
	document.addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) clearSpotlight(); });
	document.addEventListener('click', e => {
		const number = e.target.closest('[data-note]');
		const mark = e.target.closest('mark[data-highlight]');
		if (number) showNote(number.dataset.note);
		else if (mark && getSelection().isCollapsed && !document.querySelector('.spotlight')) return data.highlights[mark.dataset.highlight]?.note ? openNote(mark.dataset.highlight) : offerChanges(mark.dataset.highlight);
		else if (e.target.closest('.reading') && !e.target.closest('a')) clearSpotlight();
		if ((offered === 'highlight' || offered === 'place') && getSelection().isCollapsed && !e.target.closest('#picked, dialog')) offer();  // a tap anywhere else
	});

	// ── Notes, in a pop-up ──
	function showNote(id) {
		const note = text.notes[id];
		$('note-title').textContent = `Note ${id}`;
		$('note-body').replaceChildren(...(note ? paragraphs(note) : [el('p', {}, 'This note is missing.')]));
		$('note-body').scrollTop = 0;
		if (!$('note').open) $('note').showModal();
	}

	// ── Highlighting: select some words, and a button to keep them comes up at the bottom ──
	const reading = () => document.querySelector('.reading');
	const highlights = () => Object.values(data.highlights).filter(each => work && each.work === work.id);
	let drawn = '';  // what's on the page now, so a sync that changes nothing leaves it alone (and anything selected in it)
	function redraw() {
		const now = JSON.stringify([work && work.id, highlights()]);
		if (now === drawn || !work || !text) return;
		drawn = now;
		if (reading()) {
			Highlights.erase(reading());
			for (const each of highlights()) Highlights.draw(reading(), each);
		}
		// The list, wherever it's showing
		for (const list of document.querySelectorAll('.contents')) {
			if (!list.children.length) continue;
			const before = list.querySelector('.contents-highlights'), after = highlightList();
			if (before && after) after.open = before.open;
			if (before) before.remove();
			if (after) list.prepend(after);
		}
	}
	// Every change goes through here, so it's saved, drawn and sent the same way
	function changeHighlights(add, remove) {
		for (const { id } of remove) { delete data.highlights[id]; syncer.queue({ type: 'delete', id }, true); }
		for (const each of add) { data.highlights[each.id] = each; syncer.queue({ type: 'save', id: each.id }, true); }
		const kept = keep();  // says so itself if there's no room
		redraw();
		syncer.run();
		return kept;
	}

	// The buttons at the bottom: Highlight and Note for words just selected, Note and Delete for a highlight that's
	// been tapped, or Go there. actions: { 'the button's ID': what it does }. With none, it goes.
	let offered = '', offeredAt = 0;  // what for, and how far down the page it was
	function offer(actions, words = '') {
		offered = !actions ? '' : actions.highlight ? 'selection' : actions.delete ? 'highlight' : 'place';
		offeredAt = scrollY;
		$('picked').classList.toggle('show', !!actions);
		$('picked').inert = !actions;
		if (!actions) return;
		$('toast').classList.remove('show');  // they share the same spot
		$('picked-words').textContent = words;
		$('picked-words').hidden = !words;
		for (const button of $('picked').querySelectorAll('button')) { button.hidden = !actions[button.id]; button.onclick = actions[button.id]; }
	}
	const offerChanges = id => offer({ 'write-note': () => { offer(); openNote(id); }, delete: () => deleteHighlight(id) });
	const inShort = highlight => { const words = HighlightSheet.words(highlight).replace(/\s+/g, ' '); return words.length > 160 ? words.slice(0, 160).trim() + '…' : words; };
	function deleteHighlight(id) {
		const highlight = data.highlights[id];
		if (!highlight) return offer();
		askDelete('highlight', {
			name: inShort(highlight), details: highlight.note && 'Its note goes too.', done: 'Highlight deleted.',
			remove() { offer(); catchUp(); changeHighlights([], [highlight]); },
			restore() { catchUp(); changeHighlights([highlight], []); },
		});
	}
	function highlightThese(pieces, withNote) {
		getSelection().removeAllRanges();
		offer();
		catchUp();
		const section = passages(text).find(each => each.id === split(pieces[0].at).passage);
		const before = highlights(), after = Highlights.add(before, { id: Tracker.newId(), work: work.id, made: new Date().toISOString(), passage: label(section), note: '', pieces });
		const made = after.at(-1), joined = before.filter(each => !after.includes(each));
		if (HighlightSheet.words(made).length > HighlightSheet.LONGEST) return say('That’s too much for one highlight. Try a shorter part.');
		if (!changeHighlights([made], joined)) return;
		if (withNote) openNote(made.id); else say('Highlighted.', () => { catchUp(); changeHighlights(joined, [made]); });
	}

	// ── Your note on a highlight ── It's kept however the pop-up is closed, so nothing typed is lost.
	let noting = null;  // the highlight whose note is open
	function openNote(id) {
		noting = data.highlights[id];
		if (!noting) return;
		$('own-note-words').textContent = inShort(noting);
		$('own-note-text').value = noting.note || '';
		$('own-note').showModal();
		if (!noting.note) $('own-note-text').focus();  // one that's there is for reading first
	}
	// Gives back what it was before, if it's changed
	function keepNote() {
		if (!noting) return null;
		const note = $('own-note-text').value.trim();
		if (note === (noting.note || '')) return null;
		catchUp();
		const before = noting;
		noting = { ...(data.highlights[before.id] || before), note };
		return changeHighlights([noting], []) ? before : null;
	}
	$('own-note').addEventListener('close', () => {
		const before = keepNote();
		noting = null;
		if (before) say(data.highlights[before.id].note ? 'Note saved.' : 'Note deleted.', () => { catchUp(); changeHighlights([before], []); });
	});
	$('own-note-delete').addEventListener('click', () => {
		const id = noting.id;
		keepNote();
		noting = null;  // so closing says nothing
		$('own-note').close();
		deleteHighlight(id);
	});
	let choosing = 0;
	document.addEventListener('selectionchange', () => {
		clearTimeout(choosing);
		choosing = setTimeout(() => {  // once it's settled; the wait also lets a tap on the button land, on phones that drop the selection first
			const pieces = part ? Highlights.selected(reading()) : [];
			if (!pieces.length) { if (offered === 'selection') offer(); return; }
			const already = highlights().find(each => Highlights.covers(each, pieces));
			if (already) offerChanges(already.id); else offer({ highlight: () => highlightThese(pieces), 'write-note': () => highlightThese(pieces, true) });
		}, 300);
	});
	$('picked').addEventListener('pointerdown', e => e.preventDefault());  // so the selection stays while the button is tapped

	// ── Where you are: shown in the bar, and kept for next time ──
	function showPlace(returning) {
		const section = part.sections.find(each => each.id === split(place).passage) || part.sections[0];
		$('place').textContent = label(section);
		$('place').classList.toggle('place-name', !section.number);
		if (returning || wandering || passages(text).length < 2) return;  // coming back to a page, or an old tab opening again, isn't reading on
		keepPlace(work.id, { id: place, label: label(section) });
	}
	function placeOnScreen() {
		const top = $('reading-bar').getBoundingClientRect().bottom + 40;
		const above = list => [...list].filter(each => each.getBoundingClientRect().top <= top).length - 1;
		const sections = document.querySelectorAll('.reading > section'), section = sections[Math.max(0, above(sections))];
		const paragraph = above(section.querySelectorAll('p, blockquote'));  // the first needs no number
		return section.id + (paragraph > 0 ? '/' + paragraph : '');
	}
	let waiting = 0;
	addEventListener('scroll', () => {
		if (offered === 'highlight' && Math.abs(scrollY - offeredAt) > 80 && !document.querySelector('dialog[open]')) offer();  // it could cover something further down
		clearTimeout(waiting);
		waiting = setTimeout(() => {
			rememberScroll();
			if (!part) return;
			const here = placeOnScreen();
			if (here !== place) { place = here; showPlace(); }
		}, 150);
	}, { passive: true });

	// ── Settings ──
	$('open-settings').addEventListener('click', () => { settings.fill(); $('settings').showModal(); });
	$('export').addEventListener('click', () => {
		const rows = Object.values(data.highlights).sort((a, b) => a.made.localeCompare(b.made)).map(HighlightSheet.row);
		downloadCsv([HighlightSheet.COLUMNS.map(column => column[0]), ...rows], `highlights-${today()}.csv`);
	});

	show();
	syncer.show();
	syncer.run();
	keepSyncing(syncer, () => data.lastSync);
});

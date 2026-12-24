// The Library's pages, built from library.js (the list) and the text files in texts/.
//   raiwet.ca/library/                       everything here
//   raiwet.ca/library/?r=meditations         one book's contents (a short poem opens straight away)
//   raiwet.ca/library/?r=meditations#book-2  a part of it
//   raiwet.ca/library/?r=meditations#2.5     a passage
//   raiwet.ca/library/?r=walden#economy/12    a paragraph, in a long passage (0 is the first)
//   raiwet.ca/library/?r=meditations&random  a passage picked at random (for a Shortcut, say)
//   raiwet.ca/library/?random                the same, from any book or poem
(function () {
	'use strict';
	const STORAGE_KEY = 'library';
	const $ = id => document.getElementById(id);
	const el = (tag, attributes = {}, ...children) => {
		const made = document.createElement(tag);
		for (const [name, value] of Object.entries(attributes)) if (value !== undefined && value !== false) made.setAttribute(name, value === true ? '' : value);
		made.append(...children.filter(child => child || child === 0));
		return made;
	};
	const siteName = document.title.replace(/^Library/, '');  // look.js adds the site's name when opened from there
	const pickOne = list => list[Math.floor(Math.random() * list.length)];

	// ── Where you left off, and highlights: kept on this device ──
	const saved = () => { try { return { v: 1, places: {}, highlights: {}, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) }; } catch (e) { return { v: 1, places: {}, highlights: {} }; } };
	let data = saved();
	// Starts from what's saved now, so a second tab's highlights aren't lost. Says whether it was kept.
	function change(edit) {
		data = saved();
		edit(data);
		try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
	}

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
			const reply = await fetch(`texts/${wanted.category}/${wanted.id}.txt`);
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
	const rememberScroll = () => history.replaceState({ y: Math.round(scrollY) }, '');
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
		data = saved();
		offer();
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
		const used = categories.filter(each => works.some(one => one.category === each.id));
		page({ title: 'Library' }, ...used.map(each => el('section', { class: 'shelf' },
			used.length > 1 && el('h2', {}, each.name),
			el('ul', { class: 'work-list' }, ...works
				.filter(one => one.category === each.id)
				.sort((a, b) => sortName(a).localeCompare(sortName(b), 'en'))
				.map(one => el('li', { class: 'work' }, el('h3', {}, el('a', { href: address(one.id) }, one.title)), el('p', { class: 'muted' }, credit(one))))))));
	}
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
			const here = text.parts.length === 1 || each === part || (!part && data.places[work.id] && each === partWith(data.places[work.id].id));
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
		const list = (data.highlights[work.id] || []).map(each => ({ id: each.id, pieces: [...each.pieces].sort((a, b) => order(a.at) - order(b.at) || a.from - b.from) }))
			.sort((a, b) => order(a.pieces[0].at) - order(b.pieces[0].at) || a.pieces[0].from - b.pieces[0].from);
		if (!list.length) return null;
		const numberOf = at => all.find(section => section.id === split(at).passage)?.number;
		return el('details', { class: 'contents-highlights' },
			el('summary', { class: 'contents-part' }, el('span', {}, 'Highlights'), el('span', { class: 'muted' }, String(list.length))),
			el('ol', { class: 'contents-list' }, ...list.map(({ id, pieces }) => el('li', {}, el('a', { href: address(work.id, pieces[0].at), 'data-highlight': id },
				numberOf(pieces[0].at) && el('span', { class: 'contents-number' }, numberOf(pieces[0].at)),
				el('span', { class: 'highlight-words' }, pieces.map(piece => piece.text).join(' ')))))));
	}
	function showContents() {
		part = null;
		place = '';
		const left = data.places[work.id], first = text.parts[0].sections[0];
		page({ title: work.title, up: { text: 'Library', to: './' } },
			el('p', { class: 'muted' }, credit(work), el('br'), length(text)),
			work.about && el('p', {}, work.about),
			el('div', { class: 'row' },
				el('a', { class: 'button start', href: address(work.id, left ? left.id : first.id) }, left ? `Continue at ${left.label}` : 'Start reading'),
				el('a', { class: 'button', href: `?r=${encodeURIComponent(work.id)}&random` }, 'Random passage')),
			el('div', { class: 'contents' }, ...contents()),
			sourceOf(work));
	}
	$('open-contents').addEventListener('click', () => {
		data = saved();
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
		const index = text.parts.indexOf(part), whole = text.parts.length === 1, { passage, paragraph } = split(id);
		const sections = part.sections.map(section => el('section', { id: section.id, class: section.id === passage && random ? 'picked' : undefined },
			(section.number || section.title) && el('h2', {},
				section.number && el('a', { class: 'passage-number', href: address(work.id, section.id), 'aria-label': `${section.number}, link to this passage` }, section.number),
				section.title && el('span', {}, ...inline(Text.pieces(section.title)))),
			...paragraphs(section.blocks)));
		const beside = (other, words) => other && el('a', { class: 'button', href: address(work.id, other.id) }, `${words}: ${other.title}`);
		page({ title: part.title || work.title, up: whole && passages(text).length === 1 ? { text: 'Library', to: './' } : { text: work.title, to: address(work.id) }, bar: passages(text).length > 1 },
			whole && el('p', { class: 'muted' }, credit(work), el('br'), length(text)),
			el('article', { class: random && (part.sections.length > 1 || paragraph) ? 'reading spotlight' : 'reading' }, ...sections),
			whole && passages(text).length === 1 && sourceOf(work),
			!whole && el('div', { class: 'row part-links' }, beside(text.parts[index - 1], 'Back'), beside(text.parts[index + 1], 'Next')));
		$('random').href = `?r=${encodeURIComponent(work.id)}&random`;

		drawHighlights();

		const section = passage && $(passage);
		const words = section && section.querySelectorAll('p, blockquote')[paragraph];
		if (random && paragraph && words) { section.classList.add('partly'); words.classList.add('picked'); }
		const target = (aim && document.querySelector(`mark[data-highlight="${aim}"]`)) || (paragraph ? words : passage !== part.id && section);
		aim = '';
		const returning = history.state?.y != null;
		if (target && !returning) scrollTo(0, target.getBoundingClientRect().top + scrollY - $('reading-bar').offsetHeight - 8);  // clear of the bar
		place = returning ? placeOnScreen() : target ? id : part.sections[0].id;
		showPlace();
	}

	// The rest is faded around a random passage, until a tap or Esc
	const clearSpotlight = () => { const faded = document.querySelector('.spotlight'); if (faded) faded.classList.remove('spotlight'); };
	document.addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) clearSpotlight(); });
	document.addEventListener('click', e => {
		const number = e.target.closest('[data-note]');
		const mark = e.target.closest('mark[data-highlight]');
		if (number) showNote(number.dataset.note);
		else if (mark && getSelection().isCollapsed && !document.querySelector('.spotlight')) offerRemove(mark.dataset.highlight);
		else if (e.target.closest('.reading') && !e.target.closest('a')) clearSpotlight();
	});

	// ── Notes, in a pop-up ──
	function showNote(id) {
		const note = text.notes[id];
		$('note-title').textContent = `Note ${id}`;
		$('note-body').replaceChildren(...(note ? paragraphs(note) : [el('p', {}, 'This note is missing.')]));
		$('note-body').scrollTop = 0;
		if (!$('note').open) $('note').showModal();
	}

	// ── Highlights: select some words, and a button to keep them comes up at the bottom ──
	const reading = () => document.querySelector('.reading');
	const highlights = () => data.highlights[work.id] || [];
	let offering = 0, asked = false;
	function drawHighlights() {
		Highlights.erase(reading());
		for (const each of highlights()) Highlights.draw(reading(), each);
	}
	// One message at the bottom, with one button. With no words, it goes.
	function offer(words, button, action, seconds) {
		clearTimeout(offering);
		asked = !!seconds;  // it stays for its time, whatever's selected
		$('toast').classList.toggle('show', !!words);
		$('toast').inert = !words;
		if (!words) return;
		$('toast-text').textContent = words;
		$('toast-action').textContent = button;
		$('toast-action').onclick = () => { offer(); action(); };
		if (seconds) offering = setTimeout(offer, seconds * 1000);
	}
	// Puts a new list in place of this book's, and offers to put the old one back
	function setHighlights(edit, words) {
		const id = work.id;
		let before;
		const kept = change(now => { before = now.highlights[id] || []; now.highlights[id] = edit(before); });
		if (part) drawHighlights();
		if (words) offer(kept ? words : 'This browser didn’t save it', 'Undo', () => { if (work && work.id === id) setHighlights(() => before); }, 6);
	}
	const offerRemove = id => offer('Your highlight', 'Remove', () => setHighlights(list => list.filter(each => each.id !== id), 'Highlight removed'), 6);
	let choosing = 0;
	document.addEventListener('selectionchange', () => {
		clearTimeout(choosing);
		choosing = setTimeout(() => {  // once it's settled; the wait also lets a tap on the button land, on phones that drop the selection first
			const pieces = part ? Highlights.selected(reading()) : [];
			if (!pieces.length) { if (!asked) offer(); return; }
			const already = highlights().find(each => Highlights.covers(each, pieces));
			if (already) return offerRemove(already.id);
			offer('Selected words', 'Highlight', () => {
				getSelection().removeAllRanges();
				setHighlights(list => Highlights.add(list, { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), made: new Date().toISOString(), pieces }), 'Highlighted');
			});
		}, 300);
	});
	$('toast').addEventListener('pointerdown', e => e.preventDefault());  // so the selection stays while the button is tapped

	// ── Where you are: shown in the bar, and kept for next time ──
	function showPlace() {
		const section = part.sections.find(each => each.id === split(place).passage) || part.sections[0];
		$('place').textContent = label(section);
		$('place').classList.toggle('place-name', !section.number);
		if (wandering || passages(text).length < 2) return;
		change(now => { now.places[work.id] = { id: place, label: label(section) }; });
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
		clearTimeout(waiting);
		waiting = setTimeout(() => {
			rememberScroll();
			if (!part) return;
			const here = placeOnScreen();
			if (here !== place) { place = here; showPlace(); }
		}, 150);
	}, { passive: true });

	show();
})();

// The Library's pages, built from library.js (the list) and the text files in texts/.
//   raiwet.ca/library/                       everything here
//   raiwet.ca/library/?r=meditations         one book's contents (a short poem opens straight away)
//   raiwet.ca/library/?r=meditations#book-2  a part of it
//   raiwet.ca/library/?r=meditations#2.5     a passage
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

	// ── Where you left off, kept on this device ──
	let data = { v: 1, places: {} };
	try { data = { ...data, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) }; } catch (e) {}
	const keep = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {} };

	// ── What's showing ──
	const texts = {};       // text files already read
	let work = null;        // the book or poem, from library.js
	let text = null;        // its text file, read
	let part = null;        // the part of it on the page, or null for its contents
	let place = '';         // the passage at the top of the screen
	let wandering = false;  // looking at a random passage, which doesn't change where you left off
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
	const numbered = of => { const list = passages(of).filter(section => section.number); return list.length ? list : passages(of); };
	const partWith = id => text.parts.find(each => each.id === id || each.sections.some(section => section.id === id));
	const address = (id, passage) => `?r=${encodeURIComponent(id)}${passage ? '#' + encodeURIComponent(passage) : ''}`;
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
		go(to.href);
	});
	addEventListener('popstate', () => show());
	addEventListener('pagehide', rememberScroll);
	if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

	async function show() {
		const mine = ++turn, params = new URLSearchParams(location.search), random = params.has('random');
		const wanted = works.find(each => each.id === params.get('r')) || (random ? pickOne(works) : null);
		if (!wanted) return showLibrary();
		let read;
		try { read = await load(wanted); } catch (e) { if (mine === turn) showProblem(wanted); return; }
		if (mine !== turn) return;
		work = wanted;
		text = read;

		if (random) {
			// Its own address takes the place of ?random, so it can be shared and a refresh keeps it
			const others = numbered(text).filter(section => section.id !== place), picked = pickOne(others.length ? others : passages(text));
			history.replaceState(null, '', address(work.id, picked.id));
			showPart(partWith(picked.id), picked.id, true);
			return;
		}
		let id = '';
		try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
		const wantedPart = partWith(id) || (text.parts.length === 1 && passages(text).length === 1 ? text.parts[0] : null);
		if (wantedPart) showPart(wantedPart, id, false); else showContents();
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
	let category = '';  // the button picked, or none for everything
	function showLibrary() {
		work = text = part = null;
		place = '';
		const used = categories.filter(each => works.some(one => one.category === each.id));
		const list = el('ul', { class: 'work-list' });
		const fill = () => list.replaceChildren(...works
			.filter(one => !category || one.category === category)
			.sort((a, b) => a.title.localeCompare(b.title, 'en'))
			.map(one => {
				const left = data.places[one.id];
				return el('li', { class: 'work' },
					el('div', {}, el('h2', {}, el('a', { href: address(one.id) }, one.title)), el('p', { class: 'muted' }, credit(one))),
					left && el('a', { class: 'button', href: address(one.id, left.id) }, `Continue at ${left.label}`));
			}));
		const buttons = used.length > 1 && el('div', { class: 'choices', role: 'group', 'aria-label': 'Category' }, ...used.map(each => {
			const box = el('input', { type: 'checkbox', value: each.id });
			box.checked = category === each.id;
			box.addEventListener('change', () => {
				category = box.checked ? each.id : '';
				buttons.querySelectorAll('input').forEach(other => { other.checked = other.value === category; });
				fill();
			});
			return el('label', {}, box, el('span', {}, each.name));
		}));
		fill();
		page({ title: 'Library' }, buttons, list, el('div', { class: 'row' }, el('a', { class: 'button', href: '?random' }, 'Random passage')));
	}
	const credit = one => [one.author, one.translator && `translated by ${one.translator}`, one.year].filter(Boolean).join(', ');

	function showProblem(wanted) {
		work = wanted;
		text = part = null;
		const again = el('button', { type: 'button' }, 'Try again');
		again.addEventListener('click', show);
		page({ title: wanted.title, up: { text: 'Library', to: './' } }, el('p', {}, navigator.onLine ? 'This one couldn’t be opened.' : 'You’re offline, and this one hasn’t been opened on this device before.'), el('div', { class: 'row' }, again));
	}

	// ── A book's contents, on its own page and in the pop-up while reading ──
	function contents() {
		return text.parts.map(each => {
			const here = each === part || (!part && data.places[work.id] && each === partWith(data.places[work.id].id));
			if (each.sections.length === 1) return el('a', { class: 'contents-part', href: address(work.id, each.id), 'aria-current': here && 'true' }, each.title || work.title);
			const list = el('ol', { class: 'contents-list' }, ...each.sections.map(section => el('li', {},
				el('a', { href: address(work.id, section.id), 'aria-current': section.id === place && 'true' },
					section.number && el('span', { class: 'contents-number' }, section.number),
					el('span', { class: 'contents-words' }, Text.plain(section.title) || Text.plain((section.blocks[0] || { text: '' }).text).slice(0, 120))))));
			return el('details', { open: here || undefined },
				el('summary', { class: 'contents-part' }, el('span', {}, each.title), el('span', { class: 'muted' }, String(each.sections.length))), list);
		});
	}
	function showContents() {
		part = null;
		place = '';
		const left = data.places[work.id], first = text.parts[0].sections[0];
		page({ title: work.title, up: { text: 'Library', to: './' } },
			el('p', { class: 'muted' }, credit(work)),
			work.about && el('p', {}, work.about),
			el('div', { class: 'row' },
				el('a', { class: 'button start', href: address(work.id, left ? left.id : first.id) }, left ? `Continue at ${left.label}` : 'Start reading'),
				el('a', { class: 'button', href: `?r=${encodeURIComponent(work.id)}&random` }, 'Random passage')),
			el('div', { class: 'contents' }, ...contents()),
			work.source && el('p', { class: 'muted source' }, 'Text from ', el('a', { href: work.source.link, target: '_blank', rel: 'noopener' }, work.source.name), '.'));
	}
	$('open-contents').addEventListener('click', () => {
		$('contents-body').replaceChildren(...contents());
		$('contents-title').textContent = work.title;
		$('contents').showModal();
		const here = $('contents-body').querySelector('a[aria-current]');
		if (here) here.scrollIntoView({ block: 'center' });
	});

	// ── The text itself ──
	const inline = list => list.map(piece => {
		if (piece.italic) return el('em', {}, ...inline(piece.italic));
		if (piece.note) return el('button', { type: 'button', class: 'note-number', 'data-note': piece.note, 'aria-label': `Note ${piece.note}` }, piece.note);
		if (!piece.link) return piece.text;
		if (piece.link.startsWith('^')) return el('button', { type: 'button', class: 'link', 'data-note': piece.link.slice(1) }, ...inline(piece.words));
		if (/^https?:/.test(piece.link)) return el('a', { href: piece.link, target: '_blank', rel: 'noopener' }, ...inline(piece.words));
		return el('a', { href: address(work.id, piece.link) }, ...inline(piece.words));
	});
	const paragraphs = blocks => blocks.map(block => el(block.quote ? 'blockquote' : 'p', {}, ...inline(Text.pieces(block.text))));

	function showPart(wanted, id, random) {
		part = wanted;
		wandering = random;
		const index = text.parts.indexOf(part), whole = text.parts.length === 1;
		const sections = part.sections.map(section => el('section', { id: section.id, class: section.id === id && random ? 'picked' : undefined },
			(section.number || section.title) && el('h2', {},
				section.number && el('a', { class: 'passage-number', href: address(work.id, section.id), 'aria-label': `${section.number}, link to this passage` }, section.number),
				section.title && el('span', {}, ...inline(Text.pieces(section.title)))),
			...paragraphs(section.blocks)));
		const beside = (other, words) => other && el('a', { class: 'button', href: address(work.id, other.id) }, `${words}: ${other.title}`);
		page({ title: part.title || work.title, up: whole && passages(text).length === 1 ? { text: 'Library', to: './' } : { text: work.title, to: address(work.id) }, bar: passages(text).length > 1 },
			whole && el('p', { class: 'muted' }, credit(work)),
			el('article', { class: random && part.sections.length > 1 ? 'reading spotlight' : 'reading' }, ...sections),
			!whole && el('div', { class: 'row part-links' }, beside(text.parts[index - 1], 'Back'), beside(text.parts[index + 1], 'Next')));
		$('random').href = `?r=${encodeURIComponent(work.id)}&random`;

		const target = id && id !== part.id && $(id);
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
		if (number) showNote(number.dataset.note);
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

	// ── Where you are: shown in the bar, and kept for next time ──
	function showPlace() {
		const section = part.sections.find(each => each.id === place) || part.sections[0];
		$('place').textContent = label(section);
		if (wandering || passages(text).length < 2) return;
		data.places[work.id] = { id: section.id, label: label(section) };
		keep();
	}
	function placeOnScreen() {
		const top = $('reading-bar').getBoundingClientRect().bottom + 40;
		let here = part.sections[0].id;
		for (const section of document.querySelectorAll('.reading > section')) { if (section.getBoundingClientRect().top > top) break; here = section.id; }
		return here;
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

// The Library's tests
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { test, expect, trackerTests, stored, putStored, sheet, connect } from './.site/tests/kit/common.mjs';
const Text = createRequire(import.meta.url)('../docs/assets/js/text.js');

// Adds a highlight whose words are its label: a line of its own at the end of a poem, selected and kept
// (each on its own line number, as different words in a real text would be)
let lines = 1;
async function add(page, label) {
	if (!await page.locator('.reading').count()) await page.goto('./?r=sonnet-130');
	await page.locator('.reading p').first().waitFor();
	await page.evaluate(([label, lines]) => {
		const section = document.querySelector('.reading section');
		while (section.querySelectorAll('p').length <= lines) section.append(document.createElement('p'));
		section.lastChild.textContent = label;
		getSelection().selectAllChildren(section.lastChild);
	}, [label, lines++]);
	await page.click('#picked.show #highlight');
	await expect(page.locator('#toast-text')).toHaveText('Highlighted.');
}
const labels = async page => Object.values((await stored(page, 'library-highlights'))?.highlights || {}).map(each => each.pieces.map(piece => piece.text).join(' '));
trackerTests({ name: 'Library', store: 'library-highlights', backup: 'safety', add, labels, open: page => page.locator('.reading mark').last().click() });

// The list, as the page sees it
const { works, categories } = new Function(fs.readFileSync('../docs/assets/js/library.js', 'utf8') + '; return { works, categories };')();

// Checks each text file, so a slip while adding one shows up here
for (const work of works) test(`${work.title}: its file reads properly`, () => {
	expect(categories.map(each => each.id)).toContain(work.category);
	const file = fs.readFileSync(`../docs/texts/${categories.find(each => each.id === work.category).folder}/${work.id}.txt`, 'utf8');
	const { parts, notes } = Text.read(file);
	expect(parts.length).toBeGreaterThan(0);
	const sections = parts.flatMap(part => part.sections), addresses = new Set([...parts, ...sections].map(each => each.id));
	expect(sections.filter(section => !section.blocks.length).map(section => section.id), 'passages with no words').toEqual([]);
	const used = new Set(), broken = [];
	const look = list => list.forEach(piece => {
		if (piece.note) { used.add(piece.note); if (!notes[piece.note]) broken.push(`[^${piece.note}]`); }
		if (piece.link && piece.link[0] === '^') used.add(piece.link.slice(1));  // a note reached from another note
		if (piece.link && !/^https?:/.test(piece.link) && !(piece.link[0] === '^' ? notes[piece.link.slice(1)] : addresses.has(piece.link))) broken.push(`(${piece.link})`);
		if (/\]\(|\[\^|\*/.test(piece.text || '')) broken.push(piece.text);
		look(piece.italic || piece.words || []);
	});
	for (const { blocks, title = '' } of [...sections, ...Object.values(notes).map(blocks => ({ blocks }))]) [title, ...blocks.map(block => block.text)].forEach(text => look(Text.pieces(text)));
	expect(broken, 'notes and links that go nowhere').toEqual([]);
	expect(Object.keys(notes).filter(id => !used.has(id)), 'notes with no number in the text').toEqual([]);
});

test('every passage of the Meditations is there, in order', () => {
	const { parts } = Text.read(fs.readFileSync('../docs/texts/books/meditations.txt', 'utf8'));
	expect(parts.map(part => part.sections.length)).toEqual([17, 17, 16, 51, 36, 59, 75, 61, 42, 38, 39, 36]);
	parts.forEach((part, i) => expect(part.sections.map(section => section.id)).toEqual(part.sections.map((_, j) => `${i + 1}.${j + 1}`)));
});

test('the search finds a title or an author, with or without accents, and is still there on the way back', async ({ page }) => {
	await page.goto('./');
	await page.fill('#search', 'les miserables');
	await expect(page.locator('.work a')).toHaveText(['Les Misérables']);
	await expect(page.locator('.shelf > h2')).toHaveText(['Novels']);
	await page.fill('#search', 'PLATO');
	await expect(page.locator('.work a')).toHaveText(['Republic', 'The Trial and Death of Socrates']);
	await page.click('.work a >> nth=0');
	await expect(page.locator('#title')).toHaveText('Republic');
	await page.goBack();
	await expect(page.locator('#search')).toHaveValue('PLATO');
	await expect(page.locator('.work')).toHaveCount(2);
	await page.reload();
	await expect(page.locator('.work')).toHaveCount(2);
	await page.fill('#search', 'zzz');
	await expect(page.locator('#page')).toContainText('Nothing here by that name.');
	await page.fill('#search', '');
	await expect(page.locator('.work')).toHaveCount(works.length);
	await page.fill('#search', 'morte darthur');
	await page.keyboard.press('Enter');  // only one: it opens
	await expect(page.locator('#title')).toHaveText('Le Morte d’Arthur');
});

test('the list is only titles, and leads to the contents, to a passage, and back', async ({ page }) => {
	await page.goto('./');
	await expect(page.locator('#page .button')).toHaveCount(0);
	await page.click('.work a:has-text("Meditations")');
	await expect(page.locator('#title')).toHaveText('Meditations');
	await page.click('summary:has-text("Book 4")');
	await page.click('.contents-list a:has-text("4.3")');
	await expect(page).toHaveURL(/\?r=meditations#4\.3$/);
	await expect(page.locator('#title')).toHaveText('Book 4');
	await expect(page.locator('[id="4.3"]')).toBeInViewport();
	await expect(page.locator('#place')).toHaveText('4.3');
	await page.goBack();
	await expect(page.locator('#title')).toHaveText('Meditations');
	await page.goBack();
	await expect(page.locator('#title')).toHaveText('Library');
});

test('Contents opens while reading, at the passage you are on', async ({ page }) => {
	await page.goto('./?r=discourses#2.5');
	await page.click('#open-contents');
	await expect(page.locator('#contents-body a[aria-current]')).toContainText('2.5');
	await expect(page.locator('#contents-body a[aria-current]')).toBeInViewport();
	await page.click('#contents-body a:has-text("2.7")');
	await expect(page.locator('#contents')).toBeHidden();
	await expect(page.locator('[id="2.7"]')).toBeInViewport();
});

test('a note opens in a pop-up, and the page stays where it was', async ({ page }) => {
	await page.goto('./?r=meditations#1.3');
	await expect(page.locator('[id="1.3"]')).toBeInViewport();
	const before = await page.evaluate(() => scrollY);
	await page.click('[id="1.3"] .note-number');
	await expect(page.locator('#note-title')).toHaveText('Note 3');
	await expect(page.locator('#note-body')).toContainText('Domitia Calvilla');
	await page.click('#note [data-close]');
	await expect(page.locator('#note')).toBeHidden();
	expect(await page.evaluate(() => scrollY)).toBe(before);
});

test('a passage opens clear of the bar, even on the first visit', async ({ page }) => {
	await page.goto('./?r=meditations#4.3');
	await page.waitForTimeout(500);
	const [bar, number] = await page.evaluate(() => [document.getElementById('reading-bar').getBoundingClientRect().bottom, document.querySelector('[id="4.3"] h2').getBoundingClientRect().top]);
	expect(number).toBeGreaterThanOrEqual(bar);
	expect(number).toBeLessThan(bar + 60);
});

test('a random passage has its own address, stands out, and leaves your place alone', async ({ page }) => {
	await page.goto('./?r=meditations#2.1');
	await expect(page.locator('#place')).toHaveText('2.1');
	await page.goto('./?r=meditations&random');
	await expect(page).toHaveURL(/\?r=meditations#\d+\.\d+$/);
	await expect(page.locator('.spotlight .picked')).toBeInViewport();
	await page.locator('.picked p, .picked blockquote').first().click({ position: { x: 5, y: 5 } });
	await expect(page.locator('.spotlight')).toHaveCount(0);
	await page.goto('./?r=meditations');
	await expect(page.locator('.start')).toHaveText('Continue at 2.1');
	await page.goto('./?random');
	await expect(page).toHaveURL(/\?r=[\w-]+(#|$)/);
});

test('a refresh keeps your place, and so does coming back later', async ({ page }) => {
	await page.goto('./?r=meditations#book-5');
	await expect(page.locator('#title')).toHaveText('Book 5');
	await page.evaluate(() => document.getElementById('5.9').scrollIntoView());
	await expect(page.locator('#place')).toHaveText('5.9');
	const before = await page.evaluate(() => scrollY);
	await page.reload();
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(before);
	await page.goto('./?r=meditations');
	await page.click('text=Continue at 5.9');
	await expect(page.locator('[id="5.9"]')).toBeInViewport();
});

test('has the site\u2019s colours from page to page, only when opened from there', async ({ page }) => {
	await page.goto('./');
	await page.click('.work a:has-text("Meditations")');
	await page.reload();
	await expect(page.locator('.nav-bar')).toHaveCount(0);
	await page.goto('./', { referer: new URL('/projects/', test.info().project.use.baseURL).href });
	await page.click('.work a:has-text("Meditations")');
	await expect(page.locator('html')).toHaveAttribute('data-scheme', /./);
	await expect(page).toHaveTitle(/^Meditations • Library • Michael Raiwet$/);
});

test.describe('poems', () => {
	test.use({ serviceWorkers: 'block' });  // the offline worker would ask for the stand-in poem itself
	test('a poem opens straight away, with its lines and indents as typed', async ({ page }) => {
		const list = fs.readFileSync('../docs/assets/js/library.js', 'utf8') + '\nworks.push({ id: "test-poem", category: "poems", title: "Test Poem", author: "Nobody" });';
		await page.route('**/library.js', route => route.fulfill({ contentType: 'text/javascript', body: list }));
		await page.route('**/texts/poems/test-poem.txt', route => route.fulfill({ body: fs.readFileSync('files/test-poem.txt') }));
		await page.goto('./');
		await expect(page.locator('.shelf > h2')).toHaveText(categories.map(each => each.name).sort());  // A to Z
		await expect(page.locator('.shelf:has(h2:text("Poems")) .work')).toHaveCount(works.filter(work => work.category === 'poems').length + 1);
		await page.click('.work a:has-text("Test Poem")');
		await expect(page.locator('.reading p')).toHaveCount(2);
		const lines = page.locator('.reading p').first().locator('.line');
		await expect(lines).toHaveCount(4);
		const starts = await lines.evaluateAll(all => all.map(line => { const words = document.createRange(); words.selectNodeContents(line); return words.getClientRects()[0].left; }));
		expect(starts[1], 'the second line is further in').toBeGreaterThan(starts[0] + 10);
		expect(starts[2]).toBe(starts[0]);
		await expect(page.locator('#reading-bar')).toBeHidden();
		await page.click('.note-number');
		await expect(page.locator('#note-body')).toContainText('made-up poem');
	});
});

test('a book opened before opens offline', async ({ page, context }) => {
	await page.goto('./');
	await expect.poll(() => page.evaluate(() => navigator.serviceWorker.ready.then(r => !!r.active))).toBe(true);
	await page.reload();
	await page.click('.work a:has-text("Meditations")');
	await expect(page.locator('#page .contents')).toBeVisible();
	await context.setOffline(true);
	await page.reload();
	await expect(page.locator('#page .contents')).toBeVisible();
	await page.goto('./?r=discourses');
	await expect(page.locator('#page')).toContainText('offline');
	await context.setOffline(false);
});

test('keeps your paragraph in a long chapter', async ({ page }) => {
	await page.goto('./?r=walden#solitude');
	await expect(page.locator('#title')).toHaveText('Solitude');
	await page.evaluate(() => document.querySelectorAll('#solitude :is(p, blockquote)')[4].scrollIntoView());
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('library')).places.walden.id)).toBe('solitude/4');
	await page.goto('./?r=walden');
	await page.click('text=Continue at Solitude');
	await expect(page.locator('#solitude :is(p, blockquote)').nth(4)).toBeInViewport();
	await expect(page.locator('#place')).toHaveText('Solitude');
});

test('a random passage from a long chapter is one paragraph', async ({ page }) => {
	await page.goto('./?r=walden&random');
	await expect(page).toHaveURL(/\?r=walden#[a-z-]+\/?\d*$/);
	await page.goto('./?r=walden&random');
	await expect(page.locator('.reading')).toBeVisible();
	if (/\/\d+$/.test(page.url())) {
		await expect(page.locator('.partly > .picked')).toBeInViewport();
		await page.locator('.partly > .picked').click({ position: { x: 5, y: 5 } });
		await expect(page.locator('.spotlight')).toHaveCount(0);
	}
});

for (const [id, count] of [['enchiridion', 53], ['tao-te-ching', 81], ['moral-letters', 124]]) test(`${id}: every numbered passage is there, in order`, () => {
	const sections = Text.read(fs.readFileSync(`../docs/texts/books/${id}.txt`, 'utf8')).parts.flatMap(part => part.sections).filter(section => section.number);
	expect(sections.map(section => section.number)).toEqual(Array.from({ length: count }, (_, i) => String(i + 1)));
});

test('on a phone, a note\u2019s number stays beside its word', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto('./?r=the-prince#17');
	const alone = await page.locator('.noted').evaluateAll(all => all.filter(each => each.firstChild.nodeType === 3 && each.firstChild.length && each.offsetHeight > 45).map(each => each.textContent));
	expect(alone).toEqual([]);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test.describe('a slow connection', () => {
	test.use({ serviceWorkers: 'block' });
	test('says it is opening a book, then shows it', async ({ page }) => {
		await page.route('**/texts/books/leviathan.txt', async route => { await new Promise(done => setTimeout(done, 1500)); await route.continue(); });
		await page.goto('./?r=leviathan');
		await expect(page.locator('#page')).toContainText('Opening Leviathan');
		await expect(page.locator('#title')).toHaveText('Leviathan');
		await expect(page.locator('#page')).not.toContainText('Opening');
	});
});

// ── Highlights ──
// Selects from one place in the text to another: [passage, paragraph, words to start at, words to end at]
const select = async (page, from, to = from) => (await page.waitForSelector('.reading p'), page.evaluate(([from, to]) => {
	const spot = ([passage, paragraph, words], end) => {
		const walker = document.createTreeWalker(document.getElementById(passage).querySelectorAll('p, blockquote')[paragraph], NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) { const at = walker.currentNode.data.indexOf(words); if (at >= 0) return [walker.currentNode, at + (end ? words.length : 0)]; }
		throw new Error(`"${words}" isn't there`);
	};
	getSelection().setBaseAndExtent(...spot(from), ...spot(to, true));
}, [from, to]));
const marks = page => page.locator('.reading mark').evaluateAll(list => list.map(mark => mark.textContent).join('|'));
const button = (page, name = /Highlight|Undo/) => page.locator('.toast.show button:visible', { hasText: name });  // at the bottom: Highlight, Note, Delete, Go there or Undo
const kept = async (page, work) => Object.values((await stored(page, 'library-highlights')).highlights).filter(each => each.work === work);

test('on a phone or a computer, words can be highlighted, found from the contents after a refresh, and taken away', async ({ page }) => {
	await page.goto('./?r=meditations#4.3');
	await expect(page.locator('.toast.show')).toHaveCount(0);
	const words = (await page.locator('[id="4.3"] p').first().innerText()).slice(0, 30).trim();
	await select(page, ['4.3', 0, words]);
	await expect(button(page)).toHaveText('Highlight');
	await button(page).click();
	expect(await marks(page)).toBe(words);
	await expect(button(page)).toHaveText('Undo');

	await page.goto('./?r=meditations');
	await expect(page.locator('.contents > :first-child summary')).toHaveText(/Highlights\s*1/);
	await page.click('.contents-highlights summary');
	await expect(page.locator('.contents-highlights a')).toContainText('4.3');
	await page.click('.contents-highlights a');
	await expect(page.locator('.reading mark').first()).toBeInViewport();
	expect(await marks(page)).toBe(words);

	await page.locator('.reading mark').first().click();
	await button(page, 'Delete').click();
	await page.click('#ask-yes');
	expect(await marks(page)).toBe('');
	await expect(button(page)).toHaveText('Undo');
	await button(page).click();
	expect(await marks(page)).toBe(words);
});

test('on a phone or a computer, a highlight can cross a note, italics and paragraphs, and one that overlaps joins it', async ({ page }) => {
	await page.goto('./?r=discourse-on-inequality#the-first-part');
	const before = await page.locator('.reading').innerText();
	const [first, second] = await page.locator('.reading p').evaluateAll(list => list.slice(0, 2).map(each => each.textContent));
	await select(page, ['the-first-part', 0, first.slice(100, 120)], ['the-first-part', 1, second.slice(0, 40)]);
	await button(page).click();
	await expect(page.locator('#toast-text')).toHaveText('Highlighted.');
	await select(page, ['the-first-part', 0, first.slice(50, 70)], ['the-first-part', 0, first.slice(90, 100)]);
	await expect(button(page)).toHaveText('Highlight');
	const saved = () => kept(page, 'discourse-on-inequality');
	await button(page).click();
	await expect.poll(async () => (await saved()).length).toBe(2);  // side by side isn't overlapping
	await select(page, ['the-first-part', 0, first.slice(80, 95)]);
	await expect(button(page, 'Delete')).toBeVisible();  // already highlighted
	await page.evaluate(first => {
		const walker = document.createTreeWalker(document.querySelector('.reading p'), NodeFilter.SHOW_TEXT), nodes = [];
		while (walker.nextNode()) nodes.push(walker.currentNode);
		getSelection().setBaseAndExtent(nodes[0], 10, nodes.at(-1), 5);
	}, first);
	await expect(button(page)).toHaveText('Highlight');
	await button(page).click();
	await expect.poll(async () => (await saved()).length).toBe(1);
	const [one] = await saved();
	for (const piece of one.pieces) expect([first, second][piece.at.split('/')[1]].slice(piece.from, piece.to)).toBe(piece.text);
	expect(await page.locator('.reading').innerText()).toBe(before);  // the words themselves never change
	// Across a note's number
	await page.goto('./?r=notes-from-underground#1.1');
	const noted = page.locator('.reading p').filter({ has: page.locator('.note-number') }).first();
	await noted.evaluate(paragraph => getSelection().selectAllChildren(paragraph));
	await button(page).click();
	await expect(page.locator('#toast-text')).toHaveText('Highlighted.');
	const [across] = await kept(page, 'notes-from-underground');
	expect(across.pieces[0].text).not.toMatch(/\d/);
	await expect(noted.locator('mark .note-number')).toHaveCount(0);
	await noted.locator('.note-number').click();
	await expect(page.locator('#note')).toBeVisible();
});

test('on a phone or a computer, a poem can be highlighted across its lines, and the highlight is there after a refresh', async ({ page }) => {
	await page.goto('./?r=sonnet-130');
	await select(page, ['text', 0, 'Coral is far'], ['text', 0, 'If snow be white']);
	await button(page).click();
	await expect(page.locator('.reading mark')).toHaveCount(2);
	await page.reload();
	await expect(page.locator('.reading mark')).toHaveCount(2);
	expect(await marks(page)).toBe('Coral is far more red than her lips’ red;|If snow be white');
});

test('highlights made in another tab are kept', async ({ page, context }) => {
	await page.goto('./?r=meditations#2.1');
	const other = await context.newPage();
	await other.goto('./?r=meditations#2.1');
	const [first, second] = [0, 40].map(at => page.locator('[id="2.1"] p').first().evaluate((each, at) => each.textContent.slice(at, at + 20).trim(), at));
	await select(other, ['2.1', 0, await first]);
	await button(other).click();
	await expect(other.locator('.reading mark')).toHaveCount(1);
	await select(page, ['2.1', 0, await second]);
	await button(page).click();
	await expect(page.locator('.reading mark')).toHaveCount(2);
});

test('each book and poem says how long it takes to read', async ({ page }) => {
	await page.goto('./?r=the-brothers-karamazov');
	await expect(page.locator('#page')).toContainText(/About \d\d hours to read \(3\d0,000 words\)/);
	await page.goto('./?r=sonnet-130');
	await expect(page.locator('#page')).toContainText('Under a minute to read');
});

test('nothing is wider than a phone, even with long chapter names', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 780 });
	for (const address of ['', '?r=democracy-in-america', '?r=democracy-in-america#1.15.2', '?r=rights-of-man#2.5', '?r=the-wealth-of-nations#1.1', '?r=sonnet-130']) {
		await page.goto('about:blank');
		await page.goto('./' + address);
		await expect(page.locator('#page > *').first()).toBeVisible();
		expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), address).toBeLessThanOrEqual(0);
	}
});

test('the Sheet reads well, and a highlight comes back exactly as it was', async ({ page, device }) => {
	await sheet.reset();
	const key = await sheet.key();
	await page.goto('./?r=discourse-on-inequality#the-first-part');
	await connect(page, key);
	const [first, second] = await page.locator('.reading p').evaluateAll(list => list.slice(0, 2).map(each => each.textContent));
	await select(page, ['the-first-part', 0, first.slice(-60, -20)], ['the-first-part', 1, second.slice(0, 40)]);
	await button(page).click();
	await expect.poll(async () => (await sheet.dump()).Highlights?.length, { timeout: 15000 }).toBe(2);
	const [headers, cells] = (await sheet.dump()).Highlights, cell = name => cells[headers.indexOf(name)];
	expect([cell('Title'), cell('Author'), cell('Passage')]).toEqual(['Discourse on Inequality', 'Jean-Jacques Rousseau', 'The First Part']);
	const [mine] = await kept(page, 'discourse-on-inequality');
	expect(cell('Words')).toBe(mine.pieces.map(piece => piece.text).join('\n\n'));

	const other = await device();
	await other.goto('./?r=discourse-on-inequality#the-first-part');
	await connect(other, key);
	await expect(other.locator('.reading mark').first()).toBeVisible();  // drawn as soon as it arrives
	expect(await kept(other, 'discourse-on-inequality')).toEqual([mine]);
	expect(await marks(other)).toBe(await marks(page));

	// Joined with another on one device, it's one highlight on both; removed there, it's gone from both
	await other.evaluate(() => getSelection().selectAllChildren(document.querySelector('.reading p')));
	await button(other).click();
	await expect.poll(async () => (await sheet.dump()).Highlights.filter(row => row[0]).length, { timeout: 15000 }).toBe(2);
	await page.reload();
	await expect.poll(async () => (await kept(page, 'discourse-on-inequality')).map(each => each.id)).toEqual((await kept(other, 'discourse-on-inequality')).map(each => each.id));
	await other.locator('.reading mark').first().click();
	await button(other, 'Delete').click();
	await other.click('#ask-yes');
	await expect.poll(async () => (await sheet.dump()).Highlights.filter(row => row[0]).length, { timeout: 15000 }).toBe(1);
	await page.reload();
	await expect.poll(async () => (await kept(page, 'discourse-on-inequality')).length).toBe(0);
	await expect(page.locator('.reading mark')).toHaveCount(0);
});

test('highlights and places from before there was a Sheet are kept', async ({ page }) => {
	await page.goto('./');
	await page.evaluate(() => {
		ToolStore.remove('library-highlights');
		localStorage.setItem('library', JSON.stringify({ v: 1, places: { meditations: { id: '4.3', label: '4.3' } }, highlights: { 'sonnet-130': [{ id: 'old1', made: '2026-12-24T12:00:00.000Z', pieces: [{ at: 'text/0', from: 0, to: 17, text: 'My mistress’ eyes' }] }] } }));
	});
	await page.goto('./?r=sonnet-130');
	await expect(page.locator('.reading mark')).toHaveText('My mistress’ eyes');
	await page.goto('./?r=meditations');
	await expect(page.locator('.start')).toHaveText('Continue at 4.3');
	await page.click('.start');
	await page.goto('./?r=sonnet-130');
	await expect(page.locator('.reading mark')).toHaveText('My mistress’ eyes');
});

test('someone who only reads sees nothing about saving', async ({ page }) => {
	await page.goto('./?r=meditations#4.3');
	await page.goto('./');
	for (const id of ['#sync-bar', '#nudge', '.safety-banner']) await expect(page.locator(id)).toBeHidden();
	await add(page, 'Now there is something to save');
	await expect(page.locator('#nudge:visible, .safety-banner:visible')).toHaveCount(1);  // one reminder, not two
	// The button for a tapped highlight goes when you scroll on, so it can't cover Settings
	await page.setViewportSize({ width: 390, height: 500 });
	await page.locator('.reading mark').last().click();
	await expect(button(page, 'Delete')).toBeVisible();
	await page.evaluate(() => scrollTo(0, 0));
	await expect(page.locator('#picked')).not.toHaveClass(/show/);
});

test.describe('with the offline helper off', () => {
	// WebKit's tests can't send its requests to the stand-in Sheet. A real iPhone has nothing standing in.
	test.use({ serviceWorkers: 'block' });
	test('on a phone or a computer, a note can be written on some words, and reaches the Sheet', async ({ page }) => {
		await sheet.reset();
		await page.goto('./?r=sonnet-130');
		await connect(page, await sheet.key());
		await select(page, ['text', 0, 'Coral is far']);
		await button(page, 'Note').click();
		await page.fill('#own-note-text', 'Not a compliment.');
		await page.click('#own-note [data-close]');
		await expect(page.locator('#toast-text')).toHaveText('Note saved.');
		await expect.poll(async () => JSON.stringify((await sheet.dump()).Highlights || ''), { timeout: 15000 }).toContain('Not a compliment.');
		await page.locator('.reading mark').click();
		await expect(page.locator('#own-note-text')).toHaveValue('Not a compliment.');
	});
});

test('a note reaches another device, and can be read, changed and undone there', async ({ page, device }) => {
	await sheet.reset();
	const key = await sheet.key();
	await page.goto('./?r=sonnet-130');
	await connect(page, key);
	await select(page, ['text', 0, 'Coral is far']);
	await button(page, 'Note').click();
	await expect(page.locator('#own-note-words')).toHaveText('Coral is far');
	await expect(page.locator('#own-note-text')).toBeFocused();
	await page.fill('#own-note-text', 'Not a compliment.\nOr is it?');
	await page.keyboard.press('Escape');  // however it's closed, it's kept
	await expect(page.locator('#toast-text')).toHaveText('Note saved.');
	expect(await marks(page)).toBe('Coral is far');
	await expect(page.locator('.reading mark.has-note')).toHaveCount(1);
	await expect.poll(async () => JSON.stringify((await sheet.dump()).Highlights || ''), { timeout: 15000 }).toContain('Not a compliment.');

	const other = await device();
	await other.goto('./?r=sonnet-130');
	await connect(other, key);
	await other.locator('.reading mark').click();  // one with a note opens it
	await expect(other.locator('#own-note-text')).toHaveValue('Not a compliment.\nOr is it?');
	await other.fill('#own-note-text', '');
	await other.click('#own-note [data-close]');
	await expect(other.locator('#toast-text')).toHaveText('Note deleted.');
	await button(other).click();  // Undo
	await expect(other.locator('.reading mark.has-note')).toHaveCount(1);
	await other.locator('.reading mark').click();
	await other.click('#own-note-delete');
	await other.click('#ask-yes');
	await expect(other.locator('.reading mark')).toHaveCount(0);
	await button(other).click();
	await expect(other.locator('.reading mark.has-note')).toHaveCount(1);  // its note comes back with it
});

test('a note is kept if the page is left while it is open, shows in the contents, and stays when highlights join', async ({ page }) => {
	await page.goto('./?r=meditations#4.3');
	const words = (await page.locator('[id="4.3"] p').first().textContent()).slice(0, 60);
	await select(page, ['4.3', 0, words.slice(0, 20)]);
	await button(page, 'Note').click();
	await page.fill('#own-note-text', 'Half a thought');
	await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
	await page.goto('./?r=sonnet-130');
	await page.goto('./?r=meditations#4.3');
	await page.locator('[id="4.3"] p').first().evaluate(paragraph => getSelection().selectAllChildren(paragraph));
	await button(page).click();
	await expect(page.locator('#toast-text')).toHaveText('Highlighted.');
	expect((await kept(page, 'meditations')).map(each => each.note)).toEqual(['Half a thought']);
	await page.click('#open-contents');
	await page.click('#contents .contents-highlights summary');
	await expect(page.locator('#contents .highlight-note')).toHaveText('Half a thought');
});

// ── Where you are, across devices ──
const leave = page => page.evaluate(() => {  // switching to another app
	for (const hidden of [true, false]) { Object.defineProperty(document, 'hidden', { value: hidden, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }
});
const placeInSheet = async book => { const [headers, ...rows] = (await sheet.dump())['Reading places'] || [[]]; return rows.find(row => row[0] === book)?.[headers.indexOf('Place')]; };

test('a book continues where you left off on another device, and an old tab does not undo it', async ({ page, device }) => {
	await sheet.reset();
	const key = await sheet.key();
	await page.goto('./?r=meditations');
	await connect(page, key);
	await page.goto('./?r=meditations#2.1');
	await expect(page.locator('#place')).toHaveText('2.1');
	await leave(page);
	await expect.poll(() => placeInSheet('meditations'), { timeout: 15000 }).toBe('2.1');

	const other = await device();
	await other.goto('./?r=meditations');
	await connect(other, key);
	await expect(other.locator('.start')).toHaveText('Continue at 2.1');  // without a refresh
	await other.goto('./?r=meditations#5.1');
	await expect(other.locator('#place')).toHaveText('5.1');
	await leave(other);
	await expect.poll(() => placeInSheet('meditations'), { timeout: 15000 }).toBe('5.1');

	await page.reload();  // the old tab, still at 2.1
	await expect(page.locator('#picked-words')).toHaveText('On another device, you’re at 5.1');
	await leave(page);
	expect(await placeInSheet('meditations')).toBe('5.1');
	await button(page, 'Go there').click();
	await expect(page.locator('#place')).toHaveText('5.1');
});

test('what was read offline earlier does not replace what was read later elsewhere', async ({ page, device, context }) => {
	await sheet.reset();
	const key = await sheet.key();
	await page.goto('./?r=meditations');
	await connect(page, key);
	const other = await device();
	await other.goto('./?r=meditations');
	await connect(other, key);
	await page.route('https://script.google.com/**', route => route.abort());
	await page.goto('./?r=meditations#3.1');
	await leave(page);
	await expect.poll(async () => (await stored(page, 'library-highlights')).queue.length).toBe(1);
	await other.goto('./?r=meditations#6.1');
	await leave(other);
	await expect.poll(() => placeInSheet('meditations'), { timeout: 15000 }).toBe('6.1');
	await page.unroute('https://script.google.com/**');
	const saved = await stored(page, 'library-highlights');  // two minutes go by
	saved.queue.forEach(op => { op.queued -= 120000; });
	await putStored(page, 'library-highlights', saved);
	await page.goto('./?r=meditations');
	await expect(page.locator('.start')).toHaveText('Continue at 6.1');
	expect(await placeInSheet('meditations')).toBe('6.1');
});

test('a random passage can be the first paragraph of a chapter', async ({ page }) => {
	await page.addInitScript(() => { Math.random = () => 0; });
	await page.goto('./?r=walden&random');
	await expect(page).toHaveURL(/#economy\/0$/);
	await expect(page.locator('.partly > .picked')).toBeInViewport();
	await expect(page.locator('.spotlight')).toHaveCount(1);
});

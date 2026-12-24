// The Library's tests
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { test, expect, toolTests } from './.site/tests/kit/common.mjs';
const Text = createRequire(import.meta.url)('../docs/assets/js/text.js');

toolTests({ name: 'Library' });

// The list, as the page sees it
const { works, categories } = new Function(fs.readFileSync('../docs/assets/js/library.js', 'utf8') + '; return { works, categories };')();

// Checks each text file, so a slip while adding one shows up here
for (const work of works) test(`${work.title}: its file reads properly`, () => {
	expect(categories.map(each => each.id)).toContain(work.category);
	const file = fs.readFileSync(`../docs/texts/${work.category}/${work.id}.txt`, 'utf8');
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
		await expect(page.locator('.shelf > h2')).toHaveText(categories.map(each => each.name));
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

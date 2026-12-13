import { test, expect, visit } from './fixtures';
import { PROJECTS, LINKEDIN } from './data';

test.describe('header', () => {
	test('menu opens, traps nothing behind it, closes on Escape and navigates', async ({ page, problems }) => {
		void problems;
		await visit(page, '/');
		const toggle = page.getByRole('button', { name: 'Open menu' });
		const panel = page.locator('#menu-panel');

		// Closed menu links must not be reachable by keyboard or screen readers.
		await expect(panel).toHaveAttribute('aria-hidden', 'true');
		await expect(panel.getByRole('link', { name: 'About me' })).toBeHidden();

		await toggle.click();
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		await expect(panel).toHaveAttribute('aria-hidden', 'false');
		await expect(page.getByRole('button', { name: 'Close menu' })).toBeFocused();
		for (const label of ['Home', 'About me', 'Works', 'Contact']) {
			await expect(panel.getByRole('link', { name: label, exact: true })).toBeVisible();
		}

		await page.keyboard.press('Escape');
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await expect(toggle).toBeFocused();

		await toggle.click();
		await panel.getByRole('link', { name: 'Works', exact: true }).click();
		await expect(page).toHaveURL(/\/work$/);
		await expect(panel).toHaveAttribute('aria-hidden', 'true');
	});

	test('theme toggle switches and persists across reloads', async ({ page, problems }) => {
		void problems;
		await visit(page, '/');
		const html = page.locator('html');
		await expect(html).toHaveAttribute('data-theme', 'dark');
		const bgDark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

		await page.locator('[data-theme-toggle]').click();
		await expect(html).toHaveAttribute('data-theme', 'light');
		await expect
			.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
			.not.toBe(bgDark);

		await page.reload();
		await expect(html).toHaveAttribute('data-theme', 'light');
		await page.locator('[data-theme-toggle]').click();
		await expect(html).toHaveAttribute('data-theme', 'dark');
	});
});

test.describe('home', () => {
	test('header is reachable at the top of the home page', async ({ page, problems }) => {
		void problems;
		await visit(page, '/');
		await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
		await expect(page.locator('[data-theme-toggle]')).toBeVisible();
	});

	test('shows the name, featured projects and links into case studies', async ({ page, problems }) => {
		void problems;
		await visit(page, '/');
		await expect(page.locator('h1')).toContainText(/Yousof/i);
		const projects = page.locator('section.projects');
		for (const p of PROJECTS.filter((p) => p.featured)) {
			await expect(projects.locator(`a[href="/work/${p.slug}"]`).first()).toBeAttached();
		}
		const first = projects.locator(`a[href="/work/${PROJECTS[1].slug}"]`).first();
		await first.scrollIntoViewIfNeeded();
		await first.click();
		await expect(page).toHaveURL(new RegExp(`/work/${PROJECTS[1].slug}$`));
		await expect(page.locator('h1')).toContainText(PROJECTS[1].title);
	});
});

test.describe('about', () => {
	test('shows LinkedIn experience, education and languages', async ({ page, problems }) => {
		void problems;
		await visit(page, '/about');
		const body = page.locator('main, body').first();
		for (const text of [...LINKEDIN.roles, ...LINKEDIN.education, ...LINKEDIN.languages]) {
			await expect(body, text).toContainText(text);
		}
	});

	test('section pages link to each other', async ({ page, problems }) => {
		void problems;
		await visit(page, '/about/experience');
		await expect(page.locator('h1')).toContainText(/experience/i);
		for (const text of LINKEDIN.roles) await expect(page.locator('body')).toContainText(text);
		const nav = page.getByRole('navigation', { name: 'About sections' });
		await nav.getByRole('link', { name: /education/i }).first().click();
		await expect(page).toHaveURL(/\/about\/education$/);
		await expect(page.locator('h1')).toContainText(/education/i);
	});
});

test.describe('works', () => {
	test('lists every project and the category filter narrows the list', async ({ page, problems }) => {
		void problems;
		await visit(page, '/work');
		for (const p of PROJECTS) {
			await expect(page.locator(`a[href="/work/${p.slug}"]`).first()).toBeAttached();
		}
		const filters = page.getByRole('group', { name: 'Filter projects by category' });
		const buttons = filters.getByRole('button');
		const count = await buttons.count();
		expect(count).toBeGreaterThan(2);

		const all = await page.locator('a[href^="/work/"]').count();
		await buttons.nth(1).click();
		await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true');
		await expect.poll(() => page.locator('a[href^="/work/"]').count()).toBeLessThan(all);
		await buttons.nth(0).click();
		await expect.poll(() => page.locator('a[href^="/work/"]').count()).toBe(all);
	});
});

test.describe('case study', () => {
	test('gallery lightbox opens, steps through images and closes', async ({ page, problems }) => {
		void problems;
		await visit(page, '/work/belay-simulator');
		await expect(page.locator('h1')).toContainText('BELAY Simulator');
		await expect(page.getByRole('link', { name: /zenodo|view|visit|live/i }).first()).toHaveAttribute(
			'href',
			/zenodo\.org\/records\/24102205/
		);

		const gallery = page.getByRole('region', { name: 'Project images' }).or(page.locator('[aria-label="Project images"]'));
		const firstImage = gallery.locator('img').first();
		await firstImage.scrollIntoViewIfNeeded();
		await expect(firstImage).toHaveJSProperty('complete', true);
		expect(await firstImage.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(1000);

		await gallery.locator('.project-gallery--zoom').first().click();
		const dialog = page.locator('#project-zoom');
		await expect(dialog).toBeVisible();
		const zoomed = () => dialog.locator('.project-zoom--img').last().getAttribute('src');
		await expect.poll(zoomed).toContain('belay-simulator/cover.jpg');
		// Clicked straight away, while the opening animation still runs: must not be dropped.
		await dialog.getByRole('button', { name: 'Next image' }).click();
		await expect.poll(zoomed).toContain('belay-simulator/headline.jpg');
		await page.keyboard.press('ArrowRight');
		await expect.poll(zoomed).toContain('belay-simulator/sensitivity.jpg');
		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
	});

	test('prev / next project navigation works', async ({ page, problems }) => {
		void problems;
		await visit(page, `/work/${PROJECTS[2].slug}`);
		await page.getByRole('link', { name: /next/i }).first().click();
		await expect(page).toHaveURL(new RegExp(`/work/${PROJECTS[3].slug}$`));
		await page.getByRole('link', { name: /prev/i }).first().click();
		await expect(page).toHaveURL(new RegExp(`/work/${PROJECTS[2].slug}$`));
	});
});

test.describe('contact', () => {
	test('server validation explains what is wrong and keeps the input', async ({ page, problems }) => {
		problems.allow(/^400 \/contact/);
		await visit(page, '/contact');
		await page.locator('#contact-name').fill('E2E Tester');
		await page.locator('#contact-email').fill('tester@example.com');
		await page.locator('#contact-message').fill('short');
		await page.locator('#contact-message').evaluate((el) => el.closest('form')?.setAttribute('novalidate', ''));
		await page.locator('form').getByRole('button', { name: /send/i }).click();
		await expect(page.getByText(/10–5,000 characters/)).toBeVisible();
		await expect(page.locator('#contact-name')).toHaveValue('E2E Tester');
	});

	test('a successful send shows a confirmation (honeypot path, nothing stored)', async ({ page, problems }) => {
		void problems;
		await visit(page, '/contact');
		await page.locator('#contact-name').fill('E2E Tester');
		await page.locator('#contact-email').fill('tester@example.com');
		await page.locator('#contact-message').fill('Automated end-to-end check, please ignore.');
		// Filling the hidden honeypot makes the server short-circuit with success without saving.
		await page.locator('#contact-website').evaluate((el: HTMLInputElement) => (el.value = 'bot'));
		await page.locator('form').getByRole('button', { name: /send/i }).click();
		await expect(page.getByText(/thank|sent|received/i).first()).toBeVisible();
	});
});

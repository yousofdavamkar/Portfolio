import { test, expect, visit, horizontalOverflow, expectImagesLoad } from './fixtures';
import { PROJECTS, ABOUT_SECTIONS } from './data';

const PUBLIC_ROUTES = [
	'/',
	'/about',
	...ABOUT_SECTIONS.map((s) => `/about/${s}`),
	'/work',
	...PROJECTS.map((p) => `/work/${p.slug}`),
	'/contact'
];

for (const route of PUBLIC_ROUTES) {
	test(`${route} renders cleanly`, async ({ page, problems }) => {
		void problems;
		await visit(page, route);

		await expect(page.locator('h1'), 'exactly one h1').toHaveCount(1);
		await expect(page).toHaveTitle(/\S/);
		expect(await page.locator('meta[name="description"]').getAttribute('content')).toBeTruthy();
		expect(await horizontalOverflow(page), 'horizontal overflow (px)').toBeLessThanOrEqual(1);

		// Scroll the whole page so lazy images, scroll triggers and pinned sections run.
		await page.evaluate(async () => {
			const step = window.innerHeight * 0.8;
			for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
				window.scrollTo(0, y);
				await new Promise((r) => setTimeout(r, 60));
			}
		});
		await page.waitForTimeout(300);
		expect(await horizontalOverflow(page), 'horizontal overflow after scrolling (px)').toBeLessThanOrEqual(1);
		await expectImagesLoad(page);
	});
}

test('unknown routes show the 404 page', async ({ page }) => {
	const res = await page.goto('/this-page-does-not-exist');
	expect(res?.status()).toBe(404);
	await expect(page.locator('h1')).toBeVisible();
	await expect(page.getByRole('link', { name: /home|back/i }).first()).toBeVisible();
});

test('studio login stays isolated from the public theme', async ({ page, problems }) => {
	void problems;
	await page.goto('/login');
	await expect(page.locator('.pi-header')).toHaveCount(0);
	await expect(page.locator('input[type="email"], input[name="email"]').first()).toBeVisible();
});

test('the dashboard requires sign-in', async ({ page }) => {
	await page.goto('/dashboard');
	await expect(page).toHaveURL(/\/login/);
});

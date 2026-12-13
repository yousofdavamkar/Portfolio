import { test as base, expect, type Page } from '@playwright/test';

/** Errors the browser reports while a test runs; asserted empty after every test. */
type Problems = {
	console: string[];
	page: string[];
	requests: string[];
	/** Expect a failing response in this test (e.g. a 400 from a validation error). */
	allow: (request: RegExp) => void;
};

const IGNORED_CONSOLE = [
	// Vite dev client noise, not app errors.
	/\[vite\]/i,
	/Download the Svelte DevTools/i
];

export const test = base.extend<{ problems: Problems }>({
	problems: async ({ page }, use) => {
		const allowed: RegExp[] = [];
		const problems: Problems = { console: [], page: [], requests: [], allow: (r) => allowed.push(r) };
		page.on('console', (msg) => {
			if (msg.type() !== 'error') return;
			const text = msg.text();
			if (IGNORED_CONSOLE.some((r) => r.test(text))) return;
			problems.console.push(text);
		});
		page.on('pageerror', (err) => problems.page.push(err.message));
		page.on('response', (res) => {
			const url = new URL(res.url());
			const sameOrigin = url.origin === new URL(page.url() || res.url()).origin;
			if (sameOrigin && res.status() >= 400 && !url.pathname.startsWith('/this-page-does-not-exist')) {
				problems.requests.push(`${res.status()} ${url.pathname}`);
			}
		});
		await use(problems);
		const isAllowed = (line: string) => allowed.some((r) => r.test(line));
		problems.requests = problems.requests.filter((r) => !isAllowed(r));
		if (allowed.length) {
			problems.console = problems.console.filter((c) => !/Failed to load resource: .* 4\d\d/.test(c));
		}
		expect.soft(problems.page, 'uncaught page errors').toEqual([]);
		expect.soft(problems.console, 'console errors').toEqual([]);
		expect.soft(problems.requests, 'failed same-origin requests').toEqual([]);
	}
});

export { expect };

/** Load a public page and wait until the preloader has finished. */
export async function visit(page: Page, path: string) {
	const res = await page.goto(path, { waitUntil: 'domcontentloaded' });
	expect(res?.status(), `status for ${path}`).toBeLessThan(400);
	await page.waitForLoadState('networkidle');
	const preloader = page.locator('.pi-preloader');
	if (await preloader.count()) {
		await expect(preloader).toHaveClass(/is-done/, { timeout: 15_000 });
	}
	return res;
}

export async function horizontalOverflow(page: Page) {
	return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

/** Every <img> on the page (lazy ones included) must point at a URL that serves an image. */
export async function expectImagesLoad(page: Page) {
	const srcs = await page.evaluate(() =>
		[...new Set([...document.images].map((i) => i.currentSrc || i.src).filter(Boolean))]
	);
	for (const src of srcs) {
		const res = await page.request.get(src);
		expect(res.status(), `image ${src}`).toBe(200);
		expect(res.headers()['content-type'] ?? '', `content-type of ${src}`).toMatch(/^image\//);
	}
	const missingAlt = await page.evaluate(() =>
		[...document.images].filter((i) => !i.hasAttribute('alt')).map((i) => i.src)
	);
	expect(missingAlt, 'images without an alt attribute').toEqual([]);
	return srcs;
}

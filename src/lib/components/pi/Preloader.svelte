<script lang="ts">
	import { onMount } from 'svelte';
	import { isPreloaderDone, signalPreloaderDone } from '#lib/pi/preloader.js';
	import { stopLenis } from '#lib/pi/lenis.js';

	let visible = $state(!isPreloaderDone());
	let done = $state(isPreloaderDone());
	let fontReady = $state(false);
	let progress = $state(0);

	onMount(() => {
		if (isPreloaderDone()) {
			visible = false;
			done = true;
			return;
		}

		stopLenis();
		document.documentElement.classList.add('is-preloading');

		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const fontSpecs = ['200 1em Urbanist', '400 1em Urbanist', '900 1em Urbanist', '400 1em Inter'];

		const loadFont = (spec: string) =>
			document.fonts?.load ? document.fonts.load(spec).catch(() => {}) : Promise.resolve();

		const withTimeout = <T,>(p: Promise<T>, ms: number) =>
			Promise.race([p, new Promise<void>((res) => window.setTimeout(res, ms))]);

		const fontTasks = fontSpecs.map((spec) => withTimeout(loadFont(spec), 2500));
		const docReady =
			document.readyState === 'complete'
				? Promise.resolve()
				: new Promise<void>((res) => window.addEventListener('load', () => res(), { once: true }));
		const tasks = [...fontTasks, withTimeout(docReady, 2200)];

		let completed = 0;
		for (const task of tasks) {
			task.then(() => {
				completed += 1;
			});
		}

		Promise.all(fontTasks).then(() => {
			fontReady = true;
		});

		let current = 0;
		let lastTime = performance.now();
		let rafId = 0;
		let hideTimer = 0;
		const startTime = performance.now();

		const finish = () => {
			current = 100;
			progress = 100;
			done = true;
			signalPreloaderDone();
			hideTimer = window.setTimeout(() => {
				visible = false;
			}, 450);
		};

		const safetyTimer = window.setTimeout(() => {
			if (!done) finish();
		}, 4500);

		const step = (now: number) => {
			const dt = Math.min(now - lastTime, 100);
			lastTime = now;
			const elapsed = now - startTime;
			const ratio = (completed / tasks.length) * 100;
			const creep = 90 * (1 - Math.exp(-elapsed / 1200));
			const target = completed >= tasks.length && elapsed >= (reducedMotion ? 0 : 280) ? 100 : Math.min(99, Math.max(ratio, creep));

			if (reducedMotion) {
				current = target;
			} else {
				const alpha = 1 - Math.pow(1 - 0.28, dt / 16.667);
				current = Math.max(current, current + (target - current) * alpha);
			}
			if (target - current < 0.5) current = target;
			progress = Math.round(current);

			if (current >= 100) {
				finish();
			} else {
				rafId = window.requestAnimationFrame(step);
			}
		};

		rafId = window.requestAnimationFrame(step);

		return () => {
			window.cancelAnimationFrame(rafId);
			window.clearTimeout(hideTimer);
			window.clearTimeout(safetyTimer);
		};
	});
</script>

{#if visible}
	<div
		id="pi-preloader"
		class="pi-preloader"
		class:is-done={done}
		class:is-font-ready={fontReady}
		role="progressbar"
		aria-valuemin={0}
		aria-valuemax={100}
		aria-valuenow={progress}
		aria-label="Loading page"
	>
		<div class="pi-preloader__inner">
			<p class="pi-preloader__value" aria-hidden="true">
				<span class="pi-preloader__number">{progress}</span>%
			</p>
			<div class="pi-preloader__bar" aria-hidden="true">
				<span class="pi-preloader__fill" style:transform={`scaleX(${progress / 100})`}></span>
			</div>
		</div>
	</div>
{/if}

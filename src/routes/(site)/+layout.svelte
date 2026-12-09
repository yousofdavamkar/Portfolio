<script lang="ts">
	import '@fontsource/urbanist/200.css';
	import '@fontsource/urbanist/400.css';
	import '@fontsource/urbanist/600.css';
	import '@fontsource/urbanist/700.css';
	import '@fontsource/urbanist/900.css';
	import '@fontsource/space-mono/400.css';
	import '@fontsource/space-mono/700.css';
	import '#lib/styles/playinteractive.css';

	import { onMount, setContext, untrack } from 'svelte';
	import { page } from '$app/state';
	import { PUBLIC_CONVEX_URL } from '$app/env/public';
	import { api } from '../../../convex/_generated/api';
	import {
		PORTFOLIO,
		PI_SHELL,
		type PortfolioContext,
		type PiShellContext
	} from '#lib/state/portfolio.svelte.js';
	import { resumeStore } from '#lib/state/resume.js';
	import { piTheme } from '#lib/pi/theme.svelte.js';
	import { initLenis, destroyLenis, startLenis } from '#lib/pi/lenis.js';
	import { piMotion } from '#lib/pi/motion.js';
	import { waitPreloader } from '#lib/pi/preloader.js';
	import Preloader from '#lib/components/pi/Preloader.svelte';
	import Header from '#lib/components/pi/Header.svelte';
	import Footer from '#lib/components/pi/Footer.svelte';
	import CursorLabel from '#lib/components/pi/CursorLabel.svelte';

	let { data, children } = $props();
	let content = $state(untrack(() => data.content));
	let connected = $state(true);
	let resumeUrl = $state<string | null>(null);
	let resumePending = $state(false);
	let headerPinned = $state(true);
	let shellEl = $state<HTMLDivElement>();

	const pathname = $derived(page.url.pathname);
	const pageClass = $derived.by(() => {
		if (pathname === '/') return 'home';
		if (pathname.startsWith('/about')) return 'about';
		if (pathname === '/work') return 'works';
		if (pathname.startsWith('/work/')) return 'project-page';
		if (pathname.startsWith('/contact')) return 'contact-page';
		return '';
	});

	setContext<PortfolioContext>(PORTFOLIO, {
		get content() {
			return content;
		},
		get resumeUrl() {
			return resumeUrl;
		},
		get resumePending() {
			return resumePending;
		}
	});

	setContext<PiShellContext>(PI_SHELL, {
		get root() {
			return shellEl;
		},
		setHeaderPinned(pinned: boolean) {
			headerPinned = pinned;
		}
	});

	$effect(() => {
		if (typeof document === 'undefined') return;
		const classes = ['home', 'about', 'works', 'project-page', 'contact-page'];
		document.body.classList.remove(...classes);
		if (pageClass) document.body.classList.add(pageClass);
		if (pageClass !== 'home') {
			headerPinned = true;
		}
	});

	onMount(() => {
		document.documentElement.classList.add('pi-root');
		document.body.classList.add('pi-body');
		piTheme.init();
		initLenis();

		waitPreloader().then(() => {
			if (!document.querySelector('.pi-hero')) {
				startLenis();
			}
		});

		// Load resume via SWR store
		resumePending = true;
		const unsubResume = resumeStore.subscribe([], (entry) => {
			if (entry.result.status === 'success') {
				resumeUrl = entry.result.data.url;
				resumePending = false;
			} else if (entry.result.status === 'failure') {
				resumePending = false;
			}
		});
		const initialResume = resumeStore.get([]);
		if (initialResume.status === 'success') {
			resumeUrl = initialResume.data.url;
			resumePending = false;
		} else if (initialResume.status === 'failure') {
			resumePending = false;
		}

		// Live Convex subscription after SSR hydration
		let disposed = false;
		let disconnect = () => {};
		if (PUBLIC_CONVEX_URL) {
			void import('convex/browser')
				.then(({ ConvexClient }) => {
					if (disposed) return;
					const client = new ConvexClient(PUBLIC_CONVEX_URL);
					const unsub = client.onUpdate(
						api.portfolio.content,
						{},
						(value) => {
							content = value;
							connected = true;
						},
						() => {
							connected = false;
						}
					);
					disconnect = () => {
						unsub();
						void client.close();
					};
				})
				.catch(() => {
					if (!disposed) connected = false;
				});
		}

		return () => {
			disposed = true;
			disconnect();
			unsubResume();
			piMotion.destroy();
			destroyLenis();
			document.documentElement.classList.remove('pi-root', 'is-preloading');
			document.body.classList.remove('pi-body', 'home', 'about', 'works', 'project-page', 'contact-page', 'has-menu-open', 'has-aside-open');
		};
	});
</script>

<a class="pi-skip-link" href="#pi-content">Skip to content</a>

<Preloader />

<div bind:this={shellEl} class={`pi-site ${pageClass}`}>
	<Header profile={content.profile} projects={content.projects} {resumeUrl} {headerPinned} />

	<main id="pi-content">
		{@render children()}
	</main>

	<Footer profile={content.profile} {resumeUrl} />

	{#if !connected}
		<p class="pi-connection-note" role="status">Showing cached version · Reconnecting…</p>
	{/if}
</div>

<CursorLabel />

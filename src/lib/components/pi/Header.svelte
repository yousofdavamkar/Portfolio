<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import { piTheme } from '#lib/pi/theme.svelte.js';
	import { stopLenis, startLenis } from '#lib/pi/lenis.js';
	import { splitName, type Profile } from '#lib/pi/profile.js';
	import type { Project } from '#lib/state/portfolio.svelte.js';

	let {
		profile,
		projects,
		resumeUrl,
		headerPinned = true
	}: {
		profile: Profile | null;
		projects: Project[];
		resumeUrl: string | null;
		headerPinned?: boolean;
	} = $props();

	let menuOpen = $state(false);
	let menuBtn = $state<HTMLButtonElement>();
	let closeBtn = $state<HTMLButtonElement>();
	let menuPanelEl = $state<HTMLDivElement>();
	let previewEl = $state<HTMLDivElement>();
	let hoveredKey = $state<string | null>(null);
	let previewVisible = $state(false);

	const nameParts = $derived(splitName(profile?.name));
	const featuredImage = $derived(projects[0]?.image || '/images/featured-project.png');
	const pathname = $derived(page.url.pathname);

	const navItems = $derived([
		{ key: 'home', href: '/', label: 'Home', eyebrow: '01 / Index', headline: `${nameParts.first} ${nameParts.last}`, img: '' },
		{ key: 'about', href: '/about', label: 'About me', eyebrow: '02 / Profile', headline: profile?.role || 'Fullstack Developer', img: '/images/portrait.png' },
		{ key: 'work', href: '/work', label: 'Works', eyebrow: `03 / Archive (${projects.length})`, headline: projects[0]?.title || 'Selected Works', img: featuredImage },
		{ key: 'contact', href: '/contact', label: 'Contact', eyebrow: '04 / Start a project', headline: "Let's work together", img: '/images/contact-art.png' }
	]);

	function isCurrent(href: string): boolean {
		if (href === '/') return pathname === '/';
		return pathname === href || pathname.startsWith(`${href}/`);
	}

	function openMenu() {
		menuOpen = true;
		document.body.classList.add('has-menu-open');
		stopLenis();
		requestAnimationFrame(() => closeBtn?.focus({ preventScroll: true }));
	}

	function closeMenu(returnFocus = true) {
		if (!menuOpen) return;
		menuOpen = false;
		previewVisible = false;
		hoveredKey = null;
		document.body.classList.remove('has-menu-open');
		startLenis();
		if (returnFocus) {
			menuBtn?.focus({ preventScroll: true });
		}
	}

	// Close menu only when pathname actually changes
	let lastPathname = untrack(() => page.url.pathname);
	$effect(() => {
		const nextPath = pathname;
		if (nextPath !== lastPathname) {
			lastPathname = nextPath;
			untrack(() => {
				if (menuOpen) {
					menuOpen = false;
					previewVisible = false;
					hoveredKey = null;
					document.body.classList.remove('has-menu-open');
					startLenis();
				}
			});
		}
	});

	// Floating cursor-following preview inside open menu
	onMount(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && menuOpen) {
				e.preventDefault();
				closeMenu(true);
			}
		};
		document.addEventListener('keydown', onKeyDown);

		const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
		let targetX = 0;
		let targetY = 0;
		let curX = 0;
		let curY = 0;
		let rafId = 0;
		let lastTime = 0;
		let hideTimer = 0;

		const clampPos = (x: number, y: number): [number, number] => {
			const frame = previewEl?.firstElementChild as HTMLElement | null;
			const w = frame?.offsetWidth || 320;
			const h = frame?.offsetHeight || 200;
			const pad = 16;
			const minX = pad + w / 2;
			const maxX = Math.max(minX, window.innerWidth - pad - w / 2);
			const minY = pad + h;
			const maxY = Math.max(minY, window.innerHeight - pad);
			return [Math.min(Math.max(x, minX), maxX), Math.min(Math.max(y, minY), maxY)];
		};

		const applyTransform = () => {
			if (previewEl) {
				previewEl.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;
			}
		};

		const loop = (now: number) => {
			if (!menuOpen) {
				rafId = 0;
				return;
			}
			const dt = Math.min(now - lastTime, 100) || 16.7;
			lastTime = now;
			if (reducedMotion.matches) {
				curX = targetX;
				curY = targetY;
			} else {
				const alpha = 1 - Math.pow(1 - 0.16, dt / 16.7);
				curX += (targetX - curX) * alpha;
				curY += (targetY - curY) * alpha;
			}
			applyTransform();
			if (!previewVisible && Math.hypot(targetX - curX, targetY - curY) < 0.5) {
				rafId = 0;
				return;
			}
			rafId = window.requestAnimationFrame(loop);
		};

		const onMove = (e: PointerEvent) => {
			if (!menuOpen || e.pointerType !== 'mouse' || !finePointer.matches) return;
			const link = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-menu-preview]') : null;
			if (!link) {
				if (hoveredKey) {
					[targetX, targetY] = clampPos(e.clientX, e.clientY - 24);
					if (!hideTimer) {
						hideTimer = window.setTimeout(() => {
							previewVisible = false;
							hoveredKey = null;
							hideTimer = 0;
						}, 160);
					}
				}
				return;
			}
			window.clearTimeout(hideTimer);
			hideTimer = 0;
			const key = link.dataset.menuPreview || null;
			const wasVisible = previewVisible;
			hoveredKey = key;
			[targetX, targetY] = clampPos(e.clientX, e.clientY - 24);
			if (!wasVisible) {
				curX = targetX;
				curY = targetY;
				applyTransform();
			}
			previewVisible = true;
			if (!rafId) {
				lastTime = performance.now();
				rafId = window.requestAnimationFrame(loop);
			}
		};

		const onLeave = () => {
			window.clearTimeout(hideTimer);
			hideTimer = window.setTimeout(() => {
				previewVisible = false;
				hoveredKey = null;
				hideTimer = 0;
			}, 160);
		};

		const panel = menuPanelEl;
		panel?.addEventListener('pointermove', onMove);
		panel?.addEventListener('pointerleave', onLeave);

		return () => {
			document.removeEventListener('keydown', onKeyDown);
			panel?.removeEventListener('pointermove', onMove);
			panel?.removeEventListener('pointerleave', onLeave);
			window.cancelAnimationFrame(rafId);
			window.clearTimeout(hideTimer);
			document.body.classList.remove('has-menu-open');
		};
	});
</script>

<header class="pi-header" class:is-pinned={headerPinned}>
	<div class="container--wide header-wrapper">
		<div class="logo">
			<a href="/" aria-label="Go to the homepage">
				<svg id="pi-logo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 342.5 342.5" aria-hidden="true">
					<circle cx="171.25" cy="171.25" r="171.25" />
					<!-- Minimalist geometric monogram echoing PlayInteractive's circular emblem -->
					<text
						class="logo-mark"
						x="171.25"
						y="176"
						text-anchor="middle"
						dominant-baseline="central"
						font-family="Urbanist, sans-serif"
						font-size="144"
						font-weight="700"
						letter-spacing="-10"
					>
						{nameParts.initials.toLowerCase()}
					</text>
				</svg>
			</a>
		</div>

		<div class="controls">
			<button
				type="button"
				class="theme-toggle"
				data-theme-toggle
				data-theme={piTheme.current}
				aria-label={piTheme.current === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
				aria-pressed={piTheme.current === 'dark'}
				onclick={() => piTheme.toggle()}
			></button>

			<button
				bind:this={menuBtn}
				type="button"
				class="menu-toggle"
				aria-controls="menu-panel"
				aria-expanded={menuOpen}
				aria-label="Open menu"
				onclick={openMenu}
			>
				<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
					<path d="M3 4h18v2H3zm6 7h12v2H9zm-6 7h18v2H3z" />
				</svg>
			</button>
		</div>
	</div>
</header>

<div bind:this={menuPanelEl} id="menu-panel" class:open={menuOpen} aria-hidden={!menuOpen}>
	<div class="menu-panel--header">
		<button
			bind:this={closeBtn}
			type="button"
			class="menu-panel--close"
			aria-label="Close menu"
			onclick={() => closeMenu(true)}
		>
			<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
				<path
					d="M10.586 12L2.793 4.207l1.414-1.414L12 10.586l7.793-7.793l1.414 1.414L13.414 12l7.793 7.793l-1.414 1.414L12 13.414l-7.793 7.793l-1.414-1.414z"
				/>
			</svg>
		</button>
	</div>

	<nav class="menu-panel--nav" aria-label="Main navigation">
		<div class="menu-panel--default">
			{#each navItems as item (item.key)}
				{@const current = isCurrent(item.href)}
				<a
					class="pi-link"
					class:current
					href={item.href}
					data-menu-preview={item.key}
					aria-current={current ? 'page' : undefined}
					onclick={(e) => {
						if (current) {
							e.preventDefault();
							closeMenu(true);
						} else {
							closeMenu(false);
						}
					}}
				>
					<span>{item.label}</span>
				</a>
			{/each}
		</div>

		<ul class="menu-panel--legal">
			{#if resumeUrl}
				<li>
					<a class="pi-link" href={resumeUrl} target="_blank" rel="noopener noreferrer" onclick={() => closeMenu(false)}>
						<span>Download CV</span>
					</a>
				</li>
			{/if}
			{#if profile?.github}
				<li>
					<a class="pi-link" href={profile.github} target="_blank" rel="noopener noreferrer" onclick={() => closeMenu(false)}>
						<span>GitHub</span>
					</a>
				</li>
			{/if}
			{#if profile?.linkedin}
				<li>
					<a class="pi-link" href={profile.linkedin} target="_blank" rel="noopener noreferrer" onclick={() => closeMenu(false)}>
						<span>LinkedIn</span>
					</a>
				</li>
			{/if}
			<li>
				<a class="pi-link" href="/login" onclick={() => closeMenu(false)}>
					<span>Studio</span>
				</a>
			</li>
		</ul>
	</nav>

	<div bind:this={previewEl} class="pi-menu-preview" class:is-visible={previewVisible} aria-hidden="true">
		<div class="pi-menu-preview__frame">
			{#each navItems as item (item.key)}
				<div class="pi-menu-preview__card" class:is-active={hoveredKey === item.key}>
					{#if item.img}
						<img src={item.img} alt="" decoding="async" draggable="false" />
					{/if}
					<span class="pi-menu-preview__eyebrow">{item.eyebrow}</span>
					<strong class="pi-menu-preview__headline">{item.headline}</strong>
				</div>
			{/each}
		</div>
	</div>
</div>

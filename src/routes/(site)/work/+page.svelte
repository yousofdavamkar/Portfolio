<script lang="ts">
	import { getContext, onMount, tick } from 'svelte';
	import {
		PORTFOLIO,
		PI_SHELL,
		type PortfolioContext,
		type PiShellContext
	} from '#lib/state/portfolio.svelte.js';
	import { piMotion } from '#lib/pi/motion.js';
	import { startLenis, scrollToTop } from '#lib/pi/lenis.js';
	import { waitPreloader } from '#lib/pi/preloader.js';
	import { projectYear } from '#lib/pi/profile.js';

	const portfolio = getContext<PortfolioContext>(PORTFOLIO);
	const shell = getContext<PiShellContext>(PI_SHELL);

	const profile = $derived(portfolio.content.profile);
	const allProjects = $derived(portfolio.content.projects);

	let activeCategory = $state('All');
	const categories = $derived(['All', ...new Set(allProjects.map((p) => p.category).filter(Boolean))]);
	const filtered = $derived(
		activeCategory === 'All' ? allProjects : allProjects.filter((p) => p.category === activeCategory)
	);
	const featured = $derived.by(() => {
		const flagged = filtered.filter((p) => p.featured);
		if (flagged.length > 0) return flagged.slice(0, 3);
		return filtered.slice(0, 3);
	});
	const others = $derived(filtered.filter((p) => !featured.some((f) => f._id === p._id)));
	const isHorizontal = $derived(featured.length > 1);

	let stageEl = $state<HTMLElement>();
	let gridEl = $state<HTMLUListElement>();
	let moreGridEl = $state<HTMLUListElement>();
	let bgLayerA = $state('');
	let bgLayerB = $state('');
	let activeBgLayer = $state<0 | 1 | -1>(-1);

	let lastBgUrl = '';
	let bgSeq = 0;

	function crossfadeBg(src: string) {
		if (!src || src === lastBgUrl) return;
		lastBgUrl = src;
		const seq = ++bgSeq;
		const apply = () => {
			if (seq !== bgSeq) return;
			const next: 0 | 1 = activeBgLayer === 0 ? 1 : 0;
			if (next === 0) bgLayerA = src;
			else bgLayerB = src;
			activeBgLayer = next;
		};
		const img = new Image();
		img.src = src;
		if (typeof img.decode === 'function') {
			img.decode().then(apply, apply);
		} else {
			apply();
		}
	}

	let cleanupObservers: (() => void) | null = null;
	let lastHorizDist = 0;

	function computeHorizDist(): number {
		if (!stageEl || !gridEl || !isHorizontal) return 0;
		const isDesktop = window.matchMedia('(min-width: 769px)').matches;
		if (!isDesktop) return 0;
		const delta = Math.round(gridEl.scrollWidth - stageEl.clientWidth);
		return delta > 0 ? delta : Math.max(featured.length - 1, 1) * 1000;
	}

	function configureStageAttributes() {
		if (!stageEl || !gridEl) return;
		if (!isHorizontal) {
			stageEl.removeAttribute('pi-pin');
			gridEl.removeAttribute('pi-scroll');
			lastHorizDist = 0;
			return;
		}
		const dist = computeHorizDist();
		lastHorizDist = dist;
		const endExpr = `+=${dist || Math.max(featured.length - 1, 1) * 1000}`;
		stageEl.setAttribute('pi-pin', `start: top top; end: ${endExpr}; mobile: {disable: true}`);
		gridEl.setAttribute(
			'pi-scroll',
			`type: parallax; axis: x; fill: true; target: '#works-stage'; start: top top; end: ${endExpr}; motion-safe: false; mobile: {disable: true}`
		);
	}

	function setupAmbientBgObservers() {
		cleanupObservers?.();
		cleanupObservers = null;
		if (typeof IntersectionObserver === 'undefined' || !gridEl) return;

		let stageActiveImg = featured[0]?.image || '';
		let inMore = false;
		if (stageActiveImg) crossfadeBg(stageActiveImg);

		const isDesktop = window.matchMedia('(min-width: 769px)').matches && isHorizontal;
		const marginPct = 49;
		const stageMargin = isDesktop ? `0px -${marginPct}% 0px -${marginPct}%` : `-${marginPct}% 0px -${marginPct}% 0px`;

		const stageObs = new IntersectionObserver(
			(entries) => {
				let hit: Element | null = null;
				entries.forEach((entry) => {
					if (entry.isIntersecting) hit = entry.target;
				});
				if (!hit) return;
				const src = (hit as HTMLElement).querySelector<HTMLImageElement>('.works-card--img')?.getAttribute('src') || '';
				if (src) {
					stageActiveImg = src;
					if (!inMore) crossfadeBg(src);
				}
			},
			{ root: null, rootMargin: stageMargin, threshold: 0 }
		);

		Array.from(gridEl.children).forEach((child) => stageObs.observe(child));

		let moreObs: IntersectionObserver | null = null;
		if (moreGridEl) {
			const tiles = Array.from(moreGridEl.children) as HTMLElement[];
			const rowStarts = tiles.filter((el, i) => i === 0 || el.offsetTop !== tiles[i - 1].offsetTop);
			const activeSet = new Set<Element>();
			if (rowStarts.length) {
				moreObs = new IntersectionObserver(
					(entries) => {
						let hit: Element | null = null;
						let leftTop = false;
						entries.forEach((entry) => {
							if (entry.isIntersecting) {
								activeSet.add(entry.target);
								hit = entry.target;
							} else if (activeSet.delete(entry.target) && entry.target === rowStarts[0]) {
								leftTop = entry.boundingClientRect.top > window.innerHeight / 2;
							}
						});
						inMore = activeSet.size > 0;
						if (hit) {
							const src =
								(hit as HTMLElement).querySelector<HTMLImageElement>('.works-tile--img')?.getAttribute('src') || '';
							if (src) crossfadeBg(src);
						} else if (leftTop && stageActiveImg) {
							crossfadeBg(stageActiveImg);
						}
					},
					{ root: null, rootMargin: `-${marginPct}% 0px -${marginPct}% 0px`, threshold: 0 }
				);
				rowStarts.forEach((el) => moreObs?.observe(el));
			}
		}

		cleanupObservers = () => {
			stageObs.disconnect();
			moreObs?.disconnect();
		};
	}

	async function rebuildMotion() {
		piMotion.destroy();
		await tick();
		configureStageAttributes();
		setupAmbientBgObservers();
		piMotion.init(shell.root ?? document.body);
		piMotion.refresh();
	}

	async function selectCategory(cat: string) {
		if (cat === activeCategory) return;
		activeCategory = cat;
		await rebuildMotion();
	}

	onMount(() => {
		scrollToTop(true);
		shell.setHeaderPinned(true);

		let disposed = false;
		let resizeTimer = 0;

		waitPreloader().then(() => {
			if (disposed) return;
			startLenis();
			configureStageAttributes();
			setupAmbientBgObservers();
			piMotion.init(shell.root ?? document.body);
			piMotion.refresh();
		});

		const onResize = () => {
			window.clearTimeout(resizeTimer);
			resizeTimer = window.setTimeout(() => {
				if (disposed || !isHorizontal) return;
				const nextDist = computeHorizDist();
				if (Math.abs(nextDist - lastHorizDist) <= 2) return;
				const y = window.scrollY || 0;
				piMotion.destroy();
				configureStageAttributes();
				setupAmbientBgObservers();
				piMotion.init(shell.root ?? document.body);
				piMotion.refresh();
				window.scrollTo(0, y);
			}, 300);
		};

		const mq = window.matchMedia('(min-width: 769px)');
		const onMqChange = () => setupAmbientBgObservers();

		window.addEventListener('resize', onResize, { passive: true });
		mq.addEventListener('change', onMqChange);

		return () => {
			disposed = true;
			window.clearTimeout(resizeTimer);
			window.removeEventListener('resize', onResize);
			mq.removeEventListener('change', onMqChange);
			cleanupObservers?.();
			piMotion.destroy();
		};
	});
</script>

<svelte:head>
	<title>Selected Works — {profile?.name ?? 'Yousof Davamkar'}</title>
	<meta name="description" content="Selected projects in web development, fullstack systems, and UI/UX design." />
</svelte:head>

<div class="bg" aria-hidden="true">
	<div
		class="bg--layer"
		class:is-active={activeBgLayer === 0}
		style:background-image={bgLayerA ? `url("${bgLayerA.replace(/"/g, '%22')}")` : undefined}
	></div>
	<div
		class="bg--layer"
		class:is-active={activeBgLayer === 1}
		style:background-image={bgLayerB ? `url("${bgLayerB.replace(/"/g, '%22')}")` : undefined}
	></div>
</div>

<section class="works-hero">
	<div class="container--wide">
		<h1 class="visually-hidden">Projects by {profile?.name ?? 'Yousof Davamkar'}</h1>
		<div class="works-intro">
			<h2 class="pi-big-title pi-light-title">Selected Works</h2>

			{#if categories.length > 2}
				<div class="works-filters" role="group" aria-label="Filter projects by category">
					{#each categories as cat (cat)}
						<button
							type="button"
							class="works-filter-btn"
							class:is-active={activeCategory === cat}
							aria-pressed={activeCategory === cat}
							onclick={() => selectCategory(cat)}
						>
							{cat}
						</button>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</section>

{#if featured.length > 0}
	<section
		bind:this={stageEl}
		id="works-stage"
		class="works-body"
		class:is-horizontal={isHorizontal}
		class:is-single={!isHorizontal}
	>
		<div class="works-viewport">
			<ul bind:this={gridEl} id="works-grid" class="works-grid" aria-label="Featured project list">
				{#each featured as project, idx (project._id)}
					<li
						class="works-card"
						pi-scroll={isHorizontal
							? 'type: fade; fade: in; horizontal: true; start: left 100%; end: left 80%; motion-safe: true; mobile: {disable: true}'
							: undefined}
					>
						<a class="works-card--link" href={`/work/${project.slug}`} aria-label={project.title}>
							<figure
								class="works-card--media"
								data-cursor-label="View"
								pi-animate={isHorizontal
									? 'type: slide-up; dur: 0.6; delay: 0; dist: 60; ease: power1.out; reverse: true; disable: true; mobile: {disable: false}'
									: 'type: slide-up; dur: 0.7; delay: 0.05; dist: 50; ease: power2.out; reverse: true'}
							>
								<img
									class="works-card--img"
									pi-scroll={isHorizontal
										? 'type:scale; scale:in; amount:1.3; origin:center; horizontal:true; mobile: {horizontal: false}'
										: 'type:scale; scale:in; amount:1.18; origin:center; motion-safe:true'}
									src={project.image}
									alt={`${project.title} preview`}
									width="1920"
									height="1200"
									loading={idx === 0 ? 'eager' : 'lazy'}
									decoding="async"
								/>
							</figure>

							<div
								class="works-card--info"
								pi-scroll={isHorizontal
									? 'type: split; split: words; stagger: 0.06; dist: 120; horizontal: true; start: left 95%; end: left 70%; motion-safe: true; mobile: {disable: true}'
									: undefined}
							>
								<p class="works-card--year">{projectYear(project, idx)}</p>
								<h2 class="works-card--title">{project.title}</h2>
								<h3 class="works-card--category">{project.category}</h3>
								{#if project.topic || project.summary}
									<h4 class="works-card--topic">{project.topic || project.summary}</h4>
								{/if}
							</div>
						</a>
					</li>
				{/each}
			</ul>
		</div>
	</section>

	{#if others.length > 0}
		<section id="works-more" class="works-more" aria-labelledby="works-more-title">
			<div class="container--wide">
				<h2 id="works-more-title" class="works-more--heading pi-light-title">More projects</h2>
				<ul bind:this={moreGridEl} id="works-more-grid" class="works-more--grid">
					{#each others as project, idx (project._id)}
						<li
							class="works-tile"
							pi-animate={'type: slide-up; dur: 0.6; dist: 60; ease: power1.out; reverse: true; mobile: {disable: true}'}
						>
							<a class="works-tile--link" href={`/work/${project.slug}`} aria-label={project.title}>
								<figure class="works-tile--media" data-cursor-label="View">
									<img
										class="works-tile--img"
										src={project.image}
										alt={`${project.title} preview`}
										width="1920"
										height="1200"
										loading="lazy"
										decoding="async"
									/>
								</figure>
								<p class="works-tile--year">{projectYear(project, idx + 3)}</p>
								<h3 class="works-tile--title">{project.title}</h3>
								<p class="works-tile--category">{project.category}</p>
							</a>
						</li>
					{/each}
				</ul>
			</div>
		</section>
	{/if}
{:else}
	<section class="works-empty">
		<div class="container--wide">
			<h3>More good things are on the way.</h3>
			<p>Published projects from the studio will appear here automatically.</p>
			<a class="pi-link" href="/contact" data-cursor-label="Contact">Let's talk</a>
		</div>
	</section>
{/if}

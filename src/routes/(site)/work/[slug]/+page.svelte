<script lang="ts">
	import { getContext, tick } from 'svelte';
	import {
		PORTFOLIO,
		PI_SHELL,
		type PortfolioContext,
		type PiShellContext
	} from '#lib/state/portfolio.svelte.js';
	import { piMotion } from '#lib/pi/motion.js';
	import { stopLenis, startLenis, scrollToTop } from '#lib/pi/lenis.js';
	import { waitPreloader } from '#lib/pi/preloader.js';
	import { projectYear } from '#lib/pi/profile.js';

	let { data } = $props();

	const portfolio = getContext<PortfolioContext>(PORTFOLIO);
	const shell = getContext<PiShellContext>(PI_SHELL);

	const profile = $derived(portfolio.content.profile);
	const allProjects = $derived(portfolio.content.projects);
	const project = $derived(allProjects.find((p) => p.slug === data.project.slug) ?? data.project);
	const currentIndex = $derived(Math.max(0, allProjects.findIndex((p) => p.slug === project.slug)));
	const prevProject = $derived(
		allProjects.length > 1 ? allProjects[(currentIndex - 1 + allProjects.length) % allProjects.length] : null
	);
	const nextProject = $derived(
		allProjects.length > 1 ? allProjects[(currentIndex + 1) % allProjects.length] : null
	);
	const paragraphs = $derived(
		project.body
			.split(/\n{2,}/)
			.map((p) => p.trim())
			.filter(Boolean)
	);
	const galleryItems = $derived.by(() => {
		if (project.gallery?.length) return project.gallery;
		return [{ image: project.image, caption: `${project.title} preview` }];
	});

	let detailsOpen = $state(false);
	let detailsEl = $state<HTMLDListElement>();
	let galleryEl = $state<HTMLUListElement>();
	let zoomDialog = $state<HTMLDialogElement>();
	let zoomBusy = false;
	let zoomIndex = $state(0);
	// A prev/next request made while an animation runs; replayed when it ends instead of being dropped.
	let pendingStep = 0;
	let pendingClose = false;
	let zoomState: { button: HTMLButtonElement; source: HTMLImageElement; clone: HTMLImageElement } | null = null;

	function parseDurationMs(val: string, fallback: number): number {
		const s = val.trim();
		const n = parseFloat(s);
		if (!Number.isFinite(n)) return fallback;
		return s.endsWith('ms') ? n : s.endsWith('s') ? n * 1000 : fallback;
	}

	function flipKeyframes(from: DOMRect, to: DOMRect, radius: number) {
		const scale = Math.max(from.width / to.width, from.height / to.height);
		const dx = from.left + from.width / 2 - (to.left + to.width / 2);
		const dy = from.top + from.height / 2 - (to.top + to.height / 2);
		const cx = Math.max(0, (to.width - from.width / scale) / 2);
		const cy = Math.max(0, (to.height - from.height / scale) / 2);
		return {
			transform: `translate(${dx}px, ${dy}px) scale(${scale})`,
			clipPath: `inset(${cy}px ${cx}px ${cy}px ${cx}px round ${radius / scale}px)`
		};
	}

	async function openZoom(button: HTMLButtonElement, idx: number) {
		const dialog = zoomDialog;
		if (!dialog || zoomBusy || zoomState || typeof dialog.showModal !== 'function') return;
		const img = button.querySelector<HTMLImageElement>('img');
		if (!img || !img.src) return;

		zoomBusy = true;
		zoomIndex = idx;
		const clone = document.createElement('img');
		clone.className = 'project-zoom--img';
		clone.src = img.currentSrc || img.src;
		clone.alt = img.alt;
		clone.setAttribute('data-cursor-label', 'Close');

		try {
			await clone.decode();
		} catch {
			zoomBusy = false;
			pendingStep = 0;
			pendingClose = false;
			return;
		}

		try {
			const fig = img.closest('figure') || img;
			const srcRect = fig.getBoundingClientRect();
			const radius = parseFloat(getComputedStyle(fig).borderTopLeftRadius) || 0;

			dialog.querySelectorAll('.project-zoom--img').forEach((n) => n.remove());
			dialog.prepend(clone);
			dialog.showModal();
			dialog.focus({ preventScroll: true });

			zoomState = { button, source: img, clone };
			img.style.visibility = 'hidden';
			stopLenis();

			const targetRect = clone.getBoundingClientRect();
			dialog.classList.add('is-open');

			const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			const cs = getComputedStyle(dialog);
			const dur = reduced ? 150 : parseDurationMs(cs.getPropertyValue('--zoom-dur-open'), 600);
			const easing = cs.getPropertyValue('--zoom-ease').trim() || 'cubic-bezier(0.2, 0.8, 0.2, 1)';

			if (reduced || !targetRect.width || !targetRect.height) {
				await clone.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, easing }).finished.catch(() => {});
			} else {
				await clone
					.animate(
						[flipKeyframes(srcRect, targetRect, radius), { transform: 'none', clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
						{ duration: dur, easing }
					)
					.finished.catch(() => {});
			}
		} catch {
			forceCloseZoom();
		} finally {
			zoomBusy = false;
			flushPendingStep();
		}
	}

	function flushPendingStep() {
		const delta = pendingStep;
		const close = pendingClose;
		pendingStep = 0;
		pendingClose = false;
		if (!zoomState) return;
		if (close) void closeZoom();
		else if (delta) void stepZoom(delta);
	}

	async function stepZoom(delta: number) {
		const dialog = zoomDialog;
		if (!dialog || galleryItems.length < 2) return;
		if (zoomBusy) {
			pendingStep = delta;
			return;
		}
		if (!zoomState) return;
		const buttons = Array.from(galleryEl?.querySelectorAll<HTMLButtonElement>('.project-gallery--zoom') ?? []);
		if (buttons.length < 2) return;
		const nextIdx = (zoomIndex + delta + buttons.length) % buttons.length;
		const nextBtn = buttons[nextIdx];
		const nextImg = nextBtn?.querySelector<HTMLImageElement>('img');
		if (!nextImg || !nextImg.src) return;

		zoomBusy = true;
		const nextClone = document.createElement('img');
		nextClone.className = 'project-zoom--img';
		nextClone.src = nextImg.currentSrc || nextImg.src;
		nextClone.alt = nextImg.alt;
		nextClone.setAttribute('data-cursor-label', 'Close');

		try {
			await nextClone.decode();
		} catch {
			zoomBusy = false;
			flushPendingStep();
			return;
		}

		try {
			const prevClone = zoomState.clone;
			zoomState.source.style.visibility = '';
			nextImg.style.visibility = 'hidden';
			zoomState = { button: nextBtn, source: nextImg, clone: nextClone };
			zoomIndex = nextIdx;
			dialog.prepend(nextClone);

			const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			const shift = reduced ? 0 : 48 * (delta >= 0 ? 1 : -1);
			const opts = { duration: reduced ? 150 : 350, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };
			await Promise.all([
				nextClone.animate([{ opacity: 0, transform: `translateX(${shift}px)` }, { opacity: 1, transform: 'none' }], opts).finished.catch(() => {}),
				prevClone.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-shift}px)` }], { ...opts, fill: 'forwards' }).finished.catch(() => {})
			]);
			prevClone.remove();
		} finally {
			zoomBusy = false;
			flushPendingStep();
		}
	}

	function forceCloseZoom() {
		const dialog = zoomDialog;
		if (!zoomState || !dialog) return;
		const { button, source } = zoomState;
		zoomState = null;
		pendingStep = 0;
		pendingClose = false;
		source.style.visibility = '';
		dialog.classList.remove('is-open');
		if (dialog.open) dialog.close();
		dialog.querySelectorAll('.project-zoom--img').forEach((n) => n.remove());
		startLenis();
		if (button.isConnected) button.focus({ preventScroll: true });
	}

	async function closeZoom() {
		const dialog = zoomDialog;
		if (!dialog) return;
		if (zoomBusy) {
			pendingClose = true;
			return;
		}
		if (!zoomState) return;
		zoomBusy = true;
		try {
			const { source, clone } = zoomState;
			const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			const cs = getComputedStyle(dialog);
			const dur = reduced ? 150 : parseDurationMs(cs.getPropertyValue('--zoom-dur-close'), 450);
			const easing = cs.getPropertyValue('--zoom-ease').trim() || 'cubic-bezier(0.2, 0.8, 0.2, 1)';
			dialog.classList.remove('is-open');

			if (reduced) {
				await clone.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, easing }).finished.catch(() => {});
			} else {
				const fig = source.closest('figure') || source;
				const srcRect = fig.getBoundingClientRect();
				const curRect = clone.getBoundingClientRect();
				const radius = parseFloat(getComputedStyle(fig).borderTopLeftRadius) || 0;
				if (curRect.width && curRect.height) {
					await clone
						.animate(
							[{ transform: 'none', clipPath: 'inset(0px 0px 0px 0px round 0px)' }, flipKeyframes(srcRect, curRect, radius)],
							{ duration: dur, easing, fill: 'forwards' }
						)
						.finished.catch(() => {});
				}
			}
		} finally {
			forceCloseZoom();
			zoomBusy = false;
		}
	}

	function toggleMobileDetails() {
		const next = !detailsOpen;
		detailsOpen = next;
		const el = detailsEl;
		if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof el.animate !== 'function') {
			piMotion.refresh();
			return;
		}
		el.classList.add('is-open');
		const cs = getComputedStyle(el);
		const closed = { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 };
		const opened = { height: `${el.offsetHeight}px`, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, opacity: 1 };
		el.style.overflow = 'hidden';
		const anim = el.animate(next ? [closed, opened] : [opened, closed], {
			duration: 450,
			easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)'
		});
		anim.onfinish = () => {
			el.style.overflow = '';
			el.classList.toggle('is-open', next);
			piMotion.refresh();
		};
	}

	// Depend on the slug string only: background content refreshes replace the `project`
	// object with an equal one, and must not reset scroll, close the lightbox or rebuild motion.
	const projectSlug = $derived(project.slug);

	$effect(() => {
		void projectSlug;
		let cancelled = false;
		detailsOpen = false;
		scrollToTop(true);
		shell.setHeaderPinned(true);

		waitPreloader()
			.then(() => tick())
			.then(() => {
				if (cancelled) return;
				startLenis();
				piMotion.init(shell.root ?? document.body);
				piMotion.refresh();
			});

		return () => {
			cancelled = true;
			forceCloseZoom();
			piMotion.destroy();
		};
	});
</script>

<svelte:head>
	<title>{project.title} | {profile?.name ?? 'Yousof Davamkar'}</title>
	<meta name="description" content={project.summary} />
</svelte:head>

<article id="project-detail" class="project-detail">
	<section class="project-hero">
		<div class="container--wide">
			<div class="project-head-container">
				<div class="project-title-container">
					<h2 class="project-category pi-small-title pi-light-title">{project.category}</h2>
					<h1 class="project-title pi-big-title pi-light-title">{project.title}</h1>
				</div>

				<div class="projects-navigation">
					{#if prevProject}
						<a
							class="project-prev"
							href={`/work/${prevProject.slug}`}
							data-cursor-label="Prev"
							aria-label={`Previous project: ${prevProject.title}`}
						>
							<span class="icon" style="--logo:url('/icons/prev.svg')" aria-hidden="true"></span>
						</a>
					{/if}
					<a class="project-back" href="/work" data-cursor-label="All" aria-label="All projects">
						<span class="icon" style="--logo:url('/icons/grid.svg')" aria-hidden="true"></span>
					</a>
					{#if nextProject}
						<a
							class="project-next"
							href={`/work/${nextProject.slug}`}
							data-cursor-label="Next"
							aria-label={`Next project: ${nextProject.title}`}
						>
							<span class="icon" style="--logo:url('/icons/next.svg')" aria-hidden="true"></span>
						</a>
					{/if}
				</div>
			</div>

			<dl class="project-meta">
				<div class="project-meta--item">
					<dt>Year</dt>
					<dd>{projectYear(project, currentIndex)}</dd>
				</div>
				<div class="project-meta--item">
					<dt>Topic</dt>
					<dd>{project.topic || project.summary}</dd>
				</div>
				{#if project.stack.length > 0}
					<div class="project-meta--item project-meta--tags">
						<dt>Skills</dt>
						<dd>
							<ul class="project-tags">
								{#each project.stack as tech (tech)}
									<li class="project-tags--item">{tech}</li>
								{/each}
							</ul>
						</dd>
					</div>
				{/if}
			</dl>
		</div>
	</section>

	<section class="project-body">
		<div class="container--wide">
			<ul
				bind:this={galleryEl}
				class="project-gallery"
				class:is-single={galleryItems.length === 1}
				aria-label="Project images"
			>
				{#each galleryItems as item, idx (item.image + idx)}
					<li class="project-gallery--item">
						<div class="project-gallery--shell">
							<figure
								class="project-gallery--media"
								pi-animate="type: slide-up; dur: 0.6; dist: 60; start: top 85%; ease: power1.out; reverse:true;"
							>
								<button
									type="button"
									class="project-gallery--zoom"
									aria-haspopup="dialog"
									aria-label={item.caption || `Enlarge ${project.title} preview ${idx + 1}`}
									data-cursor-label="Open"
									onclick={(e) => openZoom(e.currentTarget, idx)}
								>
									<img
										class="project-gallery--img"
										src={item.image}
										alt={item.caption || `${project.title} preview ${idx + 1}`}
										width="1920"
										height="1200"
										loading={idx === 0 ? 'eager' : 'lazy'}
										decoding="async"
									/>
								</button>
							</figure>
						</div>
					</li>
				{/each}
			</ul>

			<div class="project-after">
				<div
					class="project-notes"
					pi-animate="type: slide-up; dur: 0.6; dist: 60; delay: 0.2; start: top 88%; ease: power1.out; reverse:true; target:'.project-after';"
				>
					<span>{project.client ? 'Client' : 'Category'}</span> {project.client || project.category}
				</div>

				{#if project.url}
					<a
						pi-animate="type: fade; dur: 1.2; delay: 0; start: top 88%; reverse:true; target:'.project-after';"
						class="project-live"
						href={project.url}
						target="_blank"
						rel="noopener noreferrer"
						data-cursor-label="Visit"
					>
						<span>View online</span>
						<i class="icon icon--link" aria-hidden="true"></i>
					</a>
				{:else}
					<a
						pi-animate="type: fade; dur: 1.2; delay: 0; start: top 88%; reverse:true; target:'.project-after';"
						class="project-live"
						href="/contact"
						data-cursor-label="Contact"
					>
						<span>Discuss a similar project</span>
						<i class="icon icon--link" aria-hidden="true"></i>
					</a>
				{/if}

				<button
					type="button"
					class="project-details-toggle"
					aria-expanded={detailsOpen}
					aria-controls="project-details"
					onclick={toggleMobileDetails}
				>
					<span>Details</span>
				</button>

				<dl
					bind:this={detailsEl}
					id="project-details"
					class="project-details"
					class:is-open={detailsOpen}
					pi-animate={"type: slide-up; dur: 0.6; dist: 60; start: top 88%; ease: power1.out; reverse:true; target:'.project-after'; mobile: {disable: true}"}
				>
					<div class="project-details--row">
						<dt>What it does</dt>
						<dd>
							{#each paragraphs as para}
								<p>{para}</p>
							{/each}
						</dd>
					</div>
					{#if project.features?.length}
						<div class="project-details--row">
							<dt>Features</dt>
							<dd>
								<ul>
									{#each project.features as feat}
										<li>{feat}</li>
									{/each}
								</ul>
							</dd>
						</div>
					{/if}
					{#if project.requirements}
						<div class="project-details--row">
							<dt>Requirements</dt>
							<dd>{project.requirements}</dd>
						</div>
					{/if}
					{#if project.stack.length > 0}
						<div class="project-details--row">
							<dt>Stack</dt>
							<dd>
								<ul>
									{#each project.stack as tech (tech)}
										<li>{tech}</li>
									{/each}
								</ul>
							</dd>
						</div>
					{/if}
				</dl>
			</div>
		</div>
	</section>
</article>

<dialog
	bind:this={zoomDialog}
	id="project-zoom"
	class="project-zoom"
	tabindex="-1"
	aria-label="Enlarged project preview"
	onclick={(e) => {
		if (e.target instanceof Element && e.target.closest('[data-zoom-nav]')) return;
		closeZoom();
	}}
	oncancel={(e) => {
		e.preventDefault();
		closeZoom();
	}}
	onkeydown={(e) => {
		if (e.key === 'ArrowRight') {
			e.preventDefault();
			stepZoom(1);
		} else if (e.key === 'ArrowLeft') {
			e.preventDefault();
			stepZoom(-1);
		}
	}}
	onclose={() => forceCloseZoom()}
>
	{#if galleryItems.length > 1}
		<button
			type="button"
			class="project-zoom--nav project-zoom--prev"
			data-zoom-nav="prev"
			data-cursor-label="Prev"
			aria-label="Previous image"
			onclick={() => stepZoom(-1)}
		>
			<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
				<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		</button>
		<button
			type="button"
			class="project-zoom--nav project-zoom--next"
			data-zoom-nav="next"
			data-cursor-label="Next"
			aria-label="Next image"
			onclick={() => stepZoom(1)}
		>
			<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
				<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		</button>
	{/if}
</dialog>

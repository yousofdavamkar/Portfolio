<script lang="ts">
	import { getContext, onMount } from 'svelte';
	import gsap from 'gsap';
	import { ScrollTrigger } from 'gsap/ScrollTrigger';
	import {
		PORTFOLIO,
		PI_SHELL,
		type PortfolioContext,
		type PiShellContext
	} from '#lib/state/portfolio.svelte.js';
	import { piMotion } from '#lib/pi/motion.js';
	import { getLenis, stopLenis, startLenis, scrollToTop } from '#lib/pi/lenis.js';
	import { waitPreloader } from '#lib/pi/preloader.js';
	import { splitName, splitRoleLines, buildSkillCards, buildQuestions } from '#lib/pi/profile.js';
	import HeroCanvas from '#lib/components/pi/HeroCanvas.svelte';
	import SkillBackdrop from '#lib/components/pi/SkillBackdrop.svelte';

	const portfolio = getContext<PortfolioContext>(PORTFOLIO);
	const shell = getContext<PiShellContext>(PI_SHELL);

	const profile = $derived(portfolio.content.profile);
	const projects = $derived(portfolio.content.projects);
	const nameParts = $derived(splitName(profile?.name));
	const taglineLines = $derived(splitRoleLines(profile?.role));
	const skillCards = $derived(buildSkillCards(profile, projects));
	const questions = $derived(buildQuestions(profile));
	const featuredPool = $derived.by(() => {
		const flagged = projects.filter((p) => p.featured);
		return flagged.length > 0 ? flagged : projects;
	});
	const firstBatch = $derived(featuredPool.slice(0, 2));
	const secondBatch = $derived(featuredPool.slice(2, 4));

	const desktopMainSize = $derived.by(() => {
		const len = Math.max(4, nameParts.first.length);
		const svh = Math.min(48, Math.max(20, Math.round((185 / len) * 10) / 10));
		return `${svh}svh`;
	});

	const desktopSubSize = $derived.by(() => {
		const len = Math.max(6, nameParts.last.length);
		const svh = Math.min(22.8, Math.max(13, Math.round((158 / len) * 10) / 10));
		return `${svh}svh`;
	});

	const mobileMainSize = $derived.by(() => {
		const len = Math.max(4, nameParts.first.length);
		const svh = Math.min(34, Math.max(16, Math.round((145 / len) * 10) / 10));
		return `${svh}svh`;
	});

	const mobileSubSize = $derived.by(() => {
		const len = Math.max(6, nameParts.last.length);
		const svh = Math.min(18, Math.max(11, Math.round((122 / len) * 10) / 10));
		return `${svh}svh`;
	});

	let heroEl = $state<HTMLElement>();
	let skillsEl = $state<HTMLElement>();
	let ribbonAway = $state(false);
	let skillCurrent = $state(1);

	onMount(() => {
		gsap.registerPlugin(ScrollTrigger);
		ScrollTrigger.clearScrollMemory('manual');
		scrollToTop(true);
		shell.setHeaderPinned(false);

		const createdTriggers: ScrollTrigger[] = [];
		const createdTimelines: gsap.core.Timeline[] = [];
		const cleanups: Array<() => void> = [];
		let disposed = false;

		const lockScroll = () => {
			const scrollbarW = window.innerWidth - document.documentElement.clientWidth;
			document.documentElement.style.overflow = 'hidden';
			if (scrollbarW > 0) document.body.style.paddingRight = `${scrollbarW}px`;
			stopLenis();
		};

		const unlockScroll = () => {
			document.documentElement.style.overflow = '';
			document.body.style.paddingRight = '';
			const lenis = getLenis();
			if (lenis) {
				lenis.scrollTo(window.scrollY || 0, { immediate: true, force: true });
				startLenis();
			}
		};

		// 1. Hero intro & pinned scroll-out sequence (reverse-engineered from PlayInteractive home.js)
		const hero = heroEl;
		const panel = hero?.querySelector<SVGSVGElement>('.pi-hero--panel');
		const mainText = hero?.querySelector<SVGTextElement>('.pi-mask-group--main .pi-mask-text');
		const subText = hero?.querySelector<HTMLElement>('.pi-mask-group--sub .pi-mask-text');
		const taglineEls = hero ? Array.from(hero.querySelectorAll<HTMLElement>('.pi-hero--tagline-line')) : [];

		let heroST: ScrollTrigger | null = null;

		if (hero && panel && mainText && subText) {
			lockScroll();

			const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			const offset = window.innerHeight * 1.05;
			const scrollUnit = 130;
			const tagStart = 1.1;
			const tagDur = 0.3;
			const tagStagger = 0.1;

			const scrollTl = gsap.timeline({
				scrollTrigger: {
					trigger: hero,
					start: 'top top',
					end: `+=${(tagStart + tagDur + tagStagger) * scrollUnit}%`,
					pin: true,
					pinSpacing: true,
					scrub: true,
					fastScrollEnd: true,
					invalidateOnRefresh: true
				}
			});
			createdTimelines.push(scrollTl);
			heroST = scrollTl.scrollTrigger ?? null;
			if (heroST) createdTriggers.push(heroST);

			gsap.set(panel, { autoAlpha: 0 });
			gsap.set(mainText, { x: offset });
			gsap.set(subText, { x: -offset });

			const attachHeroScroll = () => {
				const dist = () => window.innerHeight * 1.05;
				scrollTl
					.to(mainText, { x: () => dist(), ease: 'none', duration: 1 }, 0)
					.to(subText, { x: () => -dist(), ease: 'none', duration: 1 }, 0)
					.to(subText, { autoAlpha: 0, ease: 'power2.inOut', duration: 0.45 }, 0.6)
					.to(panel, { autoAlpha: 0, ease: 'power2.inOut', duration: 0.45 }, 0.6)
					.to({}, { duration: 0.1 }, 1);

				if (taglineEls.length) {
					scrollTl.fromTo(
						taglineEls,
						{ autoAlpha: 0, y: reducedMotion ? 0 : 40 },
						{ autoAlpha: 1, y: 0, ease: 'power2.out', duration: tagDur, stagger: tagStagger },
						tagStart
					);
				}
			};

			const introTl = gsap.timeline({
				paused: true,
				defaults: { ease: 'power3.out' },
				onComplete: () => {
					if (disposed) return;
					hero.classList.add('is-intro-done');
					unlockScroll();
					attachHeroScroll();
					ScrollTrigger.refresh();
				}
			});
			createdTimelines.push(introTl);

			introTl
				.to(panel, { autoAlpha: 1, duration: 0.8 }, 0.2)
				.to([mainText, subText], { x: 0, duration: 1.1, stagger: 0.05 }, 0.4);

			waitPreloader().then(() => {
				if (disposed) return;
				if (reducedMotion) introTl.progress(1);
				else introTl.play();
			});

			// Header is available at the very top (so visitors can navigate straight away),
			// steps aside while the pinned hero animation scrolls, and returns once past it.
			if (heroST) {
				const pinnedRef = heroST;
				const updateHeader = (st: ScrollTrigger) => {
					const y = st.scroll();
					shell.setHeaderPinned(y < 24 || y >= pinnedRef.end);
				};
				const headerTrigger = ScrollTrigger.create({
					start: 0,
					end: 'max',
					onUpdate: updateHeader,
					onRefresh: updateHeader
				});
				createdTriggers.push(headerTrigger);
			}
		} else {
			shell.setHeaderPinned(true);
			unlockScroll();
		}

		// 2. Initialize declarative PiMotion engine for all page & footer sections
		piMotion.init(shell.root ?? document.body);

		// 3. Skills horizontal progress bar, active index counter & dual-layer clip-path ink reveal
		const skills = skillsEl;
		if (skills) {
			const items = Array.from(skills.querySelectorAll<HTMLElement>('.skills--item'));
			const viewport = skills.querySelector<HTMLElement>('.skills--viewport') || skills;

			const inkPairs: Array<{ ink: HTMLElement; media: HTMLElement }> = [];
			items.forEach((item) => {
				const ink = item.querySelector<HTMLElement>('.skills--head-ink');
				const media = item.querySelector<HTMLElement>('.skills--media');
				if (!ink || !media) return;
				(['dark', 'light'] as const).forEach((tone) => ink.classList.toggle(tone, media.classList.contains(tone)));
				inkPairs.push({ ink, media });
			});

			const syncInk = () => {
				for (const { ink, media } of inkPairs) {
					const ir = ink.getBoundingClientRect();
					if (!ir.width) continue;
					const mr = media.getBoundingClientRect();
					ink.style.setProperty('--ink-t', `${(mr.top - ir.top).toFixed(1)}px`);
					ink.style.setProperty('--ink-r', `${(ir.right - mr.right).toFixed(1)}px`);
					ink.style.setProperty('--ink-b', `${(ir.bottom - mr.bottom).toFixed(1)}px`);
					ink.style.setProperty('--ink-l', `${(mr.left - ir.left).toFixed(1)}px`);
				}
			};

			const syncCounter = () => {
				const vr = viewport.getBoundingClientRect();
				const center = vr.left + vr.width / 2;
				let bestIdx = 0;
				let bestDist = Infinity;
				items.forEach((item, idx) => {
					const r = item.getBoundingClientRect();
					const d = Math.abs(r.left + r.width / 2 - center);
					if (d < bestDist) {
						bestDist = d;
						bestIdx = idx;
					}
				});
				skillCurrent = bestIdx + 1;
			};

			const resolveEndDistance = () => (window.matchMedia('(max-width: 768px)').matches ? 2200 : 5000);

			let rafId = 0;
			let active = false;
			let settleUntil = 0;

			const tick = () => {
				syncCounter();
				syncInk();
				if (active || performance.now() < settleUntil) {
					rafId = window.requestAnimationFrame(tick);
				} else {
					rafId = 0;
				}
			};

			const kick = () => {
				if (!rafId) rafId = window.requestAnimationFrame(tick);
			};

			syncInk();
			ScrollTrigger.addEventListener('refresh', syncInk);

			const skillsST = ScrollTrigger.create({
				trigger: skills,
				start: () => (window.matchMedia('(max-width: 768px)').matches ? 'top top' : 'bottom bottom'),
				end: () => `+=${resolveEndDistance()}`,
				invalidateOnRefresh: true,
				onToggle: (self) => {
					active = self.isActive;
					settleUntil = performance.now() + 1500;
					kick();
				},
				onUpdate: (self) => {
					skills.style.setProperty('--skills-progress', self.progress.toFixed(3));
					syncCounter();
					syncInk();
				}
			});
			createdTriggers.push(skillsST);

			// Border reveal observer on skill text lists
			if (typeof IntersectionObserver !== 'undefined') {
				const textLists = skills.querySelectorAll<HTMLElement>('.skills--text');
				const listObs = new IntersectionObserver(
					(entries) => {
						entries.forEach((entry) => entry.target.classList.toggle('is-in', entry.isIntersecting));
					},
					{ rootMargin: '0px -15% 0px 0px' }
				);
				textLists.forEach((list) => {
					list.setAttribute('data-border-reveal', '');
					listObs.observe(list);
				});
				cleanups.push(() => listObs.disconnect());
			}

			cleanups.push(() => {
				window.cancelAnimationFrame(rafId);
				ScrollTrigger.removeEventListener('refresh', syncInk);
			});
		}

		// 4. Hide fixed availability ribbon when footer enters viewport
		const footerEl = document.querySelector('.pi-footer');
		if (footerEl && typeof IntersectionObserver !== 'undefined') {
			const footerObs = new IntersectionObserver(
				([entry]) => {
					ribbonAway = entry.isIntersecting;
				},
				{ rootMargin: '0px 0px -35% 0px' }
			);
			footerObs.observe(footerEl);
			cleanups.push(() => footerObs.disconnect());
		}

		const onLoadRefresh = () => ScrollTrigger.refresh();
		window.addEventListener('load', onLoadRefresh, { once: true });
		document.fonts?.ready.then(() => {
			if (!disposed) ScrollTrigger.refresh();
		});

		piMotion.refresh();

		return () => {
			disposed = true;
			window.removeEventListener('load', onLoadRefresh);
			unlockScroll();
			cleanups.forEach((fn) => fn());
			createdTimelines.forEach((tl) => tl.kill());
			createdTriggers.forEach((st) => st.kill());
			piMotion.destroy();
			shell.setHeaderPinned(true);
		};
	});
</script>

<svelte:head>
	<title>{profile?.name ?? 'Yousof Davamkar'} — {profile?.role ?? 'Fullstack web developer'}</title>
	<meta
		name="description"
		content={profile?.bio ?? 'Portfolio of Yousof Davamkar — fullstack web development and UI/UX design.'}
	/>
</svelte:head>

<h1 class="visually-hidden">
	{profile?.name ?? 'Yousof Davamkar'} — {profile?.role ?? 'Fullstack web developer'}
</h1>

<!-- HERO -->
<section
	bind:this={heroEl}
	id="hero"
	class="pi-hero"
	style:--hero-desktop-main-size={desktopMainSize}
	style:--hero-desktop-sub-size={desktopSubSize}
	style:--hero-mobile-main-size={mobileMainSize}
	style:--hero-mobile-sub-size={mobileSubSize}
>
	<div class="container--full">
		<div class="pi-hero--media">
			<HeroCanvas />
		</div>

		<svg class="pi-hero--panel" aria-hidden="true">
			<defs>
				<mask id="pi-hero-mask">
					<rect width="100%" height="100%" />
					<g class="pi-mask-group pi-mask-group--main">
						<text class="pi-mask-text" text-anchor="middle" dominant-baseline="central">
							{nameParts.first.toLowerCase()}
						</text>
					</g>
				</mask>
			</defs>
			<rect class="pi-hero--panel-bg" width="100%" height="100%" mask="url(#pi-hero-mask)" />
		</svg>

		<div class="pi-mask-group pi-mask-group--sub ext">
			<h2 class="pi-mask-text">{nameParts.last.toLowerCase()}</h2>
		</div>

		<div class="pi-hero--tagline">
			<span class="pi-hero--tagline-line line1">{taglineLines[0]}</span>
			<span class="pi-hero--tagline-line line2">{taglineLines[1]}</span>
		</div>

		<div
			class="pi-hero--scroll"
			aria-hidden="true"
			data-cursor-label="Scroll"
			data-cursor-icon="arrow-down"
			data-cursor-touch
			data-pointer-fade
			pi-scroll="type: fade; fade: out; target: 'body'; start: top top; end: +=85%; motion-safe: false"
		></div>
	</div>
</section>

<!-- WHAT CAN I DO FOR YOU -->
<section class="what-we-do">
	<div class="container--wide">
		<div pi-animate="type:fade; dur:1.2; delay:0; ease:power1.out; reverse:true;" class="side-left">
			<div pi-scroll={'type:parallax; axis:y; fill:true; mobile: {disable:true}'}>
				<h2 class="pi-light-title">“What can I do for you?”</h2>
			</div>
		</div>
		<div class="side-right">
			<h3
				class="reveal-text pi-title pi-light-title"
				pi-scroll="type: text-reveal; split: chars; opacity: 0.08; start: top 75%; end: bottom 45%"
				pi-flow="curve: s; amount: 0.7em; ref: 500; smooth: 0.25; lag: 2"
			>
				{profile?.bio ||
					'I design and build digital experiences that combine thoughtful UI/UX, modern engineering, and clean architecture.'}
			</h3>

			<div class="what-we-do--meta" pi-animate="type:fade; dur:0.9; delay:0.1; reverse:true;">
				<span class="meta-pill">{profile?.experience ?? '5+'} years experience</span>
				{#if profile?.company}
					<span class="meta-pill">{profile.company}</span>
				{/if}
				{#if profile?.location}
					<span class="meta-pill">{profile.location}</span>
				{/if}
				<span class="meta-pill">
					{profile?.available ? 'Available for select projects' : 'Currently focused on select work'}
				</span>
				{#if portfolio.resumeUrl}
					<a class="pi-link" href={portfolio.resumeUrl} target="_blank" rel="noopener noreferrer" data-cursor-label="PDF">
						Download CV
					</a>
				{:else}
					<a class="pi-link" href="/contact" data-cursor-label="Write">Let's build together</a>
				{/if}
			</div>
		</div>
	</div>
</section>

<!-- SELECTED WORKS (FIRST BATCH) -->
{#if firstBatch.length > 0}
	<section id="projects" class="projects">
		<div class="container--wide">
			{#each firstBatch as project, idx (project._id)}
				<article class="project">
					<div class="project--block project--header">
						<h4
							pi-animate="type:fade; dur:1.2; delay:0; ease:power1.out; reverse:true;"
							class="project--intro pi-light-title"
						>
							<a href="/work">“Selected works”</a>
						</h4>
						<a href={`/work/${project.slug}`} class="project--link">
							<h3 pi-animate="type:split; split:words; stagger:0.06; dist:80; reverse:true;" class="project--category">
								{project.category}
							</h3>
							<h3 pi-animate="type:split; split:words; stagger:0.06; dist:80; reverse:true;" class="project--title">
								{project.title}
							</h3>
						</a>
					</div>

					<a href={`/work/${project.slug}`} class="project--block project--link">
						<figure
							data-cursor-label="View"
							pi-animate="type:slide-up; dur:0.6; delay:0.1; dist:60; ease:power1.out; reverse:true;"
						>
							<img
								pi-scroll="type: parallax; axis: y; fill: true; reverse: true"
								class="p-img"
								src={project.image}
								alt={`${project.title} — ${project.category}`}
								loading="lazy"
							/>
						</figure>
					</a>

					<a href={`/work/${project.slug}`} class="project--block project--link project--wide">
						<figure
							data-cursor-label="View"
							pi-animate="type:slide-up; dur:0.6; delay:0.1; dist:60; ease:power1.out; reverse:true;"
						>
							<div class="project--wide-stage">
								<div class="project--wide-frame">
									<img
										pi-scroll="type: parallax; axis: y; fill: true; reverse: true"
										class="p-img"
										src={project.image}
										alt={`${project.title} detail view`}
										loading="lazy"
									/>
								</div>
								<div class="project--wide-caption">
									<span>{project.summary}</span>
									<i class="icon icon--link" aria-hidden="true"></i>
								</div>
							</div>
						</figure>
					</a>

					<a href={`/work/${project.slug}`} class="project--block project--link project--narrow">
						<figure
							data-cursor-label="View"
							pi-animate="type:slide-up; dur:0.6; delay:0.1; dist:60; ease:power1.out; reverse:true;"
						>
							<div class="project--narrow-card">
								<span class="project--narrow-num">{String(idx + 1).padStart(2, '0')}</span>
								<div class="project--narrow-meta">
									<span class="project--narrow-label">{project.category}</span>
									{#if project.stack.length > 0}
										<div class="project--narrow-tags">
											{#each project.stack.slice(0, 4) as tech}
												<span>{tech}</span>
											{/each}
										</div>
									{:else}
										<div class="project--narrow-tags">
											<span>Case Study</span>
										</div>
									{/if}
								</div>
							</div>
						</figure>
					</a>
				</article>
			{/each}
		</div>
	</section>
{/if}

<!-- PINNED QUESTIONS SEQUENCE -->
<section id="questions" class="questions">
	<div class="container--wide">
		<div id="questions-cont" pi-pin={'end: +=3400; mobile:{end:+=2050;}'}>
			<div class="questions--title-container">
				<h2
					class="questions--title pi-title pi-light-title"
					pi-animate={"type:split; split:words; target:'#questions-cont'; start:-30% top; end:top+=3000 top; delay:0; reverse:true; mobile:{end:top+=1800 top;}"}
				>
					Every project starts with a different question
				</h2>
				<h2
					class="questions--title pi-title pi-light-title"
					pi-animate={"type:split; split:words; target:'#questions-cont'; start:top+=2950 top; end:top+=3600 top; delay:0; reverse:true; mobile:{start:top+=1750 top; end:top+=2170 top;}"}
				>
					What is your question?
				</h2>
			</div>

			<div
				class="questions--question-container"
				pi-animate={"type:fade; dur:1.4; delay:0; target:'#questions-cont'; start:top top; end:+=3600; reverse:true; mobile:{end:+=2170;}"}
				pi-stack={'end:+=4000; dist:60; transition:0.6; scrub:0.3; mobile:{end:+=2400; dist:60; transition:0.55; scrub:0.3;}'}
			>
				{#each questions as q}
					<h3 class="questions--question pi-small-title">{q}</h3>
				{/each}
				<h3 class="questions--question pi-small-title" data-pointer-fade>
					{#if profile?.email}
						<span class="questions--btn">
							<a class="pi-link" href={`mailto:${profile.email}`} data-cursor-label="Send an email">{profile.email}</a>
						</span>
						<span class="questions--btn">
							or write via <a class="pi-link" href="/contact" data-cursor-label="Contact">contact form</a>
						</span>
					{:else}
						<span class="questions--btn">
							<a class="pi-link" href="/contact" data-cursor-label="Send a message">start a conversation</a>
						</span>
						{#if profile?.linkedin}
							<span class="questions--btn">
								connect on
								<a class="pi-link" href={profile.linkedin} target="_blank" rel="noopener noreferrer" data-cursor-label="LinkedIn">
									linkedin
								</a>
							</span>
						{:else if profile?.github}
							<span class="questions--btn">
								explore code on
								<a class="pi-link" href={profile.github} target="_blank" rel="noopener noreferrer" data-cursor-label="Visit">
									github
								</a>
							</span>
						{/if}
					{/if}
				</h3>
			</div>
		</div>
	</div>
</section>

<!-- SELECTED WORKS (SECOND BATCH WHEN 3+ PROJECTS EXIST) -->
{#if secondBatch.length > 0}
	<section class="projects">
		<div class="container--wide">
			{#each secondBatch as project, idx (project._id)}
				<article class="project">
					<div class="project--block project--header">
						<h4
							pi-animate="type:fade; dur:1.2; delay:0; ease:power1.out; reverse:true;"
							class="project--intro pi-light-title"
						>
							<a href="/work">“Selected works”</a>
						</h4>
						<a href={`/work/${project.slug}`} class="project--link">
							<h3 pi-animate="type:split; split:words; stagger:0.06; dist:80; reverse:true;" class="project--category">
								{project.category}
							</h3>
							<h3 pi-animate="type:split; split:words; stagger:0.06; dist:80; reverse:true;" class="project--title">
								{project.title}
							</h3>
						</a>
					</div>

					<a href={`/work/${project.slug}`} class="project--block project--link">
						<figure
							data-cursor-label="View"
							pi-animate="type:slide-up; dur:0.6; delay:0.1; dist:60; ease:power1.out; reverse:true;"
						>
							<img
								pi-scroll="type: parallax; axis: y; fill: true; reverse: true"
								class="p-img"
								src={project.image}
								alt={`${project.title} — ${project.category}`}
								loading="lazy"
							/>
						</figure>
					</a>

					<a href={`/work/${project.slug}`} class="project--block project--link project--wide">
						<figure
							data-cursor-label="View"
							pi-animate="type:slide-up; dur:0.6; delay:0.1; dist:60; ease:power1.out; reverse:true;"
						>
							<div class="project--wide-stage">
								<div class="project--wide-frame">
									<img
										pi-scroll="type: parallax; axis: y; fill: true; reverse: true"
										class="p-img"
										src={project.image}
										alt={`${project.title} detail view`}
										loading="lazy"
									/>
								</div>
								<div class="project--wide-caption">
									<span>{project.summary}</span>
									<i class="icon icon--link" aria-hidden="true"></i>
								</div>
							</div>
						</figure>
					</a>

					<a href={`/work/${project.slug}`} class="project--block project--link project--narrow">
						<figure
							data-cursor-label="View"
							pi-animate="type:slide-up; dur:0.6; delay:0.1; dist:60; ease:power1.out; reverse:true;"
						>
							<div class="project--narrow-card">
								<span class="project--narrow-num">{String(idx + 3).padStart(2, '0')}</span>
								<div class="project--narrow-meta">
									<span class="project--narrow-label">{project.category}</span>
									{#if project.stack.length > 0}
										<div class="project--narrow-tags">
											{#each project.stack.slice(0, 4) as tech}
												<span>{tech}</span>
											{/each}
										</div>
									{:else}
										<div class="project--narrow-tags">
											<span>Case Study</span>
										</div>
									{/if}
								</div>
							</div>
						</figure>
					</a>
				</article>
			{/each}
		</div>
	</section>
{/if}

<!-- PINNED HORIZONTAL SKILLS TRACK -->
<section
	bind:this={skillsEl}
	id="skills"
	class="skills"
	pi-pin={'start:bottom bottom; end:+=5000; mobile:{start:top top; end:+=2200}'}
>
	<div class="container--full">
		<h3
			class="skills--title pi-title pi-medium-title pi-light-title"
			pi-animate={"type:split; split:lines; target:'#skills'; start:-60% top; delay:0; end:+=5200; mobile:{end:+=2500}; reverse:true;"}
		>
			My skills
		</h3>

		<div
			class="skills--viewport"
			pi-animate="type:fade; target:'#skills'; dur:0.8; start:-40% top; end:+=10000; delay:0; reverse:true;"
		>
			<div
				class="skills--track"
				pi-scroll={"type:parallax; axis:x; fill:true; target:'.skills'; start:bottom bottom; end:+=5000; motion-safe:false; mobile:{start:top top; end:+=2200}"}
			>
				{#each skillCards as card, idx (card.id)}
					<article class="skills--item" class:first={idx === 0}>
						<div class="skills--head">
							<p class="skills--label">{card.label}</p>
							<h3 class="skills--name pi-small-title pi-light-title">{card.name}</h3>
						</div>
						<div class="skills--head skills--head-ink" aria-hidden="true">
							<p class="skills--label">{card.label}</p>
							<h3 class="skills--name pi-small-title pi-light-title">{card.name}</h3>
						</div>

						<div
							class="skills--body"
							pi-scroll="type: parallax; axis: x; speed: 300; horizontal:true; motion-safe:true; reverse: true;"
						>
							<div class={`skills--media ${card.tone}`}>
								<SkillBackdrop variant={card.variant} />
							</div>

							<ul
								class="skills--text"
								pi-scroll={"type:split; split:words; stagger:0.06; dist:80; horizontal:'.skills--track'; start:left 98%; end:left 72%; motion-safe:true; mobile:{start:left 100%; end:left 52%;}"}
							>
								{#each card.items as line}
									<li>{line}</li>
								{/each}
							</ul>
						</div>
					</article>
				{/each}
			</div>
		</div>

		<div class="skills--bar">
			<div class="skills--line" aria-hidden="true"></div>
			<div class="skills--actions">
				<p class="skills--counter" aria-hidden="true">
					[<span class="skills--current">{skillCurrent}</span>/<span class="skills--total">{skillCards.length}</span>]
				</p>
				<a class="skills--link" href="/about">
					About me<i class="icon icon--link" aria-hidden="true"></i>
				</a>
			</div>
		</div>
	</div>
</section>

<!-- FIXED RIGHT AVAILABILITY RIBBON -->
<a
	class="pi-status-ribbon"
	class:is-away={ribbonAway}
	href="/contact"
	aria-label={profile?.available ? 'Available for work — Contact' : 'Get in touch'}
>
	<span class="pi-status-ribbon__dot" class:is-available={Boolean(profile?.available)} aria-hidden="true"></span>
	<span>{profile?.available ? 'Available' : 'Inquire'}</span>
</a>

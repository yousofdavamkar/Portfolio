<script lang="ts">
	import { getContext, onMount } from 'svelte';
	import {
		PORTFOLIO,
		PI_SHELL,
		type PortfolioContext,
		type PiShellContext
	} from '#lib/state/portfolio.svelte.js';
	import { aboutSections } from '#lib/about.js';
	import { piMotion } from '#lib/pi/motion.js';
	import { stopLenis, startLenis, scrollToTop } from '#lib/pi/lenis.js';
	import { waitPreloader } from '#lib/pi/preloader.js';
	import { splitName, buildSkillBars, buildStats, splitLanguageEntry } from '#lib/pi/profile.js';

	const portfolio = getContext<PortfolioContext>(PORTFOLIO);
	const shell = getContext<PiShellContext>(PI_SHELL);

	const profile = $derived(portfolio.content.profile);
	const projects = $derived(portfolio.content.projects);
	const nameParts = $derived(splitName(profile?.name));
	const skills = $derived(
		profile?.skills?.length ? profile.skills : ['TypeScript', 'SvelteKit', 'React', 'UI/UX Design', 'Convex']
	);
	const skillBars = $derived(buildSkillBars(profile));
	const stats = $derived(buildStats(profile, projects));
	const allTools = $derived(Array.from(new Set([...skills, ...projects.flatMap((p) => p.stack)])));
	const workExperience = $derived(profile?.workExperience ?? []);
	const education = $derived(profile?.education ?? []);
	const activities = $derived(profile?.activities ?? []);
	const softSkills = $derived(profile?.softSkills ?? []);
	const languages = $derived(profile?.languages ?? []);
	const extraSocials = $derived.by(() => {
		const known = new Set([profile?.github, profile?.linkedin, profile?.website].filter(Boolean));
		return (profile?.socialLinks ?? []).filter((item) => item.url && !known.has(item.url));
	});

	let asideOpen = $state(false);
	let isDesktopAside = $state(false);
	let asideEl = $state<HTMLElement>();
	let toggleBtn = $state<HTMLButtonElement>();
	let closeBtn = $state<HTMLButtonElement>();

	function badgeAbbr(label: string): string {
		const cleaned = label.replace(/[^a-zA-Z0-9\s/+-]/g, '').trim();
		const parts = cleaned.split(/[\s/]+/).filter(Boolean);
		if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
		return cleaned.slice(0, 2).toUpperCase() || 'UI';
	}

	function setAside(open: boolean) {
		if (open === asideOpen) return;
		asideOpen = open;
		document.body.classList.toggle('has-aside-open', open);
		if (open) {
			stopLenis();
			requestAnimationFrame(() => closeBtn?.focus());
		} else {
			startLenis();
			toggleBtn?.focus();
		}
	}

	onMount(() => {
		scrollToTop(true);
		shell.setHeaderPinned(true);

		const mq = window.matchMedia('(min-width: 1200px)');
		const syncMq = () => {
			isDesktopAside = mq.matches;
			if (mq.matches && asideOpen) setAside(false);
		};
		syncMq();
		mq.addEventListener('change', syncMq);

		const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
		const onKeyDown = (e: KeyboardEvent) => {
			if (!asideOpen) return;
			if (e.key === 'Escape') {
				e.preventDefault();
				setAside(false);
				return;
			}
			if (e.key === 'Tab' && asideEl) {
				const list = Array.from(asideEl.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
					(el) => el.offsetParent !== null
				);
				if (!list.length) return;
				const first = list[0];
				const last = list[list.length - 1];
				if (e.shiftKey && document.activeElement === first) {
					e.preventDefault();
					last.focus();
				} else if (!e.shiftKey && document.activeElement === last) {
					e.preventDefault();
					first.focus();
				} else if (!asideEl.contains(document.activeElement)) {
					e.preventDefault();
					first.focus();
				}
			}
		};

		const onPointerDown = (e: PointerEvent) => {
			if (!asideOpen || !(e.target instanceof Node)) return;
			if (asideEl?.contains(e.target) || toggleBtn?.contains(e.target)) return;
			setAside(false);
		};

		document.addEventListener('keydown', onKeyDown);
		document.addEventListener('pointerdown', onPointerDown);

		let disposed = false;
		waitPreloader().then(() => {
			if (disposed) return;
			startLenis();
			piMotion.init(shell.root ?? document.body);
			piMotion.refresh();
		});

		return () => {
			disposed = true;
			mq.removeEventListener('change', syncMq);
			document.removeEventListener('keydown', onKeyDown);
			document.removeEventListener('pointerdown', onPointerDown);
			document.body.classList.remove('has-aside-open');
			piMotion.destroy();
		};
	});
</script>

<svelte:head>
	<title>About me — {profile?.name ?? 'Yousof Davamkar'}</title>
	<meta
		name="description"
		content={profile?.bio ?? 'Profile, engineering experience, and full-stack skills of Yousof Davamkar.'}
	/>
</svelte:head>

<section class="about-hero">
	<div class="container--wide">
		<h1 class="visually-hidden">
			{profile?.name ?? 'Yousof Davamkar'} — {profile?.role ?? 'Full-Stack Web Developer'}
		</h1>
		<div class="about-intro">
			<h2 class="pi-big-title pi-light-title">About me</h2>

			<nav class="about-topics-nav" aria-label="Explore about topics">
				{#each aboutSections as section (section.slug)}
					<a class="about-topic-pill" href={`/about/${section.slug}`}>
						{section.label}
					</a>
				{/each}
			</nav>
		</div>
	</div>
</section>

<section class="about-body">
	<div class="container--wide body-container">
		<aside
			bind:this={asideEl}
			class="aside"
			class:is-open={asideOpen}
			id="about-aside"
			data-lenis-prevent
			role={isDesktopAside ? undefined : 'dialog'}
			aria-modal={isDesktopAside ? undefined : 'true'}
			aria-label="Profile and contacts"
			pi-animate="type:slide-right; dist:60; dur:0.9; delay:0.2; motion-safe:true;"
		>
			<button
				bind:this={closeBtn}
				type="button"
				class="aside__close"
				aria-label="Close profile and contacts"
				onclick={() => setAside(false)}
			>
				<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
					<path d="M6 6l12 12M18 6L6 18" />
				</svg>
			</button>

			<div class="aside--header">
				<h2 class="name pi-light-title">
					{nameParts.first} <span>{nameParts.last}</span>
				</h2>
				<h3 class="job">
					{profile?.role ?? 'Full-Stack Web Developer'}
					{#if profile?.company || profile?.location}
						<span style="display: block; font-size: 0.78em; opacity: 0.7; margin-top: 0.35rem;">
							{[profile?.company, profile?.location].filter(Boolean).join(' · ')}
						</span>
					{/if}
				</h3>

				<figure>
					<img
						src={profile?.portrait || '/images/portrait.png'}
						alt={profile?.name ?? 'Yousof Davamkar'}
						width="850"
						height="585"
						decoding="async"
					/>
				</figure>

				<div class="intro">
					<p>{profile?.bio ?? 'I design and build thoughtful digital products and interfaces.'}</p>
					{#if profile?.journey}
						<p class="whitespace-pre-line">{profile.journey}</p>
					{/if}
				</div>

				<div class="aside--status">
					<span class="aside--status-dot" class:is-available={Boolean(profile?.available)} aria-hidden="true"></span>
					<span>{profile?.available ? 'Open to opportunities' : 'Focused on select work'}</span>
				</div>
			</div>

			<div class="aside--block">
				<h3>Contacts</h3>
				<ul>
					<li>
						<a class="icon icon--send" href="/contact">
							<span>Send a message</span>
						</a>
					</li>
					{#if profile?.email}
						<li>
							<a class="icon icon--email" href={`mailto:${profile.email}`}>
								<span>{profile.email}</span>
							</a>
						</li>
					{/if}
					{#if profile?.website}
						<li>
							<a class="icon icon--send" href={profile.website} target="_blank" rel="noopener noreferrer">
								<span>{profile.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
							</a>
						</li>
					{/if}
					{#if portfolio.resumeUrl}
						<li>
							<a class="icon icon--download" href={portfolio.resumeUrl} target="_blank" rel="noopener noreferrer">
								<span>Download CV (PDF)</span>
							</a>
						</li>
					{/if}
					{#each extraSocials as social (social.url)}
						<li>
							<a class="icon icon--send" href={social.url} target="_blank" rel="noopener noreferrer">
								<span>{social.label}</span>
							</a>
						</li>
					{/each}
				</ul>
			</div>

			{#if profile?.github || profile?.linkedin}
				<div class="aside--block">
					<h3>Follow me</h3>
					<div class="socials">
						{#if profile?.github}
							<a
								class="icon icon--github"
								href={profile.github}
								target="_blank"
								rel="noopener noreferrer"
								aria-label="GitHub"
							></a>
						{/if}
						{#if profile?.linkedin}
							<a
								class="icon icon--linkedin"
								href={profile.linkedin}
								target="_blank"
								rel="noopener noreferrer"
								aria-label="LinkedIn"
							></a>
						{/if}
					</div>
				</div>
			{/if}
		</aside>

		<button
			bind:this={toggleBtn}
			type="button"
			class="aside-toggle"
			aria-controls="about-aside"
			aria-expanded={asideOpen}
			aria-haspopup="dialog"
			aria-label="Open profile and contacts"
			onclick={() => setAside(true)}
		>
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
				<circle cx="12" cy="8" r="4" />
				<path d="M4 20c1.8-4 14.2-4 16 0" />
			</svg>
		</button>

		<div class="content">
			<div class="bento">
				<div
					class="quote tile tile--dark"
					pi-animate={'disable: true; type: slide-up; dist: 40; dur: 0.9; motion-safe: true; reverse:true; mobile: { disable: false; dist:20; reverse:false; }'}
				>
					<figure class="quote">
						<blockquote>
							<p>
								{profile?.quote ||
									profile?.journey ||
									'Custom web interfaces and full-stack systems crafted for clarity, speed, and lasting impact'}
							</p>
						</blockquote>
						<figcaption>{profile?.name ?? 'Yousof Davamkar'}</figcaption>
					</figure>

					<section class="process-wrap" aria-labelledby="process-title">
						<header class="tile--header">
							<h2 id="process-title" class="pi-title pi-light-title">How I work</h2>
						</header>
						<ol class="process">
							<li>
								<h3>Listening</h3>
								<p>I start by understanding goals, audience, and real constraints before touching a layout.</p>
							</li>
							<li>
								<h3>Design</h3>
								<p>Structure, visual hierarchy, and interactive systems aligned early so every screen feels intentional.</p>
							</li>
							<li>
								<h3>Development</h3>
								<p>Clean, typed, accessible code built on modern full-stack tooling and real-time data.</p>
							</li>
							<li>
								<h3>Delivery &amp; Mentoring</h3>
								<p>Thorough verification across devices, performance tuning, documentation, and team enablement.</p>
							</li>
						</ol>
					</section>
				</div>

				<ul
					class="tile tile--stats"
					aria-label="In numbers"
					pi-animate={"disable: true; type: slide-up; dist: 40; dur: 0.9; motion-safe: true; reverse:true; target:'.quote'; mobile: { disable: false; dist:20; reverse:false; }"}
				>
					{#each stats as stat (stat.label)}
						<li>
							<strong>{stat.value}</strong>
							<span>{stat.label}</span>
						</li>
					{/each}
				</ul>

				<article
					class="tile tile--card tile--group tile--g4"
					pi-animate={'type: slide-left; dist: 50; dur: 0.9; delay: 0.1; motion-safe: true; reverse:true; mobile: { dist: 20 }'}
				>
					<h3>Consulting</h3>
					<ul class="bullets">
						<li>Product &amp; architecture analysis</li>
						<li>UI/UX design system direction</li>
						<li>Stack selection &amp; AI integration</li>
						<li>Developer training &amp; team mentoring</li>
						<li>Restyling &amp; modernizing existing apps</li>
					</ul>
				</article>

				{#if workExperience.length > 0}
					<section
						id="experience"
						class="tile tile--card tile--full"
						aria-labelledby="exp-title"
						pi-animate={'type: slide-up; dist: 45; dur: 0.9; motion-safe: true; reverse: true; mobile: { dist: 20 }'}
					>
						<header class="tile--header">
							<h2 id="exp-title" class="pi-light-title">Work experience</h2>
							<a class="pi-link" href="/about/experience">Full timeline</a>
						</header>

						<ul class="exp-list">
							{#each workExperience as item (item.role + item.company)}
								<li class="exp-item">
									<div>
										<span class="exp-period">{item.period}</span>
										{#if item.location}<span class="exp-location">{item.location}</span>{/if}
									</div>
									<div>
										<h3 class="exp-role">{item.role}</h3>
										<span class="exp-company">{item.company}</span>
										<p class="exp-summary">{item.summary}</p>
									</div>
								</li>
							{/each}
						</ul>
					</section>
				{/if}

				<section class="do" aria-labelledby="do-title">
					<header class="tile tile--head" pi-animate={'type: slide-right; dist: 40; dur: 0.9; motion-safe: true; mobile: { dist: 20 }'}>
						<h2 id="do-title" class="pi-light-title">What I can do</h2>
						<div class="do-works">
							<a href="/work">Works<i class="icon icon--link" aria-hidden="true"></i></a>
						</div>
					</header>

					<article
						class="tile tile--card tile--group tile--g1"
						pi-animate={'type: slide-right; dist: 50; dur: 0.9; motion-safe: true; reverse: true; mobile: { dist: 20 }'}
					>
						<h3>Hard skills &amp; front-end</h3>
						<ul class="bullets">
							<li>From concept and UI mockup to production-ready full-stack software</li>
							<li>Semantic HTML, CSS systems, TypeScript, SvelteKit, React, and modern JavaScript</li>
							<li>Scroll choreography, smooth motion, and responsive accessibility</li>
							<li>Speed, SEO, structured data, and Core Web Vitals optimization</li>
						</ul>

						<ul class="skill-bars">
							{#each skillBars as bar (bar.name)}
								<li style={`--level:${bar.level}%`}>
									<span>{bar.name}</span>
									<span class="skill-bars--value">{bar.level}%</span>
									<span class="skill-bars--track" aria-hidden="true"></span>
								</li>
							{/each}
						</ul>

						<ul class="tool-list">
							{#each allTools as tool (tool)}
								<li>
									<span class="logo--text" aria-hidden="true">{badgeAbbr(tool)}</span>
									<span>{tool}</span>
								</li>
							{/each}
						</ul>
					</article>

					<article
						class="tile tile--card tile--group tile--g2"
						pi-animate={'type: slide-left; dist: 50; dur: 0.9; delay: 0.1; motion-safe: true; reverse: true; mobile: { dist: 20 }'}
					>
						<h3>Back-end &amp; platforms</h3>
						<ul class="bullets">
							<li>Node.js, Convex real-time databases, PHP, and Laravel web backends</li>
							<li>Authenticated studio dashboards, media storage, and typed APIs</li>
							<li>Python tooling, scientific simulation (SimPy), and network analysis</li>
							<li>Desktop tooling &amp; developer systems built with TypeScript and Electron</li>
						</ul>
					</article>

					<article
						class="tile tile--card tile--group tile--g3"
						pi-animate={'type: slide-up; dist: 50; dur: 0.9; delay: 0.15; motion-safe: true; reverse: true; mobile: { dist: 20 }'}
					>
						<h3>UI/UX &amp; teaching</h3>
						<ul class="bullets">
							<li>Editorial visual hierarchy and reusable component systems</li>
							<li>Prototyping, interaction design, and responsive layout polish</li>
							<li>Curriculum design, live coding workshops, and technical mentoring</li>
							<li>Accessible interfaces tested across keyboard and touch devices</li>
						</ul>
					</article>
				</section>

				<section class="method-wrap" aria-labelledby="values-title">
					<div
						class="values-left tile tile--values"
						pi-animate={"type: slide-up; dist: 50; dur: 0.9; motion-safe: true; reverse: true; target:'.values-left'; mobile: { dist: 20; reverse: false; }"}
					>
						<header class="tile--header">
							<h2 id="values-title" class="pi-light-title">Method</h2>
						</header>
						<ul class="values">
							<li>
								<h3>Accessibility</h3>
								<p>Interfaces built to WCAG standards: full keyboard navigation, strong contrast, and semantic structure.</p>
							</li>
							<li>
								<h3>Performance</h3>
								<p>Lean assets, deferred secondary bundles, and purposeful animation that never sacrifices responsiveness.</p>
							</li>
						</ul>
					</div>

					<div
						class="tile tile--values-tab"
						pi-animate={"type: slide-up; dist: 50; dur: 0.9; motion-safe: true; reverse: true; target:'.values-left'; mobile: { dist: 20; reverse: false; }"}
					>
						<ul class="values">
							<li>
								<h3>SEO &amp; Clarity</h3>
								<p>Semantic markup, structured data, and intuitive interfaces designed for both people and search engines.</p>
							</li>
							<li>
								<h3>Maintainability</h3>
								<p>Modular TypeScript architecture that stays clean, documented, and easy to extend as products evolve.</p>
							</li>
						</ul>
					</div>
				</section>

				{#if education.length > 0 || activities.length > 0}
					<article
						id="education"
						class="tile tile--card tile--group tile--half-left"
						pi-animate={'type: slide-right; dist: 45; dur: 0.9; motion-safe: true; reverse: true; mobile: { dist: 20 }'}
					>
						<header class="tile--header">
							<h2 class="pi-light-title">Education &amp; Training</h2>
							<a class="pi-link" href="/about/education">View</a>
						</header>
						<ul class="bullets">
							{#each education as item}
								<li>{item}</li>
							{/each}
						</ul>
					</article>

					<article
						id="activities"
						class="tile tile--card tile--group tile--half-right"
						pi-animate={'type: slide-left; dist: 45; dur: 0.9; delay: 0.08; motion-safe: true; reverse: true; mobile: { dist: 20 }'}
					>
						<header class="tile--header">
							<h2 class="pi-light-title">My activities</h2>
							<a class="pi-link" href="/about/activities">View</a>
						</header>
						<ul class="bullets">
							{#each activities as item}
								<li>{item}</li>
							{/each}
						</ul>
					</article>
				{/if}

				{#if softSkills.length > 0 || languages.length > 0}
					<article
						id="soft-skills"
						class="tile tile--card tile--group tile--half-left"
						pi-animate={'type: slide-up; dist: 45; dur: 0.9; motion-safe: true; reverse: true; mobile: { dist: 20 }'}
					>
						<header class="tile--header">
							<h2 class="pi-light-title">Soft skills</h2>
							<a class="pi-link" href="/about/soft-skills">View</a>
						</header>
						<ul class="soft-tags">
							{#each softSkills as item}
								<li>{item}</li>
							{/each}
						</ul>
					</article>

					<article
						id="languages"
						class="tile tile--card tile--group tile--half-right"
						pi-animate={'type: slide-up; dist: 45; dur: 0.9; delay: 0.08; motion-safe: true; reverse: true; mobile: { dist: 20 }'}
					>
						<header class="tile--header">
							<h2 class="pi-light-title">Spoken languages</h2>
							<a class="pi-link" href="/about/languages">View</a>
						</header>
						<ul class="lang-list">
							{#each languages as item}
								{@const parsed = splitLanguageEntry(item)}
								<li>
									<span>{parsed.name}</span>
									<span>{parsed.level}</span>
								</li>
							{/each}
						</ul>
					</article>
				{/if}

				<section
					class="ai-wrap tile tile--card"
					aria-labelledby="ai-title"
					pi-animate={'type: slide-up; dist: 50; dur: 0.9; motion-safe: true; reverse: true; mobile: { dist: 20 }'}
				>
					<header class="tile--header">
						<h2 id="ai-title" class="pi-light-title">AI and automation</h2>
					</header>
					<ul class="ai-list">
						<li>
							<h3>AI Integration</h3>
							<p>Integrating modern AI models into web products and applications to build genuinely useful capabilities.</p>
						</li>
						<li>
							<h3>AI Agents &amp; Tooling</h3>
							<p>Designing structured agents and developer tools that connect models with live APIs, data, and software systems.</p>
						</li>
						<li>
							<h3>Workflow Automation</h3>
							<p>
								Streamlining engineering and product workflows with AI-assisted automation.
								<a class="pi-link" href="/contact">Let's talk</a>.
							</p>
						</li>
					</ul>
				</section>
			</div>
		</div>
	</div>
</section>

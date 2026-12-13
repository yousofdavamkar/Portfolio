<script lang="ts">
	import { getContext, tick } from 'svelte';
	import {
		PORTFOLIO,
		PI_SHELL,
		type PortfolioContext,
		type PiShellContext
	} from '#lib/state/portfolio.svelte.js';
	import { aboutSections } from '#lib/about.js';
	import { piMotion } from '#lib/pi/motion.js';
	import { startLenis, scrollToTop } from '#lib/pi/lenis.js';
	import { waitPreloader } from '#lib/pi/preloader.js';
	import { buildSkillBars, splitLanguageEntry } from '#lib/pi/profile.js';

	let { data } = $props();

	const portfolio = getContext<PortfolioContext>(PORTFOLIO);
	const shell = getContext<PiShellContext>(PI_SHELL);

	const profile = $derived(portfolio.content.profile);
	const section = $derived(data.section);
	const skillBars = $derived(buildSkillBars(profile));
	const journeyParagraphs = $derived(
		(profile?.journey || '')
			.split(/\n{2,}/)
			.map((p) => p.trim())
			.filter(Boolean)
	);

	// Depend on the slug string only, so a data refresh with the same section does not reset the page.
	const sectionSlug = $derived(section.slug);

	$effect(() => {
		void sectionSlug;
		let cancelled = false;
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
			piMotion.destroy();
		};
	});
</script>

<svelte:head>
	<title>{section.title} — {profile?.name ?? 'Yousof Davamkar'}</title>
	<meta name="description" content={profile?.bio ?? `${section.title} — ${profile?.name ?? 'Yousof Davamkar'}`} />
</svelte:head>

<section class="about-topic-detail">
	<div class="container">
		<div class="about-topic-detail__head">
			<a class="about-topic-detail__back" href="/about">← Back to About me</a>
			<h1 class="pi-big-title pi-light-title">{section.title}</h1>

			<nav class="about-topics-nav" aria-label="About sections" style="justify-content: flex-start; margin-top: 0.5rem;">
				{#each aboutSections as item (item.slug)}
					<a
						class="about-topic-pill"
						class:is-active={item.slug === section.slug}
						href={`/about/${item.slug}`}
						aria-current={item.slug === section.slug ? 'page' : undefined}
					>
						{item.label}
					</a>
				{/each}
			</nav>
		</div>

		<div class="about-topic-detail__panel" pi-animate="type: slide-up; dist: 35; dur: 0.75; motion-safe: true;">
			{#if section.slug === 'journey'}
				<div class="about-topic-detail__prose">
					{#each journeyParagraphs as para}
						<p>{para}</p>
					{/each}
				</div>
			{:else if section.slug === 'experience'}
				{#if profile?.workExperience?.length}
					<ul class="exp-list">
						{#each profile.workExperience as item}
							<li class="exp-item">
								<div>
									<span class="exp-period">{item.period}</span>
									{#if item.location}<span class="exp-location">{item.location}</span>{/if}
								</div>
								<div>
									<h2 class="exp-role">{item.role}</h2>
									<span class="exp-company">{item.company}</span>
									<p class="exp-summary">{item.summary}</p>
								</div>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="about-topic-detail__prose">{profile?.experience ?? '5+'} years building full-stack web experiences.</p>
				{/if}
			{:else if section.slug === 'activities'}
				<ul class="about-topic-detail__list">
					{#each profile?.activities ?? [] as item}
						<li>{item}</li>
					{:else}
						<li>Building web products, mentoring developers, and exploring AI engineering workflows.</li>
					{/each}
				</ul>
			{:else if section.slug === 'soft-skills'}
				<ul class="soft-tags">
					{#each profile?.softSkills ?? [] as item}
						<li>{item}</li>
					{:else}
						<li>Technical Leadership</li>
						<li>Clear Communication</li>
						<li>Mentoring &amp; Teaching</li>
					{/each}
				</ul>
			{:else if section.slug === 'hard-skills'}
				<div class="about-body" style="margin-bottom: 0;">
					<div class="content">
						<div class="tile--g1">
							<ul class="skill-bars" style="margin-top: 0;">
								{#each skillBars as bar (bar.name)}
									<li style={`--level:${bar.level}%`}>
										<span>{bar.name}</span>
										<span class="skill-bars--value">{bar.level}%</span>
										<span class="skill-bars--track" aria-hidden="true"></span>
									</li>
								{/each}
							</ul>
							<ul class="soft-tags" style="margin-top: 2rem;">
								{#each profile?.skills ?? [] as skill (skill)}
									<li>{skill}</li>
								{/each}
							</ul>
						</div>
					</div>
				</div>
			{:else if section.slug === 'education'}
				<ul class="about-topic-detail__list">
					{#each profile?.education ?? [] as item}
						<li>{item}</li>
					{:else}
						<li>B.Sc. in Computer Engineering</li>
					{/each}
				</ul>
			{:else if section.slug === 'languages'}
				<ul class="lang-list">
					{#each profile?.languages ?? [] as item}
						{@const parsed = splitLanguageEntry(item)}
						<li>
							<span>{parsed.name}</span>
							<span>{parsed.level}</span>
						</li>
					{:else}
						<li><span>English</span><span>Fluent</span></li>
					{/each}
				</ul>
			{/if}
		</div>

		<div class="about-topic-detail__footer">
			{#if data.prev}
				<a class="pi-link" href={`/about/${data.prev.slug}`}>← {data.prev.label}</a>
			{:else}
				<a class="pi-link" href="/about">← Full profile</a>
			{/if}

			{#if data.next}
				<a class="pi-link" href={`/about/${data.next.slug}`}>{data.next.label} →</a>
			{:else}
				<a class="pi-link" href="/work">Explore Works →</a>
			{/if}
		</div>
	</div>
</section>

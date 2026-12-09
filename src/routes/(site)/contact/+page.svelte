<script lang="ts">
	import { getContext, onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import {
		PORTFOLIO,
		PI_SHELL,
		type PortfolioContext,
		type PiShellContext
	} from '#lib/state/portfolio.svelte.js';
	import { piMotion } from '#lib/pi/motion.js';
	import { startLenis, scrollToTop } from '#lib/pi/lenis.js';
	import { waitPreloader } from '#lib/pi/preloader.js';

	let { form } = $props();
	let pending = $state(false);
	let dismissedSuccess = $state(false);

	const portfolio = getContext<PortfolioContext>(PORTFOLIO);
	const shell = getContext<PiShellContext>(PI_SHELL);
	const profile = $derived(portfolio.content.profile);
	const showSuccess = $derived(Boolean(form?.success) && !dismissedSuccess);

	$effect(() => {
		if (form?.success) dismissedSuccess = false;
	});

	onMount(() => {
		scrollToTop(true);
		shell.setHeaderPinned(true);

		let disposed = false;
		waitPreloader().then(() => {
			if (disposed) return;
			startLenis();
			piMotion.init(shell.root ?? document.body);
			piMotion.refresh();
		});

		return () => {
			disposed = true;
			piMotion.destroy();
		};
	});
</script>

<svelte:head>
	<title>Contact — {profile?.name ?? 'Yousof Davamkar'}</title>
	<meta
		name="description"
		content={`Have a project in mind? Start a conversation with ${profile?.name ?? 'Yousof Davamkar'}.`}
	/>
</svelte:head>

<section class="contact-hero">
	<div class="container--wide">
		<h1 class="visually-hidden">Contact {profile?.name ?? 'Yousof Davamkar'}</h1>
		<div class="contact-intro">
			<h2 class="pi-big-title pi-light-title">Contact</h2>
		</div>
	</div>
</section>

<section class="contact-body">
	<div class="container--wide">
		<div class="contact-bento">
			<div
				class="contact-card contact-card--inverted"
				pi-animate="type: slide-right; dist: 45; dur: 0.85; motion-safe: true;"
			>
				<span class="contact-card--eyebrow">
					{profile?.available ? 'Available for new projects' : 'Currently focused · Inquiries welcome'}
				</span>
				<h2>Let’s build something great.</h2>
				<p class="contact-lead">
					A new product, an interface challenge, or a quick hello. Share a bit about your goals and I’ll get back to
					you personally.
				</p>

				<div class="contact-channels">
					{#if profile?.email}
						<a class="icon icon--email" href={`mailto:${profile.email}`} data-cursor-label="Email">
							<span>{profile.email}</span>
						</a>
					{/if}
					{#if profile?.github}
						<a
							class="icon icon--github"
							href={profile.github}
							target="_blank"
							rel="noopener noreferrer"
							data-cursor-label="Visit"
						>
							<span>GitHub</span>
						</a>
					{/if}
					{#if profile?.linkedin}
						<a
							class="icon icon--linkedin"
							href={profile.linkedin}
							target="_blank"
							rel="noopener noreferrer"
							data-cursor-label="Visit"
						>
							<span>LinkedIn</span>
						</a>
					{/if}
					{#if portfolio.resumeUrl}
						<a
							class="icon icon--download"
							href={portfolio.resumeUrl}
							target="_blank"
							rel="noopener noreferrer"
							data-cursor-label="PDF"
						>
							<span>Download CV</span>
						</a>
					{/if}
				</div>
			</div>

			<div class="contact-card" pi-animate="type: slide-up; dist: 45; dur: 0.85; delay: 0.1; motion-safe: true;">
				{#if showSuccess}
					<div class="pi-contact-success" role="status">
						<span class="contact-card--eyebrow">Transmission complete</span>
						<h3>Message received.</h3>
						<p class="contact-lead">
							Thank you for reaching out. I’ll reply using the email address you provided.
						</p>
						<button type="button" class="pi-submit" onclick={() => (dismissedSuccess = true)}>
							<span>Send another message</span>
							<i class="icon icon--link" aria-hidden="true"></i>
						</button>
					</div>
				{:else}
					<span class="contact-card--eyebrow">Direct inquiry</span>
					<form
						class="contact-form"
						method="POST"
						use:enhance={() => {
							pending = true;
							return async ({ update }) => {
								await update();
								pending = false;
							};
						}}
					>
						<div class="pi-field">
							<label for="contact-name">Your name</label>
							<input
								id="contact-name"
								name="name"
								type="text"
								autocomplete="name"
								placeholder="How should I call you?"
								required
								maxlength={100}
								value={form?.name ?? ''}
							/>
						</div>

						<div class="pi-field">
							<label for="contact-email">Email address</label>
							<input
								id="contact-email"
								name="email"
								type="email"
								autocomplete="email"
								placeholder="you@example.com"
								required
								maxlength={254}
								value={form?.email ?? ''}
							/>
						</div>

						<div class="pi-field">
							<label for="contact-message">What do you have in mind?</label>
							<textarea
								id="contact-message"
								name="message"
								placeholder="Tell me about your project, timeline, or question…"
								required
								minlength={10}
								maxlength={5000}
								rows={5}
								value={form?.message ?? ''}
							></textarea>
						</div>

						<div class="pi-honeypot" aria-hidden="true">
							<label for="contact-website">Website</label>
							<input id="contact-website" name="website" tabindex="-1" autocomplete="off" />
						</div>

						{#if form?.error}
							<p class="pi-form-error" role="alert">{form.error}</p>
						{/if}

						<button type="submit" class="pi-submit" disabled={pending} data-cursor-label="Send">
							<span>{pending ? 'Sending…' : 'Send message'}</span>
							<i class="icon icon--link" aria-hidden="true"></i>
						</button>

						<p class="pi-form-note">Your details are stored privately and used only to respond to your message.</p>
					</form>
				{/if}
			</div>
		</div>
	</div>
</section>

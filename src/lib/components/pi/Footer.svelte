<script lang="ts">
	import { splitName, type Profile } from '#lib/pi/profile.js';

	let {
		profile,
		resumeUrl
	}: {
		profile: Profile | null;
		resumeUrl: string | null;
	} = $props();

	const nameParts = $derived(splitName(profile?.name));
	const year = new Date().getFullYear();
</script>

<footer class="pi-footer">
	<div class="container--wide footer">
		<div class="footer--top" pi-animate="type:fade; dur:1; delay:0.2; target:'.pi-footer'; reverse:true;">
			<div class="footer--cta" pi-flow="curve: arc; amount: 1.3em; ref: 600; smooth: 0.25; lag: 0.8;">
				<a href="/contact" data-cursor-label="Contact">
					Let's work together<i class="icon icon--link" aria-hidden="true"></i>
				</a>
			</div>

			<div class="footer--socials">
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
				{#if profile?.email}
					<a class="icon icon--email" href={`mailto:${profile.email}`} aria-label={`Email ${profile.name}`}></a>
				{:else}
					<a class="icon icon--email" href="/contact" aria-label="Contact form"></a>
				{/if}
			</div>
		</div>

		<div class="footer--bottom" pi-scroll={'type:parallax; axis:y; speed:300; reverse:true; mobile:{speed:120}'}>
			<p class="footer--title" pi-flow={'curve: arc; amount: 0.3em; ref: 600; smooth: 0.25; lag: 0.8; mobile:{amount: 0.6em}'}>
				<a href="/">
					{nameParts.first.toLowerCase()}<span class="interactive">{nameParts.last.toLowerCase()}</span>
				</a>
			</p>
		</div>

		<div class="footer--copy">
			<p>
				&copy;{year}&nbsp;{profile?.name || 'Yousof Davamkar'}
				<span>{[profile?.company, profile?.location].filter(Boolean).join(' · ') || profile?.role || 'Full-Stack Web Developer'}</span>
			</p>

			<ul class="footer--contacts">
				{#if profile?.email}
					<li class="pi-link">
						<a class="icon icon--email" href={`mailto:${profile.email}`}>
							<span>{profile.email}</span>
						</a>
					</li>
				{/if}
				{#if profile?.linkedin}
					<li class="pi-link">
						<a class="icon icon--linkedin" href={profile.linkedin} target="_blank" rel="noopener noreferrer">
							<span>LinkedIn</span>
						</a>
					</li>
				{/if}
				<li class="pi-link">
					<a class="icon icon--send" href="/contact">
						<span>Contact</span>
					</a>
				</li>
				{#if resumeUrl}
					<li class="pi-link">
						<a class="icon icon--download" href={resumeUrl} target="_blank" rel="noopener noreferrer">
							<span>CV</span>
						</a>
					</li>
				{/if}
			</ul>
		</div>
	</div>
</footer>

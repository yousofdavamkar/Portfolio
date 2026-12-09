<script lang="ts">
	import '@fontsource/urbanist/200.css';
	import '@fontsource/urbanist/700.css';
	import '#lib/styles/playinteractive.css';
	import { page } from '$app/state';
</script>

<svelte:head>
	<title>{page.status} — Portfolio</title>
</svelte:head>

<main class="pi-site pi-error-page">
	<div>
		<p class="error_number">{page.status}</p>
		<h1 class="error-title">{page.status === 404 ? 'page not found.' : 'something went wrong.'}</h1>
		<p class="error-text">
			{page.status === 404
				? 'The page you were looking for does not exist or has been moved.'
				: 'Please try again in a moment.'}
		</p>
		<a class="error-link" href="/">
			Back to home<i class="icon icon--link" aria-hidden="true"></i>
		</a>
	</div>
</main>

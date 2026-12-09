<script lang="ts">
	let { variant }: { variant: 'code' | 'design' | 'architecture' | 'delivery' } = $props();
</script>

<div class={`skill-backdrop skill-backdrop--${variant}`} aria-hidden="true">
	{#if variant === 'code'}
		<svg viewBox="0 0 420 490" preserveAspectRatio="xMidYMid slice">
			<defs>
				<pattern id="pi-grid-light" width="28" height="28" patternUnits="userSpaceOnUse">
					<path d="M 28 0 L 0 0 0 28" fill="none" stroke="rgba(18,18,18,0.11)" stroke-width="1" />
				</pattern>
			</defs>
			<rect width="420" height="490" fill="url(#pi-grid-light)" />
			<circle cx="290" cy="140" r="130" fill="rgba(147,62,158,0.14)" />
			<g fill="none" stroke="rgba(18,18,18,0.28)" stroke-width="1.2">
				<path d="M-20 320 C 90 250, 210 380, 440 280" />
				<path d="M-20 350 C 110 280, 230 410, 440 310" opacity="0.7" />
				<path d="M-20 380 C 130 310, 250 440, 440 340" opacity="0.45" />
			</g>
			<text x="34" y="448" fill="rgba(18,18,18,0.35)" font-family="Space Mono, monospace" font-size="11" letter-spacing="3">
				01 // FRONT-END &amp; CODE
			</text>
		</svg>
	{:else if variant === 'design'}
		<svg viewBox="0 0 420 490" preserveAspectRatio="xMidYMid slice">
			<circle cx="240" cy="220" r="170" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="1" />
			<circle cx="240" cy="220" r="120" fill="none" stroke="rgba(191,132,199,0.38)" stroke-width="1.2" />
			<circle cx="240" cy="220" r="68" fill="rgba(147,62,158,0.22)" stroke="rgba(255,255,255,0.26)" stroke-width="1" />
			<line x1="30" y1="220" x2="390" y2="220" stroke="rgba(255,255,255,0.1)" stroke-dasharray="4 6" />
			<line x1="240" y1="30" x2="240" y2="410" stroke="rgba(255,255,255,0.1)" stroke-dasharray="4 6" />
			<text x="34" y="448" fill="rgba(255,255,255,0.45)" font-family="Space Mono, monospace" font-size="11" letter-spacing="3">
				02 // DESIGN SYSTEMS
			</text>
		</svg>
	{:else if variant === 'architecture'}
		<svg viewBox="0 0 420 490" preserveAspectRatio="xMidYMid slice">
			<g fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="1">
				{#each [80, 140, 200, 260, 320, 380] as y}
					<polygon points={`210,${y - 45} 340,${y} 210,${y + 45} 80,${y}`} />
				{/each}
			</g>
			<circle cx="210" cy="200" r="6" fill="#bf84c7" />
			<circle cx="340" cy="260" r="4" fill="#ffffff" opacity="0.65" />
			<circle cx="80" cy="140" r="4" fill="#ffffff" opacity="0.65" />
			<text x="34" y="448" fill="rgba(255,255,255,0.45)" font-family="Space Mono, monospace" font-size="11" letter-spacing="3">
				03 // FULLSTACK &amp; DATA
			</text>
		</svg>
	{:else}
		<svg viewBox="0 0 420 490" preserveAspectRatio="xMidYMid slice">
			<g fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1">
				{#each Array.from({ length: 12 }, (_, i) => i) as idx}
					<path
						d={`M -20 ${90 + idx * 28} Q 140 ${45 + idx * 28}, 230 ${125 + idx * 28} T 450 ${105 + idx * 28}`}
						stroke={idx % 4 === 0 ? 'rgba(191,132,199,0.45)' : 'rgba(255,255,255,0.14)'}
					/>
				{/each}
			</g>
			<text x="34" y="448" fill="rgba(255,255,255,0.45)" font-family="Space Mono, monospace" font-size="11" letter-spacing="3">
				04 // PRODUCT DELIVERY
			</text>
		</svg>
	{/if}
</div>

<style>
	.skill-backdrop {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}

	.skill-backdrop svg {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>

<script lang="ts">
	import { onMount } from 'svelte';

	let canvas = $state<HTMLCanvasElement>();

	onMount(() => {
		const el = canvas;
		if (!el) return;
		const ctx = el.getContext('2d');
		if (!ctx) return;

		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let width = 0;
		let height = 0;
		let rafId = 0;
		let visible = true;
		let t = 0;

		const resize = () => {
			const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
			const rect = el.getBoundingClientRect();
			width = Math.max(1, Math.floor(rect.width * dpr));
			height = Math.max(1, Math.floor(rect.height * dpr));
			el.width = width;
			el.height = height;
		};

		const render = (time: number) => {
			ctx.fillStyle = '#07060a';
			ctx.fillRect(0, 0, width, height);

			// Sculptural monochrome + PlayInteractive plum fluid ribbons
			const layers = [
				{ cx: 0.28, cy: 0.35, r: 0.65, sx: 0.16, sy: 0.14, f1: 0.32, f2: 0.21, color: 'rgba(147, 62, 158, 0.58)' },
				{ cx: 0.68, cy: 0.52, r: 0.72, sx: 0.18, sy: 0.18, f1: -0.25, f2: 0.3, color: 'rgba(232, 224, 240, 0.34)' },
				{ cx: 0.42, cy: 0.74, r: 0.58, sx: 0.2, sy: 0.12, f1: 0.41, f2: -0.28, color: 'rgba(191, 132, 199, 0.42)' },
				{ cx: 0.22, cy: 0.62, r: 0.5, sx: 0.12, sy: 0.22, f1: -0.35, f2: 0.19, color: 'rgba(255, 255, 255, 0.24)' }
			];

			ctx.globalCompositeOperation = 'screen';
			const maxDim = Math.max(width, height);
			for (const l of layers) {
				const x = (l.cx + Math.sin(time * l.f1) * l.sx) * width;
				const y = (l.cy + Math.cos(time * l.f2) * l.sy) * height;
				const radius = l.r * maxDim;
				const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
				grad.addColorStop(0, l.color);
				grad.addColorStop(0.5, l.color.replace(/[\d.]+\)$/, '0.12)'));
				grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
				ctx.fillStyle = grad;
				ctx.fillRect(0, 0, width, height);
			}

			// Flowing topographic silk waves so knockout letters reveal crisp graphic motion
			ctx.globalCompositeOperation = 'lighter';
			const lines = 22;
			for (let i = 0; i < lines; i++) {
				const progress = i / (lines - 1);
				ctx.beginPath();
				const baseY = height * (0.06 + progress * 0.88);
				const alpha = 0.06 + Math.sin(progress * Math.PI) * 0.16;
				ctx.strokeStyle = i % 3 === 0 ? `rgba(191, 132, 199, ${alpha})` : `rgba(255, 255, 255, ${alpha * 0.85})`;
				ctx.lineWidth = Math.max(1, maxDim * 0.0014);

				const steps = 40;
				for (let s = 0; s <= steps; s++) {
					const u = s / steps;
					const x = u * width;
					const wave =
						Math.sin(u * 5.2 + time * 0.9 + progress * 4.5) * height * 0.045 +
						Math.cos(u * 2.6 - time * 0.55 + progress * 2.4) * height * 0.03;
					const y = baseY + wave;
					if (s === 0) ctx.moveTo(x, y);
					else ctx.lineTo(x, y);
				}
				ctx.stroke();
			}
			ctx.globalCompositeOperation = 'source-over';
		};

		resize();
		render(1.4);

		const loop = () => {
			if (!visible || document.hidden || reducedMotion) {
				rafId = 0;
				return;
			}
			t += 0.014;
			render(t);
			rafId = window.requestAnimationFrame(loop);
		};

		const start = () => {
			if (!reducedMotion && !rafId && visible && !document.hidden) {
				rafId = window.requestAnimationFrame(loop);
			}
		};

		const onVisibility = () => {
			if (document.hidden) {
				window.cancelAnimationFrame(rafId);
				rafId = 0;
			} else {
				start();
			}
		};

		const obs =
			typeof IntersectionObserver !== 'undefined'
				? new IntersectionObserver(([entry]) => {
						visible = entry.isIntersecting;
						if (visible) start();
						else {
							window.cancelAnimationFrame(rafId);
							rafId = 0;
						}
					})
				: null;

		obs?.observe(el);
		window.addEventListener('resize', resize, { passive: true });
		document.addEventListener('visibilitychange', onVisibility);
		start();

		return () => {
			window.cancelAnimationFrame(rafId);
			obs?.disconnect();
			window.removeEventListener('resize', resize);
			document.removeEventListener('visibilitychange', onVisibility);
		};
	});
</script>

<canvas bind:this={canvas} class="pi-hero--bg" aria-hidden="true"></canvas>

<script lang="ts">
	import { onMount } from 'svelte';

	onMount(() => {
		const SELECTOR = '[data-cursor-label]';
		const TOUCH_SELECTOR = '[data-cursor-label][data-cursor-touch]';
		const LERP = 0.22;
		const OFFSET_MOUSE = 14;
		const OFFSET_TOUCH = -48;
		const TOUCH_LINGER = 600;
		const ICON_RE = /^[a-z0-9_-]+$/i;

		const root = document.createElement('div');
		root.className = 'pi-cursor-label';
		root.setAttribute('aria-hidden', 'true');
		const box = document.createElement('span');
		box.className = 'pi-cursor-label__box';
		root.append(box);
		document.body.append(root);

		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
		let targetX = -1;
		let targetY = -1;
		let curX = 0;
		let curY = 0;
		let activeEl: Element | null = null;
		let rafId = 0;
		let lastTime = 0;
		let yOffset = OFFSET_MOUSE;
		let querySel = SELECTOR;
		let touchTimer = 0;
		let trackHit = true;

		const place = () => {
			root.style.transform = `translate3d(${curX.toFixed(1)}px, ${(curY + yOffset).toFixed(1)}px, 0)`;
		};

		const hitTest = (): Element | null => {
			if (targetX < 0 || targetY < 0) return null;
			const under = document.elementFromPoint(targetX, targetY);
			return under ? under.closest(querySel) : null;
		};

		const setActive = (next: Element | null) => {
			if (next === activeEl) return;
			let wasActive = Boolean(activeEl);
			activeEl = next;
			if (!activeEl) {
				root.classList.remove('is-visible');
				return;
			}
			const host = activeEl.closest('dialog[open]') || document.body;
			if (root.parentElement !== host) {
				root.classList.remove('is-visible');
				host.append(root);
				void root.offsetWidth;
				wasActive = false;
			}
			box.textContent = activeEl.getAttribute('data-cursor-label') || '';
			const icon = activeEl.getAttribute('data-cursor-icon');
			const hasIcon = Boolean(icon && ICON_RE.test(icon));
			box.classList.toggle('has-icon', hasIcon);
			box.style.setProperty('--cursor-label-icon', hasIcon ? `url('/icons/${icon}.svg')` : 'none');

			if (!wasActive) {
				curX = targetX;
				curY = targetY;
				place();
			}
			root.classList.add('is-visible');
			if (!rafId) {
				lastTime = performance.now();
				rafId = window.requestAnimationFrame(loop);
			}
		};

		const loop = (now: number) => {
			rafId = 0;
			if (trackHit) setActive(hitTest());
			if (!activeEl) return;
			const dt = Math.min(now - lastTime, 100);
			lastTime = now;
			if (reducedMotion.matches) {
				curX = targetX;
				curY = targetY;
			} else {
				const alpha = 1 - Math.pow(1 - LERP, dt / 16.667);
				curX += (targetX - curX) * alpha;
				curY += (targetY - curY) * alpha;
			}
			place();
			rafId = window.requestAnimationFrame(loop);
		};

		const handlePointer = (e: PointerEvent) => {
			trackHit = true;
			targetX = e.clientX;
			targetY = e.clientY;
			const found = e.target instanceof Element ? e.target.closest(querySel) : null;
			setActive(found);
		};

		const onPointerDown = (e: PointerEvent) => {
			if (e.pointerType === 'touch') {
				window.clearTimeout(touchTimer);
				yOffset = OFFSET_TOUCH;
				querySel = TOUCH_SELECTOR;
				handlePointer(e);
			}
		};

		const onPointerMove = (e: PointerEvent) => {
			if (e.pointerType === 'touch') {
				handlePointer(e);
				return;
			}
			if (!e.pointerType || e.pointerType === 'mouse') {
				yOffset = OFFSET_MOUSE;
				querySel = SELECTOR;
				handlePointer(e);
			}
		};

		const onPointerUp = (e: PointerEvent) => {
			if (e.pointerType === 'touch') {
				window.clearTimeout(touchTimer);
				touchTimer = window.setTimeout(() => {
					trackHit = false;
					setActive(null);
				}, TOUCH_LINGER);
			}
		};

		const onPointerCancel = (e: PointerEvent) => {
			if (e.pointerType === 'touch') {
				window.clearTimeout(touchTimer);
				trackHit = false;
				setActive(null);
			}
		};

		const onMouseLeave = () => setActive(null);

		document.addEventListener('pointerdown', onPointerDown, { passive: true });
		document.addEventListener('pointermove', onPointerMove, { passive: true });
		document.addEventListener('pointerup', onPointerUp, { passive: true });
		document.addEventListener('pointercancel', onPointerCancel, { passive: true });
		document.documentElement.addEventListener('mouseleave', onMouseLeave);

		return () => {
			window.cancelAnimationFrame(rafId);
			window.clearTimeout(touchTimer);
			document.removeEventListener('pointerdown', onPointerDown);
			document.removeEventListener('pointermove', onPointerMove);
			document.removeEventListener('pointerup', onPointerUp);
			document.removeEventListener('pointercancel', onPointerCancel);
			document.documentElement.removeEventListener('mouseleave', onMouseLeave);
			root.remove();
		};
	});
</script>

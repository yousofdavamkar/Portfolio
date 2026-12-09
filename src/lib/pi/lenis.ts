import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

let lenisInstance: Lenis | null = null;
let tickerCallback: ((time: number) => void) | null = null;
let resizeRaf = 0;
let resizeHandler: (() => void) | null = null;
let mediaQuery: MediaQueryList | null = null;
let mediaChangeHandler: (() => void) | null = null;
let lastScrollY = 0;

export function getLenis(): Lenis | null {
	return lenisInstance;
}

export function initLenis(): Lenis | null {
	if (typeof window === 'undefined') return null;
	if (lenisInstance) return lenisInstance;

	gsap.registerPlugin(ScrollTrigger);
	ScrollTrigger.config({ ignoreMobileResize: true });

	const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const instance = new Lenis({
		duration: 1.5,
		easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
		smoothWheel: !prefersReducedMotion,
		syncTouch: false
	});

	instance.on('scroll', () => {
		ScrollTrigger.update();
	});

	tickerCallback = (time: number) => {
		instance.raf(time * 1000);
	};
	gsap.ticker.add(tickerCallback);
	gsap.ticker.lagSmoothing(500, 33);

	resizeHandler = () => {
		lastScrollY = window.scrollY || 0;
		if (!resizeRaf) {
			resizeRaf = window.requestAnimationFrame(() => {
				ScrollTrigger.refresh();
				resizeRaf = 0;
			});
		}
	};
	window.addEventListener('resize', resizeHandler, { passive: true });

	mediaQuery = window.matchMedia('(max-width: 768px)');
	mediaChangeHandler = () => {
		const y = lastScrollY;
		window.setTimeout(() => {
			instance.resize();
			window.scrollTo(0, y);
			instance.scrollTo(y, { immediate: true, force: true });
		}, 0);
	};
	mediaQuery.addEventListener('change', mediaChangeHandler);

	lenisInstance = instance;
	return instance;
}

export function stopLenis() {
	lenisInstance?.stop();
}

export function startLenis() {
	lenisInstance?.start();
}

export function scrollToTop(immediate = true) {
	if (typeof window === 'undefined') return;
	if (lenisInstance) {
		lenisInstance.scrollTo(0, { immediate, force: true });
	} else {
		window.scrollTo(0, 0);
	}
}

export function destroyLenis() {
	if (resizeRaf) {
		window.cancelAnimationFrame(resizeRaf);
		resizeRaf = 0;
	}
	if (resizeHandler && typeof window !== 'undefined') {
		window.removeEventListener('resize', resizeHandler);
		resizeHandler = null;
	}
	if (mediaQuery && mediaChangeHandler) {
		mediaQuery.removeEventListener('change', mediaChangeHandler);
		mediaQuery = null;
		mediaChangeHandler = null;
	}
	if (tickerCallback) {
		gsap.ticker.remove(tickerCallback);
		tickerCallback = null;
	}
	if (lenisInstance) {
		lenisInstance.destroy();
		lenisInstance = null;
	}
}

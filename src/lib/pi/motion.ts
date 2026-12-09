import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

type ConfigValue = string | number | boolean | PiConfig;
interface PiConfig {
	[key: string]: ConfigValue | undefined;
	mobile?: PiConfig;
}

interface ScopeBag {
	ctx: gsap.Context;
	pending: Set<MutationObserver>;
	cleanups: Set<() => void>;
}

interface FlowRunner {
	read?: (dt: number) => void;
	update: (scrollVel: number, dt: number) => boolean;
	stop: () => void;
}

let registered = false;
function ensurePlugins() {
	if (!registered && typeof window !== 'undefined') {
		gsap.registerPlugin(ScrollTrigger, SplitText);
		registered = true;
	}
}

const HEADING_RE = /^H[1-6]$/;
const INTERACTIVE_SEL = 'a, button, input, select, textarea, [tabindex], [role]';
const MOBILE_QUERY = '(max-width: 768px)';
const DESKTOP_QUERY = '(min-width: 769px)';

function splitAriaMode(el: Element): 'auto' | 'none' {
	return HEADING_RE.test(el.tagName) && !el.querySelector(INTERACTIVE_SEL) ? 'auto' : 'none';
}

function parseConfig(raw: string | null): PiConfig {
	if (!raw) return {};
	const out: PiConfig = {};
	let str = raw.trim();
	const mobileMatch = str.match(/mobile\s*:\s*\{([^}]+)\}/);
	if (mobileMatch) {
		out.mobile = parseConfig(mobileMatch[1]);
		str = str.replace(/mobile\s*:\s*\{([^}]+)\}/, '').trim();
	}
	for (const part of str.split(';')) {
		const trimmed = part.trim();
		if (!trimmed) continue;
		const colon = trimmed.indexOf(':');
		if (colon === -1) continue;
		const key = trimmed.slice(0, colon).trim();
		let val: string | number | boolean = trimmed.slice(colon + 1).trim();
		if (val.length >= 2) {
			const first = val[0];
			const last = val[val.length - 1];
			if ((first === "'" || first === '"') && first === last) {
				val = val.slice(1, -1).trim();
			}
		}
		if (val === 'true') val = true;
		else if (val === 'false') val = false;
		else if (val !== '' && !Number.isNaN(Number(val))) val = Number(val);
		out[key] = val;
	}
	return out;
}

function resolveTrigger(el: HTMLElement, cfg: PiConfig, fallback: HTMLElement): HTMLElement {
	if (typeof cfg.target !== 'string' || !cfg.target) return fallback;
	if (cfg.target === 'parent') return el.parentElement || fallback;
	try {
		const found = document.querySelector<HTMLElement>(cfg.target);
		return found || fallback;
	} catch {
		return fallback;
	}
}

function slideOffset(dir: string, dist: number): { x: number; y: number } {
	switch (dir) {
		case 'up':
			return { x: 0, y: dist };
		case 'down':
			return { x: 0, y: -dist };
		case 'left':
			return { x: dist, y: 0 };
		case 'right':
			return { x: -dist, y: 0 };
		default:
			return { x: 0, y: 0 };
	}
}

function scaleVars(cfg: PiConfig): { from: gsap.TweenVars; to: gsap.TweenVars } | null {
	const amount = typeof cfg.amount === 'number' ? cfg.amount : 1.2;
	if (!(amount > 0)) return null;
	const isOut = cfg.scale === 'out';
	const from: gsap.TweenVars = { scale: isOut ? 1 : amount };
	const to: gsap.TweenVars = { scale: isOut ? amount : 1 };
	if (typeof cfg.origin === 'string' && cfg.origin !== '') {
		from.transformOrigin = cfg.origin;
		to.transformOrigin = cfg.origin;
	}
	return { from, to };
}

function clamp(v: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, v));
}

function smoothstep(t: number): number {
	return t * t * (3 - 2 * t);
}

class PiMotionEngine {
	private mm: gsap.MatchMedia | null = null;
	private splits = new Map<Element, SplitText>();
	private horizontalTweens = new Map<Element, gsap.core.Tween>();
	private flowRunners = new Set<FlowRunner>();
	private tickerRunning = false;
	private lastScrollY = 0;
	private lastTime = 0;
	private frameAvgMs = 16.7;
	private slowFrames = 0;
	private braked = false;
	private pointerFadeCleanup: (() => void) | null = null;

	private findContainerAnimation(el: HTMLElement, cfg: PiConfig): gsap.core.Tween | null {
		if (!cfg.horizontal) return null;
		if (cfg.horizontal === true) {
			for (let cur = el.parentElement; cur; cur = cur.parentElement) {
				const tween = this.horizontalTweens.get(cur);
				if (tween) return tween;
			}
			return null;
		}
		if (typeof cfg.horizontal === 'string') {
			try {
				const ancestor = el.parentElement?.closest(cfg.horizontal) ?? null;
				return ancestor ? (this.horizontalTweens.get(ancestor) ?? null) : null;
			} catch {
				return null;
			}
		}
		return null;
	}

	private createSplitParts(el: HTMLElement, cfg: PiConfig) {
		const existing = this.splits.get(el);
		if (existing) {
			existing.revert();
			this.splits.delete(el);
		}
		const mode = cfg.split === 'lines' ? 'lines' : 'words';
		const split = new SplitText(el, { type: mode, aria: splitAriaMode(el) });
		const parts = mode === 'lines' ? split.lines : split.words;
		if (!parts || parts.length === 0) {
			split.revert();
			return null;
		}
		this.splits.set(el, split);
		const dist = typeof cfg.dist === 'number' ? cfg.dist : 60;
		const fromVars: gsap.TweenVars = { x: dist, opacity: 0 };
		const toVars: gsap.TweenVars = { x: 0, opacity: 1 };
		if (typeof cfg.blur === 'number') {
			fromVars.filter = `blur(${cfg.blur}px)`;
			toVars.filter = 'blur(0px)';
		}
		gsap.set(parts, fromVars);
		return { parts, fromVars, toVars };
	}

	private whenTextReady(el: HTMLElement, bag: ScopeBag, run: () => void) {
		if ((el.textContent || '').trim() !== '') {
			run();
			return;
		}
		const obs = new MutationObserver(() => {
			if ((el.textContent || '').trim() !== '') {
				obs.disconnect();
				bag.pending.delete(obs);
				bag.ctx.add(run);
				ScrollTrigger.refresh();
			}
		});
		obs.observe(el, { childList: true, characterData: true, subtree: true });
		bag.pending.add(obs);
	}

	private whenChildrenReady(parent: HTMLElement, children: HTMLElement[], bag: ScopeBag, run: () => void) {
		const ready = () => children.every((c) => (c.textContent || '').trim() !== '');
		if (ready()) {
			run();
			return;
		}
		const obs = new MutationObserver(() => {
			if (ready()) {
				obs.disconnect();
				bag.pending.delete(obs);
				bag.ctx.add(run);
				ScrollTrigger.refresh();
			}
		});
		obs.observe(parent, { childList: true, characterData: true, subtree: true });
		bag.pending.add(obs);
	}

	private setupAnimate(el: HTMLElement, cfg: PiConfig, bag: ScopeBag, reducedMotion: boolean) {
		if (cfg.disable === true) {
			const existing = this.splits.get(el);
			if (existing) {
				existing.revert();
				this.splits.delete(el);
			}
			gsap.set(el, { clearProps: 'all' });
			return;
		}

		const effective: PiConfig = reducedMotion ? { ...cfg, type: 'fade', dist: 0 } : cfg;
		const type = typeof effective.type === 'string' ? effective.type : 'fade';

		if (type === 'split') {
			this.whenTextReady(el, bag, () => {
				const built = this.createSplitParts(el, effective);
				if (!built) return;
				const { parts, fromVars, toVars } = built;
				const dur = typeof effective.dur === 'number' ? effective.dur : 0.8;
				const stagger = typeof effective.stagger === 'number' ? effective.stagger : 0.05;
				const ease = typeof effective.ease === 'string' ? effective.ease : 'power3.out';
				const reverse = effective.reverse === true;
				const enter = () => gsap.to(parts, { ...toVars, duration: dur, stagger, ease, overwrite: true });
				const leave = () =>
					gsap.to(parts, { ...fromVars, duration: dur * 0.6, stagger, ease: 'power2.in', overwrite: true });

				ScrollTrigger.create({
					trigger: resolveTrigger(el, effective, el),
					start: typeof effective.start === 'string' ? effective.start : 'top 88%',
					end: typeof effective.end === 'string' ? effective.end : 'bottom 12%',
					onEnter: enter,
					onEnterBack: () => {
						if (reverse) enter();
					},
					onLeave: () => {
						if (reverse) leave();
					},
					onLeaveBack: () => {
						if (reverse) leave();
					}
				});
			});
			return;
		}

		if (type === 'scale') {
			const sv = scaleVars(effective);
			if (!sv) return;
			const dur = typeof effective.dur === 'number' ? effective.dur : 0.8;
			const delay = typeof effective.delay === 'number' ? effective.delay : 0;
			const ease = typeof effective.ease === 'string' ? effective.ease : 'power2.out';
			const reverse = effective.reverse === true;
			gsap.set(el, { ...sv.from, willChange: 'transform' });
			const enter = () =>
				gsap.to(el, {
					...sv.to,
					duration: dur,
					delay,
					ease,
					overwrite: 'auto',
					onComplete: () => {
						gsap.set(el, { clearProps: 'willChange' });
					}
				});
			const leave = () => gsap.to(el, { ...sv.from, duration: dur * 0.7, ease: 'power2.in', overwrite: 'auto' });

			ScrollTrigger.create({
				trigger: resolveTrigger(el, effective, el),
				start: typeof effective.start === 'string' ? effective.start : 'top 88%',
				end: typeof effective.end === 'string' ? effective.end : 'bottom 12%',
				onEnter: enter,
				onEnterBack: () => {
					if (reverse) enter();
				},
				onLeave: () => {
					if (reverse) leave();
				},
				onLeaveBack: () => {
					if (reverse) leave();
				}
			});
			return;
		}

		const dur = typeof effective.dur === 'number' ? effective.dur : 0.8;
		const delay = typeof effective.delay === 'number' ? effective.delay : 0;
		const dist = typeof effective.dist === 'number' ? effective.dist : 40;
		const ease = typeof effective.ease === 'string' ? effective.ease : 'power2.out';
		const reverse = effective.reverse === true;
		const fromVars: gsap.TweenVars = { opacity: 0 };
		const toVars: gsap.TweenVars = {
			opacity: 1,
			x: 0,
			y: 0,
			duration: dur,
			delay,
			ease,
			overwrite: 'auto',
			onComplete: () => {
				gsap.set(el, { clearProps: 'willChange' });
			}
		};

		if (type.startsWith('slide-')) {
			const off = slideOffset(type.replace('slide-', ''), dist);
			fromVars.x = off.x;
			fromVars.y = off.y;
		}

		gsap.set(el, { ...fromVars, willChange: 'transform, opacity' });
		const leave = () => gsap.to(el, { ...fromVars, duration: dur * 0.7, ease: 'power2.in', overwrite: 'auto' });

		ScrollTrigger.create({
			trigger: resolveTrigger(el, effective, el),
			start: typeof effective.start === 'string' ? effective.start : 'top 88%',
			end: typeof effective.end === 'string' ? effective.end : 'bottom 12%',
			onEnter: () => gsap.to(el, toVars),
			onEnterBack: () => {
				if (reverse) gsap.to(el, toVars);
			},
			onLeave: () => {
				if (reverse) leave();
			},
			onLeaveBack: () => {
				if (reverse) leave();
			}
		});
	}

	private setupScroll(el: HTMLElement, cfg: PiConfig, bag: ScopeBag, reducedMotion: boolean) {
		if (cfg.disable === true) {
			const existing = this.splits.get(el);
			if (existing) {
				existing.revert();
				this.splits.delete(el);
			}
			gsap.set(el, { clearProps: 'all' });
			return;
		}

		const motionSafe = cfg['motion-safe'] === undefined ? true : cfg['motion-safe'] === true;
		if (reducedMotion && motionSafe) {
			gsap.set(el, { clearProps: 'all' });
			return;
		}

		const type = typeof cfg.type === 'string' ? cfg.type : 'parallax';
		const scrub = typeof cfg.scrub === 'number' || typeof cfg.scrub === 'boolean' ? cfg.scrub : true;
		const containerAnimation = this.findContainerAnimation(el, cfg);
		const isReveal = type === 'text-reveal';
		const start =
			typeof cfg.start === 'string'
				? cfg.start
				: containerAnimation
					? 'left right'
					: isReveal
						? 'top 75%'
						: 'top bottom';
		const end =
			typeof cfg.end === 'string'
				? cfg.end
				: containerAnimation
					? 'right left'
					: isReveal
						? 'bottom 45%'
						: 'bottom top';

		const buildST = (trigger: HTMLElement): ScrollTrigger.Vars => {
			const vars: ScrollTrigger.Vars = {
				trigger,
				start,
				end,
				scrub,
				invalidateOnRefresh: true
			};
			if (containerAnimation) vars.containerAnimation = containerAnimation;
			return vars;
		};

		const blur = typeof cfg.blur === 'number' ? cfg.blur : null;

		if (type === 'split') {
			const trigger = resolveTrigger(el, cfg, el);
			const stagger = typeof cfg.stagger === 'number' ? cfg.stagger : 0.05;
			this.whenTextReady(el, bag, () => {
				const built = this.createSplitParts(el, cfg);
				if (!built) return;
				gsap.to(built.parts, {
					...built.toVars,
					stagger,
					ease: 'none',
					scrollTrigger: buildST(trigger)
				});
			});
			return;
		}

		if (type === 'text-reveal') {
			const trigger = resolveTrigger(el, cfg, el);
			const splitMode = cfg.split === 'words' || cfg.split === 'lines' ? cfg.split : 'chars';
			const baseOpacity = typeof cfg.opacity === 'number' && cfg.opacity >= 0 && cfg.opacity <= 1 ? cfg.opacity : 0.08;
			const snap = cfg.snap !== false;

			this.whenTextReady(el, bag, () => {
				const existing = this.splits.get(el);
				if (existing) {
					existing.revert();
					this.splits.delete(el);
				}
				const split = new SplitText(el, {
					type: splitMode === 'chars' ? 'words,chars' : splitMode,
					tag: 'span',
					aria: splitAriaMode(el)
				});
				const parts = split[splitMode];
				if (!parts || parts.length === 0) {
					split.revert();
					return;
				}
				this.splits.set(el, split);
				if (splitMode === 'chars') {
					gsap.set(split.words, { display: 'inline-block', whiteSpace: 'nowrap' });
				}
				gsap.set(parts, {
					display: splitMode === 'lines' ? 'block' : 'inline-block',
					opacity: baseOpacity,
					willChange: 'opacity'
				});
				gsap.to(parts, {
					opacity: 1,
					duration: 0.1,
					ease: snap ? 'steps(1)' : 'none',
					stagger: { each: 0.1, ease: 'none' },
					scrollTrigger: { ...buildST(trigger), refreshPriority: -1 }
				});
			});
			return;
		}

		if (type === 'scale') {
			const sv = scaleVars(cfg);
			if (!sv) return;
			gsap.set(el, { willChange: 'transform' });
			gsap.fromTo(el, sv.from, {
				...sv.to,
				ease: 'none',
				scrollTrigger: buildST(resolveTrigger(el, cfg, el))
			});
			return;
		}

		if (type === 'parallax') {
			const axis = cfg.axis === 'x' ? 'x' : 'y';
			const fill = cfg.fill === true;
			const trigger = resolveTrigger(el, cfg, (fill && el.parentElement) || el);
			gsap.set(el, { willChange: 'transform' });
			const fromVars: gsap.TweenVars = { [axis]: 0 };
			const toVars: gsap.TweenVars = { ease: 'none', scrollTrigger: buildST(trigger) };

			if (blur !== null) {
				fromVars.filter = 'blur(0px)';
				toVars.filter = `blur(${blur}px)`;
			}

			if (fill) {
				const dim = axis === 'y' ? 'height' : 'width';
				const calc = () => trigger.getBoundingClientRect()[dim] - el.getBoundingClientRect()[dim];
				toVars[axis] = () => (cfg.reverse === true ? -calc() : calc());
			} else {
				const speed = typeof cfg.speed === 'number' ? cfg.speed : 100;
				toVars[axis] = cfg.reverse === true ? -speed : speed;
			}

			const tween = gsap.fromTo(el, fromVars, toVars);
			if (axis === 'x') {
				this.horizontalTweens.set(el, tween);
			}
			return;
		}

		if (type === 'fade') {
			const trigger = resolveTrigger(el, cfg, el);
			const mode = typeof cfg.fade === 'string' ? cfg.fade : 'in-out';
			gsap.set(el, { willChange: 'opacity' });

			if (mode === 'in-out') {
				const tl = gsap.timeline({ scrollTrigger: buildST(trigger) });
				const fIn: gsap.TweenVars = { opacity: 0 };
				const fMid: gsap.TweenVars = { opacity: 1, ease: 'none', duration: 0.3 };
				const fOut: gsap.TweenVars = { opacity: 0, ease: 'none', duration: 0.3 };
				if (blur !== null) {
					fIn.filter = `blur(${blur}px)`;
					fMid.filter = 'blur(0px)';
					fOut.filter = `blur(${blur}px)`;
				}
				tl.fromTo(el, fIn, fMid).to(el, { opacity: 1, ease: 'none', duration: 0.4 }).to(el, fOut);
			} else {
				const fadeIn = mode === 'in';
				const fromVars: gsap.TweenVars = { opacity: fadeIn ? 0 : 1 };
				const toVars: gsap.TweenVars = { opacity: fadeIn ? 1 : 0, ease: 'none', scrollTrigger: buildST(trigger) };
				if (blur !== null) {
					fromVars.filter = 'blur(0px)';
					toVars.filter = `blur(${blur}px)`;
				}
				gsap.fromTo(el, fromVars, toVars);
			}
		}
	}

	private setupStack(el: HTMLElement, cfg: PiConfig, bag: ScopeBag) {
		const children = Array.from(el.children) as HTMLElement[];
		if (cfg.disable === true) {
			gsap.set(el, { clearProps: 'all' });
			if (children.length) gsap.set(children, { clearProps: 'all' });
			return;
		}
		if (children.length < 2) return;

		this.whenChildrenReady(el, children, bag, () => {
			const trigger = resolveTrigger(el, cfg, el.parentElement || el);
			const start = typeof cfg.start === 'string' ? cfg.start : 'top top';
			const end = typeof cfg.end === 'string' ? cfg.end : '+=1000';
			const scrub = typeof cfg.scrub === 'number' || typeof cfg.scrub === 'boolean' ? cfg.scrub : true;
			const dist = typeof cfg.dist === 'number' ? cfg.dist : 60;
			const ease = typeof cfg.ease === 'string' ? cfg.ease : 'power1.inOut';
			const transition = typeof cfg.transition === 'number' ? cfg.transition : 0.25;

			gsap.set(el, { position: 'relative' });
			gsap.set(children, { position: 'absolute', top: 0, left: 0, width: '100%' });

			const measure = () => {
				const maxH = Math.max(...children.map((c) => c.getBoundingClientRect().height));
				gsap.set(el, { height: maxH });
			};
			measure();

			gsap.set(children[0], { opacity: 1, y: 0 });
			gsap.set(children.slice(1), { opacity: 0, y: dist });

			const seg = 1.5;
			const transDur = seg * transition;
			const holdDur = seg - transDur;
			const tl = gsap.timeline({
				scrollTrigger: {
					trigger,
					start,
					end,
					scrub,
					invalidateOnRefresh: true,
					onRefreshInit: measure
				}
			});

			children.forEach((child, idx) => {
				if (idx === children.length - 1) return;
				const next = children[idx + 1];
				tl.to({}, { duration: holdDur })
					.to(child, { opacity: 0, y: -dist, ease, duration: transDur })
					.to(next, { opacity: 1, y: 0, ease, duration: transDur }, '<');
			});
			tl.to({}, { duration: seg });
		});
	}

	private setupPin(el: HTMLElement, cfg: PiConfig) {
		if (cfg.disable === true) return;
		ScrollTrigger.create({
			trigger: el,
			start: typeof cfg.start === 'string' ? cfg.start : 'top top',
			end: typeof cfg.end === 'string' ? cfg.end : '+=1000',
			scrub: typeof cfg.scrub === 'number' || typeof cfg.scrub === 'boolean' ? cfg.scrub : true,
			pin: true,
			pinSpacing: cfg.spacing !== false,
			invalidateOnRefresh: true
		});
	}

	private tickFlow = () => {
		const now = performance.now();
		const dt = clamp(now - this.lastTime, 1, 100);
		this.lastTime = now;
		const scrollY = window.scrollY;
		const scrollVel = ((scrollY - this.lastScrollY) / dt) * 1000;
		this.lastScrollY = scrollY;

		this.flowRunners.forEach((r) => r.read?.(dt));
		let anyMoving = false;
		this.flowRunners.forEach((r) => {
			if (r.update(scrollVel, dt)) anyMoving = true;
		});

		if (!anyMoving) {
			this.slowFrames = 0;
			this.frameAvgMs = 16.7;
			return;
		}
		this.slowFrames += 1;
		this.frameAvgMs += (dt - this.frameAvgMs) * 0.1;
		if (this.slowFrames > 60 && this.frameAvgMs > 45) {
			this.braked = true;
			this.flowRunners.forEach((r) => r.stop());
		}
	};

	private startFlowTicker() {
		if (this.tickerRunning) return;
		this.tickerRunning = true;
		this.lastScrollY = window.scrollY;
		this.lastTime = performance.now();
		gsap.ticker.add(this.tickFlow);
	}

	private stopFlowTickerIfIdle() {
		if (this.flowRunners.size > 0 || !this.tickerRunning) return;
		this.tickerRunning = false;
		gsap.ticker.remove(this.tickFlow);
	}

	private setupFlow(el: HTMLElement, cfg: PiConfig, bag: ScopeBag, reducedMotion: boolean) {
		if (cfg.disable === true || this.braked || reducedMotion) return;

		const curve = cfg.curve === 'arc' ? 'arc' : 's';
		const isX = cfg.axis === 'x';
		const smooth = typeof cfg.smooth === 'number' && cfg.smooth > 0 ? cfg.smooth : 0.25;
		const lag = typeof cfg.lag === 'number' && cfg.lag >= 0 ? cfg.lag : 1;
		const ref = typeof cfg.ref === 'number' && cfg.ref > 0 ? cfg.ref : isX ? 250 : 500;
		const maxParts = typeof cfg.max === 'number' && cfg.max > 0 ? cfg.max : 400;
		const splitWords = cfg.split === 'words';

		const calcAmount = () => {
			if (typeof cfg.amount === 'number') return cfg.amount;
			const emVal =
				typeof cfg.amount === 'string' && /^-?\d*\.?\d+em$/.test(cfg.amount)
					? parseFloat(cfg.amount)
					: isX
						? 0.5
						: 0.35;
			return emVal * (parseFloat(getComputedStyle(el).fontSize) || 16);
		};

		this.whenTextReady(el, bag, () => {
			let split = this.splits.get(el);
			let created = false;
			if (!split) {
				split = new SplitText(el, { type: 'words,chars', tag: 'span', aria: splitAriaMode(el) });
				this.splits.set(el, split);
				created = true;
			}
			let parts = splitWords ? split.words : split.chars;
			if (!parts || parts.length === 0 || parts.length > maxParts) {
				parts = split.words;
			}
			if (!parts || parts.length === 0 || parts.length > maxParts) {
				if (created) {
					split.revert();
					this.splits.delete(el);
				}
				return;
			}
			if (created) {
				gsap.set(split.words, { display: 'inline-block', whiteSpace: 'nowrap' });
				if (parts === split.chars) {
					gsap.set(parts, { display: 'inline-block' });
				}
			}

			const count = parts.length;
			const setters = parts.map((p) => gsap.quickSetter(p, isX ? 'x' : 'y', 'px'));
			const states = new Float32Array(count);
			const weights = new Float32Array(count);
			let amountPx = calcAmount();
			let moving = false;
			let inView = false;

			const measure = () => {
				amountPx = calcAmount();
				const box = el.getBoundingClientRect();
				const span = (isX ? box.height : box.width) || 1;
				for (let i = 0; i < count; i += 1) {
					const pb = parts[i].getBoundingClientRect();
					const norm = clamp(
						isX ? (pb.top + pb.height / 2 - box.top) / span : (pb.left + pb.width / 2 - box.left) / span,
						0,
						1
					);
					weights[i] = curve === 'arc' ? Math.sin(Math.PI * norm) : smoothstep(norm);
				}
			};

			const reset = () => {
				for (let i = 0; i < count; i += 1) setters[i](0);
				states.fill(0);
				moving = false;
			};

			measure();
			ScrollTrigger.addEventListener('refresh', measure);

			let prevLeft: number | null = null;
			let horizVel = 0;

			const runner: FlowRunner = {
				read: (dt) => {
					const box = el.getBoundingClientRect();
					inView =
						box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth;
					if (!isX) return;
					if (!inView) {
						prevLeft = null;
						horizVel = 0;
						return;
					}
					const instantVel = prevLeft === null ? 0 : -((box.left - prevLeft) / dt) * 1000;
					horizVel += (instantVel - horizVel) * 0.4;
					prevLeft = box.left;
				},
				update: (scrollVel, dt) => {
					if (!inView) {
						if (moving) reset();
						return false;
					}
					const target = Math.tanh((isX ? horizVel : scrollVel) / ref);
					if (!moving && Math.abs(target) < 0.002) return false;
					const alpha = 1 - Math.exp(-dt / (smooth * 1000));
					let peak = 0;
					for (let i = 0; i < count; i += 1) {
						const w = weights[i];
						states[i] += (target - states[i]) * (alpha / (1 + lag * w));
						const val = states[i];
						setters[i](curve === 'arc' ? val * amountPx * w : -val * amountPx * (1 - w));
						const absVal = Math.abs(val);
						if (absVal > peak) peak = absVal;
					}
					moving = peak > 0.002;
					if (!moving) reset();
					return true;
				},
				stop: reset
			};

			this.flowRunners.add(runner);
			this.startFlowTicker();
			bag.cleanups.add(() => {
				this.flowRunners.delete(runner);
				ScrollTrigger.removeEventListener('refresh', measure);
				reset();
				this.stopFlowTickerIfIdle();
			});
		});
	}

	private initPointerFade(root: HTMLElement) {
		this.pointerFadeCleanup?.();
		this.pointerFadeCleanup = null;

		const els = Array.from(root.querySelectorAll<HTMLElement>('[data-pointer-fade]'));
		if (!els.length || typeof IntersectionObserver === 'undefined') return;

		const active = new Set<HTMLElement>();
		let rafId = 0;
		const threshold = 0.3;

		const effectiveOpacity = (node: HTMLElement): number => {
			let op = 1;
			let cur: HTMLElement | null = node;
			while (cur && cur !== document.documentElement) {
				op *= parseFloat(getComputedStyle(cur).opacity);
				if (op < threshold) break;
				cur = cur.parentElement;
			}
			return op;
		};

		const loop = () => {
			rafId = 0;
			if (!active.size) return;
			active.forEach((node) => {
				node.classList.toggle('is-faded', effectiveOpacity(node) < threshold);
			});
			rafId = window.requestAnimationFrame(loop);
		};

		const obs = new IntersectionObserver((entries) => {
			entries.forEach((entry) => {
				const target = entry.target as HTMLElement;
				if (entry.isIntersecting) active.add(target);
				else active.delete(target);
			});
			if (active.size && !rafId) {
				rafId = window.requestAnimationFrame(loop);
			}
		});

		els.forEach((el) => obs.observe(el));

		this.pointerFadeCleanup = () => {
			obs.disconnect();
			active.clear();
			if (rafId) {
				window.cancelAnimationFrame(rafId);
				rafId = 0;
			}
		};
	}

	init(root?: HTMLElement | null) {
		if (typeof window === 'undefined') return;
		ensurePlugins();
		this.destroy();

		const container = root ?? document.body;
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		this.mm = gsap.matchMedia();

		const animEls = gsap.utils.toArray<HTMLElement>('[pi-animate]', container);
		const scrollEls = gsap.utils.toArray<HTMLElement>('[pi-scroll]', container);
		const stackEls = gsap.utils.toArray<HTMLElement>('[pi-stack]', container);
		const pinEls = gsap.utils.toArray<HTMLElement>('[pi-pin]', container);
		const flowEls = gsap.utils.toArray<HTMLElement>('[pi-flow]', container);

		const runScope = (isMobile: boolean, ctx: gsap.Context) => {
			const bag: ScopeBag = { ctx, pending: new Set(), cleanups: new Set() };
			const resolve = (raw: string | null): PiConfig => {
				const parsed = parseConfig(raw);
				return isMobile && parsed.mobile ? { ...parsed, ...parsed.mobile } : parsed;
			};

			animEls.forEach((el) => this.setupAnimate(el, resolve(el.getAttribute('pi-animate')), bag, reducedMotion));
			scrollEls.forEach((el) => this.setupScroll(el, resolve(el.getAttribute('pi-scroll')), bag, reducedMotion));
			stackEls.forEach((el) => this.setupStack(el, resolve(el.getAttribute('pi-stack')), bag));
			pinEls.forEach((el) => this.setupPin(el, resolve(el.getAttribute('pi-pin'))));
			flowEls.forEach((el) => this.setupFlow(el, resolve(el.getAttribute('pi-flow')), bag, reducedMotion));

			return () => {
				bag.pending.forEach((obs) => obs.disconnect());
				bag.pending.clear();
				bag.cleanups.forEach((fn) => fn());
				bag.cleanups.clear();
			};
		};

		this.mm.add(DESKTOP_QUERY, (ctx) => runScope(false, ctx));
		this.mm.add(MOBILE_QUERY, (ctx) => runScope(true, ctx));
		this.initPointerFade(container);
	}

	destroy() {
		this.pointerFadeCleanup?.();
		this.pointerFadeCleanup = null;
		if (this.mm) {
			this.mm.revert();
			this.mm = null;
		}
		this.splits.forEach((s) => s.revert());
		this.splits.clear();
		this.horizontalTweens.clear();
		this.flowRunners.forEach((r) => r.stop());
		this.flowRunners.clear();
		this.stopFlowTickerIfIdle();
	}

	refresh() {
		if (typeof window === 'undefined') return;
		ensurePlugins();
		ScrollTrigger.sort();
		ScrollTrigger.refresh();
	}
}

export const piMotion = new PiMotionEngine();

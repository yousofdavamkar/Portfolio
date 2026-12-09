let done = false;
let resolvers: Array<() => void> = [];

export function isPreloaderDone(): boolean {
	return done;
}

export function waitPreloader(): Promise<void> {
	if (done) return Promise.resolve();
	return new Promise<void>((resolve) => {
		resolvers.push(resolve);
	});
}

export function signalPreloaderDone() {
	if (done) return;
	done = true;
	const pending = resolvers;
	resolvers = [];
	for (const resolve of pending) resolve();
	if (typeof document !== 'undefined') {
		document.documentElement.classList.remove('is-preloading');
		document.dispatchEvent(new CustomEvent('pi:preloader-done'));
	}
}

export type PiTheme = 'light' | 'dark';

const STORAGE_KEY = 'pi-theme';

function readInitialTheme(): PiTheme {
	if (typeof window === 'undefined') return 'light';
	try {
		const attr = document.documentElement.getAttribute('data-theme');
		if (attr === 'dark' || attr === 'light') return attr;
		const stored = window.localStorage.getItem(STORAGE_KEY);
		if (stored === 'dark' || stored === 'light') return stored;
	} catch {
		// Ignore storage access errors.
	}
	return 'light';
}

class PiThemeState {
	current = $state<PiTheme>('light');

	init() {
		const next = readInitialTheme();
		this.apply(next);
	}

	apply(theme: PiTheme) {
		this.current = theme;
		if (typeof document !== 'undefined') {
			document.documentElement.setAttribute('data-theme', theme);
		}
		if (typeof window !== 'undefined') {
			try {
				window.localStorage.setItem(STORAGE_KEY, theme);
			} catch {
				// Ignore storage access errors.
			}
		}
	}

	toggle() {
		this.apply(this.current === 'dark' ? 'light' : 'dark');
	}
}

export const piTheme = new PiThemeState();

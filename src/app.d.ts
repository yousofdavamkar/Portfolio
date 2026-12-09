// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}

	namespace svelteHTML {
		interface HTMLAttributes<T> {
			'pi-animate'?: string | null;
			'pi-scroll'?: string | null;
			'pi-pin'?: string | null;
			'pi-stack'?: string | null;
			'pi-flow'?: string | null;
		}
	}
}

export {};

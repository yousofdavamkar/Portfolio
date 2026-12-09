import type { Content, Project } from '#lib/state/portfolio.svelte.js';

export type Profile = NonNullable<Content['profile']>;

export function splitName(fullName?: string | null): { first: string; last: string; initials: string } {
	const cleaned = (fullName || 'Yousof Davamkar').trim();
	const parts = cleaned.split(/\s+/).filter(Boolean);
	const first = parts[0] || 'Yousof';
	const last = parts.slice(1).join(' ') || 'Davamkar';
	const initials = `${first[0] || 'Y'}${last[0] || 'D'}`.toUpperCase();
	return { first, last, initials };
}

export function splitRoleLines(role?: string | null): [string, string] {
	const cleaned = (role || 'Fullstack web developer').trim();
	const words = cleaned.split(/\s+/).filter(Boolean);
	if (words.length <= 1) return ['Never Stop', cleaned || 'Creating'];
	if (words.length === 2) return [words[0], words[1]];
	const mid = Math.ceil(words.length / 2);
	return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

export interface SkillShowcaseCard {
	id: string;
	label: string;
	name: string;
	tone: 'light' | 'dark';
	variant: 'code' | 'design' | 'architecture' | 'delivery';
	items: string[];
}

export function buildSkillCards(profile: Profile | null, projects: Project[]): SkillShowcaseCard[] {
	const skills = profile?.skills?.length ? profile.skills : ['SvelteKit', 'TypeScript', 'UI/UX design', 'Convex'];
	const experience = profile?.experience?.trim() || '3+';
	const stackPool = Array.from(new Set([...skills, ...projects.flatMap((p) => p.stack)]));

	const codeList = skills.slice(0, 6).join(', ');
	const extraStack = stackPool.filter((s) => !skills.slice(0, 6).includes(s)).slice(0, 5);

	return [
		{
			id: 'code',
			label: 'Code',
			name: 'Web development',
			tone: 'light',
			variant: 'code',
			items: [
				`Core technologies: ${codeList}`,
				'Component-driven front-end architecture with TypeScript and modern CSS',
				extraStack.length
					? `Production experience across ${extraStack.join(', ')}`
					: 'Fast server-rendered web applications and reactive real-time UIs'
			]
		},
		{
			id: 'design',
			label: 'Interfaces',
			name: 'UI / UX Design',
			tone: 'dark',
			variant: 'design',
			items: [
				'From initial wireframe and visual direction to finished production interface',
				'Responsive, accessible layouts crafted for clarity on phone and desktop',
				'Cohesive design systems and tactile motion tuned for real devices',
				'Every micro-interaction weighed for performance and reduced-motion support'
			]
		},
		{
			id: 'architecture',
			label: 'Fullstack',
			name: 'Systems & Data',
			tone: 'dark',
			variant: 'architecture',
			items: [
				'Real-time backends, typed schemas, authentication and file storage',
				'Semantic HTML, clean routing and Core Web Vitals performance budgets',
				'Secure server actions, rate-limited endpoints and progressive enhancement'
			]
		},
		{
			id: 'delivery',
			label: 'Collaboration',
			name: 'Product Delivery',
			tone: 'dark',
			variant: 'delivery',
			items: [
				`${experience} years turning product ideas into shipped digital experiences`,
				'Iterative design-and-engineering workflow with transparent communication',
				profile?.available
					? 'Currently open to new collaborations, freelance builds and product teams'
					: 'Focused on thoughtful execution, maintainable code and lasting polish'
			]
		}
	];
}

export function buildSkillBars(skills: string[]): Array<{ name: string; level: number }> {
	const list = skills.length ? skills : ['SvelteKit', 'TypeScript', 'UI/UX design', 'Convex'];
	const defaults = [96, 94, 92, 90, 88, 86, 85, 84];
	return list.slice(0, 8).map((name, i) => ({
		name,
		level: defaults[i % defaults.length]
	}));
}

export function projectYear(project: Project, index: number): string {
	const match = `${project.body} ${project.summary}`.match(/\b(20\d{2})\b/);
	if (match) return match[1];
	return String(new Date().getFullYear() - Math.min(index, 2));
}

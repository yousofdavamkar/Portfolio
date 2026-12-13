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
	const cleaned = (role || 'Full-Stack Web Developer').trim();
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
	const skills = profile?.skills?.length
		? profile.skills
		: ['TypeScript', 'SvelteKit', 'React', 'Node.js', 'UI/UX Design', 'Convex'];
	const experience = profile?.experience?.trim() || '5+';
	const stackPool = Array.from(new Set([...skills, ...projects.flatMap((p) => p.stack)]));

	const codeList = skills.slice(0, 6).join(', ');
	const extraStack = stackPool.filter((s) => !skills.slice(0, 6).includes(s)).slice(0, 5);
	const leadLine = profile?.company
		? `Engineering AI-native web products at ${profile.company}${profile.location ? ` in ${profile.location}` : ''}`
		: 'Real-time backends, typed schemas, authentication, and AI integrations';

	return [
		{
			id: 'code',
			label: 'Code',
			name: 'Web development',
			tone: 'light',
			variant: 'code',
			items: [
				`Core stack: ${codeList}`,
				'Custom front-end & full-stack apps with TypeScript, SvelteKit, React, and Node.js',
				extraStack.length
					? `Production work across ${extraStack.join(', ')}`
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
				'From concept and mockup to finished, responsive production site',
				'Accessible interfaces crafted for clarity on phone and desktop',
				'Reusable design systems and tactile motion tuned for real hardware',
				'SEO structure, performance budgets, and Core Web Vitals optimization'
			]
		},
		{
			id: 'architecture',
			label: 'Fullstack & AI',
			name: 'Systems & AI',
			tone: 'dark',
			variant: 'architecture',
			items: [
				leadLine,
				'AI beyond chat: model APIs, intelligent agents, and workflow automation',
				'Typed cloud databases, server actions, simulations, and verifiable software'
			]
		},
		{
			id: 'delivery',
			label: 'Leadership',
			name: 'Teaching & Delivery',
			tone: 'dark',
			variant: 'delivery',
			items: [
				`${experience} years shipping full-stack products and leading engineering teams`,
				'Programming instructor & technical mentor guiding developers from fundamentals to production',
				profile?.available
					? 'Open to select collaborations, consulting, and ambitious product builds'
					: 'Focused on thoughtful execution, maintainable code, and lasting polish'
			]
		}
	];
}

export function buildSkillBars(profile: Profile | null): Array<{ name: string; level: number }> {
	if (profile?.skillBars?.length) return profile.skillBars;
	const list = profile?.skills?.length ? profile.skills : ['TypeScript', 'SvelteKit', 'React', 'UI/UX Design', 'Convex'];
	const defaults = [96, 95, 93, 90, 88, 86, 85, 84];
	return list.slice(0, 8).map((name, i) => ({
		name,
		level: defaults[i % defaults.length]
	}));
}

export function buildStats(profile: Profile | null, projects: Project[]): Array<{ value: string; label: string }> {
	if (profile?.stats?.length) return profile.stats;
	return [
		{ value: profile?.experience ?? '5+', label: 'Years of experience' },
		{ value: String(projects.length), label: projects.length === 1 ? 'Featured project live' : 'Featured projects live' },
		{ value: String(profile?.skills?.length ?? 4), label: 'Core skills in stack' },
		{ value: profile?.available ? 'Open' : 'Select', label: 'Collaboration availability' }
	];
}

export function buildQuestions(profile: Profile | null): string[] {
	if (profile?.questions?.length) return profile.questions;
	return [
		'Does our product truly reflect who we are?',
		'How can we stand out online with speed and clarity?',
		'Does our interface feel effortless on every screen?',
		'Where can AI and automation unlock real leverage?'
	];
}

export function projectYear(project: Project, index: number): string {
	if (project.year?.trim()) return project.year.trim();
	const match = `${project.body} ${project.summary}`.match(/\b(20\d{2})\b/);
	if (match) return match[1];
	return String(new Date().getFullYear() - Math.min(index, 2));
}

export function splitLanguageEntry(entry: string): { name: string; level: string } {
	const parts = entry.split(/\s*[—–\-:]\s*/);
	if (parts.length >= 2) return { name: parts[0].trim(), level: parts.slice(1).join(' · ').trim() };
	return { name: entry.trim(), level: 'Proficient' };
}

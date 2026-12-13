import { v } from 'convex/values';
import { query, mutation, internalMutation } from './_generated/server';
import { profileFields, projectFields } from './schema';
import { requireAdmin } from './admin';

const profileDoc = v.object({
	_id: v.id('profiles'),
	_creationTime: v.number(),
	key: v.literal('main'),
	...profileFields
});
const projectDoc = v.object({
	_id: v.id('projects'),
	_creationTime: v.number(),
	...projectFields
});

export const content = query({
	args: {},
	returns: v.object({
		profile: v.union(v.object({ ...profileFields, resumeUrl: v.union(v.string(), v.null()) }), v.null()),
		projects: v.array(v.object({ ...projectFields, _id: v.id('projects') }))
	}),
	handler: async (ctx) => {
		const profile = await ctx.db
			.query('profiles')
			.withIndex('by_key', (q) => q.eq('key', 'main'))
			.unique();
		const rows = await ctx.db
			.query('projects')
			.withIndex('by_published_and_order', (q) => q.eq('published', true))
			.take(100);
		return {
			profile: profile
				? (({ _id, _creationTime, key, ...rest }) => ({ ...rest, resumeUrl: null as string | null }))(profile)
				: null,
			projects: await Promise.all(
				rows.map(async ({ _creationTime, ...p }) => ({
					...p,
					image: p.imageId ? ((await ctx.storage.getUrl(p.imageId)) ?? p.image) : p.image
				}))
			)
		};
	}
});

export const resume = query({
	args: {},
	returns: v.union(v.string(), v.null()),
	handler: async (ctx) => {
		const profile = await ctx.db
			.query('profiles')
			.withIndex('by_key', (q) => q.eq('key', 'main'))
			.unique();
		return profile?.resumeId ? await ctx.storage.getUrl(profile.resumeId) : null;
	}
});

export const dashboard = query({
	args: {},
	returns: v.object({ profile: v.union(profileDoc, v.null()), projects: v.array(projectDoc) }),
	handler: async (ctx) => {
		await requireAdmin(ctx);
		return {
			profile: await ctx.db
				.query('profiles')
				.withIndex('by_key', (q) => q.eq('key', 'main'))
				.unique(),
			projects: await ctx.db.query('projects').withIndex('by_order').take(100)
		};
	}
});

function bounded(value: string, max: number, label: string) {
	if (value.length > max) throw new Error(`${label} is too long.`);
}
function safeUrl(url: string) {
	if (url && !/^https:\/\//.test(url)) throw new Error('Use an https:// URL.');
}

export const saveProfile = mutation({
	args: profileFields,
	returns: v.null(),
	handler: async (ctx, args) => {
		await requireAdmin(ctx);
		bounded(args.name, 100, 'Name');
		bounded(args.role, 150, 'Role');
		if (args.headline) bounded(args.headline, 240, 'Headline');
		if (args.company) bounded(args.company, 120, 'Company');
		if (args.location) bounded(args.location, 120, 'Location');
		if (args.quote) bounded(args.quote, 500, 'Quote');
		bounded(args.bio, 3000, 'Bio');
		bounded(args.journey, 6000, 'Journey');
		if (args.skills.length > 40 || args.skills.some((s) => s.length > 50))
			throw new Error('Use up to 40 short skills.');
		for (const entries of [args.activities, args.softSkills, args.education, args.languages, args.questions]) {
			if (entries && (entries.length > 40 || entries.some((entry) => entry.length > 500)))
				throw new Error('Use up to 40 entries of 500 characters per section.');
		}
		if (args.workExperience && args.workExperience.length > 20)
			throw new Error('Use up to 20 work experience entries.');
		for (const item of args.workExperience ?? []) {
			bounded(item.role, 150, 'Experience role');
			bounded(item.company, 150, 'Experience company');
			bounded(item.period, 80, 'Experience period');
			if (item.location) bounded(item.location, 120, 'Experience location');
			bounded(item.summary, 1200, 'Experience summary');
		}
		if (args.socialLinks && args.socialLinks.length > 20) throw new Error('Use up to 20 social links.');
		for (const link of args.socialLinks ?? []) {
			bounded(link.label, 80, 'Social label');
			safeUrl(link.url);
		}
		if (args.stats && args.stats.length > 8) throw new Error('Use up to 8 stat highlights.');
		for (const stat of args.stats ?? []) {
			bounded(stat.value, 30, 'Stat value');
			bounded(stat.label, 120, 'Stat label');
		}
		if (args.skillBars && args.skillBars.length > 16) throw new Error('Use up to 16 skill bars.');
		for (const bar of args.skillBars ?? []) {
			bounded(bar.name, 80, 'Skill bar name');
			if (!Number.isFinite(bar.level) || bar.level < 0 || bar.level > 100)
				throw new Error('Skill bar percentage must be between 0 and 100.');
		}
		safeUrl(args.github);
		safeUrl(args.linkedin);
		if (args.website) safeUrl(args.website);
		if (args.portrait && !args.portrait.startsWith('/images/')) safeUrl(args.portrait);

		const row = await ctx.db
			.query('profiles')
			.withIndex('by_key', (q) => q.eq('key', 'main'))
			.unique();
		if (row) await ctx.db.patch(row._id, { ...args, resumeId: args.resumeId });
		else await ctx.db.insert('profiles', { key: 'main', ...args });
		return null;
	}
});

export const saveProject = mutation({
	args: { id: v.optional(v.id('projects')), ...projectFields },
	returns: v.id('projects'),
	handler: async (ctx, { id, ...args }) => {
		await requireAdmin(ctx);
		if (!args.title.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(args.slug))
			throw new Error('A title and lowercase URL slug are required.');
		bounded(args.title, 150, 'Title');
		bounded(args.summary, 600, 'Summary');
		bounded(args.body, 20000, 'Case study');
		if (args.topic) bounded(args.topic, 200, 'Topic');
		if (args.year) bounded(args.year, 20, 'Year');
		if (args.client) bounded(args.client, 150, 'Client');
		if (args.requirements) bounded(args.requirements, 1000, 'Requirements');
		if (args.features && (args.features.length > 30 || args.features.some((f) => f.length > 300)))
			throw new Error('Use up to 30 concise feature items.');
		if ((args.gallery?.length ?? 0) > 20) throw new Error('Use up to 20 gallery images.');
		for (const slide of args.gallery ?? []) {
			if (!slide.image.trim()) throw new Error('Gallery image URL is required.');
			bounded(slide.image, 2000, 'Gallery image URL');
			bounded(slide.caption, 500, 'Gallery caption');
			if (!slide.image.startsWith('/images/')) safeUrl(slide.image);
		}
		safeUrl(args.url);
		if (args.image && !args.image.startsWith('/images/')) safeUrl(args.image);
		if (!Number.isFinite(args.order) || args.stack.length > 30) throw new Error('Invalid project settings.');
		const duplicate = await ctx.db
			.query('projects')
			.withIndex('by_slug', (q) => q.eq('slug', args.slug))
			.unique();
		if (duplicate && duplicate._id !== id) throw new Error('That slug is already in use.');
		if (id) {
			await ctx.db.patch(id, { ...args, imageId: args.imageId });
			return id;
		}
		if ((await ctx.db.query('projects').withIndex('by_order').take(100)).length >= 100)
			throw new Error('Project limit reached.');
		return await ctx.db.insert('projects', args);
	}
});

export const deleteProject = mutation({
	args: { id: v.id('projects') },
	returns: v.null(),
	handler: async (ctx, { id }) => {
		await requireAdmin(ctx);
		await ctx.db.delete(id);
		return null;
	}
});

export const uploadUrl = mutation({
	args: {},
	returns: v.string(),
	handler: async (ctx) => {
		await requireAdmin(ctx);
		return await ctx.storage.generateUploadUrl();
	}
});

const realProfilePayload = {
	name: 'Yousof Davamkar',
	role: 'Developer, System Designer & Programming Instructor',
	headline: 'System Designer at Monar · Co-Founder of Acadev Programming School · Freelance Web Developer',
	company: 'Monar',
	location: 'Tehran, Iran',
	website: 'https://yousofdavamkar.com/',
	bio: 'I build web applications, design systems, and teach programming. I design systems at Monar, co-founded Acadev Programming School, and have worked as a freelance web developer since 2020.',
	journey:
		"I got interested in computer science at a young age, but it was at university that I learned how to approach it properly. My first language was C++. It was hard to learn, but I stuck with it. Then I took courses at the Tehran Institute of Technology (MFT), where Python turned out to be much more approachable, followed by web design with an instructor who became a mentor. Over time I built up HTML, CSS, JavaScript, PHP, MySQL, MVC and Laravel.\n\nI went on to lead a programming team at Spark Digital Marketing Solutions, work as a senior frontend developer at Mavira, assist at Sharif University of Technology, and teach at MFT for three years before co-founding Acadev Programming School. Today I'm a system designer at Monar, a telecommunications engineer at Oticamp, and a data scientist at Zhione Smart Medicine, and I've started a master's in mathematics and computer science at Shahid Beheshti University. Next I want to go deeper into web development, network programming, AI and electronics.",
	quote: 'Thoughtful interfaces, resilient full-stack engineering, and craftsmanship built to last.',
	experience: '6+',
	email: '',
	github: 'https://github.com/yousofdavamkar',
	linkedin: 'https://www.linkedin.com/in/yousofdavamkar/',
	portrait: '/images/portrait.png',
	skills: [
		'TypeScript',
		'JavaScript (ES6+)',
		'HTML & CSS',
		'SvelteKit',
		'React',
		'Node.js',
		'Convex',
		'PHP',
		'Laravel',
		'MySQL',
		'MVC Architecture',
		'Python',
		'C++',
		'System Design',
		'Data Science',
		'Git / GitHub'
	],
	skillBars: [
		{ name: 'TypeScript / JavaScript', level: 96 },
		{ name: 'HTML / CSS / UI Systems', level: 96 },
		{ name: 'React / SvelteKit', level: 94 },
		{ name: 'Node.js / Full-Stack APIs', level: 90 },
		{ name: 'PHP / Laravel / MySQL', level: 88 },
		{ name: 'Python & Data Science', level: 86 },
		{ name: 'System Design', level: 88 },
		{ name: 'Teaching & Curriculum Design', level: 94 }
	],
	softSkills: [
		'Technical Leadership & Code Architecture',
		'Teaching, Mentoring & Curriculum Design',
		'Cross-Functional Product Collaboration',
		'Clear Documentation & Systems Thinking',
		'Independent Research & Analytical Rigor',
		'Design-to-Engineering Communication'
	],
	activities: [
		'Co-founder and instructor at Acadev Programming School (since 2025)',
		'Instructor at Douran Academy (since 2025)',
		'External organizational trainer for Iran Technical & Vocational Training Organization (since 2025)',
		'Freelance web developer (since 2020)',
		'Delay-tolerant networking researcher (BELAY simulator on Zenodo)',
		'Open-source developer building desktop Git tooling, web apps, and network analyzers'
	],
	education: [
		"Master's degree, Mathematics and Computer Science — Shahid Beheshti University (2026 – present)",
		'Bachelor of Engineering, Computer Software Engineering — Islamic Azad University, Science and Research Branch (2020 – 2026)',
		'Python and web design courses — Tehran Institute of Technology (MFT)'
	],
	languages: ['Persian — Native', 'English — Fluent'],
	workExperience: [
		{
			role: 'System Designer',
			company: 'Monar',
			period: 'Jun 2026 – Present',
			summary: 'Designing software systems at Monar, a software development company.'
		},
		{
			role: 'Telecommunications Engineer',
			company: 'Oticamp',
			period: 'Feb 2026 – Present',
			summary: 'Telecommunications engineering at Oticamp.'
		},
		{
			role: 'Data Scientist · R&D Specialist',
			company: 'Zhione Smart Medicine',
			period: 'Apr 2025 – Present',
			summary: 'Data science plus research and development for smart medicine products.'
		},
		{
			role: 'Co-Founder & Instructor',
			company: 'Acadev Programming School',
			period: 'Jan 2025 – Present',
			summary: 'Co-founded a programming school, where I also teach.'
		},
		{
			role: 'Instructor',
			company: 'Douran Academy',
			period: 'May 2025 – Present',
			summary: 'Teaching programming courses.'
		},
		{
			role: 'External Organizational Trainer',
			company: 'Iran Technical & Vocational Training Organization',
			period: 'Apr 2025 – Present',
			summary: 'Programming training for the national technical and vocational training organization.'
		},
		{
			role: 'Freelance Web Developer',
			company: 'Freelance',
			period: 'Mar 2020 – Present',
			summary: 'Building websites and web applications for clients.'
		},
		{
			role: 'Instructor',
			company: 'Laitec IT Learning Lab',
			period: 'Jan 2026 – Mar 2026',
			summary: 'Taught programming courses.'
		},
		{
			role: 'Instructor',
			company: 'Neshan Bartar',
			period: 'Aug 2025 – Nov 2025',
			summary: 'Taught programming courses.'
		},
		{
			role: 'Instructor',
			company: 'Amir High School',
			period: 'Jul 2025 – Oct 2025',
			summary: 'Taught programming to high school students.'
		},
		{
			role: 'Instructor',
			company: 'Tehran Institute of Technology (MFT)',
			period: 'Jul 2022 – Jul 2025',
			location: 'Tehran, Iran',
			summary: 'Three years teaching programming and web development at the institute where I first trained.'
		},
		{
			role: 'System Analyst',
			company: 'Searchers of Knowledge and Skills of Sadra',
			period: 'May 2024 – Oct 2024',
			summary: 'Systems analysis.'
		},
		{
			role: 'Teaching Assistant',
			company: 'Sharif University of Technology',
			period: 'Jan 2024 – Jun 2024',
			location: 'Tehran, Iran',
			summary: 'Computer fundamentals and programming TA, including project design.'
		},
		{
			role: 'Senior Frontend Developer',
			company: 'Mavira',
			period: 'Mar 2023 – Mar 2024',
			summary: 'Senior frontend development at an IT services and consulting company.'
		},
		{
			role: 'Programming Team Lead',
			company: 'Spark Digital Marketing Solutions',
			period: 'Jan 2023 – Oct 2023',
			summary: 'Led the programming team at a digital marketing agency.'
		}
	],
	socialLinks: [
		{ label: 'LinkedIn', url: 'https://www.linkedin.com/in/yousofdavamkar/' },
		{ label: 'GitHub', url: 'https://github.com/yousofdavamkar' },
		{ label: 'Website', url: 'https://yousofdavamkar.com/' }
	],
	stats: [
		{ value: '6+', label: 'Years building for the web (freelance since 2020)' },
		{ value: '17', label: 'Roles across engineering, research & teaching' },
		{ value: '8', label: 'Schools & organizations I have taught at' },
		{ value: '2', label: 'Languages: Persian & English' }
	],
	questions: [
		'Does our product truly reflect who we are?',
		'How can we stand out online with speed and clarity?',
		'Does our interface feel effortless on every screen?',
		'Where can AI and automation unlock real leverage?'
	],
	available: true
};

const realProjectsPayload = [
	{
		title: 'Elecode IranZaminn',
		slug: 'elecode-iranzaminn',
		summary: 'Healthcare web platform and specialist search interface crafted for clarity, trust, and effortless booking.',
		body: 'Elecode IranZaminn brings patient discovery, specialist search, and medical service exploration into a clean, structured web experience.\n\nDesigned with clear information hierarchy, calm visual contrast, and responsive layouts tailored to both desktop and mobile visitors.',
		category: 'Web Development',
		topic: 'Healthcare Platform & UI/UX Design',
		year: '2025',
		client: 'Elecode IranZaminn',
		featured: true,
		features: [
			'Specialist and condition search flow with streamlined filtering',
			'Responsive editorial layout optimized for mobile and desktop patients',
			'Accessible typography and calm visual hierarchy built for healthcare trust'
		],
		requirements: 'Modern responsive web stack with accessible UI components and fast page loads.',
		stack: ['TypeScript', 'SvelteKit', 'UI/UX Design', 'Tailwind CSS'],
		image: '/images/featured-project.png',
		gallery: [{ image: '/images/featured-project.png', caption: 'Elecode IranZaminn homepage and specialist search experience' }],
		url: '',
		published: true,
		order: 0
	},
	{
		title: 'OpenKraken',
		slug: 'openkraken',
		summary: 'Independent desktop Git client with a worker-based Canvas commit graph, virtualized history, and native terminal.',
		body: 'OpenKraken is an independent desktop Git client engineered from scratch with a high-performance Canvas commit graph, Web Worker layout engine, append-only history paging, search, and full keyboard navigation.\n\nIt pairs React 19 and TypeScript with an Electron shell, native Go authentication helper, and integrated terminal for fast daily Git workflows.',
		category: 'Desktop & Systems',
		topic: 'Canvas Commit Graph & Developer Tooling',
		year: '2026',
		client: 'Open Source',
		featured: true,
		features: [
			'Worker-based Canvas commit graph with branch/tag badges and WIP/conflict rows',
			'Virtualized accessible commit rows with hide, solo, and pin traversal controls',
			'Integrated native terminal via node-pty and Go authentication helper'
		],
		requirements: 'Node.js 24+, Git 2.38+, Electron desktop packaging.',
		stack: ['TypeScript', 'React', 'Electron', 'HTML5 Canvas', 'Go', 'Git'],
		image: '/images/projects/openkraken/cover.jpg',
		gallery: [
			{ image: '/images/projects/openkraken/cover.jpg', caption: 'OpenKraken browsing its own 865-commit history: branch lanes, tags and merged pull requests' },
			{ image: '/images/projects/openkraken/welcome.jpg', caption: 'Welcome screen: open a folder, clone a remote or start a new repository' }
		],
		url: 'https://github.com/yousofdavamkar/OpenKraken',
		published: true,
		order: 1
	},
	{
		title: 'BELAY Simulator',
		slug: 'belay-simulator',
		summary: 'Discrete-event Python/SimPy simulator and statistical replication package for delay-tolerant network custody routing.',
		body: 'BELAY is the open research software suite accompanying the paper "Downhill, not unvisited: bounded-revisit custody forwarding for delay-tolerant networks with heterogeneous links and hidden link state" published on Zenodo.\n\nThe suite models store-and-forward custody routing across radio, dial-up, and hidden-state IP links, verified by 65 unit and theorem property tests plus automated figure and table generation scripts.',
		category: 'Research & Simulation',
		topic: 'Delay-Tolerant Networking & Formal Verification',
		year: '2026',
		client: 'Zenodo Research Archive',
		featured: true,
		features: [
			'Discrete-event custody-forwarding simulator built with Python and SimPy',
			'65 automated tests including property-based tests for theoretical guarantees',
			'Reproducible statistical comparison pipelines and publication chart scripts'
		],
		requirements: 'Python 3, SimPy, reproducible statistical analysis environment.',
		stack: ['Python', 'SimPy', 'Distributed Systems', 'Property Testing', 'Statistics'],
		image: '/images/projects/belay-simulator/cover.jpg',
		gallery: [
			{ image: '/images/projects/belay-simulator/cover.jpg', caption: 'Simulated network: HF, IP and PSTN links between clusters, all media inside one cluster' },
			{ image: '/images/projects/belay-simulator/headline.jpg', caption: 'On-time ratio and radio transmissions per message across seven scenarios' },
			{ image: '/images/projects/belay-simulator/sensitivity.jpg', caption: 'Sensitivity to revisit budget B and forgetting time T' }
		],
		url: 'https://zenodo.org/records/24102205',
		published: true,
		order: 2
	},
	{
		title: 'Network Energy Analysis Tool',
		slug: 'network-energy-analysis-tool',
		summary: 'Graph-theoretic network energy analyzer supporting synthetic models and real-world biological and social networks.',
		body: 'A Python analysis suite for computing structural energy across Erdős–Rényi, Watts–Strogatz, and Barabási–Albert synthetic graphs as well as empirical CSV datasets including C. elegans metabolic, Dolphin social, and Zachary’s Karate Club networks.\n\nSupports positive, negative, and randomized belief configurations for quantitative network comparison.',
		category: 'Data & Algorithms',
		topic: 'Graph Theory & Belief-Energy Computation',
		year: '2026',
		client: 'Open Source',
		featured: false,
		features: [
			'Generators for Erdős–Rényi, Watts–Strogatz, and Barabási–Albert graphs',
			'CSV ingestion for empirical biological, cortical, and social network datasets',
			'Configurable belief-state assignment and energy computation metrics'
		],
		requirements: 'Python 3, NetworkX, NumPy, Pandas.',
		stack: ['Python', 'NetworkX', 'NumPy', 'Pandas'],
		image: '/images/projects/network-energy-analysis-tool/cover.jpg',
		gallery: [
			{ image: '/images/projects/network-energy-analysis-tool/cover.jpg', caption: 'Dolphins social network with randomly signed ties and random beliefs' },
			{ image: '/images/projects/network-energy-analysis-tool/energy.jpg', caption: 'Computed energy for the four real datasets and three synthetic models' },
			{ image: '/images/projects/network-energy-analysis-tool/karate.jpg', caption: "Zachary's Karate Club with signed ties" }
		],
		url: 'https://github.com/yousofdavamkar/Network-Energy-Analysis-Tool',
		published: true,
		order: 3
	},
	{
		title: 'Tarkhineh Web Platform',
		slug: 'tarkhineh-web-platform',
		summary: 'Full-stack restaurant ordering web experience pairing a responsive front-end with a dedicated JavaScript backend.',
		body: 'Tarkhineh combines a responsive, accessible front-end interface with a dedicated Node.js/JavaScript backend service for browsing menus, managing orders, and supporting multi-branch restaurant experiences.',
		category: 'Web Development',
		topic: 'Full-Stack Restaurant Commerce',
		year: '2025',
		client: 'Portfolio Project',
		featured: false,
		features: [
			'Responsive multi-page restaurant interface with semantic HTML and modular CSS',
			'Dedicated JavaScript backend service powering menu and order workflows',
			'Clean separation between UI presentation and backend API layers'
		],
		requirements: 'Modern browser and Node.js backend runtime.',
		stack: ['JavaScript', 'HTML5', 'CSS3', 'Node.js', 'REST API'],
		image: '/images/projects/tarkhineh-web-platform/cover.jpg',
		gallery: [
			{ image: '/images/projects/tarkhineh-web-platform/cover.jpg', caption: 'Home page on desktop and mobile' },
			{ image: '/images/projects/tarkhineh-web-platform/branches.jpg', caption: 'About section and branch listings' }
		],
		url: 'https://github.com/yousofdavamkar/tarkhine-douran',
		published: true,
		order: 4
	}
];

export const seed = internalMutation({
	args: {},
	returns: v.null(),
	handler: async (ctx) => {
		if (
			!(await ctx.db
				.query('profiles')
				.withIndex('by_key', (q) => q.eq('key', 'main'))
				.unique())
		) {
			await ctx.db.insert('profiles', { key: 'main', ...realProfilePayload });
		}
		if (!(await ctx.db.query('projects').withIndex('by_order').first())) {
			for (const proj of realProjectsPayload) {
				await ctx.db.insert('projects', proj);
			}
		}
		return null;
	}
});

export const populateRealProfile = internalMutation({
	args: {},
	returns: v.null(),
	handler: async (ctx) => {
		const existingProfile = await ctx.db
			.query('profiles')
			.withIndex('by_key', (q) => q.eq('key', 'main'))
			.unique();
		if (existingProfile) {
			await ctx.db.patch(existingProfile._id, {
				...realProfilePayload,
				// Preserve existing email and resume attachment if already configured in studio.
				email: existingProfile.email || realProfilePayload.email,
				resumeId: existingProfile.resumeId
			});
		} else {
			await ctx.db.insert('profiles', { key: 'main', ...realProfilePayload });
		}

		for (const proj of realProjectsPayload) {
			const existing = await ctx.db
				.query('projects')
				.withIndex('by_slug', (q) => q.eq('slug', proj.slug))
				.unique();
			if (existing) {
				await ctx.db.patch(existing._id, {
					...proj,
					imageId: existing.imageId
				});
			} else {
				await ctx.db.insert('projects', proj);
			}
		}
		return null;
	}
});

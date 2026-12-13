/** Content the live Convex database is expected to serve (see convex/portfolio.ts seed data). */
export const PROJECTS = [
	{ slug: 'elecode-iranzaminn', title: 'Elecode IranZaminn', featured: true },
	{ slug: 'openkraken', title: 'OpenKraken', featured: true },
	{ slug: 'belay-simulator', title: 'BELAY Simulator', featured: true },
	{ slug: 'network-energy-analysis-tool', title: 'Network Energy Analysis Tool', featured: false },
	{ slug: 'tarkhineh-web-platform', title: 'Tarkhineh Web Platform', featured: false }
] as const;

export const ABOUT_SECTIONS = [
	'journey',
	'experience',
	'activities',
	'soft-skills',
	'hard-skills',
	'education',
	'languages'
] as const;

/** A few LinkedIn facts that must reach the page. */
export const LINKEDIN = {
	roles: ['System Designer', 'Monar', 'Spark Digital Marketing Solutions', 'Sharif University of Technology'],
	education: ['Shahid Beheshti University', 'Islamic Azad University'],
	languages: ['Persian', 'English']
};

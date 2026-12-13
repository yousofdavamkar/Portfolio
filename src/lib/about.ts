export const aboutSections = [
	{ slug: 'journey', label: 'My journey', mobile: 'Journey', title: 'My journey' },
	{ slug: 'experience', label: 'Work experience', mobile: 'Experience', title: 'Work experience' },
	{ slug: 'activities', label: 'My activities', mobile: 'Activities', title: 'My activities' },
	{ slug: 'soft-skills', label: 'My soft skills', mobile: 'Soft skills', title: 'My soft skills' },
	{ slug: 'hard-skills', label: 'My hard skills', mobile: 'Hard skills', title: 'My hard skills' },
	{ slug: 'education', label: 'Education & Training', mobile: 'Education', title: 'Education & Training' },
	{ slug: 'languages', label: 'Spoken Languages', mobile: 'Languages', title: 'Spoken Languages' }
] as const;

export type AboutSection = (typeof aboutSections)[number];

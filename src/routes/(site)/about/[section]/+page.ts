import { error } from '@sveltejs/kit';
import { aboutSections } from '#lib/about.js';

export const load = ({ params }: { params: { section: string } }) => {
	const index = aboutSections.findIndex((item) => item.slug === params.section);
	if (index === -1) error(404, 'This About section could not be found.');
	const section = aboutSections[index];
	const prev = index > 0 ? aboutSections[index - 1] : null;
	const next = index < aboutSections.length - 1 ? aboutSections[index + 1] : null;
	return { section, prev, next };
};

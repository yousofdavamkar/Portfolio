import { fail } from '@sveltejs/kit';
import { adminClient, api } from '#lib/server/convex.js';
import type { Id } from '../../../convex/_generated/dataModel';

const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim();
const list = (form: FormData, key: string) =>
	text(form, key)
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean);
const lines = (form: FormData, key: string) =>
	text(form, key)
		.split(/\r?\n/)
		.map((s) => s.trim())
		.filter(Boolean);

function parseSkillBars(form: FormData, key: string) {
	return lines(form, key).map((line) => {
		const match = line.match(/^(.+?)\s*[:|]\s*(\d+(?:\.\d+)?)\s*%?$/);
		if (!match) {
			throw new Error(`Invalid skill bar line "${line}". Use "Skill Name: 90".`);
		}
		const level = Math.round(Number(match[2]));
		if (!Number.isFinite(level) || level < 0 || level > 100) {
			throw new Error(`Skill percentage for "${match[1].trim()}" must be between 0 and 100.`);
		}
		return { name: match[1].trim(), level };
	});
}

function parseWorkExperience(form: FormData, key: string) {
	return lines(form, key).map((line) => {
		const parts = line.split('|').map((p) => p.trim());
		if (parts.length < 4) {
			throw new Error(
				`Invalid experience line "${line}". Use "Role | Company | Period | Location | Summary".`
			);
		}
		if (parts.length === 4) {
			const [role, company, period, summary] = parts;
			return { role, company, period, summary };
		}
		const [role, company, period, location, ...rest] = parts;
		return {
			role,
			company,
			period,
			...(location ? { location } : {}),
			summary: rest.join(' | ')
		};
	});
}

function parseStats(form: FormData, key: string) {
	return lines(form, key).map((line) => {
		const parts = line.split('|').map((p) => p.trim());
		if (parts.length < 2 || !parts[0] || !parts[1]) {
			throw new Error(`Invalid stat line "${line}". Use "5+ | Years of experience".`);
		}
		return { value: parts[0], label: parts.slice(1).join(' | ') };
	});
}

function parseSocialLinks(form: FormData, key: string) {
	return lines(form, key).map((line) => {
		const parts = line.split('|').map((p) => p.trim());
		if (parts.length < 2 || !parts[0] || !parts[1]) {
			throw new Error(`Invalid social link "${line}". Use "Label | https://...".`);
		}
		return { label: parts[0], url: parts.slice(1).join(' | ') };
	});
}

function parseGallery(form: FormData, key: string) {
	return lines(form, key).map((line) => {
		const parts = line.split('|').map((p) => p.trim());
		const image = parts[0] ?? '';
		const caption = parts.slice(1).join(' | ');
		if (!image) {
			throw new Error(`Invalid gallery line "${line}". Use "/images/photo.png | Caption".`);
		}
		return { image, caption };
	});
}

function formatError(err: unknown, fallback: string) {
	if (err instanceof Error && err.message && !err.message.includes('Uncaught Error')) {
		return err.message;
	}
	return fallback;
}

export const load = async (event) => {
	const { client, viewer } = await adminClient(event);
	const [content, inbox] = await Promise.all([
		client.query(api.portfolio.dashboard, {}),
		client.query(api.messages.inbox, {
			paginationOpts: { numItems: 30, cursor: event.url.searchParams.get('cursor') }
		})
	]);
	event.setHeaders({ 'Cache-Control': 'private, no-store' });
	return { ...content, inbox, viewer };
};

export const actions = {
	profile: async (event) => {
		const { client } = await adminClient(event);
		const form = await event.request.formData();
		try {
			const headline = text(form, 'headline');
			const company = text(form, 'company');
			const location = text(form, 'location');
			const website = text(form, 'website');
			const portrait = text(form, 'portrait');
			const quote = text(form, 'quote');
			const resumeId = text(form, 'resumeId');

			await client.mutation(api.portfolio.saveProfile, {
				name: text(form, 'name'),
				role: text(form, 'role'),
				headline: headline || undefined,
				company: company || undefined,
				location: location || undefined,
				website: website || undefined,
				portrait: portrait || undefined,
				quote: quote || undefined,
				bio: text(form, 'bio'),
				journey: text(form, 'journey'),
				experience: text(form, 'experience'),
				email: text(form, 'email'),
				github: text(form, 'github'),
				linkedin: text(form, 'linkedin'),
				skills: list(form, 'skills'),
				skillBars: parseSkillBars(form, 'skillBars'),
				softSkills: lines(form, 'softSkills'),
				activities: lines(form, 'activities'),
				education: lines(form, 'education'),
				languages: lines(form, 'languages'),
				workExperience: parseWorkExperience(form, 'workExperience'),
				socialLinks: parseSocialLinks(form, 'socialLinks'),
				stats: parseStats(form, 'stats'),
				questions: lines(form, 'questions'),
				available: form.has('available'),
				...(resumeId ? { resumeId: resumeId as Id<'_storage'> } : {})
			});
			return { success: 'Profile saved.' };
		} catch (err) {
			return fail(400, {
				error: formatError(err, 'Profile could not be saved. Check field lengths, line formats, and HTTPS links.')
			});
		}
	},

	project: async (event) => {
		const { client } = await adminClient(event);
		const form = await event.request.formData();
		try {
			const id = text(form, 'id');
			const imageId = text(form, 'imageId');
			const topic = text(form, 'topic');
			const year = text(form, 'year');
			const clientName = text(form, 'client');
			const requirements = text(form, 'requirements');

			await client.mutation(api.portfolio.saveProject, {
				...(id ? { id: id as Id<'projects'> } : {}),
				title: text(form, 'title'),
				slug: text(form, 'slug'),
				summary: text(form, 'summary'),
				body: text(form, 'body'),
				category: text(form, 'category'),
				topic: topic || undefined,
				year: year || undefined,
				client: clientName || undefined,
				featured: form.has('featured'),
				features: lines(form, 'features'),
				requirements: requirements || undefined,
				stack: list(form, 'stack'),
				image: text(form, 'image'),
				...(imageId ? { imageId: imageId as Id<'_storage'> } : {}),
				gallery: parseGallery(form, 'gallery'),
				url: text(form, 'url'),
				order: Number(text(form, 'order')),
				published: form.has('published')
			});
			return { success: 'Project saved.' };
		} catch (err) {
			return fail(400, {
				error: formatError(
					err,
					'Project could not be saved. Use a unique lowercase slug, valid gallery/URL entries, and HTTPS links.'
				)
			});
		}
	},

	deleteProject: async (event) => {
		const { client } = await adminClient(event);
		const form = await event.request.formData();
		const id = text(form, 'id');
		if (!id) return fail(400, { error: 'Missing project ID.' });
		try {
			await client.mutation(api.portfolio.deleteProject, { id: id as Id<'projects'> });
			return { success: 'Project deleted.' };
		} catch {
			return fail(400, { error: 'Project could not be deleted.' });
		}
	},

	message: async (event) => {
		const { client } = await adminClient(event);
		const form = await event.request.formData();
		const status = text(form, 'status');
		if (status !== 'new' && status !== 'read' && status !== 'archived') {
			return fail(400, { error: 'Invalid message status.' });
		}
		await client.mutation(api.messages.mark, { id: text(form, 'id') as Id<'messages'>, status });
		return { success: 'Message updated.' };
	},

	upload: async (event) => {
		const { client } = await adminClient(event);
		const form = await event.request.formData();
		const file = form.get('file');
		const target = text(form, 'target');
		const allowed =
			target === 'resume' ? ['application/pdf'] : target === 'project' ? ['image/png', 'image/jpeg', 'image/webp'] : [];
		if (!(file instanceof File) || file.size === 0 || file.size > 8 * 1024 * 1024 || !allowed.includes(file.type)) {
			return fail(400, { error: 'Choose a PNG, JPG, WebP or PDF up to 8 MB.' });
		}
		const uploadUrl = await client.mutation(api.portfolio.uploadUrl, {});
		const response = await fetch(uploadUrl, { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
		if (!response.ok) return fail(502, { error: 'Upload failed. Please try again.' });
		const { storageId } = await response.json();
		return { success: 'File uploaded. Save your changes to attach it.', storageId, uploadTarget: target };
	}
};

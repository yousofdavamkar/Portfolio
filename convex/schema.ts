import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';
import { authTables } from '@convex-dev/auth/server';

export const workExperienceItem = v.object({
	role: v.string(),
	company: v.string(),
	period: v.string(),
	location: v.optional(v.string()),
	summary: v.string()
});

export const socialLinkItem = v.object({
	label: v.string(),
	url: v.string()
});

export const statItem = v.object({
	value: v.string(),
	label: v.string()
});

export const skillBarItem = v.object({
	name: v.string(),
	level: v.number()
});

export const projectGalleryItem = v.object({
	image: v.string(),
	caption: v.string()
});

export const profileFields = {
	name: v.string(),
	role: v.string(),
	headline: v.optional(v.string()),
	company: v.optional(v.string()),
	location: v.optional(v.string()),
	website: v.optional(v.string()),
	bio: v.string(),
	journey: v.string(),
	quote: v.optional(v.string()),
	experience: v.string(),
	email: v.string(),
	github: v.string(),
	linkedin: v.string(),
	portrait: v.optional(v.string()),
	skills: v.array(v.string()),
	skillBars: v.optional(v.array(skillBarItem)),
	softSkills: v.optional(v.array(v.string())),
	activities: v.optional(v.array(v.string())),
	education: v.optional(v.array(v.string())),
	languages: v.optional(v.array(v.string())),
	workExperience: v.optional(v.array(workExperienceItem)),
	socialLinks: v.optional(v.array(socialLinkItem)),
	stats: v.optional(v.array(statItem)),
	questions: v.optional(v.array(v.string())),
	available: v.boolean(),
	resumeId: v.optional(v.id('_storage'))
};

export const projectFields = {
	title: v.string(),
	slug: v.string(),
	summary: v.string(),
	body: v.string(),
	category: v.string(),
	topic: v.optional(v.string()),
	year: v.optional(v.string()),
	client: v.optional(v.string()),
	featured: v.optional(v.boolean()),
	features: v.optional(v.array(v.string())),
	requirements: v.optional(v.string()),
	stack: v.array(v.string()),
	image: v.string(),
	imageId: v.optional(v.id('_storage')),
	gallery: v.optional(v.array(projectGalleryItem)),
	url: v.string(),
	published: v.boolean(),
	order: v.number()
};

export const messageFields = {
	name: v.string(),
	email: v.string(),
	message: v.string(),
	status: v.union(v.literal('new'), v.literal('read'), v.literal('archived'))
};

export default defineSchema({
	...authTables,
	admins: defineTable({ userId: v.id('users') }).index('by_userId', ['userId']),
	profiles: defineTable({ key: v.literal('main'), ...profileFields }).index('by_key', ['key']),
	projects: defineTable(projectFields)
		.index('by_slug', ['slug'])
		.index('by_published_and_order', ['published', 'order'])
		.index('by_order', ['order']),
	messages: defineTable(messageFields).index('by_status', ['status']),
	// Preserve existing auxiliary tables present in the live deployment.
	settings: defineTable(v.any()).index('by_key', ['key']),
	seoSettings: defineTable(v.any()).index('by_key', ['key']),
	media: defineTable(v.any())
});

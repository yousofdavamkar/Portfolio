<script lang="ts">
	import MediaImage from '#lib/components/MediaImage.svelte';
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import {
		ArrowUpRight,
		Plus,
		Save,
		LogOut,
		FolderOpen,
		Mail,
		Image,
		Upload,
		Check,
		Archive,
		Pencil,
		Trash2,
		Star
	} from '@lucide/svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import type { Doc } from '../../../convex/_generated/dataModel';

	let { data } = $props();

	type Draft = {
		id?: string;
		title: string;
		slug: string;
		summary: string;
		body: string;
		category: string;
		topic: string;
		year: string;
		client: string;
		featured: boolean;
		features: string;
		requirements: string;
		stack: string;
		image: string;
		imageId: string;
		gallery: string;
		url: string;
		published: boolean;
		order: number;
	};

	let tab = $state('overview');
	let editorOpen = $state(false);
	let editing = $state<Draft>({
		title: '',
		slug: '',
		summary: '',
		body: '',
		category: 'Web Development',
		topic: '',
		year: String(new Date().getFullYear()),
		client: '',
		featured: false,
		features: '',
		requirements: '',
		stack: '',
		image: '/images/featured-project.png',
		imageId: '',
		gallery: '',
		url: '',
		published: false,
		order: 0
	});
	let saving = $state(false);
	let uploading = $state(false);
	let resumeId = $state(untrack(() => data.profile?.resumeId ?? ''));

	const published = $derived(data.projects.filter((p: Doc<'projects'>) => p.published).length);
	const featuredCount = $derived(data.projects.filter((p: Doc<'projects'>) => p.published && p.featured).length);
	const unread = $derived(data.inbox.page.filter((m: Doc<'messages'>) => m.status === 'new').length);

	const skillBarsText = $derived(
		(data.profile?.skillBars ?? []).map((bar) => `${bar.name}: ${bar.level}`).join('\n')
	);
	const workExperienceText = $derived(
		(data.profile?.workExperience ?? [])
			.map((item) => [item.role, item.company, item.period, item.location ?? '', item.summary].join(' | '))
			.join('\n')
	);
	const statsText = $derived(
		(data.profile?.stats ?? []).map((stat) => `${stat.value} | ${stat.label}`).join('\n')
	);
	const socialLinksText = $derived(
		(data.profile?.socialLinks ?? []).map((item) => `${item.label} | ${item.url}`).join('\n')
	);
	const softSkillsText = $derived((data.profile?.softSkills ?? []).join('\n'));
	const activitiesText = $derived((data.profile?.activities ?? []).join('\n'));
	const educationText = $derived((data.profile?.education ?? []).join('\n'));
	const languagesText = $derived((data.profile?.languages ?? []).join('\n'));
	const questionsText = $derived((data.profile?.questions ?? []).join('\n'));

	function edit(project?: Doc<'projects'>) {
		editing = project
			? {
					id: project._id,
					title: project.title,
					slug: project.slug,
					summary: project.summary,
					body: project.body,
					category: project.category,
					topic: project.topic ?? '',
					year: project.year ?? '',
					client: project.client ?? '',
					featured: Boolean(project.featured),
					features: (project.features ?? []).join('\n'),
					requirements: project.requirements ?? '',
					stack: project.stack.join(', '),
					image: project.image,
					imageId: project.imageId ?? '',
					gallery: (project.gallery ?? [])
						.map((slide) => (slide.caption ? `${slide.image} | ${slide.caption}` : slide.image))
						.join('\n'),
					url: project.url,
					published: project.published,
					order: project.order
				}
			: {
					title: '',
					slug: '',
					summary: '',
					body: '',
					category: 'Web Development',
					topic: '',
					year: String(new Date().getFullYear()),
					client: '',
					featured: false,
					features: '',
					requirements: '',
					stack: '',
					image: '/images/featured-project.png',
					imageId: '',
					gallery: '',
					url: '',
					published: false,
					order: data.projects.length
				};
		editorOpen = true;
	}

	function enhanced() {
		saving = true;
		return async ({ result, update }: any) => {
			await update({ reset: false });
			saving = false;
			if (result.type === 'success' && result.data?.success) {
				toast.success(result.data.success);
				if (result.data.success === 'Project saved.' || result.data.success === 'Project deleted.') {
					editorOpen = false;
				}
			} else if (result.data?.error) {
				toast.error(result.data.error);
			}
		};
	}

	function uploadEnhanced() {
		uploading = true;
		return async ({ result, update }: any) => {
			await update({ reset: false });
			uploading = false;
			if (result.type === 'success' && result.data?.storageId) {
				if (result.data.uploadTarget === 'resume') resumeId = result.data.storageId;
				else editing.imageId = result.data.storageId;
				toast.success('Uploaded. Save changes to attach the file.');
			} else {
				toast.error(result.data?.error ?? 'Upload failed.');
			}
		};
	}
</script>

<svelte:head>
	<title>Portfolio Studio — Dashboard</title>
	<meta name="robots" content="noindex,nofollow" />
</svelte:head>

<div class="dashboard">
	<aside class="dashboard-sidebar">
		<a class="studio-brand" href="/dashboard">
			<span>Y<span class="accent-text">.</span></span>
			<div>Portfolio<span>STUDIO</span></div>
		</a>
		<div class="sidebar-bottom"><span class="status-dot available"></span> Connected to Convex</div>
	</aside>

	<div class="dashboard-body">
		<header class="dashboard-header">
			<div>
				<span class="eyebrow">YOUR CREATIVE SPACE</span>
				<h1>Portfolio studio<span class="accent-text">.</span></h1>
			</div>
			<div class="dashboard-header-actions">
				<Button href="/" target="_blank" variant="outline">View site <ArrowUpRight size={16} /></Button>
				<form method="POST" action="/logout">
					<Button type="submit" variant="ghost" size="icon" aria-label="Sign out">
						<LogOut size={19} />
					</Button>
				</form>
			</div>
		</header>

		<Tabs.Root bind:value={tab} class="dashboard-tabs">
			<Tabs.List class="dashboard-tab-list">
				<Tabs.Trigger value="overview">Overview</Tabs.Trigger>
				<Tabs.Trigger value="profile">Profile &amp; Sections</Tabs.Trigger>
				<Tabs.Trigger value="projects">Projects <span class="tab-count">{data.projects.length}</span></Tabs.Trigger>
				<Tabs.Trigger value="inbox">Inbox {#if unread}<span class="tab-count">{unread}</span>{/if}</Tabs.Trigger>
			</Tabs.List>

			<Tabs.Content value="overview">
				<div class="dashboard-welcome">
					<div>
						<span class="eyebrow">WELCOME BACK</span>
						<h2>A home for your best work.</h2>
						<p>Manage your black &amp; gold portfolio, experience timeline, original sections, and case studies live in Convex.</p>
					</div>
					<Button
						onclick={() => {
							tab = 'projects';
							edit();
						}}
						class="pill-action"
					>
						<Plus size={18} /> Add a project
					</Button>
				</div>

				<div class="stats-grid">
					<Card.Root>
						<Card.Header>
							<Card.Description>Published projects</Card.Description>
							<FolderOpen size={20} />
						</Card.Header>
						<Card.Content>
							<strong class="stat-number">{published}</strong>
							<span>{featuredCount} featured · out of {data.projects.length} total</span>
						</Card.Content>
					</Card.Root>
					<Card.Root>
						<Card.Header>
							<Card.Description>Experience &amp; skills</Card.Description>
							<Pencil size={20} />
						</Card.Header>
						<Card.Content>
							<strong class="stat-number">{data.profile?.workExperience?.length ?? 0}</strong>
							<span>roles · {data.profile?.skills.length ?? 0} skills · {data.profile?.education?.length ?? 0} education items</span>
						</Card.Content>
					</Card.Root>
					<Card.Root>
						<Card.Header>
							<Card.Description>New messages</Card.Description>
							<Mail size={20} />
						</Card.Header>
						<Card.Content>
							<strong class="stat-number">{unread}</strong>
							<span>in the latest {data.inbox.page.length} messages</span>
						</Card.Content>
					</Card.Root>
				</div>

				<div class="dashboard-section-heading">
					<h2>Selected work</h2>
					<Button variant="ghost" onclick={() => (tab = 'projects')}>Manage projects <ArrowUpRight size={17} /></Button>
				</div>

				<div class="dashboard-project-grid">
					{#each data.projects.slice(0, 6) as project (project._id)}
						<button
							class="dashboard-project-preview"
							onclick={() => {
								tab = 'projects';
								edit(project);
							}}
						>
							<div class="dashboard-project-image">
								{#if project.image}
									<MediaImage src={project.image} alt={project.title} width={612} height={537} class="dashboard-media" />
								{:else}
									<Image size={32} />
								{/if}
							</div>
							<div>
								<h3>{project.title}</h3>
								<div class="badge-row">
									<Badge variant={project.published ? 'default' : 'secondary'}>
										{project.published ? 'Published' : 'Draft'}
									</Badge>
									{#if project.featured}
										<Badge variant="outline">Featured</Badge>
									{/if}
								</div>
							</div>
						</button>
					{/each}
					{#if !data.projects.length}
						<p class="body-copy">Your next project starts here. Add your first one.</p>
					{/if}
				</div>
			</Tabs.Content>

			<Tabs.Content value="profile">
				<div class="dashboard-section-heading">
					<div>
						<h2>Your story &amp; portfolio sections</h2>
						<p>Every section on Home, About, and /about/[section] syncs straight from these Convex fields.</p>
					</div>
				</div>

				<form method="POST" action="?/profile" use:enhance={enhanced} class="editor-form profile-editor">
					<div class="editor-section">
						<h3 class="editor-section-title">Identity &amp; contact</h3>
						<div class="form-grid">
							<div class="field">
								<label for="profile-name">Name</label>
								<Input id="profile-name" name="name" value={data.profile?.name ?? ''} required maxlength={100} />
							</div>
							<div class="field">
								<label for="profile-role">Role</label>
								<Input id="profile-role" name="role" value={data.profile?.role ?? ''} required maxlength={150} />
							</div>
						</div>

						<div class="field">
							<label for="profile-headline">Headline</label>
							<Input
								id="profile-headline"
								name="headline"
								value={data.profile?.headline ?? ''}
								maxlength={240}
								placeholder="System Designer at Monar · Co-Founder of Acadev"
							/>
						</div>

						<div class="form-grid">
							<div class="field">
								<label for="profile-company">Company</label>
								<Input id="profile-company" name="company" value={data.profile?.company ?? ''} maxlength={120} />
							</div>
							<div class="field">
								<label for="profile-location">Location</label>
								<Input id="profile-location" name="location" value={data.profile?.location ?? ''} maxlength={120} />
							</div>
							<div class="field">
								<label for="profile-experience">Years of experience</label>
								<Input id="profile-experience" name="experience" value={data.profile?.experience ?? ''} maxlength={15} />
							</div>
							<div class="field">
								<label for="profile-email">Public contact email</label>
								<Input id="profile-email" name="email" type="email" value={data.profile?.email ?? ''} />
							</div>
							<div class="field">
								<label for="profile-github">GitHub URL</label>
								<Input id="profile-github" name="github" type="url" value={data.profile?.github ?? ''} />
							</div>
							<div class="field">
								<label for="profile-linkedin">LinkedIn URL</label>
								<Input id="profile-linkedin" name="linkedin" type="url" value={data.profile?.linkedin ?? ''} />
							</div>
							<div class="field">
								<label for="profile-website">Website URL</label>
								<Input id="profile-website" name="website" type="url" value={data.profile?.website ?? ''} />
							</div>
							<div class="field">
								<label for="profile-portrait">Portrait image path or HTTPS URL</label>
								<Input
									id="profile-portrait"
									name="portrait"
									value={data.profile?.portrait ?? '/images/portrait.png'}
									placeholder="/images/portrait.png"
								/>
							</div>
						</div>
					</div>

					<div class="editor-section">
						<h3 class="editor-section-title">Bio, journey &amp; quote</h3>
						<div class="field">
							<label for="profile-bio">Short introduction</label>
							<Textarea id="profile-bio" name="bio" value={data.profile?.bio ?? ''} rows={3} maxlength={3000} />
						</div>
						<div class="field">
							<label for="profile-journey">My journey</label>
							<Textarea id="profile-journey" name="journey" value={data.profile?.journey ?? ''} rows={5} maxlength={6000} />
							<p class="field-help">Separate paragraphs with a blank line. Shown in About and /about/journey.</p>
						</div>
						<div class="field">
							<label for="profile-quote">Editorial quote (About bento)</label>
							<Textarea id="profile-quote" name="quote" value={data.profile?.quote ?? ''} rows={2} maxlength={500} />
						</div>
					</div>

					<div class="editor-section">
						<h3 class="editor-section-title">Hard skills &amp; proficiency bars</h3>
						<div class="field">
							<label for="profile-skills">Hard skills (comma separated)</label>
							<Input id="profile-skills" name="skills" value={data.profile?.skills.join(', ') ?? ''} />
							<p class="field-help">Used across the Skills showcase, tool badges, and /about/hard-skills.</p>
						</div>
						<div class="field">
							<label for="profile-skillBars">Skill proficiency bars (one per line)</label>
							<Textarea
								id="profile-skillBars"
								name="skillBars"
								value={skillBarsText}
								rows={6}
								placeholder="TypeScript / JavaScript: 96"
							/>
							<p class="field-help">Format: <code>Skill Name: 95</code> (percentage 0–100).</p>
						</div>
					</div>

					<div class="editor-section">
						<h3 class="editor-section-title">Work experience timeline</h3>
						<div class="field">
							<label for="profile-workExperience">Experience entries (one per line)</label>
							<Textarea
								id="profile-workExperience"
								name="workExperience"
								value={workExperienceText}
								rows={6}
								placeholder="System Designer | Monar | Jun 2026 – Present | Tehran, Iran | Designing software systems."
							/>
							<p class="field-help">Format: <code>Role | Company | Period | Location | Summary</code> (shown on About and /about/experience).</p>
						</div>
					</div>

					<div class="editor-section">
						<h3 class="editor-section-title">Original website About sections</h3>
						<div class="form-grid">
							<div class="field">
								<label for="profile-education">Education &amp; Training (one per line)</label>
								<Textarea id="profile-education" name="education" value={educationText} rows={5} />
							</div>
							<div class="field">
								<label for="profile-activities">My Activities (one per line)</label>
								<Textarea id="profile-activities" name="activities" value={activitiesText} rows={5} />
							</div>
							<div class="field">
								<label for="profile-softSkills">Soft Skills (one per line)</label>
								<Textarea id="profile-softSkills" name="softSkills" value={softSkillsText} rows={5} />
							</div>
							<div class="field">
								<label for="profile-languages">Spoken Languages (one per line)</label>
								<Textarea
									id="profile-languages"
									name="languages"
									value={languagesText}
									rows={5}
									placeholder="Persian — Native"
								/>
								<p class="field-help">Format: <code>Language — Level</code>.</p>
							</div>
						</div>
					</div>

					<div class="editor-section">
						<h3 class="editor-section-title">Highlights, home questions &amp; social links</h3>
						<div class="form-grid">
							<div class="field">
								<label for="profile-stats">Stats highlights (one per line)</label>
								<Textarea
									id="profile-stats"
									name="stats"
									value={statsText}
									rows={4}
									placeholder="5+ | Years building full-stack web products"
								/>
								<p class="field-help">Format: <code>Value | Label</code> (up to 8).</p>
							</div>
							<div class="field">
								<label for="profile-socialLinks">Social links (one per line)</label>
								<Textarea
									id="profile-socialLinks"
									name="socialLinks"
									value={socialLinksText}
									rows={4}
									placeholder="LinkedIn | https://www.linkedin.com/in/yousofdavamkar/"
								/>
								<p class="field-help">Format: <code>Label | https://...</code>.</p>
							</div>
						</div>
						<div class="field">
							<label for="profile-questions">Home sticky questions (one per line)</label>
							<Textarea id="profile-questions" name="questions" value={questionsText} rows={4} />
							<p class="field-help">Rendered inside the sticky stacked questions showcase on the Home page.</p>
						</div>
					</div>

					<input type="hidden" name="resumeId" value={resumeId} />
					<label class="check-field">
						<input type="checkbox" name="available" checked={data.profile?.available} /> Open to new opportunities
					</label>

					<div class="form-actions">
						<Button type="submit" class="pill-action" disabled={saving}>
							<Save size={17} />{saving ? 'Saving…' : 'Save profile'}
						</Button>
						<span>Changes sync to your live site immediately.</span>
					</div>
				</form>

				<div class="upload-panel">
					<h3>Resume</h3>
					<p class="body-copy">Upload a PDF, then save your profile to make it downloadable across Header, About, and Footer.</p>
					<form method="POST" action="?/upload" enctype="multipart/form-data" use:enhance={uploadEnhanced}>
						<input type="hidden" name="target" value="resume" />
						<label class="sr-only" for="resume-file">Resume PDF</label>
						<Input id="resume-file" type="file" name="file" accept="application/pdf" required />
						<Button type="submit" variant="outline" disabled={uploading}>
							<Upload size={16} /> {uploading ? 'Uploading…' : 'Upload PDF'}
						</Button>
					</form>
					{#if resumeId}
						<p class="field-help">A resume is attached. Save your profile after changing it.</p>
						<Button variant="ghost" onclick={() => (resumeId = '')}>Remove attachment</Button>
					{/if}
				</div>
			</Tabs.Content>

			<Tabs.Content value="projects">
				<div class="dashboard-section-heading">
					<div>
						<h2>Your projects</h2>
						<p>Publish the work you’re proud of. Mark key works as Featured for the horizontal showcase reel.</p>
					</div>
					<Button onclick={() => edit()}><Plus size={18} /> New project</Button>
				</div>

				<div class="project-table">
					{#each data.projects as project (project._id)}
						<div class="project-row">
							<div class="project-row-icon"><FolderOpen size={21} /></div>
							<div class="project-row-title">
								<h3>{project.title}</h3>
								<p>
									/{project.slug}
									{#if project.year} · {project.year}{/if}
									{#if project.category} · {project.category}{/if}
								</p>
							</div>
							{#if project.featured}
								<Badge variant="outline"><Star size={11} /> Featured</Badge>
							{/if}
							<Badge variant={project.published ? 'default' : 'secondary'}>
								{project.published ? 'Published' : 'Draft'}
							</Badge>
							<Button variant="ghost" onclick={() => edit(project)} aria-label={`Edit ${project.title}`}>
								<Pencil size={16} /><span>Edit</span>
							</Button>
						</div>
					{/each}
					{#if !data.projects.length}
						<div class="empty-state">
							<FolderOpen size={34} />
							<h3>No projects yet.</h3>
							<p>Add your first project to start telling its story.</p>
						</div>
					{/if}
				</div>
			</Tabs.Content>

			<Tabs.Content value="inbox">
				<div class="dashboard-section-heading">
					<div>
						<h2>Good conversations start here.</h2>
						<p>Messages from your portfolio contact form.</p>
					</div>
				</div>

				<div class="inbox-list">
					{#each data.inbox.page as message (message._id)}
						<Card.Root class="inbox-message">
							<Card.Header>
								<div>
									<h3>{message.name}</h3>
									<a href={`mailto:${message.email}`} class="muted-link">{message.email}</a>
								</div>
								<Badge variant={message.status === 'new' ? 'default' : 'secondary'}>{message.status}</Badge>
							</Card.Header>
							<Card.Content>
								<p class="message-text">{message.message}</p>
								<div class="message-footer">
									<time datetime={new Date(message._creationTime).toISOString()}>
										{new Date(message._creationTime).toLocaleDateString('en-US', { dateStyle: 'medium' })}
									</time>
									<form method="POST" action="?/message" use:enhance={enhanced}>
										<input type="hidden" name="id" value={message._id} />
										<Button
											type="submit"
											name="status"
											value={message.status === 'read' ? 'new' : 'read'}
											variant="ghost"
										>
											<Check size={16} />{message.status === 'read' ? 'Mark new' : 'Mark read'}
										</Button>
										<Button
											type="submit"
											name="status"
											value={message.status === 'archived' ? 'new' : 'archived'}
											variant="ghost"
										>
											<Archive size={16} />{message.status === 'archived' ? 'Restore' : 'Archive'}
										</Button>
									</form>
								</div>
							</Card.Content>
						</Card.Root>
					{/each}
					{#if !data.inbox.page.length}
						<div class="empty-state">
							<Mail size={36} />
							<h3>A little quiet, for now.</h3>
							<p>When someone reaches out, their message will appear here.</p>
						</div>
					{/if}
				</div>

				{#if !data.inbox.isDone}
					<Button href={`/dashboard?cursor=${encodeURIComponent(data.inbox.continueCursor)}`} variant="outline">
						Older messages
					</Button>
				{/if}
				{#if data.inbox.continueCursor && data.inbox.page.length === 0}
					<Button href="/dashboard">Latest messages</Button>
				{/if}
			</Tabs.Content>
		</Tabs.Root>

		<footer class="dashboard-footer">
			Portfolio Studio <span>Signed in as {data.viewer.email}</span>
		</footer>
	</div>
</div>

<Dialog.Root bind:open={editorOpen}>
	<Dialog.Content class="project-editor-dialog">
		<Dialog.Header>
			<Dialog.Title>{editing.id ? 'Edit project' : 'A new project'}</Dialog.Title>
			<Dialog.Description>Tell the story behind the work — including year, client, features, and gallery slides.</Dialog.Description>
		</Dialog.Header>

		<form method="POST" action="?/project" use:enhance={enhanced} class="editor-form">
			<input type="hidden" name="id" value={editing.id ?? ''} />

			<div class="form-grid">
				<div class="field">
					<label for="project-title">Project name</label>
					<Input id="project-title" name="title" bind:value={editing.title} required maxlength={150} />
				</div>
				<div class="field">
					<label for="project-slug">URL slug</label>
					<Input
						id="project-slug"
						name="slug"
						bind:value={editing.slug}
						pattern="[a-z0-9]+(-[a-z0-9]+)*"
						required
						placeholder="my-project"
					/>
				</div>
			</div>

			<div class="field">
				<label for="project-summary">Short description</label>
				<Textarea id="project-summary" name="summary" bind:value={editing.summary} required maxlength={600} rows={2} />
			</div>

			<div class="field">
				<label for="project-body">Case study ("What it does")</label>
				<Textarea id="project-body" name="body" bind:value={editing.body} rows={5} maxlength={20000} />
			</div>

			<div class="form-grid">
				<div class="field">
					<label for="project-category">Category</label>
					<Input id="project-category" name="category" bind:value={editing.category} required />
				</div>
				<div class="field">
					<label for="project-topic">Topic / Focus</label>
					<Input id="project-topic" name="topic" bind:value={editing.topic} maxlength={200} placeholder="Full-Stack Platform & UI" />
				</div>
				<div class="field">
					<label for="project-year">Year</label>
					<Input id="project-year" name="year" bind:value={editing.year} maxlength={20} placeholder="2026" />
				</div>
				<div class="field">
					<label for="project-client">Client / Organization</label>
					<Input id="project-client" name="client" bind:value={editing.client} maxlength={150} placeholder="Open Source" />
				</div>
				<div class="field">
					<label for="project-order">Display order</label>
					<Input id="project-order" name="order" type="number" bind:value={editing.order} required />
				</div>
				<div class="field">
					<label for="project-url">Live / Repo URL (optional)</label>
					<Input id="project-url" name="url" type="url" bind:value={editing.url} placeholder="https://…" />
				</div>
			</div>

			<div class="field">
				<label for="project-stack">Technologies (comma separated)</label>
				<Input id="project-stack" name="stack" bind:value={editing.stack} placeholder="TypeScript, SvelteKit, Convex" />
			</div>

			<div class="field">
				<label for="project-features">Key features (one per line)</label>
				<Textarea id="project-features" name="features" bind:value={editing.features} rows={3} />
			</div>

			<div class="field">
				<label for="project-requirements">Technical requirements (optional)</label>
				<Input
					id="project-requirements"
					name="requirements"
					bind:value={editing.requirements}
					maxlength={1000}
					placeholder="Node.js 24+, modern responsive browser"
				/>
			</div>

			<div class="field">
				<label for="project-image">Cover image path or HTTPS URL</label>
				<Input id="project-image" name="image" bind:value={editing.image} placeholder="/images/featured-project.png" />
				<p class="field-help">Or upload an image below. Uploaded images take priority for the cover.</p>
			</div>

			<div class="field">
				<label for="project-gallery">Gallery slides (one per line)</label>
				<Textarea
					id="project-gallery"
					name="gallery"
					bind:value={editing.gallery}
					rows={3}
					placeholder="/images/featured-project.png | Desktop overview"
				/>
				<p class="field-help">Format: <code>/images/shot.png | Caption</code> or <code>https://... | Caption</code>.</p>
			</div>

			<input type="hidden" name="imageId" value={editing.imageId} />
			{#if editing.imageId}
				<div class="upload-attached">
					<Check size={15} /> Uploaded image attached
					<Button variant="ghost" size="sm" onclick={() => (editing.imageId = '')}>Remove</Button>
				</div>
			{/if}

			<div class="check-row">
				<label class="check-field">
					<input type="checkbox" name="published" bind:checked={editing.published} /> Publish on portfolio
				</label>
				<label class="check-field">
					<input type="checkbox" name="featured" bind:checked={editing.featured} /> Featured in horizontal reel
				</label>
			</div>

			<div class="form-actions">
				<Button type="submit" disabled={saving}>
					<Save size={17} />{saving ? 'Saving…' : 'Save project'}
				</Button>
				<Button type="button" variant="ghost" onclick={() => (editorOpen = false)}>Cancel</Button>
			</div>
		</form>

		<form method="POST" action="?/upload" enctype="multipart/form-data" use:enhance={uploadEnhanced} class="project-upload">
			<input type="hidden" name="target" value="project" />
			<label for="project-file">Upload project cover image</label>
			<Input id="project-file" name="file" type="file" accept="image/png,image/jpeg,image/webp" required />
			<Button type="submit" variant="outline" disabled={uploading}>
				<Upload size={16} />{uploading ? 'Uploading…' : 'Upload image'}
			</Button>
		</form>

		{#if editing.id}
			<form
				method="POST"
				action="?/deleteProject"
				use:enhance={enhanced}
				class="project-danger"
				onsubmit={(e) => {
					if (!confirm(`Delete "${editing.title}" permanently?`)) e.preventDefault();
				}}
			>
				<input type="hidden" name="id" value={editing.id} />
				<Button type="submit" variant="ghost" class="danger-btn" disabled={saving}>
					<Trash2 size={15} /> Delete project
				</Button>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>

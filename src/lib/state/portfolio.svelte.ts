import type { FunctionReturnType } from 'convex/server';
import type { api } from '../../../convex/_generated/api';

export type Content = FunctionReturnType<typeof api.portfolio.content>;
export type Project = Content['projects'][number];

export type PortfolioContext = {
	readonly content: Content;
	readonly resumeUrl: string | null;
	readonly resumePending: boolean;
};

export type PiShellContext = {
	readonly root: HTMLElement | undefined;
	setHeaderPinned: (pinned: boolean) => void;
};

export const PORTFOLIO = Symbol('portfolio');
export const PI_SHELL = Symbol('pi-shell');

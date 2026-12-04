import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const dynamic = vi.hoisted(() => vi.fn(() => () => <div>Mock worker gate</div>));
vi.mock('next/dynamic', () => ({ default: dynamic }));

afterEach(() => {
	cleanup();
	vi.unstubAllEnvs();
	vi.resetModules();
	dynamic.mockClear();
});

it('selects the worker-gated app in production without a demo flag', async () => {
	vi.stubEnv('NODE_ENV', 'production');
	vi.stubEnv('NEXT_PUBLIC_ODS_DEMO', '0');
	const { default: ProgrammeApp } = await import('./programme-app');
	render(<ProgrammeApp />);
	expect(screen.getByText('Mock worker gate')).toBeTruthy();
	expect(dynamic).toHaveBeenCalledOnce();
});

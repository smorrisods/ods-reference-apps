export function normalizeBasePath(basePath) {
	if (basePath === '' || basePath === '/') return '';
	const normalized = basePath.endsWith('/') ? basePath.slice(0, -1) : basePath;
	if (
		!normalized.startsWith('/') ||
		normalized
			.slice(1)
			.split('/')
			.some((segment) => !/^[a-zA-Z0-9._~-]+$/.test(segment) || segment === '.' || segment === '..')
	) {
		throw new Error('The base path must use URL-safe path segments and start with /.');
	}
	return normalized;
}

export function parseBuildArgs(args) {
	if (args.length > 1 || (args.length === 1 && (!args[0].startsWith('--base=') || args[0] === '--base='))) {
		throw new Error('Usage: pnpm --filter @ods-reference/nextjs build [--base=/path]');
	}
	return normalizeBasePath(args[0]?.slice('--base='.length) ?? '');
}

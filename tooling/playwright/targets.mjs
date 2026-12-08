import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

const targets = {
	react: { package: '@ods-reference/react', output: 'apps/react/dist', baseFlag: '--base', port: 4181 },
	nextjs: { package: '@ods-reference/nextjs', output: 'apps/nextjs/dist', baseFlag: '--base', port: 4182 },
	angular: {
		package: '@ods-reference/angular',
		output: 'apps/angular/dist/angular-proof/browser',
		baseFlag: '--base-href',
		port: 4183,
	},
};

export function getTarget(name, portValue = process.env.ODS_E2E_PORT) {
	if (!Object.hasOwn(targets, name)) throw new Error('Expected an app target: react, nextjs or angular.');
	const target = targets[name];
	if (portValue !== undefined && (!/^\d+$/.test(portValue) || Number(portValue) < 1 || Number(portValue) > 65535)) {
		throw new Error('ODS_E2E_PORT must be an integer between 1 and 65535.');
	}
	return { ...target, name, port: portValue === undefined ? target.port : Number(portValue), root };
}

export function getBase(name, profile) {
	if (profile === 'root') return '/';
	if (profile === 'subpath') return `/examples/${name}/`;
	throw new Error('Expected a build profile: root or subpath.');
}

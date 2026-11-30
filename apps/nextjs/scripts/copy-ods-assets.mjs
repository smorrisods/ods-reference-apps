// The precompiled ODS theme requests runtime files from `/assets`.
import { cp, mkdir } from 'node:fs/promises';

const source = new URL(
	'../node_modules/@ongov/ontario-design-system-component-library-react/dist/assets/',
	import.meta.url,
);
const destination = new URL('../public/assets/', import.meta.url);

await mkdir(destination, { recursive: true });
await cp(source, destination, { recursive: true });

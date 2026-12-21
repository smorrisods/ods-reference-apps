import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { appConfig } from './app.config';

afterEach(() => {
	TestBed.resetTestingModule();
	document.documentElement.lang = 'en';
});

async function navigate(url: string) {
	TestBed.configureTestingModule({ providers: appConfig.providers });
	const harness = await RouterTestingHarness.create();
	await harness.navigateByUrl(url);
	return { harness, path: TestBed.inject(Location).path() };
}

describe('routes', () => {
	it('redirects the root address to the English home page', async () => {
		const { harness, path } = await navigate('/');

		expect(path).toBe('/en');
		expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Trillium Community Centre');
	});

	it('sets the document language from the route', async () => {
		document.documentElement.lang = 'fr';
		await navigate('/en');

		expect(document.documentElement.lang).toBe('en');
	});

	it('redirects an unsupported language code to the English home page', async () => {
		const { path } = await navigate('/xx/programs');

		expect(path).toBe('/en');
	});
});

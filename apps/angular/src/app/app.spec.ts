import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './app';
import { appConfig } from './app.config';

afterEach(() => {
	TestBed.resetTestingModule();
	document.documentElement.lang = 'en';
});

describe('App', () => {
	it('shows the Trillium home page inside one main landmark', async () => {
		TestBed.configureTestingModule({ providers: appConfig.providers });
		const fixture = TestBed.createComponent(App);
		await TestBed.inject(Router).navigateByUrl('/');
		fixture.detectChanges();
		const element: HTMLElement = fixture.nativeElement;

		expect(element.querySelectorAll('main')).toHaveLength(1);
		expect(element.querySelector('main h1')?.textContent).toBe('Trillium Community Centre');
	});
});

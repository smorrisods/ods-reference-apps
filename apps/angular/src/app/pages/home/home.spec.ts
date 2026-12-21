import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { Home } from './home';

afterEach(() => TestBed.resetTestingModule());

describe('Home', () => {
	it('renders one h1 for the Trillium Community Centre', () => {
		TestBed.configureTestingModule({ providers: [provideRouter([])] });
		const fixture = TestBed.createComponent(Home);
		fixture.detectChanges();
		const element: HTMLElement = fixture.nativeElement;

		expect(element.querySelectorAll('h1')).toHaveLength(1);
		expect(element.querySelector('h1')?.textContent).toBe('Trillium Community Centre');
	});
});

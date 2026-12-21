import type { UrlSegment } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { afterEach, describe, expect, it } from 'vitest';
import { appConfig } from '../../app.config';
import { isSupportedLocale, localeMatcher } from './locale';
import { LocaleService } from './locale.service';

const segment = (path: string) => ({ path, parameters: {} }) as UrlSegment;

afterEach(() => {
	TestBed.resetTestingModule();
	document.documentElement.lang = 'en';
});

describe('locale matching', () => {
	it('matches only supported language codes', () => {
		expect(isSupportedLocale('en')).toBe(true);
		expect(isSupportedLocale('fr')).toBe(false);
		expect(isSupportedLocale('xx')).toBe(false);
		expect(localeMatcher([segment('en'), segment('about')])?.consumed).toHaveLength(1);
		expect(localeMatcher([segment('fr')])).toBeNull();
		expect(localeMatcher([])).toBeNull();
	});
});

describe('LocaleService', () => {
	it('starts in English with the document language set', () => {
		TestBed.configureTestingModule({ providers: appConfig.providers });
		const service = TestBed.inject(LocaleService);

		expect(service.current()).toBe('en');
		expect(document.documentElement.lang).toBe('en');
		expect(TestBed.inject(TranslateService).instant('programs.title')).toBe('Community programs');
	});

	it('updates the document language and translations when the locale changes', () => {
		TestBed.configureTestingModule({ providers: appConfig.providers });
		const service = TestBed.inject(LocaleService);

		service.use('fr');

		expect(service.current()).toBe('fr');
		expect(document.documentElement.lang).toBe('fr');
		expect(TestBed.inject(TranslateService).instant('programs.title')).not.toBe('Community programs');
	});
});

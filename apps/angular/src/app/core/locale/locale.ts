import type { UrlMatchResult, UrlSegment } from '@angular/router';
import type { components } from '@ods-reference/api';

export type Locale = components['parameters']['Locale'];

// English ships first. Add 'fr' here once French content and translations are ready.
export const supportedLocales: readonly Locale[] = ['en'];
export const defaultLocale: Locale = 'en';

export function isSupportedLocale(value: string | null | undefined): value is Locale {
	return supportedLocales.some((locale) => locale === value);
}

// Matches only a supported language code, so any other first segment falls through to the wildcard route.
export function localeMatcher(segments: UrlSegment[]): UrlMatchResult | null {
	const [first] = segments;
	return first && isSupportedLocale(first.path) ? { consumed: [first], posParams: { locale: first } } : null;
}

import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import english from '../../../generated/i18n/en.json';
import french from '../../../generated/i18n/fr.json';
import { defaultLocale, type Locale } from './locale';

// The ODS components follow <html lang>, so setting it also sets the ODS language.
@Injectable({ providedIn: 'root' })
export class LocaleService {
	private readonly translations = inject(TranslateService);
	private readonly document = inject(DOCUMENT);
	readonly current = signal<Locale>(defaultLocale);

	constructor() {
		this.translations.setTranslation('en', english);
		this.translations.setTranslation('fr', french);
		this.use(defaultLocale);
	}

	use(locale: Locale) {
		this.translations.use(locale);
		this.document.documentElement.lang = locale;
		this.current.set(locale);
	}
}

import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { defaultLocale, isSupportedLocale } from './locale';
import { LocaleService } from './locale.service';

export const localeGuard: CanActivateFn = (route) => {
	const locale = route.paramMap.get('locale');
	inject(LocaleService).use(isSupportedLocale(locale) ? locale : defaultLocale);
	return true;
};

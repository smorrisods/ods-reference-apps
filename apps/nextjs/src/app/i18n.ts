import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import english from '../generated/i18n/en.json';
import french from '../generated/i18n/fr.json';

export const i18n = createInstance();
void i18n.use(initReactI18next).init({
	resources: { en: { translation: english }, fr: { translation: french } },
	lng: 'en',
	fallbackLng: 'en',
	initAsync: false,
	interpolation: { escapeValue: false },
});

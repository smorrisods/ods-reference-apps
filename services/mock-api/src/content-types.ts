import type { components } from '@ods-reference/api';

type Locale = components['parameters']['Locale'];
type Localized = Record<Locale, string>;
type Choice = { value: string; label: Localized };
type LocalizedSchedule<T> = T extends { description: string }
	? Omit<T, 'description'> & { description: Localized }
	: never;
type ContentSchedule = LocalizedSchedule<components['schemas']['Schedule']>;
type ContentAsset = {
	id: string;
	src: string;
	alt: Localized;
	source: string;
	rights: string;
};

export type ContentProgram = Omit<
	components['schemas']['Program'],
	'name' | 'summary' | 'schedules' | 'details' | 'featured'
> & {
	name: Localized;
	summary: Localized;
	imageAssetIds?: string[];
	schedules: ContentSchedule[];
	details: Array<{ heading: Localized; content: Localized }>;
};

export type ContentData = {
	pageCopy: Record<string, Localized>;
	home: { featuredProgramId: string | null; categoryIds: string[] };
	filters: {
		audiences: Choice[];
		days: Array<Choice & { value: components['schemas']['Day'] }>;
		costs: Array<Choice & { value: 'free' | 'paid' }>;
		availability: Array<Choice & { value: components['schemas']['Availability'] }>;
	};
	categories: Array<Omit<components['schemas']['Category'], 'name' | 'showOnHome'> & { name: Localized }>;
	locations: Array<
		Omit<components['schemas']['Location'], 'name' | 'address' | 'accessibility'> & {
			name: Localized;
			address: Localized;
			accessibility: Localized;
		}
	>;
	programs: ContentProgram[];
	assets: ContentAsset[];
	notices: Array<
		Omit<components['schemas']['Notice'], 'title' | 'content'> & {
			active: boolean;
			title: Localized;
			content: Localized;
		}
	>;
	donationOptions: {
		amountPresets: number[];
		frequencies: Array<{ value: components['schemas']['Frequency']; label: Localized }>;
		spendingPreferences: Choice[];
		howHeard: Choice[];
	};
};

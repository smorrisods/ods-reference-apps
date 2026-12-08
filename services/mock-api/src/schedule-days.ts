import type { components } from '@ods-reference/api';

type Schedule = components['schemas']['Schedule'];
type Day = components['schemas']['Day'];

const daysByDateIndex: Day[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

export function getScheduleDays(schedule: Schedule): Day[] {
	if (schedule.type === 'weekly') return schedule.days;

	const date = new Date(`${schedule.date}T00:00:00.000Z`);
	return [daysByDateIndex[date.getUTCDay()]];
}
